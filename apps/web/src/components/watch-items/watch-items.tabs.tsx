'use client';

import { motion } from 'framer-motion';
import { WatchItemStatus } from '@/types/watch-item';
import { cn } from '@/lib/utils';

type WatchItemsTabsProps = {
  value: WatchItemStatus;
  onChange: (value: WatchItemStatus) => void;
};

const tabs: { label: string; value: WatchItemStatus }[] = [
  { label: 'Vistos', value: 'assistido' },
  { label: 'Vendo', value: 'assistindo' },
  { label: 'Quero ver', value: 'quero_assistir' },
  { label: 'Drops', value: 'abandonado' },
];

/** Abas de status com sublinhado rosa na aba ativa. */
export function WatchItemsTabs({ value, onChange }: WatchItemsTabsProps) {
  return (
    <div
      role="tablist"
      className="flex w-full justify-between border-b border-white/10 [-ms-overflow-style:none] [scrollbar-width:none] md:justify-start md:gap-10 [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'relative whitespace-nowrap py-3 text-base font-medium transition-colors',
              active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            {tab.label}
            {active && (
              <motion.span
                layoutId="status-tab-indicator"
                className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--primary)]"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
