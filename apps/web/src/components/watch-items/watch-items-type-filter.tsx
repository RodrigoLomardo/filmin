'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WatchItemTipo } from '@/types/watch-item';

type TipoFiltro = WatchItemTipo | 'todos';

type WatchItemsTypeFilterProps = {
  value: TipoFiltro;
  onChange: (value: TipoFiltro) => void;
};

const options: { label: string; value: TipoFiltro }[] = [
  { label: 'Todos', value: 'todos' },
  { label: 'Filmes', value: 'filme' },
  { label: 'Séries', value: 'serie' },
  { label: 'Livros', value: 'livro' },
];

/** Desktop: abas de texto. Mobile: menu suspenso ("Todos ▾"). */
export function WatchItemsTypeFilter({ value, onChange }: WatchItemsTypeFilterProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  return (
    <>
      {/* Desktop */}
      <div className="hidden items-center gap-7 md:flex">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={cn(
                'relative py-3 text-[15px] font-medium transition-colors',
                active ? 'text-[var(--primary)]' : 'text-zinc-300 hover:text-white',
              )}
            >
              {option.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--primary)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile */}
      <div ref={ref} className="relative md:hidden">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 text-base font-medium text-white"
        >
          {current.label}
          <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
        </button>

        {open && (
          <div className="absolute left-0 z-30 mt-2 w-40 overflow-hidden rounded-xl border border-[#2c2c30] bg-[#161618] py-1 shadow-xl">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={cn(
                  'block w-full px-3.5 py-2.5 text-left text-sm',
                  option.value === value
                    ? 'bg-white/5 text-[var(--primary)]'
                    : 'text-zinc-300 hover:bg-white/5',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
