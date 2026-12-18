import { StreakService } from './streak.service';
import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

// GET /streak devolve o estado vigente (fuso de São Paulo) sem gravar nada (issue #42).
// Só o relógio (Date) é simulado; o resto do Node segue real.
const SO_DATE = {
  doNotFake: [
    'nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime',
  ] as never[],
};

describe('leitura do foguinho', () => {
  let ctx: Ctx;
  let ana: User;
  let groupId: string;

  const agora = (iso: string) => jest.useFakeTimers({ ...SO_DATE, now: new Date(iso) });
  const salva = (dados: Record<string, unknown>) =>
    ctx.db.getRepository('Streak').save({ groupId, tipo: 'daily', periodoAtualValido: true, ...dados });
  const linha = () => ctx.db.getRepository('Streak').findOneByOrFail({ groupId });
  const le = async () => (await api(ctx, ana).get('/streak').expect(200)).body;

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    groupId = await createGroup(ctx, 'solo', [ana]);
  });

  afterEach(async () => {
    jest.useRealTimers();
    await ctx?.close();
  });

  it('sequência vencida (dois dias atrás) vale 0, apagada, e o recorde permanece', async () => {
    await salva({ sequenciaAtual: 2, maiorSequencia: 8, ultimoRegistroEm: new Date('2026-12-16T15:00:00Z') });
    agora('2026-12-18T15:00:00Z');

    expect(await le()).toMatchObject({
      sequenciaAtual: 0,
      periodoAtualValido: false,
      maiorSequencia: 8,
      proximaMudancaEm: null,
    });
  });

  it('registro no período anterior: número salvo, apagado e proximaMudancaEm à 0h de SP', async () => {
    await salva({ sequenciaAtual: 2, maiorSequencia: 8, ultimoRegistroEm: new Date('2026-12-17T15:00:00Z') });
    agora('2026-12-18T15:00:00Z');

    expect(await le()).toMatchObject({
      sequenciaAtual: 2,
      periodoAtualValido: false,
      proximaMudancaEm: '2026-12-19T03:00:00.000Z',
    });
  });

  it('registro no período atual: aceso com o número salvo', async () => {
    await salva({ sequenciaAtual: 2, maiorSequencia: 8, ultimoRegistroEm: new Date('2026-12-18T12:00:00Z') });
    agora('2026-12-18T15:00:00Z');

    expect(await le()).toMatchObject({
      sequenciaAtual: 2,
      periodoAtualValido: true,
      proximaMudancaEm: '2026-12-19T03:00:00.000Z',
    });
  });

  it('sem registro: 0, apagado e sem próxima mudança, sem criar linha', async () => {
    agora('2026-12-18T15:00:00Z');
    const antes = await ctx.db.getRepository('Streak').count();

    expect(await le()).toMatchObject({ sequenciaAtual: 0, periodoAtualValido: false, proximaMudancaEm: null });
    expect(await ctx.db.getRepository('Streak').count()).toBe(antes);
  });

  it('a leitura não altera a linha do banco', async () => {
    await salva({ sequenciaAtual: 2, maiorSequencia: 8, ultimoRegistroEm: new Date('2026-12-16T15:00:00Z') });
    const antes = await linha();
    agora('2026-12-18T15:00:00Z');

    await le();
    await le();

    const depois = await linha();
    expect(depois).toMatchObject({ sequenciaAtual: 2, maiorSequencia: 8, periodoAtualValido: true });
    expect(depois.atualizadoEm.toISOString()).toBe(antes.atualizadoEm.toISOString());
  });

  it('fim de semana: quinta ainda acesa; sexta 0h de SP apaga à espera', async () => {
    await salva({ tipo: 'weekend', sequenciaAtual: 3, maiorSequencia: 3, ultimoRegistroEm: new Date('2026-12-19T15:00:00Z') });

    agora('2026-12-25T02:59:59Z');
    expect(await le()).toMatchObject({ sequenciaAtual: 3, periodoAtualValido: true });

    jest.setSystemTime(new Date('2026-12-25T03:00:00Z'));
    expect(await le()).toMatchObject({
      sequenciaAtual: 3,
      periodoAtualValido: false,
      proximaMudancaEm: '2027-01-01T03:00:00.000Z',
    });
  });

  it('mensal: 31/12 às 23h30 de SP ainda é dezembro (acesa); 1º/01 às 0h espera', async () => {
    await salva({ tipo: 'monthly', sequenciaAtual: 4, maiorSequencia: 4, ultimoRegistroEm: new Date('2026-12-10T15:00:00Z') });

    agora('2027-01-01T02:30:00Z');
    expect(await le()).toMatchObject({ sequenciaAtual: 4, periodoAtualValido: true, proximaMudancaEm: '2027-01-01T03:00:00.000Z' });

    jest.setSystemTime(new Date('2027-01-01T03:00:00Z'));
    expect(await le()).toMatchObject({ sequenciaAtual: 4, periodoAtualValido: false, proximaMudancaEm: '2027-02-01T03:00:00.000Z' });
  });

  it('depois da próxima atividade a sequência volta a contar, com o recorde preservado', async () => {
    await salva({ sequenciaAtual: 2, maiorSequencia: 8, ultimoRegistroEm: new Date('2026-12-14T15:00:00Z') });
    agora('2026-12-18T15:00:00Z');

    await ctx.app.get(StreakService).registerActivity(groupId);

    expect(await le()).toMatchObject({ sequenciaAtual: 1, maiorSequencia: 8, periodoAtualValido: true });
  });
});
