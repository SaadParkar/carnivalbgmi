import type {
  ActiveGroupFilter,
  DraftMatchEntry,
  MatchDocument,
  MatchTeamResult,
  PointsTable,
  Standing,
  Team,
  TeamGroup,
  TopFraggerRow,
  TournamentConfig,
} from '../types/tournament';

export function normalizeTeamGroup(group: unknown, fallback: TeamGroup = 'A'): TeamGroup {
  if (typeof group === 'string') {
    const clean = group.trim().toUpperCase();
    if (clean === 'B' || clean === 'GROUP B' || clean === 'GRP B' || clean === '2') {
      return 'B';
    }
    if (clean === 'A' || clean === 'GROUP A' || clean === 'GRP A' || clean === '1') {
      return 'A';
    }
  }
  return fallback;
}

export function normalizeActiveGroup(
  group: unknown,
  fallback: ActiveGroupFilter = 'ALL'
): ActiveGroupFilter {
  if (group === 'A' || group === 'B' || group === 'ALL') return group;
  if (typeof group === 'string') {
    const clean = group.trim().toUpperCase();
    if (clean === 'A' || clean === 'GROUP A') return 'A';
    if (clean === 'B' || clean === 'GROUP B') return 'B';
    if (clean === 'ALL') return 'ALL';
  }
  return fallback;
}

export const DEFAULT_POINTS_TABLE: PointsTable = {
  '1': 10,
  '2': 6,
  '3': 5,
  '4': 4,
  '5': 3,
  '6': 2,
  '7': 1,
  '8': 1,
  '9': 0,
  '10': 0,
  '11': 0,
  '12': 0,
  '13': 0,
  '14': 0,
  '15': 0,
  '16': 0,
  '17': 0,
  '18': 0,
  '19': 0,
  '20': 0,
};

export function normalizeSlotNumber(slot: unknown, fallback = 20): number {
  const num = Number(slot);
  if (Number.isInteger(num) && num >= 1 && num <= 25) return num;
  return Math.max(1, Math.min(25, Math.trunc(fallback)));
}

export function sortTeamsBySlot(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    const slotA = typeof a.slot === 'number' ? a.slot : 999;
    const slotB = typeof b.slot === 'number' ? b.slot : 999;
    if (slotA !== slotB) return slotA - slotB;
    return a.name.localeCompare(b.name);
  });
}

export function getNextAvailableSlot(teams: Team[], maxTeams = 20): number {
  const used = new Set(teams.map((t) => t.slot).filter((s): s is number => typeof s === 'number'));
  for (let i = 1; i <= maxTeams; i += 1) {
    if (!used.has(i)) return i;
  }
  return Math.min(25, teams.length + 1);
}

export const DEFAULT_TOURNAMENT_CONFIG: TournamentConfig = {
  name: 'BGMI TOURNAMENT - Carnival 2026',
  subtitle: 'Battlegrounds Mobile India',
  tagline: 'Who will claim the Chicken Dinner?',
  standbyHeadline: 'MATCH STARTING SOON',
  standbyNote: 'Squads are joining the custom lobby. Official standings go live immediately after match verification.',
  prizePool: 'Rs 3000',
  eventDate: '8 Dec, 10 AM onwards',
  venue: 'SIES College Campus Grounds',
  totalMatches: 4,
  currentMatch: 3,
  status: 'Live',
  pointsTable: DEFAULT_POINTS_TABLE,
  killPoint: 1,
  liveVisible: true,
  stage: 'Qualifier',
  activeGroup: 'ALL',
  transitionType: 'chicken_dinner',
  lastPublishId: 'seed_initial',
  lastPublishedMatch: 3,
  winnerTeamId: '',
  winnerTeamName: '',
  winnerTeamTag: '',
  winnerTitle: 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026',
  winnerShowOnLive: false,
  winnerCeremonyMode: 'fullscreen',
  winnerAnnounceId: '',
};

export function getPlacementPoints(placement: number, pointsTable: PointsTable): number {
  if (!Number.isInteger(placement) || placement < 1 || placement > 20) return 0;
  const val = pointsTable[String(placement)];
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
}

export function calculateMatchEntry(
  teamId: string,
  placement: number,
  kills: number,
  pointsTable: PointsTable,
  killPoint: number
): MatchTeamResult {
  const safePlacement = Math.trunc(placement);
  const safeKills = Math.max(0, Math.trunc(kills));
  const placementPts = getPlacementPoints(safePlacement, pointsTable);
  const killPts = Math.round(safeKills * killPoint * 100) / 100;
  const total = Math.round((placementPts + killPts) * 100) / 100;
  return {
    teamId,
    placement: safePlacement,
    kills: safeKills,
    placementPts,
    killPts,
    total,
  };
}

