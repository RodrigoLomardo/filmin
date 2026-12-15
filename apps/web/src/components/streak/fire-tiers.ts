// Faixas do foguinho: cores e rótulos por tamanho da sequência.

export interface FireTheme {
  outer: string;
  mid: string;
  core: string;
  glow: string;
  glowRgb: string;
}

export const FIRE_TIERS: { min: number; max: number | null; theme: FireTheme; label: string; emoji: string }[] = [
  {
    min: 0, max: 0,
    label: 'Sem sequência',
    emoji: '💤',
    theme: {
      outer: '#3f3f46',
      mid: '#27272a',
      core: '#52525b',
      glow: 'transparent',
      glowRgb: '0,0,0',
    },
  },
  {
    min: 1, max: 9,
    label: 'Iniciante',
    emoji: '🔥',
    theme: {
      outer: '#ff6b1a',
      mid: '#ff3d00',
      core: '#ffe066',
      glow: 'rgba(255,107,26,0.55)',
      glowRgb: '255,107,26',
    },
  },
  {
    min: 10, max: 29,
    label: 'Aquecendo',
    emoji: '🔥',
    theme: {
      outer: '#facc15',
      mid: '#f59e0b',
      core: '#fef9c3',
      glow: 'rgba(250,204,21,0.55)',
      glowRgb: '250,204,21',
    },
  },
  {
    min: 30, max: 59,
    label: 'Em chamas',
    emoji: '🔥',
    theme: {
      outer: '#38bdf8',
      mid: '#0ea5e9',
      core: '#e0f2fe',
      glow: 'rgba(56,189,248,0.55)',
      glowRgb: '56,189,248',
    },
  },
  {
    min: 60, max: 99,
    label: 'Lendário',
    emoji: '🔥',
    theme: {
      outer: '#c084fc',
      mid: '#a855f7',
      core: '#fae8ff',
      glow: 'rgba(192,132,252,0.6)',
      glowRgb: '192,132,252',
    },
  },
  {
    min: 100, max: null,
    label: 'Transcendente',
    emoji: '🔥',
    theme: {
      outer: '#ff2ea6',
      mid: '#f9126e',
      core: '#ffe6f3',
      glow: 'rgba(255,46,166,0.65)',
      glowRgb: '255,46,166',
    },
  },
];

export function getFireTheme(sequencia: number): FireTheme {
  const tier = FIRE_TIERS.find(
    (t) => sequencia >= t.min && (t.max === null || sequencia <= t.max),
  );
  return tier?.theme ?? FIRE_TIERS[1].theme;
}

export function getTierLabel(sequencia: number): string {
  const tier = FIRE_TIERS.find(
    (t) => sequencia >= t.min && (t.max === null || sequencia <= t.max),
  );
  return tier?.label ?? '';
}
