'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getProfile } from '@/lib/api/profile';
import { useGroup } from '@/lib/hooks/use-group';
import type { ProfileSummary } from '@/lib/api/groups';
import { cn } from '@/lib/utils';
import './gallery-switch.css';

type GalleryType = 'duo' | 'solo';

function inicial(p?: Pick<ProfileSummary, 'firstName' | 'email'> | null) {
  return (p?.firstName?.[0] ?? p?.email?.[0] ?? '?').toUpperCase();
}

/**
 * Seletor Duo / Solo animado: o avatar da pessoa desliza até o Solo, o do parceiro
 * encolhe e some; ao voltar para o Duo os dois se reencontram com um coração.
 */
export function GallerySwitch({
  value,
  onChange,
}: {
  value: GalleryType;
  onChange: (value: GalleryType) => void;
}) {
  const { group } = useGroup();
  const { data: profile } = useQuery({ queryKey: ['profile'], queryFn: getProfile });
  // Só dispara o coração quando o usuário volta para o Duo (não na primeira renderização)
  const [reunite, setReunite] = useState(false);
  const isSolo = value === 'solo';

  const partner = group?.members.find((m) => m.profileId !== profile?.id)?.profile;
  const meInitial = inicial(profile);
  const partnerInitial = inicial(partner);

  function select(next: GalleryType) {
    if (next === value) return;
    setReunite(next === 'duo');
    onChange(next);
  }

  return (
    <div
      className={cn('gallery-switch', isSolo && 'solo', reunite && 'reunite')}
      role="group"
      aria-label="Selecionar acervo"
    >
      <div className="gs-track" />
      <div className="gs-face gs-me">{meInitial}</div>
      <div className="gs-face gs-partner">{partnerInitial}</div>
      <div className="gs-heart" aria-hidden="true">♥</div>

      <button type="button" aria-pressed={!isSolo} onClick={() => select('duo')}>
        <span className="gs-space">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="9" cy="8" r="3.3" />
            <path d="M2 20v-2a6 6 0 0 1 12 0v2M16 5a3.3 3.3 0 0 1 0 6M18 14q4 1 4 6" />
          </svg>
        </span>
        Duo
      </button>
      <button type="button" aria-pressed={isSolo} onClick={() => select('solo')}>
        <span className="gs-space">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20v-1a7 6 0 0 1 14 0v1" />
          </svg>
        </span>
        Solo
      </button>
    </div>
  );
}