export interface MatchValidationResult {
  valid: boolean;
  errors: string[];
  parsedResults: MatchTeamResult[];
}

export function validateMatchEntries(
  entries: DraftMatchEntry[],
  pointsTable: PointsTable,
  killPoint: number,
  maxTeams = 20
): MatchValidationResult {
  const errors: string[] = [];
  const seenPlacements = new Map<number, string>();
  const parsedResults: MatchTeamResult[] = [];

  for (const entry of entries) {
    const rawPlacement = entry.placement.trim();
    const rawKills = entry.kills.trim();

    // Skip untouched blank row (no placement and blank/0 kills)
    if (rawPlacement === '' && (rawKills === '' || rawKills === '0')) {
      continue;
    }

    const killsNum = rawKills === '' ? 0 : Number(rawKills);
    if (!Number.isInteger(killsNum) || killsNum < 0 || killsNum > 100) {
      errors.push(
        `Kills "${entry.kills}"${rawPlacement ? ` for placement #${rawPlacement}` : ''} must be an integer between 0 and 100.`
      );
      continue;
    }

    // Allow kills-only entry when placement is omitted or explicitly 0
    if (rawPlacement === '' || rawPlacement === '0') {
      parsedResults.push(calculateMatchEntry(entry.teamId, 0, killsNum, pointsTable, killPoint));
      continue;
    }

    const placementNum = Number(rawPlacement);
    if (!Number.isInteger(placementNum) || placementNum < 1 || placementNum > maxTeams) {
      errors.push(`Placement "${rawPlacement}" must be a whole number between 1 and ${maxTeams}.`);
      continue;
    }

    if (seenPlacements.has(placementNum)) {
      errors.push(`Duplicate placement #${placementNum} detected. Each placement can only be assigned once per match.`);
    } else {
      seenPlacements.set(placementNum, entry.teamId);
    }

    parsedResults.push(calculateMatchEntry(entry.teamId, placementNum, killsNum, pointsTable, killPoint));
  }

  if (parsedResults.length === 0 && errors.length === 0) {
    errors.push('Enter placement or kill data for at least one team before publishing.');
  }

  // Keep placed teams ordered #1..#20 first, followed by kills-only entries (placement = 0) sorted by total/kills desc
  parsedResults.sort((a, b) => {
    if (a.placement > 0 && b.placement > 0) return a.placement - b.placement;
    if (a.placement > 0) return -1;
    if (b.placement > 0) return 1;
    if (b.total !== a.total) return b.total - a.total;
    return b.kills - a.kills;
  });

  return {
    valid: errors.length === 0,
    errors,
    parsedResults,
  };
}

/**
 * Tie-breaker order:
 * 1. Total points (descending)
 * 2. Most chicken dinners (descending)
 * 3. Total kills (descending)
 * 4. Best last match placement (ascending: #1 beats #2; 0/unplayed treated as 999)
 * 5. Lobby slot number (ascending) if assigned
 * 6. Alphabetical team name (ascending)
 */
export function compareStandings(a: Standing, b: Standing): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.chickenDinners !== a.chickenDinners) return b.chickenDinners - a.chickenDinners;
  if (b.totalKills !== a.totalKills) return b.totalKills - a.totalKills;

  const aLast = a.lastMatchPlacement > 0 ? a.lastMatchPlacement : 999;
  const bLast = b.lastMatchPlacement > 0 ? b.lastMatchPlacement : 999;
  if (aLast !== bLast) return aLast - bLast;

  const slotA = typeof a.slot === 'number' ? a.slot : 999;
  const slotB = typeof b.slot === 'number' ? b.slot : 999;
  if (slotA !== slotB) return slotA - slotB;

  return a.teamName.localeCompare(b.teamName);
}

