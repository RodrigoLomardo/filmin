import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { FIRE_TIERS } from '../src/components/streak/fire-tiers';

// Ícone animado do foguinho (issue #35). Tudo é lido por atributos e DOM, sem imagem.
// Usa a conta de teste fixa só para entrar; as respostas de streak, perfil e retrospectiva
// são simuladas com page.route, então nada é criado nem apagado.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const ARQUIVO = '**/assets/rive/filmin-streak.riv';
const MOTOR = '**/assets/rive/*.wasm';
const DIA = 24 * 60 * 60 * 1000;

const SEQUENCIAS = [0, 5, 15, 40, 70, 120];
const TELAS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
];

const ANIMADO = '[data-fogo-rive]';
const ESTATICO = 'svg[data-fogo="estatico"]';
const CINZA = FIRE_TIERS[0].theme.outer;

let contexto: BrowserContext;
let page: Page;
let erros: string[];

function streakDe(sequencia: number, ativo = true) {
  const agora = Date.now();
  return {
    id: 's1',
    groupId: 'g1',
    tipo: 'daily',
    sequenciaAtual: sequencia,
    maiorSequencia: sequencia,
    // apagado = à espera de atividade (período anterior); a API ainda devolve o número salvo
    ultimoRegistroEm: new Date(ativo ? agora : agora - DIA).toISOString(),
    periodoAtualValido: ativo,
    proximaMudancaEm: new Date(agora + DIA / 2).toISOString(),
    criadoEm: new Date(agora - 30 * DIA).toISOString(),
    atualizadoEm: new Date(agora).toISOString(),
  };
}

function corDaFaixa(sequencia: number) {
  const faixa = FIRE_TIERS.find((t) => sequencia >= t.min && (t.max === null || sequencia <= t.max));
  return faixa!.theme.outer;
}

async function simularStreak(alvo: Page, sequencia: number, ativo = true) {
  await alvo.route('**/streak', (rota) => rota.fulfill({ json: streakDe(sequencia, ativo) }));
}

async function abrirHome(sequencia: number, ativo = true) {
  await simularStreak(page, sequencia, ativo);
  await page.goto('/');
  await expect(botaoStreak()).toBeVisible();
}

const ajuda = () => page.getByRole('button', { name: 'Como funciona' });

async function abrirModal() {
  await botaoStreak().click();
  await expect(ajuda()).toBeVisible();
}

const botaoStreak = () => page.getByRole('button', { name: 'Ver streak' });
const preenchimento = (alvo: ReturnType<typeof botaoStreak>) => alvo.locator(`${ESTATICO} path`).first();

test.beforeAll(async ({ browser }) => {
  if (!email || !password) throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  contexto = await browser.newContext();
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
  erros = [];
  page.on('pageerror', (e) => erros.push(e.message));
  // a intro só toca na primeira rota da sessão; aqui ela não é o assunto
  await page.addInitScript(() => sessionStorage.setItem('filmin:intro', '1'));
});

test.afterEach(async () => {
  await page.close();
});

for (const sequencia of SEQUENCIAS) {
  test(`cabeçalho com sequência ${sequencia}: cor da faixa e ${sequencia === 0 ? 'sem animação' : 'animado'}`, async () => {
    await abrirHome(sequencia, sequencia > 0);
    const botao = botaoStreak();

    await expect(preenchimento(botao)).toHaveAttribute('fill', sequencia === 0 ? CINZA : corDaFaixa(sequencia));
    if (sequencia === 0) {
      await expect(botao.locator('canvas')).toHaveCount(0);
      await expect(botao.locator(ANIMADO)).toHaveAttribute('data-fogo-rive', 'repouso');
    } else {
      await expect(botao.locator(ANIMADO)).toHaveAttribute('data-fogo-rive', 'ativo');
      await expect(botao.locator('canvas')).toBeVisible();
    }
  });
}

