import { defineConfig, devices } from '@playwright/test';

// Evidências (trace, vídeo, screenshot e relatório HTML) podem guardar o e-mail, a senha
// e tokens de sessão digitados no login. No CI ficam sempre desligadas, mesmo com
// E2E_EVIDENCIAS=1 (artefatos e logs do Actions são públicos). Só valem para depuração local.
const emCI = !!process.env.CI;
const evidencias = !emCI && process.env.E2E_EVIDENCIAS === '1';

// Testes e2e do web. Espera web (:3000) e API (:3001) já no ar (npm run dev na raiz).
export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: emCI,
  retries: 0,
  reporter: emCI
    ? [['./e2e/reporter-ci.mjs'], ['json', { outputFile: 'resultado-bruto/resultado.json' }]]
    : evidencias
      ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
      : [['list'], ['json', { outputFile: 'resultado-bruto/resultado.json' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    screenshot: evidencias ? 'only-on-failure' : 'off',
    video: evidencias ? 'retain-on-failure' : 'off',
    trace: evidencias ? 'retain-on-failure' : 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
