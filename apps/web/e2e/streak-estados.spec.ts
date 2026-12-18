import { test, expect, type Page } from '@playwright/test';
import { FIRE_TIERS } from '../src/components/streak/fire-tiers';

// Estados do foguinho na home, no modal e na ajuda (issue #42).
// Respostas simuladas de GET /streak (a API decide o estado); só dados fictícios.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

type Tipo = 'daily' | 'weekend' | 'monthly';
const TIPOS: Tipo[] = ['daily', 'weekend', 'monthly'];
const ABAS: Record<Tipo, string> = { daily: 'Diário', weekend: 'Fim de semana', monthly: 'Mensal' };
const FUSO = 'A virada acontece à meia-noite, no horário de São Paulo, onde quer que você esteja.';
const COR_APAGADA = FIRE_TIERS[0].theme.outer;
const HORA = 3_600_000;

// aceso | à espera (número salvo, apagado) | vencida (0, apagado) | sem histórico (0, apagado)
const ESTADOS = [
  { nome: 'aceso', numero: 7, aceso: true, ultimo: 0, proxima: 6 * HORA },
  { nome: 'à espera', numero: 7, aceso: false, ultimo: -26 * HORA, proxima: 6 * HORA },
  { nome: 'vencida', numero: 0, aceso: false, ultimo: -80 * HORA, proxima: null },
  { nome: 'sem histórico', numero: 0, aceso: false, ultimo: null, proxima: null },
] as const;

let page: Page;

test.beforeEach(async ({ browser }) => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  const contexto = await browser.newContext({ viewport: { width: 375, height: 812 } });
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

async function simular(tipo: Tipo, e: (typeof ESTADOS)[number]) {
  const agora = Date.now();
  await page.route('**/streak', (r) =>
    r.fulfill({
      json: {
        id: e.ultimo === null ? null : 's1', groupId: 'g1', tipo,
        sequenciaAtual: e.numero, maiorSequencia: 12,
        ultimoRegistroEm: e.ultimo === null ? null : new Date(agora + e.ultimo).toISOString(),
        periodoAtualValido: e.aceso,
        proximaMudancaEm: e.proxima === null ? null : new Date(agora + e.proxima).toISOString(),
        criadoEm: null, atualizadoEm: null,
      },
    }),
  );
}

const corDoFogo = (alvo: ReturnType<Page['locator']>) => alvo.getAttribute('data-cor');
const fogoDaHome = () => page.getByRole('button', { name: 'Ver streak' }).locator('svg[data-fogo=estatico]');
// o modal não tem papel de diálogo: o último fogo da página é o dele
const fogoDoModal = () => page.locator('svg[data-fogo=estatico]').last();

for (const tipo of TIPOS) {
  for (const e of ESTADOS) {
    test(`${ABAS[tipo]}: ${e.nome} mostra o mesmo número e estado na home e no modal`, async () => {
      await simular(tipo, e);
      await page.goto('/');
      const botao = page.getByRole('button', { name: 'Ver streak' });
      await expect(botao).toContainText(String(e.numero));
      const corHome = await corDoFogo(fogoDaHome());
      if (e.aceso) expect(corHome).not.toBe(COR_APAGADA);
      else expect(corHome).toBe(COR_APAGADA);

      await botao.click();
      await expect(page.locator('div.text-5xl')).toHaveText(String(e.numero));
      const corModal = await corDoFogo(fogoDoModal());
      if (e.aceso) expect(corModal).not.toBe(COR_APAGADA);
      else expect(corModal).toBe(COR_APAGADA);
    });
  }
}

test('a faixa de cor do modal usa o número vigente (vencida, 0 = apagada)', async () => {
  await simular('daily', ESTADOS[2]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver streak' }).click();
  expect(await corDoFogo(fogoDoModal())).toBe(COR_APAGADA);
});

test('ajuda informa o fuso de São Paulo nas três abas, sem corte nem rolagem lateral', async () => {
  await simular('daily', ESTADOS[0]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver streak' }).click();
  await page.getByRole('button', { name: 'Como funciona' }).click();

  for (const tipo of TIPOS) {
    await page.getByRole('button', { name: ABAS[tipo] }).click();
    const aviso = page.locator('[data-fuso-virada]');
    await expect(aviso).toHaveText(FUSO);
    await expect(aviso).toBeInViewport({ ratio: 1 });
    expect(await aviso.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const caixa = (await aviso.boundingBox())!;
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(375);
  }
});
