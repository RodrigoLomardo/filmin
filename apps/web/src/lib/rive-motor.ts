import { RuntimeLoader } from '@rive-app/react-canvas-lite';

// Motor servido pelo próprio app (ver scripts/copiar-motor-intro.mjs), inclusive a reserva.
// Importar este módulo garante os endereços mesmo quando a intro não rodou na sessão;
// sem isso o Rive buscaria o motor em uma CDN externa.
RuntimeLoader.setWasmUrl('/assets/rive/rive.wasm');
RuntimeLoader.setWasmFallbackUrl('/assets/rive/rive_fallback.wasm');
