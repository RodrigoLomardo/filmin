'use client';

import { useEffect } from 'react';
import { RuntimeLoader, useRive, type Event } from '@rive-app/react-canvas-lite';

// Motor servido pelo próprio app (ver scripts/copiar-motor-intro.mjs), inclusive a reserva.
RuntimeLoader.setWasmUrl('/assets/rive/rive.wasm');
RuntimeLoader.setWasmFallbackUrl('/assets/rive/rive_fallback.wasm');

export type IntroPlayerProps = {
  onStart: () => void;
  onExit: () => void;
  onDone: () => void;
  onError: () => void;
};

export default function IntroPlayer({ onStart, onExit, onDone, onError }: IntroPlayerProps) {
  // Os callbacks são lidos uma única vez, na criação: precisam ser estáveis.
  const { rive, RiveComponent } = useRive({
    src: '/assets/rive/filmin-intro.riv',
    artboard: 'FilminIntro',
    stateMachine: 'IntroSM',
    autoplay: true,
    autoBind: true,
    onLoadError: onError,
    onStateChange: (event: Event) => {
      const estados = Array.isArray(event.data) ? event.data : [];
      // `Done` encerra mesmo que `Exit` tenha sido pulado (poucos quadros por segundo).
      if (estados.includes('Done')) onDone();
      else if (estados.includes('Exit')) onExit();
    },
  });

  useEffect(() => {
    if (!rive) return;
    const reduzir = rive.viewModelInstance?.boolean('reduceMotion');
    const iniciar = rive.viewModelInstance?.trigger('start');
    if (!reduzir || !iniciar) {
      onError();
      return;
    }
    reduzir.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    iniciar.trigger();
    onStart();
  }, [rive, onStart, onError]);

  return <RiveComponent />;
}
