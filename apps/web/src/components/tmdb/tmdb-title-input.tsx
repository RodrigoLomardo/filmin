'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search } from 'lucide-react';
import { useTmdbSearch } from '@/lib/hooks/use-tmdb-search';
import { TmdbResultItem } from './tmdb-result-item';
import type { TmdbResult } from '@/types/tmdb';
import type { WatchItemTipo } from '@/types/watch-item';

interface TmdbTitleInputProps {
  tipo: WatchItemTipo;
  value: string;
  onChange: (v: string) => void;
  onSelect: (result: TmdbResult) => void;
  required?: boolean;
}

export function TmdbTitleInput({ tipo, value, onChange, onSelect, required }: TmdbTitleInputProps) {
  const [open, setOpen] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const justSelectedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const searchEnabled = tipo !== 'livro';

  // Debounce 300ms — ignora a primeira mudança após uma seleção
  useEffect(() => {
    if (!searchEnabled) return;
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }
    const t = setTimeout(() => setDebouncedQuery(value), 300);
    return () => clearTimeout(t);
  }, [value, searchEnabled]);

  const dropdownOpen = open && searchEnabled && debouncedQuery.trim().length > 2;

  // Fecha ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data: results = [], isFetching } = useTmdbSearch(
    searchEnabled ? debouncedQuery : '',
    tipo,
  );

  function handleChange(v: string) {
    justSelectedRef.current = false;
    setOpen(true);
    onChange(v);
  }

  function handleSelect(result: TmdbResult) {
    justSelectedRef.current = true;
    setOpen(false);
    setDebouncedQuery('');
    onSelect(result);
  }

  return (
    <div ref={containerRef} className="relative">
      <p className="mb-1.5 text-sm font-medium text-white">
        Título
        {required && <span className="ml-0.5 text-[var(--primary)]">*</span>}
      </p>

      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          required={required}
          className="w-full rounded-xl border border-[#2c2c30] bg-[#161618] py-3 pl-10 pr-10 text-sm text-white outline-none focus:border-[var(--primary)]"
        />
        {searchEnabled && isFetching && (
          <Loader2 size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[var(--primary)]" />
        )}
      </div>

      {/* Dropdown de sugestões TMDB */}
      <AnimatePresence>
        {dropdownOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-[#2c2c30] bg-[#161618] shadow-xl max-md:left-auto max-md:right-0 max-md:w-[calc(100vw-2.5rem)]"
          >
            {results.length === 0 && !isFetching && (
              <p className="px-4 py-5 text-center text-sm text-zinc-600">
                Nenhum resultado encontrado
              </p>
            )}
            <div className="max-h-64 overflow-y-auto py-1">
              {results.map((result) => (
                <TmdbResultItem
                  key={result.tmdbId}
                  result={result}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
