import { test, expect, type Browser, type Page } from '@playwright/test';
import { FIRE_TIERS } from '../src/components/streak/fire-tiers';

// Foguinho atualiza sozinho na virada (issue #45). A tela não calcula calendário:
// só relê no instante `proximaMudancaEm` da API. Relógio controlado com page.clock;
// respostas simuladas, só dados fictícios.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const COR_APAGADA = FIRE_TIERS[0].theme.outer;
const MIN = 60_000;
const DIA = 24 * 60 * MIN;

type Tipo = 'daily' | 'weekend' | 'monthly';
// meia-noite de São Paulo (03h UTC) de cada modo
const MODOS: { tipo: Tipo; virada: string }[] = [
  { tipo: 'daily', virada: '2026-12-19T03:00:00Z' },
  { tipo: 'weekend', virada: '2026-12-25T03:00:00Z' },
  { tipo: 'monthly', virada: '2027-01-01T03:00:00Z' },
];
const FUSOS = ['UTC', 'Asia/Tokyo'];

let page: Page;
let leituras: number;

async function abrir(browser: Browser, timezoneId: string) {
  const contexto = await browser.newContext({ timezoneId, viewport: { width: 375, height: 812 } });
  page = await contexto.newPage();
  await page.addInitScript(() => sessionStorage.setItem('filmin:intro', '1'));
  await page.goto('/login');
  await expect(page.locator('[data-intro-overlay]')).toHaveCount(0);
  await page.locator('input[type=email]').fill(email!);
  await page.locator('input[type=password]').fill(password!);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
}

function resposta(tipo: Tipo, numero: number, aceso: boolean, proxima: string | null) {
  return {
    id: 's1', groupId: 'g1', tipo, sequenciaAtual: numero, maiorSequencia: 20,
    ultimoRegistroEm: numero ? '2026-12-18T12:00:00.000Z' : null,
    periodoAtualValido: aceso, proximaMudancaEm: proxima, criadoEm: null, atualizadoEm: null,
  };
}

let virou = false;
let base = 0;

/** Responde `antes` até o teste chamar `virar()`; depois responde `depois`. */
async function simular(antes: object, depois: object) {
  leituras = 0;
  virou = false;
  await page.route('**/streak', (r) => {
    leituras += 1;
    return r.fulfill({ json: virou ? depois : antes });
  });
}

/** Libera a resposta `depois`. */
const virar = () => {
  virou = true;
};
/** Depois da carga inicial: a partir daqui contamos só as leituras novas. */
const marcar = () => {
  base = leituras;
};

const cor = () => page.getByRole('button', { name: 'Ver streak' }).locator('svg[data-fogo=estatico]').getAttribute('data-cor');
const numero = () => page.getByRole('button', { name: 'Ver streak' });

test.beforeEach(() => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
});

test.afterEach(async () => {
  await page.context().close();
});

for (const fuso of FUSOS) {
  for (const m of MODOS) {
    test(`${m.tipo}: apaga no instante da virada, em qualquer fuso do aparelho (${fuso})`, async ({ browser }) => {
      await abrir(browser, fuso);
      const virada = new Date(m.virada).getTime();
      await simular(resposta(m.tipo, 7, true, m.virada), resposta(m.tipo, 7, false, '2099-01-01T03:00:00Z'));
      await page.clock.install({ time: virada - 5 * MIN });
      await page.goto('/');

      await expect(numero()).toContainText('7');
      expect(await cor()).not.toBe(COR_APAGADA);
      marcar();

      await page.clock.fastForward(5 * MIN - 2_000); // 2 s antes: ainda aceso, sem releitura
      expect(await cor()).not.toBe(COR_APAGADA);
      expect(leituras - base).toBe(0);

      virar();
      await page.clock.fastForward(3_000); // passou da virada
      await expect.poll(() => cor()).toBe(COR_APAGADA);
      await expect.poll(() => leituras - base).toBe(1);
      await expect(numero()).toContainText('7');
    });
  }
}

