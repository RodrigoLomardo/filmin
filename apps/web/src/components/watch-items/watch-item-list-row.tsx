'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Clock, Film, Star, Tv } from 'lucide-react';
import type { GalleryType, WatchItem } from '@/types/watch-item';
import { EditWatchItemModal } from './edit-watch-item-modal';
import { TIPO_LABEL, formatNota, useWatchItemRating } from './use-watch-item-rating';

const TIPO_ICON = { filme: Film, serie: Tv, livro: BookOpen };

type Props = { item: WatchItem; index: number; gallery?: GalleryType };

/** Linha da visão em lista: miniatura, título, tipo/ano, gêneros e nota à direita. */
export function WatchItemListRow({ item, index, gallery }: Props) {
  const [editOpen, setEditOpen] = useState(false);
  const { rating, showAwaitingBadge } = useWatchItemRating(item, gallery);
  const Icon = TIPO_ICON[item.tipo] ?? Film;

  return (
    <>
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: Math.min(index, 10) * 0.03, ease: [0.23, 1, 0.32, 1] }}
        onClick={() => setEditOpen(true)}
        className="flex w-full items-start gap-4 border-b border-white/10 py-4 text-left transition-colors last:border-b-0 hover:bg-white/[0.02]"
      >
        <div className="h-[84px] w-14 shrink-0 overflow-hidden rounded-lg bg-[#161618] ring-1 ring-white/10">
          {item.posterUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.posterUrl} alt={item.titulo} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-700">
              <Icon size={20} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold leading-snug text-white">{item.titulo}</p>
          <p className="mt-1 text-sm text-zinc-400">
            {TIPO_LABEL[item.tipo]}
            {item.anoLancamento ? ` · ${item.anoLancamento}` : ''}
          </p>
          {item.generos.length > 0 && (
            <p className="mt-1 truncate text-sm text-zinc-400">
              {item.generos
                .slice(0, 3)
                .map((g) => g.nome)
                .join(' · ')}
            </p>
          )}
        </div>

        {showAwaitingBadge ? (
          <span className="mt-1 flex shrink-0 items-center gap-1 text-xs text-amber-400">
            <Clock size={12} />
            Aguardando
          </span>
        ) : (
          rating != null && (
            <span className="mt-1 flex shrink-0 items-center gap-1.5 text-[15px] font-bold tabular-nums text-white">
              <Star size={13} className="text-[var(--primary)]" fill="currentColor" />
              {formatNota(rating)}
            </span>
          )
        )}
      </motion.button>

      <EditWatchItemModal
        item={editOpen ? item : null}
        gallery={gallery}
        onClose={() => setEditOpen(false)}
      />
    </>
  );
}
