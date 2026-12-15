import { test, expect } from '@playwright/test';

// Usa uma conta de teste FIXA, que já existe no Supabase de testes.
// Este teste não cria nem apaga usuários e dados.
const email = process.env.USER_TEST_EMAIL;
const password = process.env.USER_TEST_PASSWORD;

test('login com usuário de teste chega à home', async ({ page }) => {
  if (!email || !password) {
    throw new Error('Defina USER_TEST_EMAIL e USER_TEST_PASSWORD no ambiente.');
  }

  // Sem sessão, o middleware redireciona para /login.
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('Bem-vindo de volta')).toBeVisible();

  // A intro de abertura cobre a tela na primeira visita: espera ela sair.
  await expect(page.locator('[data-intro-overlay]')).toHaveCount(0);

  // Os rótulos não estão ligados aos inputs: seleciona pelo tipo.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();

  // Se cair em /onboarding, o usuário de teste não tem grupo: falha de propósito.
  await expect(page).not.toHaveURL(/\/onboarding/);

  // A home carrega os dados do grupo antes de aparecer: aguarda o botão do menu.
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeVisible({
    timeout: 30_000,
  });
});
