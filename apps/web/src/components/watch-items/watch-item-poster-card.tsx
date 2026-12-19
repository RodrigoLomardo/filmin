'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Clock, Film, Star, Tv } from 'lucide-react';
import type { GalleryType, WatchItem } from '@/types/watch-item';
import { EditWatchItemModal } from './edit-watch-item-modal';
import { TIPO_LABEL, formatNota, useWatchItemRating } from './use-watch-item-rating';

const TIPO_ICON = { filme: Film, serie: Tv, livro: BookOpen };

type Props = { item: WatchItem; index: number; gallery?: GalleryType };

/** Card de capa (grade do desktop): capa grande com título, tipo/ano e nota embaixo. */
export function WatchItemPosterCard({ item, index, gallery }: Props) {
  const [editOpen, setEditOpen] = useState(false);
  const { rating, showAwaitingBadge } = useWatchItemRating(item, gallery);
  const Icon = TIPO_ICON[item.tipo] ?? Film;

  return (
    <>
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: Math.min(index, 12) * 0.03, ease: [0.23, 1, 0.32, 1] }}
        onClick={() => setEditOpen(true)}
        className="group block w-full text-left"
      >
        <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#161618] ring-1 ring-white/10 transition-all duration-200 group-hover:ring-white/30">
          {item.posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.posterUrl}
              alt={item.titulo}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-700">
              <Icon size={36} />
            </div>
          )}
        </div>

        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="line-clamp-2 text-base font-semibold leading-snug text-white">
              {item.titulo}
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              {TIPO_LABEL[item.tipo]}
              {item.anoLancamento ? ` · ${item.anoLancamento}` : ''}
            </p>
          </div>

          {showAwaitingBadge ? (
            <span
              title="Aguardando parceiro"
              className="mt-0.5 flex shrink-0 items-center gap-1 text-xs text-amber-400"
            >
              <Clock size={12} />
            </span>
          ) : (
            rating != null && (
              <span className="mt-0.5 flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-white">
                <Star size={12} className="text-[var(--primary)]" fill="currentColor" />
                {formatNota(rating)}
              </span>
            )
          )}
        </div>
      </motion.button>

      <EditWatchItemModal
        item={editOpen ? item : null}
        gallery={gallery}
        onClose={() => setEditOpen(false)}
      />
    </>
  );
}
