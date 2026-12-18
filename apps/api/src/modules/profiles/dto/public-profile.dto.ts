export class RecentWatchedItemDto {
  id: string;
  titulo: string;
  tipo: string;
  posterUrl: string | null;
  notaGeral: number | null;
  anoLancamento: number | null;
}

export class PublicProfileStatsDto {
  filmes: number;
  series: number;
  livros: number;
}

export class DuoPartnerDto {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export class PublicProfileDto {
  id: string;
  firstName: string | null;
  lastName: string | null;
  isPrivate: boolean;
  groupTipo: string | null;
  duoPartner: DuoPartnerDto | null;
  /** Sequência vigente do grupo principal (0 se vencida). */
  streakSequencia: number;
  /** Foguinho aceso: o período atual já foi cumprido. */
  streakAceso: boolean;
  stats: PublicProfileStatsDto;
  viewersCount: number;
  recentWatched: RecentWatchedItemDto[];
}
