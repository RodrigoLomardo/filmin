import { StreakTipo } from '../../common/enums/streak-tipo.enum';

/**
 * Fuso do foguinho: o dia, o fim de semana e o mês viram à meia-noite de São Paulo,
 * para qualquer pessoa. Usa o nome do fuso (Intl), nunca um deslocamento fixo, e não
 * depende do TZ do processo.
 */
export const STREAK_TIME_ZONE = 'America/Sao_Paulo';

const FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: STREAK_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/** Data civil (calendário de São Paulo). `month` vai de 0 a 11. */
interface CivilDate {
  year: number;
  month: number;
  day: number;
}

/** Data e hora de parede em São Paulo, lidas como se fossem UTC (em ms). */
function wallClockMs(instantMs: number): number {
  const p: Record<string, number> = {};
  for (const part of FORMATTER.formatToParts(new Date(instantMs))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value);
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

function civilOf(date: Date): CivilDate {
  const w = new Date(wallClockMs(date.getTime()));
  return { year: w.getUTCFullYear(), month: w.getUTCMonth(), day: w.getUTCDate() };
}

/**
 * Instante em que começa o dia `civil` em São Paulo: o primeiro instante cuja hora de
 * parede já é daquela data. Quando a 0h não existe (horário de verão antigo, ex.:
 * 4/11/2018, que pulou de 0h para 1h), é o primeiro instante válido do dia (1h), nunca
 * um instante do dia anterior. Quando a hora se repete (ex.: 17/2/2019, 23h do dia 16
 * ocorre duas vezes), é a 0h do dia seguinte, sem lacuna. Funciona para qualquer data;
 * em 2026 e 2027 (sem horário de verão) o resultado é sempre 0h = 03:00 UTC.
 */
function startOfCivilDay(civil: CivilDate): Date {
  const guess = Date.UTC(civil.year, civil.month, civil.day);
  const offset1 = wallClockMs(guess) - guess;
  let instant = guess - offset1;
  const offset2 = wallClockMs(instant) - instant;
  if (offset2 !== offset1) instant = guess - offset2;

  // Caminho rápido: 0h existe e é o primeiro instante do dia.
  if (wallClockMs(instant) === guess && wallClockMs(instant - 1000) < guess) {
    return new Date(instant);
  }

  // 0h pulada (ou deslocada): busca, em segundos, o primeiro instante com hora de parede >= 0h.
  let lo = guess - 12 * 3600_000; // hora de parede ainda anterior
  let hi = guess + 12 * 3600_000; // hora de parede já dentro do dia
  while (hi - lo > 1000) {
    const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
    if (wallClockMs(mid) >= guess) hi = mid;
    else lo = mid;
  }
  return new Date(hi);
}

function addDays(civil: CivilDate, days: number): CivilDate {
  const d = new Date(Date.UTC(civil.year, civil.month, civil.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

function dayOfWeek(civil: CivilDate): number {
  return new Date(Date.UTC(civil.year, civil.month, civil.day)).getUTCDay();
}

/** Primeiro dia do período que contém `civil`. */
function periodStartCivil(tipo: StreakTipo, civil: CivilDate): CivilDate {
  switch (tipo) {
    case StreakTipo.DAILY:
      return civil;
    case StreakTipo.WEEKEND:
      // Período = sexta 0h até quinta 23h59. (dia - 5 + 7) % 7 = dias desde a sexta.
      return addDays(civil, -((dayOfWeek(civil) - 5 + 7) % 7));
    case StreakTipo.MONTHLY:
      return { year: civil.year, month: civil.month, day: 1 };
  }
}

/** Primeiro dia do período seguinte ao que começa em `start`. */
function nextPeriodStartCivil(tipo: StreakTipo, start: CivilDate): CivilDate {
  switch (tipo) {
    case StreakTipo.DAILY:
      return addDays(start, 1);
    case StreakTipo.WEEKEND:
      return addDays(start, 7);
    case StreakTipo.MONTHLY: {
      const d = new Date(Date.UTC(start.year, start.month + 1, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: 1 };
    }
  }
}

const sameCivil = (a: CivilDate, b: CivilDate) =>
  a.year === b.year && a.month === b.month && a.day === b.day;

/** Início (0h de São Paulo) do período que contém `date`. */
export function getStartOfPeriod(tipo: StreakTipo, date: Date): Date {
  return startOfCivilDay(periodStartCivil(tipo, civilOf(date)));
}

/** Início (0h de São Paulo) do período seguinte ao que contém `date`. */
export function getStartOfNextPeriod(tipo: StreakTipo, date: Date): Date {
  return startOfCivilDay(nextPeriodStartCivil(tipo, periodStartCivil(tipo, civilOf(date))));
}

/**
 * Returns true if the activity date is a valid day for the given streak tipo.
 * For WEEKEND, only Fri/Sat/Sun (em São Paulo) count; other tipos accept any day.
 */
export function isValidActivityDay(tipo: StreakTipo, date: Date): boolean {
  if (tipo === StreakTipo.WEEKEND) {
    const day = dayOfWeek(civilOf(date));
    return day === 0 || day === 5 || day === 6;
  }
  return true;
}

/** Returns true if `prev` and `next` belong to the same period. */
export function isSamePeriod(tipo: StreakTipo, prev: Date, next: Date): boolean {
  return sameCivil(
    periodStartCivil(tipo, civilOf(prev)),
    periodStartCivil(tipo, civilOf(next)),
  );
}

/**
 * Returns true if `next` is in the period immediately after the one of `prev`.
 * DAILY → next day; WEEKEND → next Friday; MONTHLY → next calendar month.
 */
export function isConsecutivePeriod(tipo: StreakTipo, prev: Date, next: Date): boolean {
  const after = nextPeriodStartCivil(tipo, periodStartCivil(tipo, civilOf(prev)));
  return sameCivil(after, periodStartCivil(tipo, civilOf(next)));
}

export interface StreakView {
  sequenciaAtual: number;
  periodoAtualValido: boolean;
  /** Instante em que o estado muda sozinho; null quando nada muda (vencida ou sem histórico). */
  proximaMudancaEm: Date | null;
}

/**
 * Estado vigente da sequência em `now` (não grava nada):
 * período atual → aceso; período anterior → apagado à espera (número salvo);
 * mais antigo, ou sem registro → apagado e 0.
 */
export function computeStreakView(
  tipo: StreakTipo,
  sequenciaSalva: number,
  ultimoRegistroEm: Date | null,
  now: Date,
): StreakView {
  if (!ultimoRegistroEm || sequenciaSalva === 0) {
    return { sequenciaAtual: 0, periodoAtualValido: false, proximaMudancaEm: null };
  }
  if (isSamePeriod(tipo, ultimoRegistroEm, now)) {
    return {
      sequenciaAtual: sequenciaSalva,
      periodoAtualValido: true,
      proximaMudancaEm: getStartOfNextPeriod(tipo, now),
    };
  }
  if (isConsecutivePeriod(tipo, ultimoRegistroEm, now)) {
    return {
      sequenciaAtual: sequenciaSalva,
      periodoAtualValido: false,
      proximaMudancaEm: getStartOfNextPeriod(tipo, now),
    };
  }
  return { sequenciaAtual: 0, periodoAtualValido: false, proximaMudancaEm: null };
}

export interface StreakUpdateResult {
  sequenciaAtual: number;
  maiorSequencia: number;
  periodoAtualValido: boolean;
}

/**
 * Computes the new streak values after registering an activity at `now`.
 * Does NOT handle the isValidActivityDay check — caller must do it first.
 */
export function computeStreakUpdate(
  tipo: StreakTipo,
  sequenciaAtual: number,
  maiorSequencia: number,
  ultimoRegistroEm: Date | null,
  now: Date,
): StreakUpdateResult {
  if (!ultimoRegistroEm) {
    return {
      sequenciaAtual: 1,
      maiorSequencia: Math.max(maiorSequencia, 1),
      periodoAtualValido: true,
    };
  }

  if (isSamePeriod(tipo, ultimoRegistroEm, now)) {
    return { sequenciaAtual, maiorSequencia, periodoAtualValido: true };
  }

  if (isConsecutivePeriod(tipo, ultimoRegistroEm, now)) {
    const newSeq = sequenciaAtual + 1;
    return {
      sequenciaAtual: newSeq,
      maiorSequencia: Math.max(maiorSequencia, newSeq),
      periodoAtualValido: true,
    };
  }

  return { sequenciaAtual: 1, maiorSequencia, periodoAtualValido: true };
}
