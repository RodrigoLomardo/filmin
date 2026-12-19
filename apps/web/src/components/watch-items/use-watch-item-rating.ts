'use client';

import { useGroupTipo } from '@/lib/hooks/use-group-tipo';
import type { GalleryType, WatchItem } from '@/types/watch-item';

export const TIPO_LABEL: Record<string, string> = {
  filme: 'Filme',
  serie: 'Série',
  livro: 'Livro',
};

/** Nota com uma casa decimal e vírgula (9,0 / 7,8). */
export function formatNota(nota: number | string) {
  return Number(nota).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/**
 * Qual nota mostrar no card.
 * Solo: notaDele (ou notaDela se for a única preenchida) ou notaGeral.
 * Duo: notaGeral.
 */
export function useWatchItemRating(item: WatchItem, gallery?: GalleryType) {
  const groupTipo = useGroupTipo();
  const isFilmeOuLivro = item.tipo === 'filme' || item.tipo === 'livro';
  const isSoloView = gallery === 'solo';

  const rating = isFilmeOuLivro
    ? isSoloView
      ? (item.notaDele ?? item.notaDela ?? item.notaGeral)
      : groupTipo === 'duo'
        ? item.notaGeral
        : item.notaDele
    : item.notaGeral;

  // Oculta o aviso de "Aguardando parceiro" na galeria solo
  const showAwaitingBadge = !isSoloView && item.ratingStatus === 'awaiting_partner';

  return { rating, showAwaitingBadge };
}
