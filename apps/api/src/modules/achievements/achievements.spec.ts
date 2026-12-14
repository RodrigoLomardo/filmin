import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

const HIDDEN = 'Perfil privado';

describe('conquistas', () => {
  let ctx: Ctx;
  let viewer: User;
  let open: User;
  let closed: User;

  beforeEach(async () => {
    ctx = await startApp();
    viewer = await createUser(ctx, { firstName: 'Zeca' });
    open = await createUser(ctx, { firstName: 'Marina' });
    closed = await createUser(ctx, { firstName: 'Segredo', lastName: 'Reservado', isPrivate: true });
  });

  afterEach(async () => ctx?.close());

  /** Cria um grupo com uma conquista e um filme assistido (entra no ranking). */
  async function ranked(tipo: 'solo' | 'duo', members: User[], slug = 'cinefilo_nivel_1') {
    const { WatchItemTipo } = require('../../common/enums/watch-item-tipo.enum');
    const { WatchItemStatus } = require('../../common/enums/watch-item-status.enum');
    const groupId = await createGroup(ctx, tipo, members);
    await ctx.db.getRepository('Achievement').save({ groupId, slug });
    await ctx.db.getRepository('WatchItem').save({
      groupId,
      titulo: 'Filme',
      tipo: WatchItemTipo.FILME,
      status: WatchItemStatus.ASSISTIDO,
    });
  }

  const ranking = (user?: User) => api(ctx, user).get('/achievements/leaderboard/cinefilo');

  it('caso C1', async () => {
    await ranked('solo', [open]);

    await api(ctx).get(`/achievements/public/${open.id}`).expect(401);
  });

  it('caso C2', async () => {
    await ranked('solo', [open]);

    await ranking().expect(401);
  });

  it('caso C3', async () => {
    await ranked('solo', [closed]);

    const res = await api(ctx, viewer).get(`/achievements/public/${closed.id}`);

    expect([200, 403, 404]).toContain(res.status);
    if (res.status === 200) expect(res.body).toEqual([]);
  });

  it('caso C4', async () => {
    await ranked('duo', [open, closed]);

    const res = await api(ctx, viewer).get(`/achievements/public/${open.id}`);

    expect([200, 403, 404]).toContain(res.status);
    if (res.status === 200) expect(res.body).toEqual([]);
  });

  it('controle CC2', async () => {
    const partner = await createUser(ctx, { firstName: 'Bruno' });
    await ranked('duo', [open, partner]);

    const res = await api(ctx, viewer).get(`/achievements/public/${open.id}`).expect(200);

    expect(res.body.map((a: { slug: string }) => a.slug)).toEqual(['cinefilo_nivel_1']);
  });

  it('caso R1', async () => {
    await ranked('solo', [closed]);

    const res = await ranking(viewer).expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].displayName).toBe(HIDDEN);
    expect((res.body[0].profileIds ?? []).filter(Boolean)).toEqual([]);
    expect(res.text).not.toContain('Segredo');
    expect(res.text).not.toContain(closed.id);
  });

  it('caso R2', async () => {
    await ranked('duo', [open, closed]);

    const res = await ranking(viewer).expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].displayName.split(' & ').sort()).toEqual(['Marina', HIDDEN]);
    expect(res.text).not.toContain('Segredo');
    expect(res.text).not.toContain(closed.id);
  });

  it('caso R3', async () => {
    await ranked('duo', [open, closed]);

    const res = await ranking(viewer).expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].highestLevel).toBeNull();
  });

  it('caso R4', async () => {
    await ranked('solo', [closed]);

    const res = await ranking(viewer).expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].highestLevel).toBeNull();
  });

  it('controle CC3', async () => {
    const partner = await createUser(ctx, { firstName: 'Bruno' });
    await ranked('duo', [open, partner]);

    const res = await ranking(viewer).expect(200);

    expect(res.body[0].highestLevel).toBe(1);
  });

  it('controle CC1', async () => {
    await ranked('solo', [open]);

    const list = await api(ctx, viewer).get(`/achievements/public/${open.id}`).expect(200);
    expect(list.body.map((a: { slug: string }) => a.slug)).toEqual(['cinefilo_nivel_1']);

    const res = await ranking(viewer).expect(200);
    expect(res.body[0].displayName).toBe('Marina');
    expect(res.body[0].profileIds).toEqual([open.id]);
  });
});
