'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, Loader2, X } from 'lucide-react';
import type { GalleryType, WatchItem } from '@/types/watch-item';
import { useEditWatchItem } from './use-edit-watch-item';
import { CreateWatchItemGeneros } from './create-watch-item-generos';
import {
  DesktopNoteStepper,
  DesktopSeasons,
  DesktopStatusSelect,
  DesktopTextField,
} from './edit-watch-item-desktop-fields';

const TIPO_LABEL = { filme: 'Filme', serie: 'Série', livro: 'Livro' };

type Props = { item: WatchItem | null; gallery?: GalleryType; onClose: () => void };

/** Modal de edição para telas largas (desktop). No celular continua o bottom sheet. */
export function EditWatchItemDesktop({ item, gallery, onClose }: Props) {
  useEffect(() => {
    document.body.style.overflow = item ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [item]);

  useEffect(() => {
    if (!item) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          key={item.id}
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
            onClick={onClose}
          />
          <EditContent item={item} gallery={gallery} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function EditContent({
  item,
  gallery,
  onClose,
}: {
  item: WatchItem;
  gallery?: GalleryType;
  onClose: () => void;
}) {
  const f = useEditWatchItem({ item, gallery, onSuccess: onClose });
  const tipoLabel = TIPO_LABEL[item.tipo] ?? '';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Editar título"
      initial={{ opacity: 0, scale: 0.97, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, y: 10 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="relative z-10 flex max-h-[92vh] w-full max-w-[730px] flex-col rounded-3xl border border-white/15 bg-[#0f0f11] shadow-2xl"
    >
      <form
        id="edit-item-form-desktop"
        onSubmit={f.handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="grid min-h-0 flex-1 grid-cols-[226px_minmax(0,1fr)] gap-6 overflow-y-auto p-6 pb-4">
          {/* ── Capa ── */}
          <div className="self-start">
            <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#161618] ring-1 ring-white/10">
              {item.posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.posterUrl} alt={item.titulo} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-zinc-700">
                  <Film size={40} />
                </div>
              )}
            </div>
            <h3 className="mt-3 line-clamp-2 text-2xl font-bold leading-tight text-white">
              {item.titulo}
            </h3>
            <p className="mt-0.5 text-base text-zinc-400">
              {tipoLabel}
              {item.anoLancamento ? ` · ${item.anoLancamento}` : ''}
            </p>
          </div>

          {/* ── Campos ── */}
          <div className="flex min-w-0 flex-col gap-3.5">
            <div className="flex items-start justify-between">
              <h2 className="text-[28px] font-bold leading-none text-white">Editar título</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="text-zinc-400 transition-colors hover:text-white"
              >
                <X size={22} />
              </button>
            </div>

            <DesktopStatusSelect value={f.status} onChange={f.setStatus} />

            <div className="flex gap-3">
              <DesktopTextField
                label="Título"
                value={f.titulo}
                onChange={f.setTitulo}
                required
                className="min-w-0 flex-1"
              />
              <DesktopTextField
                label="Ano"
                type="number"
                value={f.anoLancamento}
                onChange={f.setAnoLancamento}
                className="w-[101px] shrink-0"
              />
            </div>

            <DesktopTextField
              label="Título original"
              value={f.tituloOriginal}
              onChange={f.setTituloOriginal}
            />

            {f.shouldShowNotas && (
              <div>
                <h3 className="mb-2 text-xl font-semibold text-white">Notas</h3>
                <div className="flex gap-16">
                  <DesktopNoteStepper
                    label={f.isSolo ? 'Minha nota' : 'Dele'}
                    value={f.notaDele}
                    onChange={f.setNotaDele}
                  />
                  {!f.isSolo && (
                    <DesktopNoteStepper label="Dela" value={f.notaDela} onChange={f.setNotaDela} />
                  )}
                </div>
              </div>
            )}

            {f.isSerie && (
              <DesktopSeasons
                isSolo={f.isSolo}
                temporadas={f.temporadas}
                onAdd={f.addTemporada}
                onRemove={f.removeTemporada}
                onChange={f.updateTemporadaField}
              />
            )}

            <CreateWatchItemGeneros
              generos={f.generos}
              selectedIds={f.generosIds}
              alert={f.genreAlert}
              onToggle={f.toggleGenero}
            />

            {f.errorMessage && <p className="text-sm text-red-400">{f.errorMessage}</p>}
          </div>
        </div>

        {/* ── Rodapé ── */}
        <div className="mx-6 flex items-center justify-end gap-6 border-t border-white/10 py-4">
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-white transition-opacity hover:opacity-80"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={f.isPending}
            className="flex items-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-bold text-black transition-opacity disabled:opacity-60"
          >
            {f.isPending ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Salvando...
              </>
            ) : (
              'Salvar alterações'
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
