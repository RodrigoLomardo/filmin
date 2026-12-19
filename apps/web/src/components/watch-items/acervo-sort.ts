import type { WatchItem } from '@/types/watch-item';

export type AcervoSort = 'recentes' | 'antigos' | 'nota' | 'titulo';

export const SORT_OPTIONS: { value: AcervoSort; label: string }[] = [
  { value: 'recentes', label: 'Recentes' },
  { value: 'antigos', label: 'Antigos' },
  { value: 'nota', label: 'Maior nota' },
  { value: 'titulo', label: 'Título (A–Z)' },
];

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function notaDe(item: WatchItem) {
  return Number(item.notaGeral ?? item.notaDele ?? item.notaDela ?? -1);
}

/** Filtra pela busca (sem acento) e ordena. Não altera a lista original. */
export function filterAndSort(items: WatchItem[], search: string, sort: AcervoSort) {
  const termo = normalizar(search.trim());
  const filtrados = termo
    ? items.filter(
        (i) =>
          normalizar(i.titulo).includes(termo) ||
          normalizar(i.tituloOriginal ?? '').includes(termo),
      )
    : [...items];

  filtrados.sort((a, b) => {
    switch (sort) {
      case 'antigos':
        return a.createdAt.localeCompare(b.createdAt);
      case 'nota':
        return notaDe(b) - notaDe(a);
      case 'titulo':
        return a.titulo.localeCompare(b.titulo, 'pt-BR');
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  return filtrados;
}
