'use client';

import { useRef, useState } from 'react';
import { WatchItemsList } from './watch-item-list';
import { WatchItemsTabs } from './watch-items.tabs';
import { WatchItemsTypeFilter } from './watch-items-type-filter';
import { GallerySwitch } from './gallery-switch';
import { SortMenu, ViewToggle } from './watch-items-toolbar';
import { useAcervoView } from './use-acervo-view';
import type { AcervoSort } from './acervo-sort';
import { useGroup } from '@/lib/hooks/use-group';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { WatchItemStatus, WatchItemTipo } from '@/types/watch-item';

type GalleryType = 'duo' | 'solo';

const STATUS_TABS: WatchItemStatus[] = [
  'assistido',
  'assistindo',
  'quero_assistir',
  'abandonado',
];

export function WatchItemsDashboard() {
  const { hasSoloGallery } = useGroup();

  const [gallery, setGallery] = useState<GalleryType>('duo');
  const [statusIndex, setStatusIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [tipo, setTipo] = useState<WatchItemTipo | 'todos'>('todos');
  const [sort, setSort] = useState<AcervoSort>('recentes');
  const [search, setSearch] = useState('');
  const [view, setView] = useAcervoView();

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swipeLocked = useRef(false);

  const status = STATUS_TABS[statusIndex];

  function handleGalleryChange(next: GalleryType) {
    setGallery(next);
    setStatusIndex(0);
    setDirection(0);
    setTipo('todos');
  }

  function changeStatusIndex(newIndex: number) {
    if (newIndex < 0 || newIndex >= STATUS_TABS.length) return;
    if (swipeLocked.current) return;
    swipeLocked.current = true;
    setTimeout(() => { swipeLocked.current = false; }, 380);
    setDirection(newIndex > statusIndex ? 1 : -1);
    setStatusIndex(newIndex);
  }

  function handleTabChange(newStatus: WatchItemStatus) {
    const newIndex = STATUS_TABS.indexOf(newStatus);
    if (newIndex !== -1) changeStatusIndex(newIndex);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStart.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;

    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    if (dx > 0) changeStatusIndex(statusIndex - 1);
    else changeStatusIndex(statusIndex + 1);
  }

  return (
    <section className="flex flex-col gap-4 md:gap-5">
      {/* ── Título, galeria e (desktop) busca + adicionar ── */}
      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-4 md:flex">
          <label className="flex w-[290px] items-center gap-2.5 rounded-lg border border-white/10 bg-[#161618] px-3.5 py-2.5 focus-within:border-[var(--primary)]">
            <Search size={16} className="shrink-0 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar no acervo"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
            />
          </label>
          <Link
            href="/cadastro"
            className="flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus size={16} />
            Adicionar
          </Link>
        </div>

        {hasSoloGallery && (
          <div className="ml-auto">
            <GallerySwitch value={gallery} onChange={handleGalleryChange} />
          </div>
        )}
      </div>

      <WatchItemsTabs value={status} onChange={handleTabChange} />

      {/* ── Filtro por tipo, ordenação e visão ── */}
      <div className="flex items-center justify-between md:border-b md:border-white/10">
        <WatchItemsTypeFilter value={tipo} onChange={setTipo} />
        <div className="flex items-center gap-4">
          <SortMenu value={sort} onChange={setSort} />
          <span className="h-5 w-px bg-white/15" />
          <ViewToggle value={view} onChange={setView} />
        </div>
      </div>

      <div
        className="min-h-[45svh] overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <WatchItemsList
          status={status}
          tipo={tipo}
          direction={direction}
          gallery={gallery}
          view={view}
          sort={sort}
          search={search}
        />
      </div>
    </section>
  );
}
