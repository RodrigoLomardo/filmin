import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

describe('perfis', () => {
  let ctx: Ctx;
  let me: User;
  let open: User;
  let closed: User;

  beforeEach(async () => {
    ctx = await startApp();
    me = await createUser(ctx, { firstName: 'Zeca' });
    open = await createUser(ctx, { firstName: 'Marina', lastName: 'Lote 100' });
    closed = await createUser(ctx, { firstName: 'Mario', lastName: '100% Silva', isPrivate: true });
  });

  afterEach(async () => ctx?.close());

  const search = async (q: string): Promise<string[]> => {
    const res = await api(ctx, me).get(`/profiles/search?q=${encodeURIComponent(q)}`).expect(200);
    return res.body.map((p: { id: string }) => p.id).sort();
  };

  it('caso P1', async () => {
    const res = await api(ctx, me).get('/profiles/search?q=Mari').expect(200);

    expect(res.body).toHaveLength(2);
    for (const item of res.body) expect(item).not.toHaveProperty('email');
    expect(res.text).not.toContain('@');
  });

  it('caso P2', async () => {
    expect(await search('@example.test')).toEqual([]);
    expect(await search(open.email.slice(0, 8))).toEqual([]);
  });

  it('caso P3', async () => {
    expect(await search('%%')).toEqual([]);
    expect(await search('0%')).toEqual([closed.id]);
  });

  it('caso P4', async () => {
    expect(await search('__')).toEqual([]);
  });

  it('caso V1', async () => {
    const unnamed = await createUser(ctx);
    for (const viewer of [open, unnamed]) {
      await api(ctx, viewer).get(`/profiles/${me.id}/public`).expect(200);
    }

    const res = await api(ctx, me).get('/profiles/me/viewers').expect(200);

    expect(res.body.count).toBe(2);
    for (const viewer of res.body.viewers) expect(viewer).not.toHaveProperty('email');
    expect(res.text).not.toContain('@');
  });

  it('caso P5', async () => {
    await createGroup(ctx, 'duo', [open, closed]);

    const res = await api(ctx, me).get(`/profiles/${open.id}/public`).expect(200);

    expect(res.body.id).toBe(open.id);
    expect(res.text).not.toContain('Mario');
    expect(res.text).not.toContain('Silva');
    expect(res.text).not.toContain(closed.id);
  });

  it('controle PC2', async () => {
    const partner = await createUser(ctx, { firstName: 'Bruno', lastName: 'Aberto' });
    await createGroup(ctx, 'duo', [open, partner]);

    const res = await api(ctx, me).get(`/profiles/${open.id}/public`).expect(200);

    expect(res.body.duoPartner).toEqual({ id: partner.id, firstName: 'Bruno', lastName: 'Aberto' });
  });

  it('controle PC1', async () => {
    expect(await search('Marin')).toEqual([open.id]);
    expect(await search('Silva')).toEqual([closed.id]);
  });
});
