import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

const CODE = 'ABCD2345';

describe('grupos', () => {
  let ctx: Ctx;
  let owner: User;
  let guest: User;
  let duoId: string;

  beforeEach(async () => {
    ctx = await startApp();
    owner = await createUser(ctx, { firstName: 'Ana' });
    guest = await createUser(ctx, { firstName: 'Bruno' });
    duoId = await createGroup(ctx, 'duo', [owner], CODE);
  });

  afterEach(async () => ctx?.close());

  const join = (user: User, code: string) =>
    api(ctx, user).post(`/groups/join/${encodeURIComponent(code)}`);
  const members = () => ctx.db.getRepository('GroupMember').countBy({ groupId: duoId });

  it.each([
    ['G1', '%'],
    ['G2', '________'],
    ['G3', 'ABCD%'],
  ])('caso %s', async (_id, code) => {
    const res = await join(guest, code);

    expect([400, 404]).toContain(res.status);
    expect(await members()).toBe(1);
  });

  it('caso G4', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 30; i++) statuses.push((await join(guest, `ZZZZ99${10 + i}`)).status);

    expect(statuses).toContain(429);

    // bloqueada, a conta não entra nem com o código certo
    expect((await join(guest, CODE)).status).toBe(429);
    expect(await members()).toBe(1);

    // o bloqueio é por conta
    const other = await createUser(ctx, { firstName: 'Caio' });
    expect((await join(other, CODE)).status).toBe(200);
  });

  it('caso G5', async () => {
    const res = await join(guest, CODE).expect(200);

    for (const user of [owner, guest]) {
      expect(res.text).not.toContain(user.email);
      expect(res.text).not.toContain(user.token); // id do usuário no Auth
    }
    expect(res.text).not.toContain('@');
    expect(res.text).not.toMatch(/"(email|supabaseUserId)"/);
    for (const member of res.body.members ?? []) {
      for (const field of Object.keys(member.profile ?? {})) {
        expect(['id', 'firstName', 'lastName']).toContain(field);
      }
    }
    expect(await members()).toBe(2);
  });

  it('controle GC1', async () => {
    expect((await join(guest, CODE.toLowerCase())).status).toBe(200);
    expect(await members()).toBe(2);
  });

  it('controle GC2', async () => {
    expect((await join(guest, CODE.slice(0, 5))).status).toBeGreaterThanOrEqual(400);
    expect(await members()).toBe(1);
  });
});

describe('sair da dupla e a sequência', () => {
  let ctx: Ctx;
  let ana: User;
  let bruno: User;
  let duoId: string;
  let soloAna: string;
  let soloBruno: string;

  const streaks = () => ctx.db.getRepository('Streak');
  const seed = (groupId: string, maiorSequencia: number) =>
    streaks().save({ groupId, tipo: 'daily', sequenciaAtual: maiorSequencia, maiorSequencia, ultimoRegistroEm: new Date() });
  const leave = () => api(ctx, ana).post('/groups/leave-duo');

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    bruno = await createUser(ctx, { firstName: 'Bruno' });
    soloAna = await createGroup(ctx, 'solo', [ana]);
    soloBruno = await createGroup(ctx, 'solo', [bruno]);
    duoId = await createGroup(ctx, 'duo', [ana, bruno], 'DUOS2345');
    await seed(duoId, 7);
    await seed(soloAna, 3);
    await seed(soloBruno, 5);
  });

  afterEach(async () => ctx?.close());

  it('apaga a sequência da dupla e preserva as dos grupos solo', async () => {
    await leave().expect(200);

    expect(await streaks().countBy({ groupId: duoId })).toBe(0);
    expect(await ctx.db.getRepository('Group').countBy({ id: duoId })).toBe(0);
    expect((await streaks().findOneByOrFail({ groupId: soloAna })).maiorSequencia).toBe(3);
    expect((await streaks().findOneByOrFail({ groupId: soloBruno })).maiorSequencia).toBe(5);
  });

  it('quem ficou recebe a sequência do seu grupo solo na home', async () => {
    await leave().expect(200);

    const res = await api(ctx, bruno).get('/streak').expect(200);
    expect(res.body.maiorSequencia).toBe(5);
    expect(res.body.sequenciaAtual).toBe(5);
  });

  it('se a transação falhar, a sequência da dupla continua', async () => {
    // força falha no último passo (apagar o grupo)
    await ctx.db.query(`
      CREATE FUNCTION bloqueia_grupo() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'falha forçada'; END; $$ LANGUAGE plpgsql`);
    await ctx.db.query(
      `CREATE TRIGGER bloqueia BEFORE DELETE ON groups FOR EACH ROW EXECUTE FUNCTION bloqueia_grupo()`,
    );
    const erro = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await leave();
    erro.mockRestore();

    expect(res.status).toBe(500);
    expect((await streaks().findOneByOrFail({ groupId: duoId })).maiorSequencia).toBe(7);
    expect(await ctx.db.getRepository('Group').countBy({ id: duoId })).toBe(1);
  });
});
