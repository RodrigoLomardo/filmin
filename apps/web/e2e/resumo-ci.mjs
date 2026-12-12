// Gera um resumo SEM texto livre de erro (que poderia conter dados digitados no login).
// Só nome do teste, status, duração e um tipo genérico de falha.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const entrada = 'resultado-bruto/resultado.json';
const saida = 'resumo-e2e/resumo.txt';
mkdirSync('resumo-e2e', { recursive: true });

let linhas = [];
try {
  const json = JSON.parse(readFileSync(entrada, 'utf8'));
  const visitar = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        for (const r of t.results ?? []) {
          const msg = r.error?.message ?? '';
          const tipo = !r.error ? '-' : /Timeout/i.test(msg) ? 'timeout' : /expect/i.test(msg) ? 'asserção' : 'erro';
          linhas.push(`${spec.title} | ${r.status} | ${r.duration}ms | falha: ${tipo}`);
        }
      }
    }
    (suite.suites ?? []).forEach(visitar);
  };
  (json.suites ?? []).forEach(visitar);
  if (linhas.length === 0) linhas.push('Nenhum resultado encontrado.');
} catch {
  linhas.push('Sem resultado do Playwright (o teste pode não ter chegado a rodar).');
}
writeFileSync(saida, linhas.join('\n') + '\n');
console.log(linhas.join('\n'));
