// Copia o motor da animação de abertura para public/, para ser servido pelo próprio app (sem CDN).
// Roda antes de `dev` e `build`; os .wasm copiados não são versionados.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const destino = new URL('../public/assets/rive/', import.meta.url);

mkdirSync(destino, { recursive: true });
for (const arquivo of ['rive.wasm', 'rive_fallback.wasm']) {
  copyFileSync(require.resolve(`@rive-app/canvas-lite/${arquivo}`), new URL(arquivo, destino));
}
