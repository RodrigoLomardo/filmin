import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

// Troca de modo do foguinho (issue #47): a API zera tudo, inclusive o recorde.
describe('troca de modo do foguinho', () => {
  let ctx: Ctx;
  let ana: User;
  let groupId: string;
  const ULTIMO = new Date('2026-12-10T12:00:00.000Z');

  const troca = (tipo: string) => api(ctx, ana).patch('/streak/tipo', { tipo });
  const linha = () => ctx.db.getRepository('Streak').findOneByOrFail({ groupId });

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    groupId = await createGroup(ctx, 'solo', [ana]);
    await ctx.db.getRepository('Streak').save({
      groupId,
      tipo: 'daily',
      sequenciaAtual: 4,
      maiorSequencia: 9,
      ultimoRegistroEm: ULTIMO,
      periodoAtualValido: true,
    });
  });

  afterEach(async () => ctx?.close());

  it('outro modo zera sequência, recorde, último registro e validade', async () => {
    await troca('weekend').expect(200);

    expect(await linha()).toMatchObject({
      tipo: 'weekend',
      sequenciaAtual: 0,
      maiorSequencia: 0,
      ultimoRegistroEm: null,
      periodoAtualValido: false,
    });
  });

  it('o mesmo modo não altera nada', async () => {
    await troca('daily').expect(200);

    const salva = await linha();
    expect(salva).toMatchObject({ tipo: 'daily', sequenciaAtual: 4, maiorSequencia: 9, periodoAtualValido: true });
    expect(salva.ultimoRegistroEm?.toISOString()).toBe(ULTIMO.toISOString());
  });
});