test('sequência vencida: fica apagado, só cinza e sem animação', async () => {
  await abrirHome(12, false);

  await expect(preenchimento(botaoStreak())).toHaveAttribute('fill', CINZA);
  await expect(botaoStreak().locator('canvas')).toHaveCount(0);
});

test('modal: 1 animado no topo, 6 faixas estáticas e no máximo 3 animados', async () => {
  await abrirHome(15);
  await expect(botaoStreak().locator('canvas')).toBeVisible();
  await abrirModal();
  await expect(page.locator(`${ANIMADO} canvas`)).toHaveCount(2); // cabeçalho + topo do modal
  await page.getByRole('button', { name: 'Visuais' }).click();
  await expect(page.locator(`${ESTATICO}:not(${ANIMADO} *)`)).toHaveCount(6); // lista das faixas
  expect(await page.locator('canvas').count()).toBeLessThanOrEqual(3);

  // a lista mostra a cor de cada faixa
  const cores = await page.locator(`${ESTATICO}:not(${ANIMADO} *)`).evaluateAll((els) =>
    els.map((el) => el.querySelector('path')?.getAttribute('fill')),
  );
  expect(cores).toEqual(FIRE_TIERS.map((t) => t.theme.outer));
});

test('ajuda: passo ativo usa o ícone novo, sem emoji', async () => {
  await abrirHome(15);
  await abrirModal();
  await ajuda().click();
  await page.getByRole('button', { name: 'Diário' }).click();

  await expect(page.getByText('Registra hoje')).toBeVisible();
  await expect(page.getByText('🔥')).toHaveCount(0);
  expect(await page.locator(`${ESTATICO}:not(${ANIMADO} *)`).count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('canvas')).toHaveCount(1); // só o do cabeçalho
});