test('vencida depois da espera: o número zera na virada', async ({ browser }) => {
  await abrir(browser, 'UTC');
  const virada = new Date('2026-12-19T03:00:00Z').getTime();
  await simular(resposta('daily', 3, false, '2026-12-19T03:00:00Z'), resposta('daily', 0, false, null));
  await page.clock.install({ time: virada - MIN });
  await page.goto('/');
  await expect(numero()).toContainText('3');
  marcar();
  virar();
  await page.clock.fastForward(MIN + 1_000);
  await expect(numero()).toContainText('0');
});

test('proximaMudancaEm nulo: nada é agendado nem relido', async ({ browser }) => {
  await abrir(browser, 'UTC');
  await simular(resposta('daily', 0, false, null), resposta('daily', 0, false, null));
  await page.clock.install({ time: new Date('2026-12-18T15:00:00Z').getTime() });
  await page.goto('/');
  await expect(numero()).toContainText('0');
  marcar();

  await page.clock.fastForward(60 * DIA);
  await page.waitForTimeout(500);
  expect(leituras - base).toBe(0);
});

test('mensal: período maior que o limite do setTimeout agenda em etapas, sem leitura antecipada', async ({ browser }) => {
  await abrir(browser, 'Asia/Tokyo');
  const inicio = new Date('2026-12-01T15:00:00Z').getTime();
  const virada = inicio + 40 * DIA; // passa de 24,8 dias
  await simular(resposta('monthly', 4, true, new Date(virada).toISOString()), resposta('monthly', 4, false, null));
  await page.clock.install({ time: inicio });
  await page.goto('/');
  await expect(numero()).toContainText('4');
  marcar();

  await page.clock.fastForward(30 * DIA); // passou do limite de uma etapa
  expect(leituras - base).toBe(0);
  expect(await cor()).not.toBe(COR_APAGADA);

  await page.clock.fastForward(10 * DIA - MIN); // 1 min antes
  expect(leituras - base).toBe(0);
  expect(await cor()).not.toBe(COR_APAGADA);

  virar();
  await page.clock.fastForward(2 * MIN);
  await expect.poll(() => cor()).toBe(COR_APAGADA);
  await expect.poll(() => leituras - base).toBe(1);
});

test('volta à aba depois do instante de mudança: mostra o estado correto, com uma só leitura', async ({ browser }) => {
  await abrir(browser, 'UTC');
  const virada = new Date('2026-12-19T03:00:00Z').getTime();
  await simular(resposta('daily', 7, true, '2026-12-19T03:00:00Z'), resposta('daily', 7, false, '2026-12-20T03:00:00Z'));
  await page.clock.install({ time: virada - 10 * MIN });
  await page.goto('/');
  expect(await cor()).not.toBe(COR_APAGADA);
  marcar();

  // o aparelho dormiu: o relógio andou sem disparar os temporizadores
  virar();
  await page.clock.setSystemTime(virada + 5 * MIN);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  await expect.poll(() => cor()).toBe(COR_APAGADA);
  await expect.poll(() => leituras - base).toBe(1);
  await page.waitForTimeout(500);
  expect(leituras - base).toBe(1);
});

const ITEM = {
  id: 'w1', titulo: 'Filme de teste', anoLancamento: 2020, tipo: 'filme', status: 'assistido',
  notaDele: 8, notaDela: null, notaGeral: null, rewatchCount: 0, posterUrl: null,
  ratingStatus: 'awaiting_partner', firstRatingField: 'dele', createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z', generos: [], temporadas: [],
};

/** Avaliar pela notificação de pendência; `responder` decide o que a API devolve. */
async function avaliar(responder: (r: import('@playwright/test').Route) => Promise<void>) {
  let avaliacoes = 0;
  await page.route('**/watch-items/pending', (r) => r.fulfill({ json: [ITEM] }));
  await page.route('**/watch-items/w1/rate', (r) => {
    avaliacoes += 1;
    return responder(r);
  });
  await simular(resposta('daily', 0, false, null), resposta('daily', 1, true, '2099-01-01T03:00:00Z'));
  await page.goto('/');
  await expect(numero()).toContainText('0');
  marcar();
  await page.getByPlaceholder('ex: 8.5').fill('7.5');
  await page.getByRole('button', { name: 'Avaliar agora' }).click();
  await expect.poll(() => avaliacoes).toBe(1);
}

