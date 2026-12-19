import { test, expect, type Page } from '@playwright/test';
import { FIRE_TIERS } from '../src/components/streak/fire-tiers';

// Foguinho no perfil de outra pessoa (issue #43): usa o número e o aceso/apagado da API.
// Respostas simuladas, só dados fictícios.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const COR_APAGADA = FIRE_TIERS[0].theme.outer;
const TELAS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
const ESTADOS = [
  { nome: 'aceso', numero: 7, aceso: true },
  { nome: 'à espera de atividade', numero: 7, aceso: false },
  { nome: 'vencida', numero: 0, aceso: false },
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

for (const tela of TELAS) {
  for (const e of ESTADOS) {
    test(`perfil ${e.nome} em ${tela.width}x${tela.height}`, async () => {
      await page.setViewportSize(tela);
      await page.route('**/profiles/*/public', (r) =>
        r.fulfill({
          json: {
            id: 'p1', firstName: 'Pessoa', lastName: 'Teste', isPrivate: false, groupTipo: 'solo', duoPartner: null,
            streakSequencia: e.numero, streakAceso: e.aceso, stats: { filmes: 1, series: 2, livros: 3 },
            viewersCount: 0, recentWatched: [],
          },
        }),
      );
      await page.route('**/achievements/public/*', (r) => r.fulfill({ json: [] }));
      await page.goto('/perfil/p1');
      await expect(page.getByText('Pessoa Teste')).toBeVisible();

      const fogo = page.locator('svg[data-fogo="estatico"]').first();
      await expect(fogo).toBeVisible();
      const cor = await fogo.getAttribute('data-cor');
      if (e.aceso) expect(cor).not.toBe(COR_APAGADA);
      else expect(cor).toBe(COR_APAGADA);
      await expect(page.locator('[data-fogo-rive] + span')).toHaveText(String(e.numero));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }
}
