import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test';

// Proporção entre o número da sequência e o foguinho (issue #38).
// A altura do algarismo é lida dos pixels desenhados (o measureText do canvas ignora lining-nums).
// A captura fica só na memória: nada é gravado nem enviado como artefato.
// Local: E2E_MEDIDAS=1 imprime as proporções; E2E_FONTES=1 injeta DM Sans e Cormorant Garamond.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;
const FONTES =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300&family=DM+Sans:opsz,wght@9..40,400;9..40,600&display=block';

const CHAMA = { altura: 364 / 500, centro: 280 / 500 }; // desenho vai de 98 a 462 em 500
const SEQUENCIAS = [1, 40, 365, 1000];
const TELAS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
];

let contexto: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  contexto = await browser.newContext({ deviceScaleFactor: 4 });
  const entrada = await contexto.newPage();
  await entrada.goto('/login');
  await expect(entrada.locator('[data-intro-overlay]')).toHaveCount(0);
  await entrada.locator('input[type=email]').fill(email);
  await entrada.locator('input[type=password]').fill(password);
  await entrada.locator('button[type=submit]').click();
  await expect(entrada.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
  await entrada.close();
});

test.afterAll(async () => {
  await contexto.close();
});

test.beforeEach(async () => {
  page = await contexto.newPage();
  await page.addInitScript(() => sessionStorage.setItem('filmin:intro', '1'));
});

test.afterEach(async () => {
  await page.close();
});

async function simular(sequencia: number, ativo: boolean) {
  const agora = new Date().toISOString();
  const antes = new Date(Date.now() - 5 * 86_400_000).toISOString();
  await page.route('**/streak', (r) =>
    r.fulfill({
      json: {
        id: 's1', groupId: 'g1', tipo: 'daily', sequenciaAtual: sequencia, maiorSequencia: sequencia,
        ultimoRegistroEm: ativo ? agora : antes, periodoAtualValido: ativo, proximaMudancaEm: new Date(Date.now() + 3_600_000).toISOString(), criadoEm: antes, atualizadoEm: agora,
      },
    }),
  );
  await page.route('**/profiles/*/public', (r) =>
    r.fulfill({
      json: {
        id: 'p1', firstName: 'Pessoa', lastName: 'Teste', isPrivate: false, groupTipo: 'solo', duoPartner: null,
        streakSequencia: ativo ? sequencia : 0, streakAceso: ativo, stats: { filmes: 1, series: 2, livros: 3 }, viewersCount: 0,
        recentWatched: [],
      },
    }),
  );
  await page.route('**/achievements/public/*', (r) => r.fulfill({ json: [] }));
  await page.route('**/stats/retrospective*', (r) =>
    r.fulfill({
      json: {
        totalItems: 10, byTipo: { filme: 5, serie: 3, livro: 2 }, genres: { top: null, distribution: [] },
        ratings: { average: null }, highlights: { best: null, worst: null }, screenTime: 20,
        streak: ativo ? sequencia : 0, streakTipo: 'daily',
      },
    }),
  );
}

async function assentar() {
  if (process.env.E2E_FONTES === '1') await page.addStyleTag({ url: FONTES });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500); // animações de entrada e contagem
}

