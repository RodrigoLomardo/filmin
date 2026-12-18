import { StreakTipo } from '../../common/enums/streak-tipo.enum';
import {
  computeStreakUpdate,
  computeStreakView,
  getStartOfNextPeriod,
  getStartOfPeriod,
  isConsecutivePeriod,
  isSamePeriod,
  isValidActivityDay,
} from './streak.utils';

// Calendário do foguinho no fuso de São Paulo (issue #42). Sem banco.
// Rodar também com TZ=Asia/Tokyo: o resultado não pode mudar.
const D = (iso: string) => new Date(iso);
const iso = (d: Date | null) => d?.toISOString() ?? null;

describe('fronteiras de São Paulo', () => {
  it('diário: 23h59min59s de SP ainda é o dia anterior e 0h já é o novo', () => {
    const antes = D('2026-12-19T02:59:59Z');
    const depois = D('2026-12-19T03:00:00Z');
    expect(iso(getStartOfPeriod(StreakTipo.DAILY, antes))).toBe('2026-12-18T03:00:00.000Z');
    expect(iso(getStartOfPeriod(StreakTipo.DAILY, depois))).toBe('2026-12-19T03:00:00.000Z');
    expect(isConsecutivePeriod(StreakTipo.DAILY, antes, depois)).toBe(true);
  });

  it('diário: atividade às 22h30 de SP (01h30 UTC do dia seguinte) conta no dia de SP', () => {
    expect(isSamePeriod(StreakTipo.DAILY, D('2026-12-18T15:00:00Z'), D('2026-12-19T01:30:00Z'))).toBe(true);
  });

  it('fim de semana: domingo 22h de SP (já segunda em UTC) conta no fim de semana', () => {
    const domingo = D('2026-12-21T01:00:00Z');
    expect(isValidActivityDay(StreakTipo.WEEKEND, domingo)).toBe(true);
    expect(iso(getStartOfPeriod(StreakTipo.WEEKEND, domingo))).toBe('2026-12-18T03:00:00.000Z');
  });

  it('fim de semana: sexta 0h de SP começa o período; quinta 23h59 ainda é do anterior', () => {
    expect(isValidActivityDay(StreakTipo.WEEKEND, D('2026-12-18T02:59:59Z'))).toBe(false); // quinta
    expect(isValidActivityDay(StreakTipo.WEEKEND, D('2026-12-18T03:00:00Z'))).toBe(true); // sexta
    expect(isValidActivityDay(StreakTipo.WEEKEND, D('2026-12-21T03:00:00Z'))).toBe(false); // segunda 0h
    expect(iso(getStartOfNextPeriod(StreakTipo.WEEKEND, D('2026-12-21T12:00:00Z')))).toBe('2026-12-25T03:00:00.000Z');
  });

  it('mensal: 31/12 às 23h30 de SP é dezembro; 1º/01 às 0h já é janeiro', () => {
    const antes = D('2027-01-01T02:59:59Z');
    const depois = D('2027-01-01T03:00:00Z');
    expect(iso(getStartOfPeriod(StreakTipo.MONTHLY, antes))).toBe('2026-12-01T03:00:00.000Z');
    expect(iso(getStartOfPeriod(StreakTipo.MONTHLY, depois))).toBe('2027-01-01T03:00:00.000Z');
    expect(isConsecutivePeriod(StreakTipo.MONTHLY, antes, depois)).toBe(true);
  });

  it('virada de ano e de mês consecutivos no mensal', () => {
    expect(iso(getStartOfNextPeriod(StreakTipo.MONTHLY, D('2026-12-15T12:00:00Z')))).toBe('2027-01-01T03:00:00.000Z');
    expect(iso(getStartOfNextPeriod(StreakTipo.MONTHLY, D('2027-01-31T12:00:00Z')))).toBe('2027-02-01T03:00:00.000Z');
  });
});

