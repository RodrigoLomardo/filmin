'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Genero } from '@/types/genero';
import { FieldLabel } from './create-watch-item-controls';

type CreateWatchItemGenerosProps = {
  generos: Genero[];
  selectedIds: string[];
  alert: boolean;
  onToggle: (id: string) => void;
};

export function CreateWatchItemGeneros({
  generos,
  selectedIds,
  alert,
  onToggle,
}: CreateWatchItemGenerosProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = generos.filter((g) => selectedIds.includes(g.id));

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  if (generos.length === 0) return null;

  return (
    <div id="generos-section" ref={ref} className="relative">
      <FieldLabel>Gêneros</FieldLabel>

      <AnimatePresence>
        {alert && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-2 text-sm text-amber-400"
          >
            Escolha ao menos um gênero
          </motion.p>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex min-h-[48px] w-full items-center gap-2 rounded-xl border bg-[#161618] px-2.5 py-2 text-left',
          alert ? 'border-amber-400/60' : 'border-[#2c2c30]',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {selected.length === 0 && (
            <span className="px-1.5 text-sm text-zinc-500">Selecionar gêneros</span>
          )}
          {selected.map((genero) => (
            <span
              key={genero.id}
              className="inline-flex items-center gap-1 rounded-full bg-[#2a2a2e] px-2.5 py-1 text-xs text-white"
            >
              {genero.nome}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Remover ${genero.nome}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(genero.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggle(genero.id);
                  }
                }}
                className="text-zinc-400 hover:text-white"
              >
                <X size={12} />
              </span>
            </span>
          ))}
        </div>
        <ChevronDown size={16} className={cn('shrink-0 text-zinc-500', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-2 max-h-56 overflow-y-auto rounded-xl border border-[#2c2c30] bg-[#161618] py-1 shadow-xl">
          {generos.map((genero) => {
            const active = selectedIds.includes(genero.id);
            return (
              <button
                key={genero.id}
                type="button"
                onClick={() => onToggle(genero.id)}
                className={cn(
                  'flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm',
                  active ? 'bg-white/5 text-white' : 'text-zinc-300 hover:bg-white/5',
                )}
              >
                {genero.nome}
                {active && <span className="text-[var(--primary)]">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