export function computeStandings(
  teams: Team[],
  matches: MatchDocument[],
  _config?: Pick<TournamentConfig, 'pointsTable' | 'killPoint'>
): Standing[] {
  const sortedMatches = [...matches].sort((a, b) => a.matchNumber - b.matchNumber);
  const completedMatches = sortedMatches.filter((m) => m.results.length > 0);
  const latestMatch = completedMatches.length > 0 ? completedMatches[completedMatches.length - 1] : null;
  const latestResultsMap = new Map<string, MatchTeamResult>();
  if (latestMatch) {
    for (const r of latestMatch.results) {
      latestResultsMap.set(r.teamId, r);
    }
  }

  const orderedTeams = sortTeamsBySlot(teams);
  const rows: Standing[] = orderedTeams.map((team, idx) => {
    let matchesPlayed = 0;
    let placementPoints = 0;
    let killPoints = 0;
    let totalKills = 0;
    let chickenDinners = 0;

    for (const match of sortedMatches) {
      const res = match.results.find((r) => r.teamId === team.id);
      if (res) {
        matchesPlayed += 1;
        placementPoints += res.placementPts;
        killPoints += res.killPts;
        totalKills += res.kills;
        if (res.placement === 1) {
          chickenDinners += 1;
        }
      }
    }

    const latestRes = latestResultsMap.get(team.id);
    const roundedPlacement = Math.round(placementPoints * 100) / 100;
    const roundedKill = Math.round(killPoints * 100) / 100;
    const totalPoints = Math.round((roundedPlacement + roundedKill) * 100) / 100;

    return {
      teamId: team.id,
      teamName: team.name.slice(0, 60),
      teamTag: team.tag.slice(0, 8),
      logoUrl: team.logoUrl.slice(0, 500),
      players: team.players.slice(0, 4).map((p) => p.slice(0, 40)),
      slot: normalizeSlotNumber(team.slot, idx + 1),
      group: normalizeTeamGroup(team.group, 'A'),
      matchesPlayed,
      placementPoints: roundedPlacement,
      killPoints: roundedKill,
      totalPoints,
      totalKills,
      chickenDinners,
      lastMatchDelta: latestRes ? latestRes.total : 0,
      lastMatchPlacement: latestRes ? latestRes.placement : 0,
      lastMatchKills: latestRes ? latestRes.kills : 0,
      isLatestWinner: latestRes ? latestRes.placement === 1 : false,
      rank: 1,
    };
  });

  rows.sort(compareStandings);
  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export function filterTournamentByGroup(
  teams: Team[],
  matches: MatchDocument[],
  groupFilter: ActiveGroupFilter,
  config?: Pick<TournamentConfig, 'pointsTable' | 'killPoint'>
): {
  teams: Team[];
  matches: MatchDocument[];
  standings: Standing[];
} {
  if (groupFilter === 'ALL') {
    return {
      teams,
      matches,
      standings: computeStandings(teams, matches, config),
    };
  }

  const groupTeams = teams.filter((t) => normalizeTeamGroup(t.group, 'A') === groupFilter);
  const groupTeamIds = new Set(groupTeams.map((t) => t.id));
  const groupMatches = matches.filter((m) => {
    if (m.group === groupFilter) return true;
    if (!m.group || m.group === 'ALL') {
      // Include legacy/ALL matches if they contain results for this group or are empty
      return m.results.length === 0 || m.results.some((r) => groupTeamIds.has(r.teamId));
    }
    return false;
  });

  return {
    teams: groupTeams,
    matches: groupMatches,
    standings: computeStandings(groupTeams, groupMatches, config),
  };
}

export function computeTopFraggers(teams: Team[], matches: MatchDocument[]): TopFraggerRow[] {
  const rows: TopFraggerRow[] = teams.map((team) => {
    let totalKills = 0;
    let killPoints = 0;
    let matchesPlayed = 0;
    let bestMatchKills = 0;
    let chickenDinners = 0;

    for (const match of matches) {
      const res = match.results.find((r) => r.teamId === team.id);
      if (res) {
        matchesPlayed += 1;
        totalKills += res.kills;
        killPoints += res.killPts;
        if (res.kills > bestMatchKills) bestMatchKills = res.kills;
        if (res.placement === 1) chickenDinners += 1;
      }
    }

    return {
      rank: 1,
      teamId: team.id,
      teamName: team.name,
      teamTag: team.tag,
      logoUrl: team.logoUrl,
      players: team.players,
      totalKills,
      killPoints: Math.round(killPoints * 100) / 100,
      matchesPlayed,
      avgKills: matchesPlayed > 0 ? Math.round((totalKills / matchesPlayed) * 10) / 10 : 0,
      bestMatchKills,
      chickenDinners,
    };
  });

  rows.sort((a, b) => {
    if (b.totalKills !== a.totalKills) return b.totalKills - a.totalKills;
    if (b.bestMatchKills !== a.bestMatchKills) return b.bestMatchKills - a.bestMatchKills;
    if (b.chickenDinners !== a.chickenDinners) return b.chickenDinners - a.chickenDinners;
    return a.teamName.localeCompare(b.teamName);
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export function sanitizeTag(raw: string, existingTags: Set<string>): string {
  const cleaned = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const base = (cleaned.slice(0, 4) || 'TEAM').slice(0, 6);
  let candidate = base;
  let counter = 1;
  while (existingTags.has(candidate)) {
    const suffix = String(counter);
    candidate = `${base.slice(0, Math.max(1, 6 - suffix.length))}${suffix}`;
    counter += 1;
  }
  existingTags.add(candidate);
  return candidate;
}

export function parseBulkTeamInput(
  rawText: string,
  existingTeams: Team[],
  maxPerGroup = 20,
  defaultGroup: TeamGroup = 'A'
): Array<{ name: string; tag: string; players: string[]; group: TeamGroup }> {
  const existingTags = new Set(existingTeams.map((t) => t.tag.toUpperCase()));
  const existingNames = new Set(existingTeams.map((t) => t.name.toLowerCase()));
  const groupCounts: Record<TeamGroup, number> = {
    A: existingTeams.filter((t) => normalizeTeamGroup(t.group, 'A') === 'A').length,
    B: existingTeams.filter((t) => normalizeTeamGroup(t.group, 'A') === 'B').length,
  };

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\d+[.)]\s*/, '').trim())
    .filter(Boolean);

  const created: Array<{ name: string; tag: string; players: string[]; group: TeamGroup }> = [];

  for (const line of lines) {
    // Support optional "Team Name | TAG | p1, p2, p3, p4 | A" or just "Team Name"
    const parts = line.split('|').map((p) => p.trim());
    const name = parts[0].slice(0, 60);
    if (!name || existingNames.has(name.toLowerCase())) continue;

    const group = parts[3] ? normalizeTeamGroup(parts[3], defaultGroup) : defaultGroup;
    if (groupCounts[group] >= maxPerGroup) continue;
    groupCounts[group] += 1;

    existingNames.add(name.toLowerCase());
    const desiredTag = parts[1] ? parts[1].replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 8) : '';
    const tag =
      desiredTag && !existingTags.has(desiredTag)
        ? (existingTags.add(desiredTag), desiredTag)
        : sanitizeTag(name.split(/\s+/).map((w) => w[0] || '').join('') || name, existingTags);

    const players = parts[2]
      ? parts[2]
          .split(',')
          .map((p) => p.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 4)
      : [];

    created.push({ name, tag, players, group });
  }

  return created;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Neutralize spreadsheet formula triggers and quote commas/quotes
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildStandingsCsv(standings: Standing[]): string {
  const headers = [
    'Rank',
    'Group',
    'Tag',
    'Team Name',
    'Matches Played',
    'Chicken Dinners',
    'Placement Points',
    'Kill Points',
    'Total Kills',
    'Total Points',
    'Last Match Delta',
    'Last Match Placement',
  ];

  const rows = standings.map((s) => [
    s.rank,
    normalizeTeamGroup(s.group, 'A'),
    s.teamTag,
    s.teamName,
    s.matchesPlayed,
    s.chickenDinners,
    s.placementPoints,
    s.killPoints,
    s.totalKills,
    s.totalPoints,
    s.lastMatchDelta,
    s.lastMatchPlacement || '-',
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export interface WinnerShowcaseDetails {
  teamName: string;
  teamTag: string;
  logoUrl: string;
  players: string[];
  standing: Standing | null;
  title: string;
}

export function resolveWinnerShowcase(
  config: Pick<
    TournamentConfig,
    'winnerTeamId' | 'winnerTeamName' | 'winnerTeamTag' | 'winnerTitle' | 'winnerShowOnLive'
  >,
  teams: Team[],
  standings: Standing[]
): WinnerShowcaseDetails | null {
  const rawName = (config.winnerTeamName || '').trim();
  const rawId = (config.winnerTeamId || '').trim();
  if (!config.winnerShowOnLive || (!rawName && !rawId)) return null;

  const matchedTeam =
    (rawId ? teams.find((t) => t.id === rawId) : undefined) ||
    (rawName ? teams.find((t) => t.name.toLowerCase() === rawName.toLowerCase()) : undefined);

  const matchedStanding =
    (rawId ? standings.find((s) => s.teamId === rawId) : undefined) ||
    (rawName
      ? standings.find((s) => s.teamName.toLowerCase() === rawName.toLowerCase())
      : undefined) ||
    null;

  const teamName = rawName || matchedStanding?.teamName || matchedTeam?.name || '';
  if (!teamName) return null;

  return {
    teamName,
    teamTag:
      (config.winnerTeamTag || '').trim().toUpperCase() ||
      matchedStanding?.teamTag ||
      matchedTeam?.tag ||
      'WIN',
    logoUrl: matchedTeam?.logoUrl || matchedStanding?.logoUrl || '',
    players: matchedTeam?.players?.length
      ? matchedTeam.players
      : matchedStanding?.players || [],
    standing: matchedStanding,
    title:
      (config.winnerTitle || '').trim() || 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026',
  };
}

