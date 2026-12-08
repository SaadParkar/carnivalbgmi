export type TournamentStatus = 'Upcoming' | 'Live' | 'Finished';
export type TournamentStage = 'Qualifier' | 'Final';
export type TeamGroup = 'A' | 'B';
export type ActiveGroupFilter = 'ALL' | TeamGroup;
export type PublishTransitionType = 'chicken_dinner' | 'stinger' | 'leaderboard_sweep';

export type PointsTable = Record<string, number>;

export type WinnerCeremonyMode = 'fullscreen' | 'banner';

export interface TournamentConfig {
  name: string;
  subtitle: string;
  tagline: string;
  standbyHeadline: string;
  standbyNote: string;
  prizePool: string;
  eventDate: string;
  venue: string;
  totalMatches: number;
  currentMatch: number;
  status: TournamentStatus;
  pointsTable: PointsTable;
  killPoint: number;
  liveVisible: boolean;
  stage: TournamentStage;
  activeGroup?: ActiveGroupFilter;
  transitionType: PublishTransitionType;
  lastPublishId: string;
  lastPublishedMatch: number;
  winnerTeamId?: string;
  winnerTeamName?: string;
  winnerTeamTag?: string;
  winnerTitle?: string;
  winnerShowOnLive?: boolean;
  winnerCeremonyMode?: WinnerCeremonyMode;
  winnerAnnounceId?: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface Team {
  id: string;
  name: string;
  tag: string;
  logoUrl: string;
  players: string[];
  slot?: number;
  group?: TeamGroup;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchTeamResult {
  teamId: string;
  placement: number;
  kills: number;
  placementPts: number;
  killPts: number;
  total: number;
}

export interface MatchDocument {
  id: string;
  matchNumber: number;
  mapName: string;
  group?: ActiveGroupFilter;
  results: MatchTeamResult[];
  publishedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Standing {
  teamId: string;
  teamName: string;
  teamTag: string;
  logoUrl: string;
  players: string[];
  slot?: number;
  group?: TeamGroup;
  matchesPlayed: number;
  placementPoints: number;
  killPoints: number;
  totalPoints: number;
  totalKills: number;
  chickenDinners: number;
  lastMatchDelta: number;
  lastMatchPlacement: number;
  lastMatchKills: number;
  isLatestWinner: boolean;
  rank: number;
  updatedAt?: unknown;
}

export interface AdminUser {
  email: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  details: string;
  actorEmail: string;
  createdAt?: unknown;
}

export interface DraftMatchEntry {
  teamId: string;
  placement: string; // empty string or '1'..'20'
  kills: string; // '0' or positive integer string
}

export interface TopFraggerRow {
  rank: number;
  teamId: string;
  teamName: string;
  teamTag: string;
  logoUrl: string;
  players: string[];
  totalKills: number;
  killPoints: number;
  matchesPlayed: number;
  avgKills: number;
  bestMatchKills: number;
  chickenDinners: number;
}
