import { test, expect, type Page } from '@playwright/test';

// Critérios de aceite da intro, medidos quadro a quadro dentro da página.
// Só o caso logado usa a conta de teste fixa; nada é criado nem apagado.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const ARQUIVO = '**/assets/rive/filmin-intro.riv';
const MOTOR = '**/assets/rive/*.wasm';

type Quadro = { t: number; opacidade: number; desenho: string | null; caixa: number[] | null };
type Sonda = { estados: { estado: string; t: number }[]; quadros: Quadro[] };

/**
 * Esconde a tela que carrega por baixo. Os efeitos de fundo do login derrubam a taxa de quadros
 * em máquinas sem placa de vídeo (como a do CI), o que distorce as medidas por quadro.
 */
async function isolarIntro(page: Page) {
  await page.addInitScript(() => {
    new MutationObserver((_, observador) => {
      if (!document.head) return;
      const estilo = document.createElement('style');
      estilo.textContent =
        'body > :not([data-intro-overlay]), body > :not([data-intro-overlay]) * ' +
        '{ visibility: hidden !important; animation: none !important; filter: none !important; backdrop-filter: none !important; }';
      document.head.appendChild(estilo);
      observador.disconnect();
    }).observe(document, { subtree: true, childList: true });
  });
}

/** Grava os estados da intro e, a cada quadro, a opacidade da camada (e o desenho, se pedido). */
async function observar(page: Page, comDesenho = false) {
  await page.addInitScript((lerDesenho) => {
    const sonda: Sonda = { estados: [], quadros: [] };
    (window as unknown as { sonda: Sonda }).sonda = sonda;
    new MutationObserver(() => {
      const estado = document.documentElement.dataset.intro;
      if (estado && sonda.estados.at(-1)?.estado !== estado) {
        sonda.estados.push({ estado, t: performance.now() });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-intro'] });

    const quadro = () => {
      const camada = document.querySelector('[data-intro-overlay]');
      if (camada) {
        const q: Quadro = {
          t: performance.now(),
          opacidade: Number(getComputedStyle(camada).opacity),
          desenho: null,
          caixa: null,
        };
        const canvas = camada.querySelector('canvas');
        if (lerDesenho && canvas && canvas.width && canvas.height) {
          const { width: w, height: h } = canvas;
          const dados = canvas.getContext('2d')?.getImageData(0, 0, w, h).data;
          if (dados) {
            let soma = 0;
            let x0 = w, y0 = h, x1 = -1, y1 = -1;
            for (let i = 0; i < dados.length; i += 4) {
              if (dados[i + 3] < 16) continue;
              const x = (i / 4) % w;
              const y = Math.floor(i / 4 / w);
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
              soma = (soma * 31 + dados[i] + dados[i + 1] * 3 + dados[i + 2] * 7 + dados[i + 3] + i) % 2147483647;
            }
            if (x1 >= 0) {
              q.desenho = String(soma);
              // esquerda, topo, direita e base do desenho, em fração do quadro
              q.caixa = [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h];
            }
          }
        }
        sonda.quadros.push(q);
      }
      requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }, comDesenho);
}

const sonda = (page: Page) => page.evaluate(() => (window as unknown as { sonda: Sonda }).sonda);
const overlay = (page: Page) => page.locator('[data-intro-overlay]');
const nomes = (s: Sonda) => s.estados.map((e) => e.estado);
const instante = (s: Sonda, estado: string) => s.estados.find((e) => e.estado === estado)!.t;

async function terminar(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-intro', /concluida|pulada/);
  await expect(overlay(page)).toHaveCount(0);
}

test.beforeAll(async ({ browser }) => {
  // Aquece a rota: no servidor de desenvolvimento a primeira compilação é lenta.
  const page = await browser.newPage();
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await page.close();
});

test('criterio 1: a camada cobre o login até a intro terminar', async ({ page }) => {
  await observar(page);
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'tocando');

  const coberto = await page.evaluate(() => {
    const campo = document.querySelector('input[type=email]')!.getBoundingClientRect();
    const topo = document.elementFromPoint(campo.x + campo.width / 2, campo.y + campo.height / 2);
    return !!topo?.closest('[data-intro-overlay]');
  });
  expect(coberto).toBe(true);
  await terminar(page);
});

test('criterio 1: não há como pular', async ({ page }) => {
  await observar(page);
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'tocando');
  await expect(overlay(page).locator('button, a, [role=button], [tabindex]')).toHaveCount(0);

  await page.mouse.click(10, 10);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('data-intro', 'tocando');
  await terminar(page);

  const s = await sonda(page);
  expect(instante(s, 'concluida') - instante(s, 'tocando')).toBeGreaterThan(1600);
});

test('criterios 1 e 2: dura até 2 s e sai com fade de 300 ms', async ({ page }) => {
  await isolarIntro(page);
  await observar(page);
  await page.goto('/login');
  await terminar(page);

  const s = await sonda(page);
  expect(nomes(s)).toEqual(['carregando', 'tocando', 'concluida']);
  const duracao = instante(s, 'concluida') - instante(s, 'tocando');
  const inicioFade = s.quadros.find((q) => q.opacidade < 0.99)!;
  const fade = instante(s, 'concluida') - inicioFade.t;
  console.log(`e2e: medida intro=${Math.round(duracao)}ms fade=${Math.round(fade)}ms`);

  expect(duracao).toBeLessThanOrEqual(2250); // 2 s, com folga de quadros do runner
  expect(fade).toBeGreaterThanOrEqual(200);
  expect(fade).toBeLessThanOrEqual(450);
  expect(Math.min(...s.quadros.map((q) => q.opacidade))).toBeLessThan(0.1);
});

test('criterio 2: entrar com a conta e recarregar não repetem', async ({ page }) => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  await observar(page);
  await page.goto('/login');
  await terminar(page);

  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
  await expect(overlay(page)).toHaveCount(0);
  expect(nomes(await sonda(page)).filter((e) => e === 'carregando').length).toBeLessThanOrEqual(1);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({ timeout: 30_000 });
  expect(nomes(await sonda(page))).toEqual(['pulada']);
});

test('criterio 3: link de convite não toca a intro', async ({ page }) => {
  await observar(page);
  await page.goto('/convite/ZZZZZZZZ');
  await page.waitForLoadState('networkidle');
  await expect(overlay(page)).toHaveCount(0);
  expect(nomes(await sonda(page))).toEqual([]);
});

test('criterio 3: rota protegida sem sessão cai no login com a intro', async ({ page }) => {
  await observar(page);
  await page.goto('/search');
  await expect(page).toHaveURL(/\/login/);
  await terminar(page);
  expect(nomes(await sonda(page))).toEqual(['carregando', 'tocando', 'concluida']);
});

test('criterio 4: movimento reduzido é um quadro só, parado, com corte seco', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await isolarIntro(page);
  await observar(page, true);
  await page.goto('/login');
  await terminar(page);

  const s = await sonda(page);
  const desenhados = s.quadros.filter((q) => q.desenho);
  expect(desenhados.length).toBeGreaterThan(10);
  expect(new Set(desenhados.map((q) => q.desenho)).size).toBe(1);
  expect(s.quadros.every((q) => q.opacidade === 1)).toBe(true);
  const duracao = instante(s, 'concluida') - instante(s, 'tocando');
  console.log(`e2e: medida reduzido=${Math.round(duracao)}ms`);
  expect(duracao).toBeGreaterThanOrEqual(800);
  expect(duracao).toBeLessThanOrEqual(1400);
});

