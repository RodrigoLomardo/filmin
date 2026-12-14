import { test, expect, type Page } from '@playwright/test';

// Usa a mesma conta de teste fixa do login. As respostas da busca são simuladas no
// navegador: o teste não depende de dados no banco e não cria nem apaga nada.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

const LIMITE = 'Muitas tentativas. Aguarde um minuto e tente novamente.';
const PESSOA = {
  id: '00000000-0000-4000-8000-000000000001',
  firstName: 'Pessoa',
  lastName: 'Exemplo',
  isPrivate: false,
  groupTipo: null,
};

/** "limite" responde 429; os demais termos respondem 200. */
async function abrirBusca(page: Page) {
  if (!email || !password) {
    throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  }

  await page.goto('/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({
    timeout: 30_000,
  });

  await page.route('**/profiles/search**', async (route) => {
    const q = new URL(route.request().url()).searchParams.get('q');
    const limite = q === 'limite';
    await route.fulfill({
      status: limite ? 429 : 200,
      headers: { 'access-control-allow-origin': '*' },
      json: limite ? { statusCode: 429, message: LIMITE } : q === 'ninguem' ? [] : [PESSOA],
    });
  });

  await page.goto('/search');
  const campo = page.locator('input[type=text]');
  return async (termo: string) => {
    const resposta = page.waitForResponse((r) => r.url().includes('/profiles/search'));
    await campo.fill(termo);
    await resposta;
  };
}

const vazio = (page: Page) => page.getByText('Nenhum usuário encontrado');
const aviso = (page: Page) => page.getByText(/muitas tentativas/i);

test('busca: caso B1', async ({ page }) => {
  const buscar = await abrirBusca(page);

  await buscar('limite');

  await expect(aviso(page)).toBeVisible();
  await expect(vazio(page)).toBeHidden();
});

test('busca: caso B2', async ({ page }) => {
  const buscar = await abrirBusca(page);

  await buscar('pessoa');
  await expect(page.getByText('Pessoa Exemplo')).toBeVisible();
  await buscar('limite');

  await expect(aviso(page)).toBeVisible();
  await expect(vazio(page)).toBeHidden();

  await buscar('exemplo');
  await expect(page.getByText('Pessoa Exemplo')).toBeVisible();
  await expect(aviso(page)).toBeHidden();
});

test('busca: controle BC1', async ({ page }) => {
  const buscar = await abrirBusca(page);

  await buscar('ninguem');

  await expect(vazio(page)).toBeVisible();
  await expect(aviso(page)).toBeHidden();
});
