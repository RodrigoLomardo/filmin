import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

// PATCH /streak/tipo devolve a mesma visão de GET /streak (issue #59).
const SO_DATE = {
  doNotFake: [
    'nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime',
  ] as never[],
};

describe('contrato de PATCH /streak/tipo', () => {
  let ctx: Ctx;
  let ana: User;
  let groupId: string;

  const troca = (tipo: string) => api(ctx, ana).patch('/streak/tipo').send({ tipo });
  const le = async () => (await api(ctx, ana).get('/streak').expect(200)).body;

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    groupId = await createGroup(ctx, 'solo', [ana]);
    jest.useFakeTimers({ ...SO_DATE, now: new Date('2026-12-18T15:00:00Z') });
    await ctx.db.getRepository('Streak').save({
      groupId, tipo: 'daily', sequenciaAtual: 4, maiorSequencia: 9,
      periodoAtualValido: true, ultimoRegistroEm: new Date('2026-12-18T12:00:00Z'),
    });
  });

  afterEach(async () => {
    jest.useRealTimers();
    await ctx?.close();
  });

  for (const destino of ['weekend', 'monthly']) {
    it(`trocar para ${destino}: corpo igual ao do GET e tudo zerado`, async () => {
      const res = await troca(destino).expect(200);

      expect(res.body).toEqual(await le());
      expect(res.body).toMatchObject({
        groupId, tipo: destino, sequenciaAtual: 0, maiorSequencia: 0,
        periodoAtualValido: false, ultimoRegistroEm: null, proximaMudancaEm: null,
      });
      expect(Object.keys(res.body).sort()).toEqual([
        'atualizadoEm', 'criadoEm', 'groupId', 'id', 'maiorSequencia', 'periodoAtualValido',
        'proximaMudancaEm', 'sequenciaAtual', 'tipo', 'ultimoRegistroEm',
      ]);
      expect(typeof res.body.atualizadoEm).toBe('string');
      expect(typeof res.body.criadoEm).toBe('string');
    });
  }

  it('trocar para daily a partir de outro modo também zera e devolve a visão do GET', async () => {
    await troca('weekend').expect(200);
    const res = await troca('daily').expect(200);

    expect(res.body).toEqual(await le());
    expect(res.body).toMatchObject({ tipo: 'daily', sequenciaAtual: 0, maiorSequencia: 0 });
  });

  it('pedir o modo já ativo devolve o estado vigente, sem zerar, igual ao GET', async () => {
    const res = await troca('daily').expect(200);

    expect(res.body).toEqual(await le());
    expect(res.body).toMatchObject({
      tipo: 'daily', sequenciaAtual: 4, maiorSequencia: 9,
      periodoAtualValido: true, proximaMudancaEm: '2026-12-19T03:00:00.000Z',
    });
  });
});