/** Topo e base (em px da página) dos pixels do algarismo. */
async function tinta(numero: Locator) {
  const caixa = (await numero.boundingBox())!;
  const folga = 4;
  const recorte = { x: caixa.x, y: caixa.y - folga, width: caixa.width, height: caixa.height + folga * 2 };
  const png = await page.screenshot({ clip: recorte });
  const [primeira, ultima, total] = await page.evaluate(async (dados) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${dados}`)).blob());
    const tela = new OffscreenCanvas(img.width, img.height);
    const ctx = tela.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, img.width, img.height);
    const linhas: number[] = [];
    for (let y = 0; y < img.height; y += 1) {
      for (let x = 0; x < img.width; x += 1) {
        // texto branco ou laranja tem vermelho alto; o brilho da chama ao redor fica abaixo de 128
        if (data[(y * img.width + x) * 4] > 128) {
          linhas.push(y);
          break;
        }
      }
    }
    return [linhas[0], linhas[linhas.length - 1] + 1, img.height];
  }, png.toString('base64'));
  const escala = recorte.height / total;
  return { topo: recorte.y + primeira * escala, base: recorte.y + ultima * escala };
}

async function conferir(onde: string, icone: Locator, numero: Locator, ladoALado: boolean) {
  const i = (await icone.boundingBox())!;
  const t = await tinta(numero);
  const proporcao = (t.base - t.topo) / (i.height * CHAMA.altura);
  const desvio = (t.topo + t.base) / 2 - (i.y + i.height * CHAMA.centro);
  if (process.env.E2E_MEDIDAS === '1') {
    console.log(`${onde}: proporção ${proporcao.toFixed(3)}${ladoALado ? `, desvio ${desvio.toFixed(2)} px` : ''}`);
  }
  expect.soft(proporcao, `${onde}: proporção`).toBeGreaterThanOrEqual(0.55);
  expect.soft(proporcao, `${onde}: proporção`).toBeLessThanOrEqual(0.65);
  if (ladoALado) expect.soft(Math.abs(desvio), `${onde}: alinhamento vertical`).toBeLessThanOrEqual(1);
}

async function mesmoEixo(onde: string, partes: Locator[]) {
  const centros: number[] = [];
  for (const parte of partes) {
    const c = (await parte.boundingBox())!;
    centros.push(c.x + c.width / 2);
  }
  expect(Math.max(...centros) - Math.min(...centros), `${onde}: eixo`).toBeLessThanOrEqual(2);
}

const estilo = (alvo: Locator) =>
  alvo.evaluate((el) => {
    const s = getComputedStyle(el);
    return { familia: s.fontFamily, peso: s.fontWeight, numeros: s.fontVariantNumeric };
  });

const semRolagemLateral = () =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function umaLinha(numero: Locator, largura: number) {
  const c = (await numero.boundingBox())!;
  const fonte = await numero.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(c.height).toBeLessThan(fonte * 1.6);
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.x + c.width).toBeLessThanOrEqual(largura);
}

for (const tela of TELAS) {
  for (const [sequencia, ativo] of [...SEQUENCIAS.map((s) => [s, true] as const), [40, false] as const]) {
    const caso = `${tela.width}x${tela.height} sequência ${sequencia} ${ativo ? 'aceso' : 'apagado'}`;

    test(`cabeçalho e modal: ${caso}`, async () => {
      await page.setViewportSize(tela);
      await simular(sequencia, ativo);
      await page.goto('/');
      const botao = page.getByRole('button', { name: 'Ver streak' });
      await expect(botao).toBeVisible();
      await assentar();

      const numero = botao.locator(':scope > span');
      await conferir(`${caso} cabeçalho`, botao.locator('svg[data-fogo="estatico"]'), numero, true);
      expect(await estilo(numero)).toMatchObject({ peso: '600', numeros: 'tabular-nums' });
      expect((await estilo(numero)).familia).toContain('DM Sans');
      await umaLinha(numero, tela.width);

      await botao.click();
      const grande = page.locator('div.text-5xl');
      await expect(grande).toHaveText(String(sequencia));
      await page.waitForTimeout(1200);
      const icone = page.locator('svg[data-fogo="estatico"]').nth(1);
      await conferir(`${caso} modal`, icone, grande, false);
      expect(await estilo(grande)).toMatchObject({ peso: '600', numeros: 'tabular-nums' });
      expect((await estilo(grande)).familia).toContain('DM Sans');
      await mesmoEixo('modal', [icone, grande, grande.locator('+ p')]);
      await umaLinha(grande, tela.width);
      for (const nome of ['Como funciona', 'Visuais']) {
        await expect(page.getByRole('button', { name: nome })).toBeInViewport({ ratio: 1 });
      }
      await expect(icone).toBeInViewport({ ratio: 1 });
      expect(await semRolagemLateral()).toBe(true);
    });

    test(`perfil: ${caso}`, async () => {
      await page.setViewportSize(tela);
      await simular(sequencia, ativo);
      await page.goto('/perfil/p1');
      await expect(page.getByText('Pessoa Teste')).toBeVisible();
      await assentar();

      const numero = page.locator('[data-fogo-rive] + span');
      await conferir(`${caso} perfil`, page.locator('svg[data-fogo="estatico"]').first(), numero, true);
      expect(await estilo(numero)).toMatchObject({ peso: '600', numeros: 'tabular-nums' });
      expect((await estilo(numero)).familia).toContain('DM Sans');
      await umaLinha(numero, tela.width);
      expect(await semRolagemLateral()).toBe(true);
    });

    test(`retrospectiva: ${caso}`, async () => {
      await page.setViewportSize(tela);
      await simular(sequencia, ativo);
      await page.goto('/retrospectiva');
      await page.getByRole('button', { name: /este mês/ }).click();
      await page.getByRole('button', { name: 'ver retrospectiva' }).click();
      // toque na metade direita avança um slide; o da sequência é o sétimo
      for (let i = 0; i < 6; i += 1) {
        await page.mouse.click(tela.width * 0.9, tela.height / 2);
        await page.waitForTimeout(150);
      }
      await expect(page.getByText('maior sequência')).toBeVisible();
      await assentar();

      const numero = page.locator('span.font-cormorant.text-orange-400');
      await expect(numero).toHaveText(String(ativo ? sequencia : 0));
      const icone = page.locator('svg[data-fogo="estatico"]');
      const legenda = numero.locator('+ span');
      await conferir(`${caso} slide`, icone, numero, false);
      const lido = await estilo(numero);
      expect(lido).toMatchObject({ peso: '300', numeros: 'lining-nums' });
      expect(lido.familia).toContain('Cormorant Garamond');
      await mesmoEixo('slide', [icone, numero, legenda]);
      const n = (await numero.boundingBox())!;
      expect((await legenda.boundingBox())!.y).toBeGreaterThanOrEqual(n.y + n.height);
      await umaLinha(numero, tela.width);
      expect(await semRolagemLateral()).toBe(true);
    });
  }
}
