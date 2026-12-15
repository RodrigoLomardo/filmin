'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import { getFireTheme } from './fire-tiers';
import { StreakFireEstatico } from './streak-fire-estatico';
import { usePageVisible, usePrefersReducedMotion, useVagaAnimada } from './use-fire-motion';

export { FIRE_TIERS, getFireTheme, getTierLabel, type FireTheme } from './fire-tiers';

// Carregado sob demanda: quem só vê o SVG (apagado, movimento reduzido) nunca baixa o motor.
const StreakFireRive = dynamic(() => import('./streak-fire-rive'), { ssr: false });

interface StreakFireProps {
  sequencia: number;
  /** Sobrescreve o estado vivo/apagado. Se omitido, usa sequencia === 0. */
  isActive?: boolean;
  size?: number;
}

export function StreakFire({ sequencia, isActive, size = 32 }: StreakFireProps) {
  const theme = getFireTheme(sequencia);
  // isDead: apagado se nunca houve atividade OU se o período atual expirou
  const isDead = isActive !== undefined ? !isActive : sequencia === 0;
  const reduzido = usePrefersReducedMotion();
  const visivel = usePageVisible();
  const [pronto, setPronto] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const vaga = useVagaAnimada(!isDead && !reduzido && !falhou);

  const aoFicarPronto = useCallback(() => setPronto(true), []);
  const aoFalhar = useCallback(() => setFalhou(true), []);

  return (
    <div
      aria-hidden="true"
      data-fogo-rive={vaga && pronto ? 'ativo' : 'repouso'}
      style={{
        position: 'relative',
        width: size,
        height: size,
        filter: isDead ? 'none' : `drop-shadow(0 0 ${size * 0.28}px ${theme.glow}) drop-shadow(0 0 ${size * 0.14}px ${theme.glow})`,
      }}
    >
      {/* O SVG fica sempre por baixo: evita piscar a cor do arquivo e serve de plano B. */}
      <StreakFireEstatico sequencia={sequencia} isActive={!isDead} size={size} brilho={false} />
      {vaga && (
        <div style={{ position: 'absolute', inset: 0, opacity: pronto ? 1 : 0, transition: 'opacity 0.2s' }}>
          <StreakFireRive theme={theme} pausado={!visivel} onPronto={aoFicarPronto} onFalha={aoFalhar} />
        </div>
      )}
    </div>
  );
}
