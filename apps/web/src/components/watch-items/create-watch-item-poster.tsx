'use client';

import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type CreateWatchItemPosterProps = {
  posterUrl: string;
  onChange: (url: string) => void;
  className?: string;
};

export function CreateWatchItemPoster({
  posterUrl,
  onChange,
  className,
}: CreateWatchItemPosterProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(posterUrl);
  const hasPreview = posterUrl !== '' && failedUrl !== posterUrl;

  function openEditor() {
    setDraft(posterUrl);
    setEditing(true);
  }

  function applyCover() {
    onChange(draft.trim());
    setEditing(false);
  }

  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <button
        type="button"
        onClick={openEditor}
        className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-[#161618] ring-1 ring-white/8"
        aria-label="Alterar capa"
      >
        {hasPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterUrl}
            alt="Capa do título"
            className="h-full w-full object-cover"
            onError={() => setFailedUrl(posterUrl)}
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-600">
            <ImageIcon size={28} />
            <span className="px-2 text-center text-[11px]">Sem capa</span>
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={openEditor}
        className="hidden items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-white md:flex"
      >
        <ImageIcon size={15} />
        Alterar capa
      </button>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 md:items-center">
          <button
            type="button"
            className="absolute inset-0"
            aria-label="Fechar"
            onClick={() => {
              setDraft(posterUrl);
              setEditing(false);
            }}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[#2c2c30] bg-[#161618] p-4">
            <p className="mb-3 text-sm font-medium text-white">Alterar capa</p>
            <input
              type="url"
              inputMode="url"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="https://"
              className="mb-3 w-full rounded-xl border border-[#2c2c30] bg-[#0d0d0f] px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(posterUrl);
                  setEditing(false);
                }}
                className="rounded-lg px-3 py-2 text-sm text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={applyCover}
                className="rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-black"
              >
                Aplicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