describe('estado vigente por modo', () => {
  // "agora": quarta 2026-12-23 12:00 SP (15:00Z)
  const AGORA = D('2026-12-23T15:00:00Z');
  const casos: Array<{
    tipo: StreakTipo;
    atual: string;
    anterior: string;
    antigo: string;
    proxima: string;
    proximaEspera: string;
  }> = [
    {
      tipo: StreakTipo.DAILY,
      atual: '2026-12-23T04:00:00Z',
      anterior: '2026-12-22T20:00:00Z',
      antigo: '2026-12-21T20:00:00Z',
      proxima: '2026-12-24T03:00:00.000Z',
      proximaEspera: '2026-12-24T03:00:00.000Z',
    },
    {
      tipo: StreakTipo.WEEKEND,
      atual: '2026-12-19T15:00:00Z', // sábado do fim de semana corrente (período de sexta 18/12)
      anterior: '2026-12-12T15:00:00Z', // sábado anterior
      antigo: '2026-12-05T15:00:00Z', // dois fins de semana atrás
      proxima: '2026-12-25T03:00:00.000Z',
      proximaEspera: '2026-12-25T03:00:00.000Z',
    },
    {
      tipo: StreakTipo.MONTHLY,
      atual: '2026-12-02T15:00:00Z',
      anterior: '2026-11-20T15:00:00Z',
      antigo: '2026-10-20T15:00:00Z',
      proxima: '2027-01-01T03:00:00.000Z',
      proximaEspera: '2027-01-01T03:00:00.000Z',
    },
  ];

  describe.each(casos)('$tipo', (c) => {
    it('registro no período atual: aceso, número salvo e próxima mudança no início do próximo período', () => {
      const v = computeStreakView(c.tipo, 5, D(c.atual), AGORA);
      expect(v).toMatchObject({ sequenciaAtual: 5, periodoAtualValido: true });
      expect(iso(v.proximaMudancaEm)).toBe(c.proxima);
    });

    it('registro no período anterior: apagado à espera, número salvo', () => {
      const v = computeStreakView(c.tipo, 5, D(c.anterior), AGORA);
      expect(v).toMatchObject({ sequenciaAtual: 5, periodoAtualValido: false });
      expect(iso(v.proximaMudancaEm)).toBe(c.proximaEspera);
    });

    it('registro dois períodos atrás ou mais: vale 0 e nada muda sozinho', () => {
      const v = computeStreakView(c.tipo, 5, D(c.antigo), AGORA);
      expect(v).toEqual({ sequenciaAtual: 0, periodoAtualValido: false, proximaMudancaEm: null });
    });

    it('sem registro: 0 e sem próxima mudança', () => {
      const v = computeStreakView(c.tipo, 0, null, AGORA);
      expect(v).toEqual({ sequenciaAtual: 0, periodoAtualValido: false, proximaMudancaEm: null });
    });

    it('depois da vencida, a próxima atividade volta a 1 e preserva o recorde', () => {
      const u = computeStreakUpdate(c.tipo, 5, 9, D(c.antigo), AGORA);
      expect(u).toEqual({ sequenciaAtual: 1, maiorSequencia: 9, periodoAtualValido: true });
    });

    it('depois da espera, a próxima atividade soma 1', () => {
      const u = computeStreakUpdate(c.tipo, 5, 5, D(c.anterior), AGORA);
      expect(u).toMatchObject({ sequenciaAtual: 6, maiorSequencia: 6 });
    });
  });

  it('fim de semana: segunda a quinta depois de um fim de semana cumprido continua aceso', () => {
    const sabado = D('2026-12-19T15:00:00Z');
    for (const dia of ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24']) {
      const v = computeStreakView(StreakTipo.WEEKEND, 3, sabado, D(`${dia}T15:00:00Z`));
      expect(v.periodoAtualValido).toBe(true);
    }
    // quinta 23h59 de SP ainda aceso; sexta 0h passa a esperar
    expect(computeStreakView(StreakTipo.WEEKEND, 3, sabado, D('2026-12-25T02:59:59Z')).periodoAtualValido).toBe(true);
    const espera = computeStreakView(StreakTipo.WEEKEND, 3, sabado, D('2026-12-25T03:00:00Z'));
    expect(espera).toMatchObject({ sequenciaAtual: 3, periodoAtualValido: false });
    expect(iso(espera.proximaMudancaEm)).toBe('2027-01-01T03:00:00.000Z');
  });

  it('diário: na virada de SP o aceso passa a apagado, e dois dias depois vale 0', () => {
    const ultimo = D('2026-12-18T20:00:00Z');
    expect(computeStreakView(StreakTipo.DAILY, 2, ultimo, D('2026-12-19T02:59:59Z')).periodoAtualValido).toBe(true);
    expect(computeStreakView(StreakTipo.DAILY, 2, ultimo, D('2026-12-19T03:00:00Z'))).toMatchObject({
      sequenciaAtual: 2,
      periodoAtualValido: false,
    });
    expect(computeStreakView(StreakTipo.DAILY, 2, ultimo, D('2026-12-20T03:00:00Z')).sequenciaAtual).toBe(0);
  });
});