test('criterio 4 (controle): sem movimento reduzido o desenho anima', async ({ page }) => {
  await isolarIntro(page);
  await observar(page, true);
  await page.goto('/login');
  await terminar(page);
  const s = await sonda(page);
  expect(new Set(s.quadros.filter((q) => q.desenho).map((q) => q.desenho)).size).toBeGreaterThan(10);
});

const FALHAS: [string, string, (page: Page) => Promise<unknown>][] = [
  ['arquivo com erro 404', ARQUIVO, (p) => p.route(ARQUIVO, (r) => r.fulfill({ status: 404 }))],
  ['arquivo corrompido', ARQUIVO, (p) => p.route(ARQUIVO, (r) => r.fulfill({ status: 200, body: 'nao e uma animacao' }))],
  ['arquivo sem resposta', ARQUIVO, (p) => p.route(ARQUIVO, () => {})],
  ['motor com erro 500', MOTOR, (p) => p.route(MOTOR, (r) => r.fulfill({ status: 500 }))],
  ['motor sem resposta', MOTOR, (p) => p.route(MOTOR, () => {})],
];

for (const [nome, , preparar] of FALHAS) {
  test(`criterio 5: ${nome} libera o login`, async ({ page }) => {
    await observar(page);
    await preparar(page);
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await terminar(page);
    await page.locator('input[type=email]').click({ timeout: 3_000 });

    const s = await sonda(page);
    expect(nomes(s)).toEqual(['carregando', 'pulada']);
    expect(instante(s, 'pulada') - instante(s, 'carregando')).toBeLessThanOrEqual(1100);
  });
}

test('criterio 5: carga acima de 800 ms pula e não volta na mesma sessão', async ({ page }) => {
  await observar(page);
  await page.route(ARQUIVO, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue().catch(() => {});
  });
  await page.goto('/login');
  await terminar(page);
  expect(nomes(await sonda(page))).toEqual(['carregando', 'pulada']);
  await page.waitForTimeout(1500); // o arquivo atrasado chega: nada pode reaparecer
  await expect(overlay(page)).toHaveCount(0);

  await page.unroute(ARQUIVO);
  await page.reload();
  await terminar(page);
  expect(nomes(await sonda(page))).toEqual(['pulada']);
});

test('criterio 5: atraso pequeno no arquivo ainda toca a intro', async ({ page }) => {
  await observar(page);
  await page.route(ARQUIVO, async (route) => {
    await new Promise((r) => setTimeout(r, 100));
    await route.continue();
  });
  await page.goto('/login');
  await terminar(page);
  expect(nomes(await sonda(page))).toEqual(['carregando', 'tocando', 'concluida']);
});

test('arquivo e motor carregam sem sessão iniciada', async ({ request }) => {
  for (const nome of ['filmin-intro.riv', 'rive.wasm', 'rive_fallback.wasm']) {
    const resposta = await request.get(`/assets/rive/${nome}`, { maxRedirects: 0 });
    expect(resposta.status(), nome).toBe(200);
    if (nome.endsWith('.wasm')) expect(resposta.headers()['content-type']).toContain('application/wasm');
  }
});

for (const [width, height] of [[375, 812], [768, 1024], [1024, 768], [1280, 800]]) {
  test(`criterio 7: logo inteira e centralizada em ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await isolarIntro(page);
    await observar(page, true);
    await page.goto('/login');
    await terminar(page);

    const final = (await sonda(page)).quadros.filter((q) => q.caixa).at(-1)!;
    const [esquerda, topo, direita, base] = final.caixa!;
    expect(esquerda).toBeGreaterThan(0.1);
    expect(topo).toBeGreaterThan(0.1);
    expect(direita).toBeLessThan(0.9);
    expect(base).toBeLessThan(0.9);
    expect(Math.abs((esquerda + direita) / 2 - 0.5)).toBeLessThan(0.05);
    expect(Math.abs((topo + base) / 2 - 0.5)).toBeLessThan(0.05);
  });
}
