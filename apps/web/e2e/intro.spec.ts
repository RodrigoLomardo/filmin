import { test, expect, type Page } from '@playwright/test';

// A intro expõe o estado em <html data-intro>: carregando, tocando, concluida ou pulada.
// Os testes leem o histórico desses estados, sem depender de esperas fixas.
// Só o caso logado usa a conta de teste fixa; nada é criado nem apagado.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const COMPLETA = ['carregando', 'tocando', 'concluida'];
const ARQUIVO = '**/assets/rive/filmin-intro.riv';
const MOTOR = '**/assets/rive/*.wasm';

const TELAS = [
  { width: 375, height: 812, lado: 375 },
  { width: 768, height: 1024, lado: 520 },
  { width: 1024, height: 768, lado: 480 },
  { width: 1280, height: 800, lado: 520 },
];

const overlay = (page: Page) => page.locator('[data-intro-overlay]');
const estado = (page: Page) => page.locator('html');
const conteudo = (page: Page) => page.locator('#conteudo-app');
/** Tag do elemento com foco (BODY quando nada no app recebeu o foco). */
const focado = (page: Page) => page.evaluate(() => document.activeElement?.tagName ?? 'BODY');
const CONTROLES = ['INPUT', 'BUTTON', 'A', 'SELECT', 'TEXTAREA'];
const historico = (page: Page) =>
  page.evaluate(() => (window as unknown as { estadosIntro: string[] }).estadosIntro);

async function observar(page: Page) {
  await page.addInitScript(() => {
    const estados: string[] = [];
    (window as unknown as { estadosIntro: string[] }).estadosIntro = estados;
    new MutationObserver(() => {
      const atual = document.documentElement.dataset.intro;
      if (atual && estados.at(-1) !== atual) estados.push(atual);
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-intro'] });
  });
}

/** Pedidos da animação (arquivo e motor) feitos pela página. */
function pedidosDaIntro(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (/\.(riv|wasm)(\?|$)/.test(r.url())) urls.push(r.url());
  });
  return urls;
}

async function esperarFim(page: Page) {
  await expect(overlay(page)).toHaveCount(0);
}

/** Entra com a conta de teste fixa, depois que a intro do login termina. */
async function entrar(page: Page) {
  if (!email || !password) {
    throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  }

  await page.goto('/login');
  await esperarFim(page);
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
}

test.beforeAll(async ({ browser }) => {
  // No servidor de desenvolvimento, a primeira compilação estoura o prazo de carga da intro.
  const page = await browser.newPage();
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.close();
});

test.beforeEach(async ({ page }) => {
  await observar(page);
});

test('intro: sessão nova toca uma vez, só com arquivos do próprio app', async ({ page, baseURL }) => {
  const pedidos = pedidosDaIntro(page);

  await page.goto('/login');
  await expect(estado(page)).toHaveAttribute('data-intro', 'concluida');
  await esperarFim(page);

  expect(await historico(page)).toEqual(COMPLETA);
  expect(pedidos.length).toBeGreaterThanOrEqual(2);
  for (const url of pedidos) expect(new URL(url).origin).toBe(new URL(baseURL!).origin);
});

test('intro: teclado não alcança o conteúdo enquanto a intro está na tela', async ({ page }) => {
  const campoEmail = page.locator('input[type=email]');
  await page.goto('/login');
  await expect(estado(page)).toHaveAttribute('data-intro', 'tocando');
  await expect(campoEmail).toBeAttached();

  for (let i = 0; i < 5; i += 1) {
    await page.keyboard.press('Tab');
    expect(CONTROLES).not.toContain(await focado(page));
  }
  await campoEmail.focus();
  await expect(campoEmail).not.toBeFocused();
  await expect(conteudo(page)).toHaveAttribute('inert', '');
  // tudo acima precisa ter acontecido com a intro ainda na tela
  await expect(estado(page)).toHaveAttribute('data-intro', 'tocando', { timeout: 1 });

  await expect(estado(page)).toHaveAttribute('data-intro', 'concluida');
  await expect(conteudo(page)).not.toHaveAttribute('inert');
  // em desenvolvimento há um botão do framework fora do app, que pode receber o primeiro Tab
  await expect
    .poll(async () => {
      await page.keyboard.press('Tab');
      return page.evaluate(() => !!document.activeElement?.closest('#conteudo-app'));
    })
    .toBe(true);
});

