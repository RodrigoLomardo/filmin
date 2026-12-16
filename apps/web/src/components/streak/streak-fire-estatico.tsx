import { FIRE_TIERS, getFireTheme } from './fire-tiers';

interface StreakFireEstaticoProps {
  sequencia: number;
  /** Sobrescreve o estado vivo/apagado. Se omitido, usa sequencia === 0. */
  isActive?: boolean;
  size?: number;
  /** Desliga o brilho quando o contêiner de fora já desenha o seu. */
  brilho?: boolean;
}

/** Foguinho em SVG, na pose de repouso. Decorativo: fica fora da leitura e do foco. */
export function StreakFireEstatico({ sequencia, isActive, size = 32, brilho = true }: StreakFireEstaticoProps) {
  const apagado = isActive !== undefined ? !isActive : sequencia === 0;
  const theme = apagado ? FIRE_TIERS[0].theme : getFireTheme(sequencia);

  return (
    <svg
      viewBox="0 0 500 500"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-fogo="estatico"
      data-cor={theme.outer}
      style={{
        display: 'block',
        filter:
          apagado || !brilho
            ? undefined
            : `drop-shadow(0 0 ${size * 0.28}px ${theme.glow}) drop-shadow(0 0 ${size * 0.14}px ${theme.glow})`,
      }}
    >
      <path
        fill={theme.outer}
        d="M216.5 98C197.83 98 189.25 131 164.29 192.97C139.33 254.93 121.14 296.74 128.49 366.77C137.44 462.12 246.45 462.12 246.45 462.12C246.45 462.12 343.34 464.63 365.15 366.77C378.05 308.95 317.84 163.8 297.46 163.8C277.07 163.8 283.95 202.49 266.59 203.16C249.24 203.82 239.75 98 216.5 98Z"
      />
      <path
        fill={theme.core}
        d="M218.81 192.67C199.56 192.67 182.3 263.58 171.72 302.89C141 428.29 244.42 428.29 244.42 428.29C244.42 428.29 312.3 430.83 322.05 373.2C331.8 315.57 297.72 237.64 286.75 237.64C277.35 237.1 275.67 267.84 265.23 267.84C254.8 267.84 238.06 192.67 218.81 192.67Z"
      />
    </svg>
  );
}
