import { Streak } from './streak.entity';
import { StreakService } from './streak.service';
import { createGroup, createUser, Ctx, startApp } from '../../../test/support/app';

// Gravação fora de ordem e troca de modo com atividade pendente (issue #58).
// Só o relógio (Date) é simulado. Portões controlados, sem depender de tempo:
// - `noUpdate`: pausa a atividade logo antes do UPDATE (já com a linha lida e o instante calculado);
// - `antesDeLer`: pausa a atividade antes de ler a linha.
const SO_DATE = {
  doNotFake: [
    'nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime',
  ] as never[],
};

type Modo = 'daily' | 'weekend' | 'monthly';

describe('gravação do foguinho fora de ordem', () => {
  let ctx: Ctx;
  let groupId: string;
  let svc: StreakService;

  const relogio = (iso: string) => jest.useFakeTimers({ ...SO_DATE, now: new Date(iso) });
  const salva = (dados: Record<string, unknown>) =>
    ctx.db.getRepository('Streak').save({ groupId, periodoAtualValido: true, ...dados });
  const linha = () => ctx.db.getRepository('Streak').findOneByOrFail({ groupId });
  // Espera curta só para dar a chance de uma operação bloqueada aparecer; o resultado
  // não depende dela (com bloqueio de linha, a operação concorrente só avança depois).
  const chance = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));

  function portao() {
    let liberar!: () => void;
    let chegou!: () => void;
    const aberto = new Promise<void>((r) => (liberar = r));
    const parou = new Promise<void>((r) => (chegou = r));
    return { liberar, parou, aberto, chegou };
  }

  function noUpdate() {
    const p = portao();
    let usado = false;
    ctx.db.subscribers.push({
      listenTo: () => Streak,
      async beforeUpdate() {
        if (usado) return;
        usado = true;
        p.chegou();
        await p.aberto;
      },
    } as never);
    return p;
  }

  function antesDeLer() {
    const p = portao();
    const original = svc.getOrCreate.bind(svc);
    jest.spyOn(svc, 'getOrCreate').mockImplementationOnce(async (id: string) => {
      p.chegou();
      await p.aberto;
      return original(id);
    });
    return p;
  }

  beforeEach(async () => {
    ctx = await startApp();
    const ana = await createUser(ctx, { firstName: 'Ana' });
    groupId = await createGroup(ctx, 'solo', [ana]);
    svc = ctx.app.get(StreakService);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    await ctx?.close();
  });

  const VIRADAS: { tipo: Modo; antes: string; depois: string; anterior: string }[] = [
    { tipo: 'daily', antes: '2026-12-19T02:59:59.999Z', depois: '2026-12-19T03:00:00.000Z', anterior: '2026-12-17T15:00:00Z' },
    // virada de ano no mensal: dezembro (atividade A) e janeiro (atividade B)
    { tipo: 'monthly', antes: '2027-01-01T02:59:59.999Z', depois: '2027-01-01T03:00:00.000Z', anterior: '2026-11-10T15:00:00Z' },
  ];

  for (const m of VIRADAS) {
    it(`${m.tipo}: atividade que começou antes da virada e termina por último não derruba a nova`, async () => {
      await salva({ tipo: m.tipo, sequenciaAtual: 5, maiorSequencia: 5, ultimoRegistroEm: new Date(m.anterior) });
      relogio(m.antes);
      const gate = noUpdate();

      const a = svc.registerActivity(groupId); // começa antes da virada
      await gate.parou;
      jest.setSystemTime(new Date(m.depois));
      const b = svc.registerActivity(groupId); // começa e termina depois da virada
      await Promise.race([b, chance()]);
      gate.liberar();
      await Promise.all([a, b]);

      const final = await linha();
      expect(final.sequenciaAtual).toBeGreaterThanOrEqual(6);
      expect(final.maiorSequencia).toBeGreaterThanOrEqual(6);
      expect(final.ultimoRegistroEm!.toISOString()).toBe(m.depois);
      expect(await svc.getVigente(groupId)).toMatchObject({ periodoAtualValido: true, sequenciaAtual: 7, maiorSequencia: 7 });
    });
  }

  it('weekend: começou na quinta 23:59:59.999 de SP e termina depois da sexta 0h: conta no período novo', async () => {
    await salva({ tipo: 'weekend', sequenciaAtual: 3, maiorSequencia: 3, ultimoRegistroEm: new Date('2026-12-19T15:00:00Z') });
    relogio('2026-12-25T02:59:59.999Z');
    const gate = antesDeLer();

    const a = svc.registerActivity(groupId); // quinta, antes de ler a linha
    await gate.parou;
    jest.setSystemTime(new Date('2026-12-25T03:00:00.000Z'));
    await svc.registerActivity(groupId); // sexta 0h, termina primeiro
    gate.liberar();
    await a;

    const final = await linha();
    expect(final).toMatchObject({ sequenciaAtual: 4, maiorSequencia: 4 });
    expect(final.ultimoRegistroEm!.toISOString()).toBe('2026-12-25T03:00:00.000Z');
    expect(await svc.getVigente(groupId)).toMatchObject({ sequenciaAtual: 4, periodoAtualValido: true });
  });

  it('weekend: atividade de segunda a quinta continua sem criar sequência', async () => {
    await salva({ tipo: 'weekend', sequenciaAtual: 0, maiorSequencia: 0, periodoAtualValido: false, ultimoRegistroEm: null });
    relogio('2026-12-25T02:59:59.999Z'); // quinta 23:59:59.999 em SP

    await svc.registerActivity(groupId);

    expect(await linha()).toMatchObject({ sequenciaAtual: 0, maiorSequencia: 0, ultimoRegistroEm: null });
  });

  describe('troca de modo com atividade pendente', () => {
    const MODOS: Modo[] = ['daily', 'weekend', 'monthly'];
    // sexta 25/12/2026 15h UTC: dia válido nos três modos; o registro anterior fica no período anterior
    const AGORA = '2026-12-25T15:00:00.000Z';
    const ANTERIOR: Record<Modo, string> = {
      daily: '2026-12-24T15:00:00Z',
      weekend: '2026-12-19T15:00:00Z',
      monthly: '2026-11-10T15:00:00Z',
    };
    const pares = MODOS.flatMap((de) => MODOS.filter((para) => para !== de).map((para) => [de, para] as const));

    for (const [de, para] of pares) {
      it(`${de} → ${para}, atividade termina antes da troca: a troca zera tudo e o modo antigo não volta`, async () => {
        await salva({ tipo: de, sequenciaAtual: 4, maiorSequencia: 7, ultimoRegistroEm: new Date(ANTERIOR[de]) });
        relogio(AGORA);
        const gate = noUpdate();

        const atividade = svc.registerActivity(groupId); // já leu a linha no modo antigo
        await gate.parou;
        const troca = svc.setTipo(groupId, para as never); // confirmada no meio
        await Promise.race([troca, chance()]);
        gate.liberar();
        await Promise.all([atividade, troca]);

        expect(await linha()).toMatchObject({
          tipo: para, sequenciaAtual: 0, maiorSequencia: 0, ultimoRegistroEm: null,
        });
      });

      it(`${de} → ${para}, atividade termina depois da troca: vale 1 no modo novo (recorde 1)`, async () => {
        await salva({ tipo: de, sequenciaAtual: 4, maiorSequencia: 7, ultimoRegistroEm: new Date(ANTERIOR[de]) });
        relogio(AGORA);
        const gate = antesDeLer();

        const atividade = svc.registerActivity(groupId); // iniciada no modo antigo
        await gate.parou;
        await svc.setTipo(groupId, para as never); // troca termina primeiro
        gate.liberar();
        await atividade;

        expect(await linha()).toMatchObject({ tipo: para, sequenciaAtual: 1, maiorSequencia: 1, periodoAtualValido: true });
      });
    }
  });

  it('o recorde e o último registro nunca diminuem por uma gravação atrasada', async () => {
    await salva({ tipo: 'daily', sequenciaAtual: 9, maiorSequencia: 9, ultimoRegistroEm: new Date('2026-12-19T10:00:00Z') });
    relogio('2026-12-19T09:00:00Z'); // relógio atrasado em relação ao último registro

    await svc.registerActivity(groupId);

    const final = await linha();
    expect(final.maiorSequencia).toBe(9);
    expect(final.ultimoRegistroEm!.getTime()).toBeGreaterThanOrEqual(new Date('2026-12-19T10:00:00Z').getTime());
  });
});
