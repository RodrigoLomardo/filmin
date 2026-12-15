'use client';

import { useEffect } from 'react';
import { useRive } from '@rive-app/react-canvas-lite';
import '@/lib/rive-motor';
import type { FireTheme } from './fire-tiers';

interface StreakFireRiveProps {
  theme: FireTheme;
  pausado: boolean;
  /** Chamado depois de aplicar as cores: o canvas já pode aparecer. */
  onPronto: () => void;
  /** Arquivo, motor ou propriedades indisponíveis: quem chama volta ao SVG. */
  onFalha: () => void;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Foguinho animado. O arquivo nasce com as cores da faixa 1 a 9; o app passa as da faixa atual. */
export default function StreakFireRive({ theme, pausado, onPronto, onFalha }: StreakFireRiveProps) {
  const { rive, RiveComponent } = useRive({
    src: '/assets/rive/filmin-streak.riv',
    artboard: 'Artboard 2',
    stateMachine: 'State Machine 1',
    autoplay: true,
    autoBind: true,
    shouldDisableRiveListeners: true,
    onLoadError: onFalha,
  });

  useEffect(() => {
    if (!rive) return;
    const vm = rive.viewModelInstance;
    const externa = vm?.color('corExterna');
    const media = vm?.color('corMedia');
    const nucleo = vm?.color('corNucleo');
    const aceso = vm?.boolean('aceso');
    const reduzir = vm?.boolean('movimentoReduzido');
    if (!externa || !media || !nucleo || !aceso || !reduzir) {
      onFalha();
      return;
    }
    externa.rgb(...rgb(theme.outer));
    media.rgb(...rgb(theme.mid));
    nucleo.rgb(...rgb(theme.core));
    aceso.value = true;
    reduzir.value = false;
    onPronto();
  }, [rive, theme, onPronto, onFalha]);

  // Aba oculta: pausa. Fora da tela, quem pausa é o próprio hook (observador de interseção).
  useEffect(() => {
    if (!rive) return;
    if (pausado) rive.pause();
    else rive.play();
  }, [rive, pausado]);

  return <RiveComponent tabIndex={-1} style={{ width: '100%', height: '100%', pointerEvents: 'none' }} />;
}
