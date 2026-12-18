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

// Horário de verão antigo de São Paulo (issue #60): datas fixas, resultado em UTC escrito no teste.
describe('início do dia com horário de verão antigo', () => {
  it('4/11/2018: a 0h não existiu; o dia começa à 1h local (03:00 UTC), não às 23h do dia 3', () => {
    expect(iso(getStartOfPeriod(StreakTipo.DAILY, D('2018-11-04T12:00:00Z')))).toBe('2018-11-04T03:00:00.000Z');
    expect(iso(getStartOfNextPeriod(StreakTipo.DAILY, D('2018-11-03T12:00:00Z')))).toBe('2018-11-04T03:00:00.000Z');
  });

  it('4/11/2018: instantes antes e depois da 1h local pertencem ao mesmo período diário', () => {
    const primeiro = D('2018-11-04T03:00:00Z'); // 1h local, primeiro instante válido
    const tarde = D('2018-11-04T20:00:00Z');
    expect(isSamePeriod(StreakTipo.DAILY, primeiro, tarde)).toBe(true);
    expect(isSamePeriod(StreakTipo.DAILY, D('2018-11-04T02:59:59Z'), primeiro)).toBe(false); // 23h59 do dia 3
    expect(isConsecutivePeriod(StreakTipo.DAILY, D('2018-11-04T02:59:59Z'), primeiro)).toBe(true);
  });

  it('17/2/2019: a hora de 23h se repete; os dias 16 e 17 são consecutivos, sem lacuna nem repetição', () => {
    const dia16 = D('2019-02-16T12:00:00Z');
    const primeira23h = D('2019-02-17T01:30:00Z'); // 23h30 local, primeira vez
    const segunda23h = D('2019-02-17T02:30:00Z'); // 23h30 local, de novo
    const dia17 = D('2019-02-17T03:00:00Z'); // 0h do dia 17
    expect(iso(getStartOfNextPeriod(StreakTipo.DAILY, dia16))).toBe('2019-02-17T03:00:00.000Z');
    expect(isSamePeriod(StreakTipo.DAILY, dia16, primeira23h)).toBe(true);
    expect(isSamePeriod(StreakTipo.DAILY, dia16, segunda23h)).toBe(true);
    expect(isSamePeriod(StreakTipo.DAILY, primeira23h, segunda23h)).toBe(true);
    expect(isConsecutivePeriod(StreakTipo.DAILY, segunda23h, dia17)).toBe(true);
    expect(isConsecutivePeriod(StreakTipo.DAILY, primeira23h, dia17)).toBe(true);
  });

  it('dias comuns de 2026 e 2027 seguem em 0h = 03:00 UTC', () => {
    expect(iso(getStartOfPeriod(StreakTipo.DAILY, D('2026-12-18T15:00:00Z')))).toBe('2026-12-18T03:00:00.000Z');
    expect(iso(getStartOfPeriod(StreakTipo.DAILY, D('2027-03-10T15:00:00Z')))).toBe('2027-03-10T03:00:00.000Z');
    expect(iso(getStartOfPeriod(StreakTipo.MONTHLY, D('2027-06-20T15:00:00Z')))).toBe('2027-06-01T03:00:00.000Z');
  });
});
