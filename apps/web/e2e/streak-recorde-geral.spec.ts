import { test, expect, type Page } from '@playwright/test';

// Slide "maior sequência" da retrospectiva (issue #48): a legenda deixa claro que é o recorde geral
// do modo atual, em qualquer período. Respostas simuladas, só dados fictícios.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

type Tipo = 'daily' | 'weekend' | 'monthly';
const PERIODOS = ['este mês', '3 meses', 'este ano', 'todo tempo'];
const MODOS: Record<Tipo, string> = { daily: 'modo diário', weekend: 'modo fim de semana', monthly: 'modo mensal' };
const CELULAR = { width: 375, height: 812 };
const OUTRAS_TELAS = [
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
];

let page: Page;

test.beforeEach(async ({ browser }) => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  const contexto = await browser.newContext();
  page = await contexto.newPage();
  await page.addInitScript(() => sessionStorage.setItem('filmin:intro', '1'));
  await page.goto('/login');
  await expect(page.locator('[data-intro-overlay]')).toHaveCount(0);
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
});

test.afterEach(async () => {
  await page.context().close();
});

async function abrirSlide(
  tela: { width: number; height: number },
  periodo: string,
  tipo: Tipo,
  sequencia: number,
) {
  await page.setViewportSize(tela);
  await page.route('**/stats/retrospective*', (r) =>
    r.fulfill({
      json: {
        totalItems: 10, byTipo: { filme: 5, serie: 3, livro: 2 }, genres: { top: null, distribution: [] },
        ratings: { average: null }, highlights: { best: null, worst: null }, screenTime: 20,
        streak: sequencia, streakTipo: tipo,
      },
    }),
  );
  await page.goto('/retrospectiva');
  await page.getByRole('button', { name: periodo }).click();
  await page.getByRole('button', { name: 'ver retrospectiva' }).click();
  // toque na metade direita avança um slide; o da sequência é o sétimo
  for (let i = 0; i < 6; i += 1) {
    await page.mouse.click(tela.width * 0.9, tela.height / 2);
    await page.waitForTimeout(150);
  }
  await expect(page.getByText('maior sequência')).toBeVisible();
  await page.waitForTimeout(1500); // contagem e entrada dos textos
}

async function conferir(tela: { width: number; height: number }, tipo: Tipo, sequencia: number) {
  const legenda = page.locator('[data-recorde-geral]');
  await expect(legenda).toBeVisible();
  await expect(legenda).toContainText('Recorde geral');
  await expect(legenda).toContainText(MODOS[tipo]);
  await expect(legenda).toContainText('desde que ele começou');
  await expect(legenda).toContainText('Não muda com o período escolhido');

  // o número exibido continua o mesmo
  await expect(page.locator('span.font-cormorant.text-orange-400')).toHaveText(String(sequencia));

  // sem corte, sem quebra feia e sem rolagem lateral
  await expect(legenda).toBeInViewport({ ratio: 1 });
  await expect(page.locator('svg[data-fogo="estatico"]')).toBeInViewport({ ratio: 1 });
  const caixa = (await legenda.boundingBox())!;
  expect(caixa.x).toBeGreaterThanOrEqual(0);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(tela.width);
  const linhas = await legenda.evaluate((el) => el.getClientRects()[0].height / parseFloat(getComputedStyle(el).lineHeight));
  expect(linhas).toBeLessThanOrEqual(4.1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const periodo of PERIODOS) {
  for (const tipo of Object.keys(MODOS) as Tipo[]) {
    test(`legenda em ${periodo}, ${MODOS[tipo]}, sequência 40, 375x812`, async () => {
      await abrirSlide(CELULAR, periodo, tipo, 40);
      await conferir(CELULAR, tipo, 40);
    });
  }
}

for (const sequencia of [1, 1000]) {
  for (const tipo of Object.keys(MODOS) as Tipo[]) {
    test(`legenda com sequência ${sequencia}, ${MODOS[tipo]}, 375x812`, async () => {
      await abrirSlide(CELULAR, 'todo tempo', tipo, sequencia);
      await conferir(CELULAR, tipo, sequencia);
    });
  }
}

for (const tela of OUTRAS_TELAS) {
  test(`legenda em ${tela.width}x${tela.height}`, async () => {
    await abrirSlide(tela, 'este ano', 'weekend', 1000);
    await conferir(tela, 'weekend', 1000);
  });
}