test('atividade válida (avaliar um item): o foguinho é relido logo depois, uma única vez', async ({ browser }) => {
  await abrir(browser, 'UTC');
  await avaliar((r) => {
    virar(); // a API passa a devolver o foguinho aceso
    return r.fulfill({ json: { ...ITEM, ratingStatus: 'complete' } });
  });
  await expect(numero()).toContainText('1');
  expect(await cor()).not.toBe(COR_APAGADA);
  expect(leituras - base).toBe(1);
});

test('erro da API ao avaliar: o foguinho não é relido', async ({ browser }) => {
  await abrir(browser, 'UTC');
  await avaliar((r) => r.fulfill({ status: 500, json: { statusCode: 500, message: 'erro' } }));
  await page.waitForTimeout(800);
  expect(leituras - base).toBe(0);
  await expect(numero()).toContainText('0');
});

test('criar item (a tela volta para a home): o foguinho é relido uma vez', async ({ browser }) => {
  await abrir(browser, 'UTC');
  await page.route('**/generos', (r) => r.fulfill({ json: [{ id: 'ge1', nome: 'Drama' }] }));
  await page.route('**/tmdb/**', (r) => r.fulfill({ json: [] }));
  await page.route('**/watch-items', (r) =>
    r.request().method() === 'POST' ? r.fulfill({ status: 201, json: { ...ITEM, status: 'quero_assistir' } }) : r.fallback(),
  );
  await simular(resposta('daily', 0, false, null), resposta('daily', 1, true, '2099-01-01T03:00:00Z'));
  await page.goto('/');
  await expect(numero()).toContainText('0');
  marcar();

  // navegação dentro do app: o cache da sequência continua valendo (dentro de 30 s)
  const novo = page.locator('a[href="/cadastro"]:visible');
  if (!(await novo.count())) await page.getByRole('button', { name: 'Abrir menu' }).click(); // celular: botão do menu
  await novo.first().click();
  await page.locator('form#watch-item-form input[required]').first().fill('Filme de teste');
  await page.getByRole('button', { name: 'Selecionar gêneros' }).click();
  await page.getByRole('button', { name: 'Drama' }).click();
  virar();
  await page.getByRole('button', { name: 'Salvar no acervo' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(numero()).toContainText('1');
  await page.waitForTimeout(500);
  expect(leituras - base).toBe(1);
});

test('proximaMudancaEm no passado: uma releitura extra, sem laço, mesmo com a API devolvendo o mesmo valor', async ({ browser }) => {
  await abrir(browser, 'UTC');
  const passado = '2026-12-19T03:00:00Z';
  const igual = resposta('daily', 5, false, passado);
  await simular(igual, igual);
  await page.clock.install({ time: new Date(passado).getTime() + 60 * MIN });
  await page.goto('/');
  await expect(numero()).toContainText('5');
  await expect.poll(() => leituras).toBeGreaterThanOrEqual(2);
  // o servidor de desenvolvimento (usado no CI) pode recarregar a página uma vez logo depois da abertura:
  // cada carga faz 1 leitura inicial + 1 releitura para o valor, então o total fica entre 2 e 4
  await page.waitForTimeout(1500);
  const lidas = leituras;
  expect(lidas).toBeGreaterThanOrEqual(2);
  expect(lidas).toBeLessThanOrEqual(4);

  await page.clock.fastForward(2 * DIA);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(800);
  expect(leituras).toBe(lidas); // sem leitura a mais: nenhum laço
});

test('modal do foguinho aberto na virada: o modal também passa para apagado', async ({ browser }) => {
  await abrir(browser, 'UTC');
  const virada = new Date('2026-12-19T03:00:00Z').getTime();
  await simular(resposta('daily', 7, true, '2026-12-19T03:00:00Z'), resposta('daily', 7, false, '2099-01-01T03:00:00Z'));
  await page.clock.install({ time: virada - 5 * MIN });
  await page.goto('/');
  await numero().click();
  const cores = () => page.locator('svg[data-fogo=estatico]').evaluateAll((els) => els.map((e) => e.getAttribute('data-cor')));
  await expect.poll(async () => (await cores()).length).toBe(2); // cabeçalho + modal
  expect(await cores()).not.toContain(COR_APAGADA);

  virar();
  await page.clock.fastForward(5 * MIN + 1_000);
  await expect.poll(cores).toEqual([COR_APAGADA, COR_APAGADA]);
});