test('movimento reduzido: só o SVG e nenhum pedido do arquivo animado', async () => {
  const pedidos: string[] = [];
  page.on('request', (r) => {
    if (/\.(riv|wasm)(\?|$)/.test(r.url())) pedidos.push(r.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrirHome(40);
  await abrirModal();

  await expect(preenchimento(botaoStreak())).toHaveAttribute('fill', corDaFaixa(40));
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(pedidos).toEqual([]);
});

for (const [nome, padrao] of [
  ['arquivo animado bloqueado', ARQUIVO],
  ['motor bloqueado', MOTOR],
] as const) {
  test(`${nome}: o SVG continua na tela e a tela segue utilizável`, async () => {
    await page.route(padrao, (rota) => rota.abort());
    await abrirHome(40);

    await expect(preenchimento(botaoStreak())).toHaveAttribute('fill', corDaFaixa(40));
    // espera a tentativa de carga terminar sem o canvas aparecer
    await page.waitForLoadState('networkidle');
    await expect(botaoStreak().locator(ANIMADO)).toHaveAttribute('data-fogo-rive', 'repouso');

    await abrirModal();
    expect(erros).toEqual([]);
  });
}

test('nenhum pedido do motor ou do arquivo vai para fora do app', async ({ baseURL }) => {
  const origem = new URL(baseURL!).origin;
  const externos: string[] = [];
  const proprios: string[] = [];
  page.on('request', (r) => {
    if (!/\.(riv|wasm)(\?|$)|unpkg|jsdelivr|cdnjs/.test(r.url())) return;
    (new URL(r.url()).origin === origem ? proprios : externos).push(r.url());
  });
  await abrirHome(15);
  await expect(botaoStreak().locator('canvas')).toBeVisible();

  expect(externos).toEqual([]);
  expect(proprios.some((u) => u.endsWith('filmin-streak.riv'))).toBe(true);
  expect(proprios.some((u) => u.endsWith('.wasm'))).toBe(true);
});

test('acessibilidade: ícone escondido de leitores e fora do Tab', async () => {
  await abrirHome(15);
  await expect(botaoStreak().locator('canvas')).toBeVisible();

  await expect(botaoStreak().locator(ANIMADO)).toHaveAttribute('aria-hidden', 'true');
  await expect(botaoStreak().locator('canvas')).toHaveAttribute('tabindex', '-1');
  await expect(botaoStreak()).toHaveAttribute('aria-label', 'Ver streak');

  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const dentro = await page.evaluate(
      (seletor) => {
        const el = document.activeElement;
        return el?.tagName === 'CANVAS' || !!el?.closest(seletor);
      },
      ANIMADO,
    );
    expect(dentro).toBe(false);
  }
});

test('perfil de outra pessoa: ícone novo, sem emoji', async () => {
  await page.route('**/profiles/*/public', (rota) =>
    rota.fulfill({
      json: {
        id: 'p1', firstName: 'Pessoa', lastName: 'Teste', isPrivate: false, groupTipo: 'solo', duoPartner: null,
        streakSequencia: 12, streakAceso: true, stats: { filmes: 1, series: 2, livros: 3 }, viewersCount: 0, recentWatched: [],
      },
    }),
  );
  await page.route('**/achievements/public/*', (rota) => rota.fulfill({ json: [] }));
  await page.goto('/perfil/p1');

  await expect(page.getByText('Pessoa Teste')).toBeVisible();
  await expect(page.locator(`${ANIMADO} canvas`)).toBeVisible();
  await expect(page.locator(ESTATICO).first()).toHaveAttribute('data-cor', corDaFaixa(12));
  await expect(page.getByText('🔥')).toHaveCount(0);
});

test('retrospectiva: slide da sequência usa o ícone novo, sem emoji', async () => {
  await page.route('**/stats/retrospective*', (rota) =>
    rota.fulfill({
      json: {
        totalItems: 10, byTipo: { filme: 5, serie: 3, livro: 2 }, genres: { top: null, distribution: [] },
        ratings: { average: null }, highlights: { best: null, worst: null }, screenTime: 20,
        streak: 12, streakTipo: 'daily',
      },
    }),
  );
  await page.goto('/retrospectiva');
  await page.getByRole('button', { name: /este mês/ }).click();
  await page.getByRole('button', { name: 'ver retrospectiva' }).click();

  // toque na metade direita avança um slide; o da sequência é o sétimo
  const caixa = (await page.locator('body').boundingBox())!;
  for (let i = 0; i < 6; i += 1) {
    await page.mouse.click(caixa.width * 0.9, caixa.height / 2);
    await page.waitForTimeout(150);
  }
  await expect(page.getByText('maior sequência')).toBeVisible();
  await expect(page.locator(`${ANIMADO} canvas`)).toBeVisible();
  await expect(page.getByText('🔥')).toHaveCount(0);
});

test('configurações: crédito do modelo com os links certos', async () => {
  await page.goto('/configuracoes');

  const credito = page.getByText('Ícone do foguinho baseado em');
  await credito.scrollIntoViewIfNeeded();
  await expect(credito).toBeVisible();
  await expect(credito).toContainText('de aristote');
  await expect(credito).toContainText('Cores e movimento modificados');
  const modelo = credito.getByRole('link', { name: /Dynamic streak fire/ });
  const licenca = credito.getByRole('link', { name: 'CC BY 4.0' });
  await expect(modelo).toHaveAttribute('href', 'https://rive.app/marketplace/27337-51650-dynamic-streak-fire/');
  await expect(licenca).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  for (const link of [modelo, licenca]) {
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

for (const tela of TELAS) {
  test(`telas ${tela.width}x${tela.height}: home e modal sem estourar a largura`, async () => {
    await page.setViewportSize(tela);
    await abrirHome(15);
    await expect(botaoStreak().locator('canvas')).toBeVisible();
    await abrirModal();

    const topo = page.locator(`${ANIMADO} canvas`).nth(1);
    const caixa = await topo.boundingBox();
    expect(caixa!.width).toBeGreaterThan(0);
    expect(caixa!.x).toBeGreaterThanOrEqual(0);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(tela.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.locator('canvas').count()).toBeLessThanOrEqual(3);
  });
}
