import { getRepositoryToken } from '@nestjs/typeorm';
import { Streak } from '../streak/streak.entity';
import { StreakService } from '../streak/streak.service';
import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

// Perfil de outra pessoa mostra o mesmo número e aceso/apagado que a home (issue #43).
// Só o relógio (Date) é simulado.
const SO_DATE = {
  doNotFake: [
    'nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime',
  ] as never[],
};

describe('foguinho no perfil', () => {
  let ctx: Ctx;
  let observador: User;
  let dona: User;
  let groupId: string;

  const agora = (iso: string) => jest.useFakeTimers({ ...SO_DATE, now: new Date(iso) });
  const salva = (dados: Record<string, unknown>) =>
    ctx.db.getRepository('Streak').save({ groupId, periodoAtualValido: true, ...dados });
  const perfil = async () => (await api(ctx, observador).get(`/profiles/${dona.id}/public`).expect(200)).body;
  const home = async () => (await api(ctx, dona).get('/streak').expect(200)).body;

  beforeEach(async () => {
    ctx = await startApp();
    observador = await createUser(ctx, { firstName: 'Zeca' });
    dona = await createUser(ctx, { firstName: 'Marina' });
    groupId = await createGroup(ctx, 'solo', [dona]);
  });

  afterEach(async () => {
    jest.useRealTimers();
    await ctx?.close();
  });

  // "agora": quarta 2026-12-23 12:00 SP
  const AGORA = '2026-12-23T15:00:00Z';
  const MODOS = [
    { tipo: 'daily', atual: '2026-12-23T04:00:00Z', anterior: '2026-12-22T20:00:00Z', antigo: '2026-12-21T20:00:00Z' },
    { tipo: 'weekend', atual: '2026-12-19T15:00:00Z', anterior: '2026-12-12T15:00:00Z', antigo: '2026-12-05T15:00:00Z' },
    { tipo: 'monthly', atual: '2026-12-02T15:00:00Z', anterior: '2026-11-20T15:00:00Z', antigo: '2026-10-20T15:00:00Z' },
  ];

  describe.each(MODOS)('$tipo', (m) => {
    const cenarios = [
      { nome: 'aceso', ultimo: m.atual, numero: 6, aceso: true },
      { nome: 'à espera de atividade', ultimo: m.anterior, numero: 6, aceso: false },
      { nome: 'vencida', ultimo: m.antigo, numero: 0, aceso: false },
    ];

    it.each(cenarios)('$nome: perfil igual a GET /streak do mesmo grupo', async (c) => {
      await salva({ tipo: m.tipo, sequenciaAtual: 6, maiorSequencia: 9, ultimoRegistroEm: new Date(c.ultimo) });
      agora(AGORA);

      const p = await perfil();
      const h = await home();

      expect(p).toMatchObject({ streakSequencia: c.numero, streakAceso: c.aceso });
      expect(p.streakSequencia).toBe(h.sequenciaAtual);
      expect(p.streakAceso).toBe(h.periodoAtualValido);
    });
  });

  it('sem sequência salva: 0 e apagado', async () => {
    agora(AGORA);
    expect(await perfil()).toMatchObject({ streakSequencia: 0, streakAceso: false });
  });

  it('fronteira de São Paulo: perfil e GET /streak concordam antes e depois de 0h', async () => {
    await salva({ tipo: 'daily', sequenciaAtual: 4, maiorSequencia: 4, ultimoRegistroEm: new Date('2026-12-18T20:00:00Z') });

    agora('2026-12-19T02:59:59Z');
    expect(await perfil()).toMatchObject({ streakSequencia: 4, streakAceso: true });
    expect((await home()).periodoAtualValido).toBe(true);

    jest.setSystemTime(new Date('2026-12-19T03:00:00Z'));
    expect(await perfil()).toMatchObject({ streakSequencia: 4, streakAceso: false });
    expect((await home()).periodoAtualValido).toBe(false);
  });

  it('perfil privado continua sem expor dados a outras pessoas', async () => {
    const privada = await createUser(ctx, { firstName: 'Mario', lastName: 'Reservado', isPrivate: true });
    const grupoPrivado = await createGroup(ctx, 'solo', [privada]);
    await ctx.db.getRepository('Streak').save({
      groupId: grupoPrivado, tipo: 'daily', sequenciaAtual: 3, maiorSequencia: 3,
      ultimoRegistroEm: new Date(), periodoAtualValido: true,
    });

    const res = await api(ctx, observador).get(`/profiles/${privada.id}/public`).expect(403);

    expect(res.text).not.toContain('Mario');
    expect(res.text).not.toContain('streak');
  });

  it('dupla mista (um público, um privado, uma terceira pessoa): sequência do grupo aparece e a identidade privada não', async () => {
    const privada = await createUser(ctx, { firstName: 'Mario', lastName: 'Reservado', isPrivate: true });
    const duo = await createGroup(ctx, 'duo', [dona, privada], 'DUOS2345');
    await ctx.db.getRepository('Streak').save({
      groupId: duo, tipo: 'daily', sequenciaAtual: 8, maiorSequencia: 8,
      ultimoRegistroEm: new Date('2026-12-23T12:00:00Z'), periodoAtualValido: true,
    });
    agora(AGORA);

    const res = await api(ctx, observador).get(`/profiles/${dona.id}/public`).expect(200);

    expect(res.body).toMatchObject({ streakSequencia: 8, streakAceso: true, duoPartner: null });
    expect(res.text).not.toContain('Mario');
    expect(res.text).not.toContain('Reservado');
    expect(res.text).not.toContain(privada.id);
  });

  it('atividade gravada durante a leitura do perfil, na virada, aparece (mesma regra do GET /streak)', async () => {
    await salva({ tipo: 'daily', sequenciaAtual: 2, maiorSequencia: 5, ultimoRegistroEm: new Date('2026-12-18T15:00:00Z') });
    agora('2026-12-19T02:59:59.999Z');

    const repo = ctx.app.get(getRepositoryToken(Streak));
    const original = repo.findOne.bind(repo);
    let liberar!: () => void;
    let chegou!: () => void;
    const aberto = new Promise<void>((r) => (liberar = r));
    const parou = new Promise<void>((r) => (chegou = r));
    jest.spyOn(repo, 'findOne').mockImplementationOnce(async (opcoes) => {
      chegou();
      await aberto;
      return original(opcoes);
    });

    const leitura = api(ctx, observador).get(`/profiles/${dona.id}/public`).then((r) => r);
    await parou; // a consulta está pausada, com o relógio ainda antes da virada
    jest.setSystemTime(new Date('2026-12-19T03:00:00.000Z'));
    await ctx.app.get(StreakService).registerActivity(groupId);
    liberar();

    const res = await leitura;
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ streakSequencia: 3, streakAceso: true });
    jest.restoreAllMocks();
  });
});
