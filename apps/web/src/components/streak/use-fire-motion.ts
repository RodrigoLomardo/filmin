'use client';

import { useEffect, useId, useSyncExternalStore } from 'react';

function assinar(consulta: () => MediaQueryList) {
  return (aviso: () => void) => {
    const mq = consulta();
    mq.addEventListener('change', aviso);
    return () => mq.removeEventListener('change', aviso);
  };
}

const reduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)');

/** Preferência do sistema por menos movimento. No servidor assume que não há. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    assinar(reduzido),
    () => reduzido().matches,
    () => false,
  );
}

/** Falso enquanto a aba está oculta. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    (aviso) => {
      document.addEventListener('visibilitychange', aviso);
      return () => document.removeEventListener('visibilitychange', aviso);
    },
    () => document.visibilityState !== 'hidden',
    () => true,
  );
}

/** Máximo de foguinhos animados ao mesmo tempo na página. */
export const MAX_ANIMADOS = 3;

// Fila de quem pede animação, na ordem de chegada: só os 3 primeiros recebem vaga.
let fila: string[] = [];
const ouvintes = new Set<() => void>();

function mudarFila(nova: string[]) {
  fila = nova;
  ouvintes.forEach((o) => o());
}

function observarFila(aviso: () => void) {
  ouvintes.add(aviso);
  return () => {
    ouvintes.delete(aviso);
  };
}

/** Pede uma vaga de animação. Só devolve true depois de montar e com vaga livre; libera ao desmontar. */
export function useVagaAnimada(quer: boolean): boolean {
  const id = useId();

  useEffect(() => {
    if (!quer) return;
    mudarFila([...fila, id]);
    return () => mudarFila(fila.filter((x) => x !== id));
  }, [quer, id]);

  return useSyncExternalStore(
    observarFila,
    () => fila.indexOf(id) !== -1 && fila.indexOf(id) < MAX_ANIMADOS,
    () => false,
  );
}
