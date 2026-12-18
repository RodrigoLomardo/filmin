import { getRepositoryToken } from '@nestjs/typeorm';
import { Streak } from './streak.entity';
import { StreakService } from './streak.service';
import { api, createGroup, createUser, Ctx, startApp, User } from '../../../test/support/app';

// A leitura calcula o estado sobre o mesmo recorte da linha lida (issue #57).
// Só o relógio (Date) é simulado; um portão no repositório pausa a consulta de forma
// determinística (sem sleep).
const SO_DATE = {
  doNotFake: [
    'nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime',
  ] as never[],
};

const MODOS = [
  {
    tipo: 'daily',
    antes: '2026-12-19T02:59:59.999Z',
    virada: '2026-12-19T03:00:00.000Z',
    anterior: '2026-12-18T15:00:00Z',
    proxima: '2026-12-20T03:00:00.000Z',
  },
  {
    tipo: 'weekend',
    antes: '2026-12-25T02:59:59.999Z',
    virada: '2026-12-25T03:00:00.000Z',
    anterior: '2026-12-19T15:00:00Z',
    proxima: '2027-01-01T03:00:00.000Z',
  },
  {
    tipo: 'monthly',
    antes: '2027-01-01T02:59:59.999Z',
    virada: '2027-01-01T03:00:00.000Z',
    anterior: '2026-12-10T15:00:00Z',
    proxima: '2027-02-01T03:00:00.000Z',
  },
] as const;

describe('leitura do foguinho na virada', () => {
  let ctx: Ctx;
  let ana: User;
  let groupId: string;

  const relogio = (iso: string) => jest.useFakeTimers({ ...SO_DATE, now: new Date(iso) });
  const salva = (dados: Record<string, unknown>) =>
    ctx.db.getRepository('Streak').save({ groupId, periodoAtualValido: true, ...dados });

  /** Pausa a consulta da leitura até `liberar()`; `chegou` resolve quando ela para no portão. */
  function portao() {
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
    return { liberar, parou };
  }

  beforeEach(async () => {
    ctx = await startApp();
    ana = await createUser(ctx, { firstName: 'Ana' });
    groupId = await createGroup(ctx, 'solo', [ana]);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    await ctx?.close();
  });

  for (const m of MODOS) {
    it(`${m.tipo}: atividade gravada durante a leitura, na virada, aparece na resposta`, async () => {
      await salva({ tipo: m.tipo, sequenciaAtual: 2, maiorSequencia: 5, ultimoRegistroEm: new Date(m.anterior) });
      relogio(m.antes);
      const { liberar, parou } = portao();

      const leitura = api(ctx, ana).get('/streak').then((r) => r); // dispara a leitura
      await parou; // a consulta está pausada, com o relógio ainda antes da virada

      jest.setSystemTime(new Date(m.virada));
      await ctx.app.get(StreakService).registerActivity(groupId);
      liberar();

      const res = await leitura;
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        sequenciaAtual: 3,
        periodoAtualValido: true,
        ultimoRegistroEm: m.virada,
        proximaMudancaEm: m.proxima,
      });
    });

    it(`${m.tipo}: controle sem atividade: acesa até o último milissegundo e à espera depois`, async () => {
      const hoje = new Date(new Date(m.virada).getTime() - 1);
      await salva({ tipo: m.tipo, sequenciaAtual: 2, maiorSequencia: 5, ultimoRegistroEm: hoje });
      relogio(m.antes);
      expect(
        (await api(ctx, ana).get('/streak').expect(200)).body,
      ).toMatchObject({ sequenciaAtual: 2, periodoAtualValido: true, proximaMudancaEm: m.virada });

      jest.setSystemTime(new Date(m.virada));
      expect(
        (await api(ctx, ana).get('/streak').expect(200)).body,
      ).toMatchObject({ sequenciaAtual: 2, periodoAtualValido: false });
    });
  }

  it('um instante `agora` anterior ao último registro nunca é usado', async () => {
    const ultimo = new Date('2026-12-19T03:00:00.000Z');
    await salva({ tipo: 'daily', sequenciaAtual: 3, maiorSequencia: 3, ultimoRegistroEm: ultimo });

    const vista = await ctx.app.get(StreakService).getVigente(groupId, new Date('2026-12-19T02:59:59.999Z'));

    expect(vista).toMatchObject({ sequenciaAtual: 3, periodoAtualValido: true });
  });

  it('a leitura continua sem gravar nem criar linha', async () => {
    relogio('2026-12-19T03:00:00.000Z');
    const antes = await ctx.db.getRepository('Streak').count();

    await api(ctx, ana).get('/streak').expect(200);

    expect(await ctx.db.getRepository('Streak').count()).toBe(antes);
  });
});
