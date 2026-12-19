'use client';

import { useSyncExternalStore } from 'react';

export type AcervoView = 'cards' | 'list';

// A escolha de visão fica salva no aparelho
const STORAGE_KEY = 'filmin:acervo-view';
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  function onStorage(e: StorageEvent) {
    if (e.key === STORAGE_KEY) callback();
  }
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): AcervoView {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

function setView(view: AcervoView) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Sem acesso ao armazenamento: a escolha vale só até recarregar
  }
  listeners.forEach((l) => l());
}

export function useAcervoView(): [AcervoView, (view: AcervoView) => void] {
  const view = useSyncExternalStore(subscribe, getSnapshot, () => 'cards' as AcervoView);
  return [view, setView];
}
