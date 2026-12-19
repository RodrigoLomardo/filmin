'use client';

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { getWatchItems } from '@/lib/api/watch-items';
import { useIsDesktop } from '@/lib/hooks/use-is-desktop';
import { GalleryType, WatchItemStatus, WatchItemTipo } from '@/types/watch-item';
import { WatchItemCard } from './watch-item-card';
import { WatchItemPosterCard } from './watch-item-poster-card';
import { WatchItemListRow } from './watch-item-list-row';
import { filterAndSort, type AcervoSort } from './acervo-sort';
import type { AcervoView } from './use-acervo-view';
import { Film, User } from 'lucide-react';

// ─── Tipos ────────────────────────────────────────────────────────────────────

type WatchItemsListProps = {
  status?: WatchItemStatus;
  tipo?: WatchItemTipo | 'todos';
  direction?: number;
  gallery?: GalleryType;
  view?: AcervoView;
  sort?: AcervoSort;
  search?: string;
};

// ─── Variantes de slide direcional ───────────────────────────────────────────

const slideVariants = {
  enter: (dir: number) => ({
    x: dir > 0 ? '100%' : dir < 0 ? '-100%' : 0,
    opacity: dir === 0 ? 0 : 1,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      x: { type: 'spring' as const, stiffness: 360, damping: 36 },
      opacity: { duration: 0.22, ease: 'easeOut' as const },
    },
  },
  exit: (dir: number) => ({
    x: dir > 0 ? '-38%' : dir < 0 ? '38%' : 0,
    opacity: 0,
    transition: {
      x: { duration: 0.2, ease: [0.32, 0, 0.67, 0] as [number, number, number, number] },
      opacity: { duration: 0.15 },
    },
  }),
};

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="flex overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
      <div className="w-[3px] flex-shrink-0 skeleton" />
      <div className="flex-shrink-0 p-3 pr-2">
        <div className="h-[90px] w-[60px] rounded-xl skeleton" />
      </div>
      <div className="flex flex-1 flex-col justify-between p-3">
        <div className="space-y-2">
          <div className="h-4 w-3/4 rounded-full skeleton" />
          <div className="h-3 w-1/3 rounded-full skeleton" />
        </div>
        <div className="flex gap-2">
          <div className="h-3 w-16 rounded-full skeleton" />
          <div className="h-3 w-12 rounded-full skeleton" />
        </div>
      </div>
    </div>
  );
}

function SkeletonPoster() {
  return (
    <div>
      <div className="aspect-[2/3] w-full rounded-xl skeleton" />
      <div className="mt-3 h-4 w-3/4 rounded-full skeleton" />
      <div className="mt-2 h-3 w-1/3 rounded-full skeleton" />
    </div>
  );
}

function SkeletonRow() {
  return (
    <div className="flex gap-4 border-b border-white/10 py-4">
      <div className="h-[84px] w-14 rounded-lg skeleton" />
      <div className="flex-1 space-y-2 pt-1">
        <div className="h-4 w-1/2 rounded-full skeleton" />
        <div className="h-3 w-1/4 rounded-full skeleton" />
      </div>
    </div>
  );
}

// ─── Empty state ─────────────────────────────────────────────────────────────

function EmptyState({
  direction,
  gallery,
  searching,
}: {
  direction: number;
  gallery?: GalleryType;
  searching: boolean;
}) {
  const isSolo = gallery === 'solo';

  return (
    <AnimatePresence custom={direction} mode="popLayout">
      <motion.div
        key={`empty-solo-${isSolo}`}
        custom={direction}
        variants={slideVariants}
        initial="enter"
        animate="center"
        exit="exit"
        className="flex flex-col items-center gap-3 py-14 text-center"
        style={{ willChange: 'transform, opacity' }}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 ring-1 ring-zinc-800">
          {isSolo ? (
            <User size={20} className="text-zinc-600" />
          ) : (
            <Film size={20} className="text-zinc-600" />
          )}
        </div>
        <p className="text-sm text-zinc-600">
          {isSolo && !searching
            ? 'Sua galeria solo está vazia. Adicione itens aqui!'
            : 'Nenhum item encontrado.'}
        </p>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Componente ──────────────────────────────────────────────────────────────

export function WatchItemsList({
  status,
  tipo = 'todos',
  direction = 0,
  gallery,
  view = 'cards',
  sort = 'recentes',
  search = '',
}: WatchItemsListProps) {
  const isDesktop = useIsDesktop();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['watch-items', status, tipo, gallery],
    queryFn: () =>
      getWatchItems({
        page: 1,
        limit: 50,
        status,
        tipo: tipo === 'todos' ? undefined : tipo,
        sortBy: 'createdAt',
        gallery,
      }),
  });

  const items = useMemo(
    () => filterAndSort(data?.data ?? [], search, sort),
    [data, search, sort],
  );

  // Grade de capas no desktop, cards horizontais no mobile, ou lista nos dois
  const layout = view === 'list' ? 'list' : isDesktop ? 'poster' : 'card';

  const gridClass = {
    list: 'flex flex-col',
    poster: 'grid grid-cols-4 gap-x-5 gap-y-8 lg:grid-cols-6',
    card: 'grid gap-3',
  }[layout];

  if (isLoading) {
    const Skeleton = { list: SkeletonRow, poster: SkeletonPoster, card: SkeletonCard }[layout];
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        className={gridClass}
      >
        {Array.from({ length: layout === 'poster' ? 6 : 4 }).map((_, i) => (
          <Skeleton key={i} />
        ))}
      </motion.div>
    );
  }

  if (isError) {
    return <p className="text-sm text-red-400">Erro: {error.message}</p>;
  }

  if (!items.length) {
    return <EmptyState direction={direction} gallery={gallery} searching={search.trim() !== ''} />;
  }

  return (
    <AnimatePresence custom={direction} mode="popLayout">
      <motion.div
        key={`${status}-${tipo}-${gallery}-${layout}`}
        custom={direction}
        variants={slideVariants}
        initial="enter"
        animate="center"
        exit="exit"
        className={gridClass}
        style={{ willChange: 'transform, opacity' }}
      >
        {items.map((item, index) => {
          if (layout === 'list') {
            return <WatchItemListRow key={item.id} item={item} index={index} gallery={gallery} />;
          }
          if (layout === 'poster') {
            return <WatchItemPosterCard key={item.id} item={item} index={index} gallery={gallery} />;
          }
          return <WatchItemCard key={item.id} item={item} index={index} gallery={gallery} />;
        })}
      </motion.div>
    </AnimatePresence>
  );
}
