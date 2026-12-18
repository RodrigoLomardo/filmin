import { Logger } from '@nestjs/common';
import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';
import { StreakService } from './streak.service';

// Gravação confiável do foguinho (issue #44): sem erro em acessos simultâneos,
// sem rejeição solta e salva antes de a API responder.
describe('gravação do foguinho', () => {
  let ctx: Ctx;
  let ana: User;
  let bruno: User;
  let soloId: string;
  let duoId: string;

  const streaks = () => ctx.db.getRepository('Streak');
  let generoId: string;
  const filme = (extra: object = {}) => ({ titulo: 'Filme fictício', tipo: 'filme', status: 'assistido', notaDele: 8, generosIds: [generoId], ...extra });
  const serie = () => ({ titulo: 'Série fictícia', tipo: 'serie', status: 'assistindo', generosIds: [generoId] });
  const lerSequencia = async (user: User) => (await api(ctx, user).get('/streak').expect(200)).body;
  const limpa = () => streaks().clear();

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    bruno = await createUser(ctx, { firstName: 'Bruno' });
    generoId = (await ctx.db.getRepository('Genero').save({ nome: 'Drama' })).id;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await ctx?.close();
  });

  describe('primeira criação da linha', () => {
    beforeEach(async () => {
      soloId = await createGroup(ctx, 'solo', [ana]);
    });

    it('chamadas simultâneas terminam sem erro e deixam exatamente uma linha', async () => {
      const servico = ctx.app.get(StreakService);
      const resultados = await Promise.allSettled(Array.from({ length: 12 }, () => servico.getOrCreate(soloId)));

      expect(resultados.every((r) => r.status === 'fulfilled')).toBe(true);
      expect(await streaks().countBy({ groupId: soloId })).toBe(1);
      const ids = new Set(resultados.map((r) => (r as PromiseFulfilledResult<{ id: string }>).value.id));
      expect(ids.size).toBe(1);
    });

    it('duas atividades simultâneas no mesmo período não somam duas vezes', async () => {
      const [a, b] = await Promise.all([
        api(ctx, ana).post('/watch-items', filme({ titulo: 'Um' })),
        api(ctx, ana).post('/watch-items', filme({ titulo: 'Dois' })),
      ]);
      expect([a.status, b.status]).toEqual([201, 201]);

      expect(await streaks().countBy({ groupId: soloId })).toBe(1);
      expect(await lerSequencia(ana)).toMatchObject({ sequenciaAtual: 1, maiorSequencia: 1, periodoAtualValido: true });
    });
  });

  describe('resposta só depois da gravação', () => {
    it('criar item: GET /streak já reflete a atividade', async () => {
      soloId = await createGroup(ctx, 'solo', [ana]);
      await api(ctx, ana).post('/watch-items', filme()).expect(201);
      expect(await lerSequencia(ana)).toMatchObject({ sequenciaAtual: 1, periodoAtualValido: true });
    });

    it('editar item: GET /streak já reflete a atividade', async () => {
      soloId = await createGroup(ctx, 'solo', [ana]);
      const { body } = await api(ctx, ana).post('/watch-items', filme()).expect(201);
      await limpa();

      await api(ctx, ana).patch(`/watch-items/${body.id}`, { notaDele: 9 }).expect(200);
      expect(await lerSequencia(ana)).toMatchObject({ sequenciaAtual: 1, periodoAtualValido: true });
    });

    it('avaliar item: GET /streak já reflete a atividade', async () => {
      duoId = await createGroup(ctx, 'duo', [ana, bruno], 'DUOS2345');
      const { body } = await api(ctx, ana).post('/watch-items', filme()).expect(201);
      await limpa();

      await api(ctx, bruno).patch(`/watch-items/${body.id}/rate`, { nota: 7 }).expect(200);
      expect(await lerSequencia(bruno)).toMatchObject({ sequenciaAtual: 1, periodoAtualValido: true });
    });

    it('criar e editar temporada: GET /streak já reflete a atividade', async () => {
      soloId = await createGroup(ctx, 'solo', [ana]);
      const { body: item } = await api(ctx, ana).post('/watch-items', serie()).expect(201);
      await limpa();

      const { body: temp } = await api(ctx, ana).post('/temporadas', { watchItemId: item.id, numero: 1, notaDele: 8 }).expect(201);
      expect(await lerSequencia(ana)).toMatchObject({ sequenciaAtual: 1, periodoAtualValido: true });

      await limpa();
      await api(ctx, ana).patch(`/temporadas/${temp.id}`, { notaDele: 9 }).expect(200);
      expect(await lerSequencia(ana)).toMatchObject({ sequenciaAtual: 1, periodoAtualValido: true });
    });
  });

  describe('falha ao registrar a sequência', () => {
    const rejeicoes: unknown[] = [];
    const aoRejeitar = (motivo: unknown) => rejeicoes.push(motivo);
    let aviso: jest.SpyInstance;

    beforeEach(() => {
      rejeicoes.length = 0;
      process.on('unhandledRejection', aoRejeitar);
      jest.spyOn(StreakService.prototype, 'registerActivity').mockRejectedValue(new Error('falha injetada'));
      aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
      process.off('unhandledRejection', aoRejeitar);
    });

    const solo = async () => {
      soloId = await createGroup(ctx, 'solo', [ana]);
    };

    it('criar item termina com sucesso', async () => {
      await solo();
      await api(ctx, ana).post('/watch-items', filme()).expect(201);
    });

    it('editar item termina com sucesso e grava a edição', async () => {
      await solo();
      const { body } = await api(ctx, ana).post('/watch-items', filme()).expect(201);
      const res = await api(ctx, ana).patch(`/watch-items/${body.id}`, { notaDele: 9 }).expect(200);
      expect(Number(res.body.notaDele)).toBe(9);
    });

    it('avaliar item termina com sucesso', async () => {
      duoId = await createGroup(ctx, 'duo', [ana, bruno], 'DUOS2345');
      const { body } = await api(ctx, ana).post('/watch-items', filme()).expect(201);
      await api(ctx, bruno).patch(`/watch-items/${body.id}/rate`, { nota: 7 }).expect(200);
    });

    it('criar temporada termina com sucesso', async () => {
      await solo();
      const { body } = await api(ctx, ana).post('/watch-items', serie()).expect(201);
      await api(ctx, ana).post('/temporadas', { watchItemId: body.id, numero: 1, notaDele: 8 }).expect(201);
    });

    it('editar temporada termina com sucesso e grava a edição', async () => {
      await solo();
      const { body: item } = await api(ctx, ana).post('/watch-items', serie()).expect(201);
      const { body: temp } = await api(ctx, ana).post('/temporadas', { watchItemId: item.id, numero: 1, notaDele: 8 }).expect(201);
      const res = await api(ctx, ana).patch(`/temporadas/${temp.id}`, { notaDele: 9 }).expect(200);
      expect(Number(res.body.notaDele)).toBe(9);
    });

    // depois de cada teste: sem rejeição solta e com log genérico
    afterEach(async () => {
      await new Promise((r) => setImmediate(r));
      expect(rejeicoes).toEqual([]);
      expect(aviso).toHaveBeenCalled();
      for (const [mensagem] of aviso.mock.calls) {
        expect(String(mensagem)).toContain('foguinho');
        expect(String(mensagem)).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/); // sem identificadores
        expect(String(mensagem)).not.toContain('example.test');
        expect(String(mensagem)).not.toContain('falha injetada');
      }
    });
  });
});