test('intro: aviso aberto por cima da página também fica bloqueado', async ({ page, context }) => {
  await entrar(page);

  // aba nova toca a intro de novo; o aviso é simulado, sem mexer em dados
  const aba = await context.newPage();
  await aba.route('**/notifications/stream*', (route) =>
    route.fulfill({
      contentType: 'text/event-stream',
      headers: { 'access-control-allow-origin': '*' },
      body: 'event: duo_dissolved\ndata: {"partnerName":"Pessoa de teste"}\n\n',
    }),
  );
  await aba.goto('/');

  const botao = aba.getByRole('button', { name: 'Entendido, ir para meu acervo' });
  await expect(botao).toBeAttached();
  expect(await botao.evaluate((el) => !!el.closest('#conteudo-app'))).toBe(true);
});

test('intro: o aviso de licença do motor é público', async ({ request }) => {
  const resposta = await request.get('/assets/rive/LICENSE.txt', { maxRedirects: 0 });

  expect(resposta.status()).toBe(200);
  const texto = await resposta.text();
  expect(texto).toContain('Copyright (c) 2020-2021 Rive');
  expect(texto).toContain('Copyright (c) 2021 Rive');
  expect(texto).toContain('Permission is hereby granted');
});

test('intro: recarregar não repete', async ({ page }) => {
  await page.goto('/login');
  await esperarFim(page);
  const pedidos = pedidosDaIntro(page);

  await page.reload();
  await esperarFim(page);
  await expect(page.getByText('Bem-vindo de volta')).toBeVisible();

  expect(await historico(page)).toEqual(['pulada']);
  expect(pedidos).toEqual([]);
  await expect(conteudo(page)).not.toHaveAttribute('inert');
});

test('intro: não aparece em outras rotas', async ({ page }) => {
  const pedidos = pedidosDaIntro(page);

  await page.goto('/onboarding');
  await page.waitForLoadState('networkidle');

  await esperarFim(page);
  expect(await historico(page)).toEqual([]);
  expect(pedidos).toEqual([]);
});

test('intro: movimento reduzido mostra o quadro final e sai', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await page.goto('/login');
  await expect(estado(page)).toHaveAttribute('data-intro', 'concluida');
  await esperarFim(page);

  expect(await historico(page)).toEqual(COMPLETA);
});

for (const [nome, rota] of [['arquivo', ARQUIVO], ['motor', MOTOR]]) {
  test(`intro: ${nome} bloqueado vai direto ao login`, async ({ page }) => {
    const externos: string[] = [];
    page.on('request', (r) => {
      if (/jsdelivr|unpkg/.test(r.url())) externos.push(r.url());
    });
    await page.route(rota, (route) => route.abort());

    await page.goto('/login');
    await expect(estado(page)).toHaveAttribute('data-intro', 'pulada');
    await esperarFim(page);
    await expect(conteudo(page)).not.toHaveAttribute('inert');
    await page.locator('input[type=email]').click();

    expect(await historico(page)).toEqual(['carregando', 'pulada']);
    expect(externos).toEqual([]);
  });
}

for (const { width, height, lado } of TELAS) {
  test(`intro: desenho centrado em ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });

    await page.goto('/login');
    await expect(estado(page)).toHaveAttribute('data-intro', 'tocando');
    const caixa = await overlay(page).locator('canvas').boundingBox();

    expect(caixa).not.toBeNull();
    expect(Math.round(caixa!.width)).toBe(lado);
    expect(Math.round(caixa!.height)).toBe(lado);
    expect(Math.round(caixa!.x)).toBe(Math.round((width - lado) / 2));
    expect(Math.round(caixa!.y)).toBe(Math.round((height - lado) / 2));
    await esperarFim(page);
  });
}

test('intro: logado em sessão nova toca uma vez na home', async ({ page, context }) => {
  await entrar(page);
  // o login não dispara a intro de novo
  expect(await historico(page)).not.toContain('pulada');

  // aba nova: mesma conta, sessão do navegador nova
  const aba = await context.newPage();
  await observar(aba);
  await aba.goto('/');
  await expect(estado(aba)).toHaveAttribute('data-intro', 'concluida');
  await esperarFim(aba);
  expect(await historico(aba)).toEqual(COMPLETA);

  await aba.reload();
  await expect(aba.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
  expect(await historico(aba)).toEqual(['pulada']);
});
