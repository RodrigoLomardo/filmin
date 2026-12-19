import { test, expect, type Page } from '@playwright/test';

// Confirmação da troca de modo do foguinho (issue #47): o aviso deve dizer que o recorde também zera.
// Respostas simuladas, só dados fictícios; nenhuma troca é confirmada.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

type Tipo = 'daily' | 'weekend' | 'monthly';
const NOMES: Record<Tipo, string> = { daily: 'Diário', weekend: 'Fim de semana', monthly: 'Mensal' };
const FOGUINHO: Record<Tipo, string> = {
  daily: 'Foguinho Diário',
  weekend: 'Foguinho de Fim de Semana',
  monthly: 'Foguinho Mensal',
};

// atual → destino: cobre os três modos como destino
const TROCAS: [Tipo, Tipo][] = [
  ['daily', 'weekend'],
  ['weekend', 'monthly'],
  ['monthly', 'daily'],
];
const TELAS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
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

async function simular(tipo: Tipo, sequencia: number) {
  const agora = new Date().toISOString();
  await page.route('**/streak', (r) =>
    r.fulfill({
      json: {
        id: 's1', groupId: 'g1', tipo, sequenciaAtual: sequencia, maiorSequencia: sequencia,
        ultimoRegistroEm: agora, periodoAtualValido: true, proximaMudancaEm: new Date(Date.now() + 3_600_000).toISOString(), criadoEm: agora, atualizadoEm: agora,
      },
    }),
  );
}

for (const tela of TELAS) {
  for (const [atual, destino] of TROCAS) {
    test(`aviso menciona o recorde: ${NOMES[atual]} → ${NOMES[destino]} em ${tela.width}x${tela.height}`, async () => {
      await page.setViewportSize(tela);
      await simular(atual, 1000); // número grande na tela de trás
      await page.goto('/');
      await page.getByRole('button', { name: 'Ver streak' }).click();
      await page.getByRole('button', { name: 'Tipo de foguinho' }).click();
      await page.getByRole('button', { name: NOMES[destino] }).first().click();

      const aviso = page.locator('p', { hasText: 'vai zerar sua sequência atual' });
      await expect(aviso).toBeVisible();
      await expect(aviso).toContainText(FOGUINHO[destino]);
      await expect(aviso).toContainText('e o seu recorde');
      await expect(aviso).toContainText('maior sequência');
      await expect(aviso).toContainText('O recorde não volta');
      await expect(aviso).toContainText('recomeça do zero no novo modo');

      // sem corte nem rolagem lateral
      await expect(page.getByRole('button', { name: 'Confirmar' })).toBeInViewport({ ratio: 1 });
      await expect(aviso).toBeInViewport({ ratio: 1 });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sobra).toBeLessThanOrEqual(0);
      const caixa = (await aviso.boundingBox())!;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(tela.width);
      const cortado = await aviso.evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(cortado).toBe(false);

      // cancelar volta à lista sem alterar nada
      await page.getByRole('button', { name: 'Cancelar' }).click();
      await expect(aviso).toHaveCount(0);
    });
  }
}
