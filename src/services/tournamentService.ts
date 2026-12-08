import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DESK_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import { SEED_CONFIG, SEED_MATCHES, SEED_TEAMS } from '../data/seedData';
import type {
  ActiveGroupFilter,
  MatchDocument,
  MatchTeamResult,
  Standing,
  Team,
  TournamentConfig,
} from '../types/tournament';
import {
  calculateMatchEntry,
  computeStandings,
  getNextAvailableSlot,
  normalizeActiveGroup,
  normalizeSlotNumber,
  normalizeTeamGroup,
} from '../utils/scoring';

function makeLogId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

function toStandingDocPayload(s: Standing) {
  return {
    teamId: s.teamId,
    teamName: s.teamName.slice(0, 60),
    teamTag: s.teamTag.slice(0, 8),
    logoUrl: s.logoUrl.slice(0, 500),
    players: s.players.slice(0, 4).map((p) => p.slice(0, 40)),
    slot: normalizeSlotNumber(s.slot, s.rank),
    group: normalizeTeamGroup(s.group, 'A'),
    matchesPlayed: Math.trunc(s.matchesPlayed),
    placementPoints: s.placementPoints,
    killPoints: s.killPoints,
    totalPoints: s.totalPoints,
    totalKills: Math.trunc(s.totalKills),
    chickenDinners: Math.trunc(s.chickenDinners),
    lastMatchDelta: s.lastMatchDelta,
    lastMatchPlacement: Math.trunc(s.lastMatchPlacement),
    lastMatchKills: Math.trunc(s.lastMatchKills),
    isLatestWinner: Boolean(s.isLatestWinner),
    rank: Math.trunc(s.rank),
    updatedAt: serverTimestamp(),
  };
}

function toConfigDocPayload(config: TournamentConfig, actorEmail: string) {
  return {
    name: config.name.slice(0, 120),
    subtitle: config.subtitle.slice(0, 160),
    tagline: config.tagline.slice(0, 160),
    standbyHeadline: (config.standbyHeadline ?? 'MATCH STARTING SOON').slice(0, 80),
    standbyNote: (
      config.standbyNote ??
      'Squads are joining the custom lobby. Official standings go live immediately after match verification.'
    ).slice(0, 240),
    prizePool: config.prizePool.slice(0, 60),
    eventDate: config.eventDate.slice(0, 80),
    venue: config.venue.slice(0, 120),
    totalMatches: Math.max(1, Math.min(30, Math.trunc(config.totalMatches))),
    currentMatch: Math.max(0, Math.min(30, Math.trunc(config.currentMatch))),
    status: config.status,
    pointsTable: config.pointsTable,
    killPoint: Math.max(0, Math.min(20, Number(config.killPoint))),
    liveVisible: Boolean(config.liveVisible),
    stage: config.stage === 'Final' ? 'Final' : 'Qualifier',
    activeGroup: normalizeActiveGroup(config.activeGroup, 'ALL'),
    transitionType:
      config.transitionType === 'stinger' || config.transitionType === 'leaderboard_sweep'
        ? config.transitionType
        : 'chicken_dinner',
    lastPublishId: (config.lastPublishId || '').slice(0, 64),
    lastPublishedMatch: Math.max(0, Math.min(30, Math.trunc(config.lastPublishedMatch || 0))),
    winnerTeamId: (config.winnerTeamId || '').trim().slice(0, 128),
    winnerTeamName: (config.winnerTeamName || '').trim().slice(0, 80),
    winnerTeamTag: (config.winnerTeamTag || '').trim().toUpperCase().slice(0, 12),
    winnerTitle: (config.winnerTitle ?? 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026').trim().slice(0, 80),
    winnerShowOnLive: Boolean(config.winnerShowOnLive),
    winnerCeremonyMode: config.winnerCeremonyMode === 'banner' ? 'banner' : 'fullscreen',
    winnerAnnounceId: (config.winnerAnnounceId || '').trim().slice(0, 64),
    updatedAt: serverTimestamp(),
    updatedBy: actorEmail,
  };
}

export async function checkAdminAuthorization(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;
  const normalized = email.toLowerCase();
  if (
    normalized === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
    normalized === DESK_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  const path = `admins/${email}`;
  try {
    const snap = await getDoc(doc(db, 'admins', email));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveTournamentConfig(
  config: TournamentConfig,
  actorEmail: string,
  auditDetails = 'Updated tournament settings',
  recomputeContext?: { teams: Team[]; matches: MatchDocument[] }
): Promise<void> {
  const path = 'tournament/config';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournament', 'config'), toConfigDocPayload(config, actorEmail));

    if (recomputeContext && recomputeContext.teams.length > 0) {
      const updatedMatches: MatchDocument[] = recomputeContext.matches.map((m) => {
        if (m.results.length === 0) return m;
        const recalculated = m.results.map((r) =>
          calculateMatchEntry(r.teamId, r.placement, r.kills, config.pointsTable, config.killPoint)
        );
        batch.update(doc(db, 'matches', m.id), {
          matchNumber: Math.trunc(m.matchNumber),
          mapName: m.mapName.trim().slice(0, 40),
          results: recalculated,
          publishedBy: actorEmail,
          updatedAt: serverTimestamp(),
        });
        return { ...m, results: recalculated };
      });

      const nextStandings = computeStandings(recomputeContext.teams, updatedMatches, config);
      for (const s of nextStandings) {
        batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
      }
    }

    batch.set(doc(db, 'auditLogs', makeLogId('cfg')), {
      action: 'CONFIG_UPDATE',
      details: auditDetails.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertTeamAndRecompute(
  teamInput: Omit<Team, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  allTeams: Team[],
  allMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string
): Promise<void> {
  const path = `teams/${teamInput.id}`;
  try {
    const batch = writeBatch(db);
    const teamRef = doc(db, 'teams', teamInput.id);
    const cleanGroup = normalizeTeamGroup(teamInput.group, 'A');
    const sameGroupTeams = allTeams.filter(
      (t) => t.id !== teamInput.id && normalizeTeamGroup(t.group, 'A') === cleanGroup
    );
    const resolvedSlot = normalizeSlotNumber(
      teamInput.slot,
      isNew ? getNextAvailableSlot(sameGroupTeams, 20) : 20
    );

    const sanitizedTeam: Team = {
      id: teamInput.id,
      name: teamInput.name.trim().slice(0, 60),
      tag: teamInput.tag.trim().toUpperCase().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8),
      logoUrl: teamInput.logoUrl.trim().slice(0, 500),
      players: teamInput.players.map((p) => p.trim().slice(0, 40)).filter(Boolean).slice(0, 4),
      slot: resolvedSlot,
      group: cleanGroup,
    };

    if (isNew) {
      batch.set(teamRef, {
        name: sanitizedTeam.name,
        tag: sanitizedTeam.tag,
        logoUrl: sanitizedTeam.logoUrl,
        players: sanitizedTeam.players,
        slot: resolvedSlot,
        group: cleanGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(teamRef, {
        name: sanitizedTeam.name,
        tag: sanitizedTeam.tag,
        logoUrl: sanitizedTeam.logoUrl,
        players: sanitizedTeam.players,
        slot: resolvedSlot,
        group: cleanGroup,
        updatedAt: serverTimestamp(),
      });
    }

    const nextTeams = isNew
      ? [...allTeams, sanitizedTeam]
      : allTeams.map((t) => (t.id === sanitizedTeam.id ? sanitizedTeam : t));
    const nextStandings = computeStandings(nextTeams, allMatches, config);

    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    batch.set(doc(db, 'tournament', 'config'), toConfigDocPayload(config, actorEmail));

    batch.set(doc(db, 'auditLogs', makeLogId('team')), {
      action: isNew ? 'TEAM_CREATE' : 'TEAM_UPDATE',
      details: `${isNew ? 'Added' : 'Updated'} Group ${cleanGroup} Slot #${resolvedSlot} [${sanitizedTeam.tag}] ${sanitizedTeam.name}`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkCreateTeamsAndStandings(
  newTeams: Team[],
  existingTeams: Team[],
  allMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string
): Promise<void> {
  if (newTeams.length === 0) return;
  const path = 'teams';
  try {
    const batch = writeBatch(db);
    const assignedNewTeams: Team[] = [];
    const runningTeams = [...existingTeams];

    for (const t of newTeams) {
      const cleanGroup = normalizeTeamGroup(t.group, 'A');
      const sameGroupRunning = runningTeams.filter(
        (item) => normalizeTeamGroup(item.group, 'A') === cleanGroup
      );
      const slot = normalizeSlotNumber(t.slot, getNextAvailableSlot(sameGroupRunning, 20));
      const cleanTeam: Team = {
        ...t,
        name: t.name.trim().slice(0, 60),
        tag: t.tag.trim().toUpperCase().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8),
        logoUrl: t.logoUrl.slice(0, 500),
        players: t.players.slice(0, 4).map((p) => p.slice(0, 40)),
        slot,
        group: cleanGroup,
      };
      assignedNewTeams.push(cleanTeam);
      runningTeams.push(cleanTeam);

      batch.set(doc(db, 'teams', t.id), {
        name: cleanTeam.name,
        tag: cleanTeam.tag,
        logoUrl: cleanTeam.logoUrl,
        players: cleanTeam.players,
        slot,
        group: cleanGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const combinedTeams = [...existingTeams, ...assignedNewTeams];
    const nextStandings = computeStandings(combinedTeams, allMatches, config);
    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    batch.set(doc(db, 'tournament', 'config'), toConfigDocPayload(config, actorEmail));

    batch.set(doc(db, 'auditLogs', makeLogId('bulk')), {
      action: 'TEAM_BULK_ADD',
      details: `Bulk added ${assignedNewTeams.length} teams with group & slot assignments`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reorderTeamSlots(
  updates: Array<{ team: Team; slot: number }>,
  allTeams: Team[],
  allMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string,
  auditDetails = 'Updated team lobby slot order'
): Promise<void> {
  if (updates.length === 0) return;
  const path = 'teams';
  try {
    const batch = writeBatch(db);
    const updateMap = new Map<string, number>();

    for (const item of updates) {
      const cleanSlot = normalizeSlotNumber(item.slot, 20);
      updateMap.set(item.team.id, cleanSlot);
      batch.update(doc(db, 'teams', item.team.id), {
        slot: cleanSlot,
        updatedAt: serverTimestamp(),
      });
    }

    const nextTeams = allTeams.map((t) =>
      updateMap.has(t.id) ? { ...t, slot: updateMap.get(t.id)! } : t
    );
    const nextStandings = computeStandings(nextTeams, allMatches, config);
    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    batch.set(doc(db, 'auditLogs', makeLogId('slots')), {
      action: 'TEAM_SLOTS_REORDER',
      details: auditDetails.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeamAndRecompute(
  team: Team,
  allTeams: Team[],
  allMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string
): Promise<void> {
  const path = `teams/${team.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'teams', team.id));
    batch.delete(doc(db, 'standings', team.id));

    const remainingTeams = allTeams.filter((t) => t.id !== team.id);
    const nextStandings = computeStandings(remainingTeams, allMatches, config);
    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    batch.set(doc(db, 'auditLogs', makeLogId('del_team')), {
      action: 'TEAM_DELETE',
      details: `Removed team [${team.tag}] ${team.name}`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function resolveMatchDocId(matchNumber: number, group: ActiveGroupFilter): string {
  if (group === 'A') return `match_A_${matchNumber}`;
  if (group === 'B') return `match_B_${matchNumber}`;
  return `match_${matchNumber}`;
}

function findMatchingMatch(
  existingMatches: MatchDocument[],
  matchNumber: number,
  group: ActiveGroupFilter
): MatchDocument | undefined {
  const targetId = resolveMatchDocId(matchNumber, group);
  const byExactId = existingMatches.find((m) => m.id === targetId);
  if (byExactId) return byExactId;
  return existingMatches.find(
    (m) => m.matchNumber === matchNumber && normalizeActiveGroup(m.group, 'ALL') === group
  );
}

export async function publishMatchAndStandings(params: {
  matchNumber: number;
  mapName: string;
  group?: ActiveGroupFilter;
  results: MatchTeamResult[];
  existingMatches: MatchDocument[];
  teams: Team[];
  config: TournamentConfig;
  actorEmail: string;
  actionLabel?: string;
}): Promise<void> {
  const {
    matchNumber,
    mapName,
    group = 'ALL',
    results,
    existingMatches,
    teams,
    config,
    actorEmail,
    actionLabel,
  } = params;
  const cleanGroup = normalizeActiveGroup(group, 'ALL');
  const matchId = resolveMatchDocId(matchNumber, cleanGroup);
  const path = `matches/${matchId}`;

  try {
    const batch = writeBatch(db);
    const matchRef = doc(db, 'matches', matchId);
    const existingMatch = findMatchingMatch(existingMatches, matchNumber, cleanGroup);

    const sanitizedResults = results.slice(0, 20).map((r) => ({
      teamId: r.teamId,
      placement: Math.trunc(r.placement),
      kills: Math.trunc(r.kills),
      placementPts: r.placementPts,
      killPts: r.killPts,
      total: r.total,
    }));

    if (existingMatch) {
      batch.update(doc(db, 'matches', existingMatch.id), {
        matchNumber: Math.trunc(matchNumber),
        mapName: mapName.trim().slice(0, 40),
        group: cleanGroup,
        results: sanitizedResults,
        publishedBy: actorEmail,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(matchRef, {
        matchNumber: Math.trunc(matchNumber),
        mapName: mapName.trim().slice(0, 40),
        group: cleanGroup,
        results: sanitizedResults,
        publishedBy: actorEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedMatchDoc: MatchDocument = {
      id: existingMatch ? existingMatch.id : matchId,
      matchNumber,
      mapName: mapName.trim().slice(0, 40),
      group: cleanGroup,
      results: sanitizedResults,
      publishedBy: actorEmail,
    };

    const nextMatches = existingMatch
      ? existingMatches.map((m) => (m.id === existingMatch.id ? updatedMatchDoc : m))
      : [...existingMatches, updatedMatchDoc];

    const nextStandings = computeStandings(teams, nextMatches, config);
    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    const scopedMatches = nextMatches.filter(
      (m) => cleanGroup === 'ALL' || normalizeActiveGroup(m.group, 'ALL') === cleanGroup
    );
    const completedCount = scopedMatches.filter((m) => m.results.length > 0).length;
    const highestCompleted = scopedMatches
      .filter((m) => m.results.length > 0)
      .reduce((max, m) => Math.max(max, m.matchNumber), matchNumber);

    const highestMatchNum = scopedMatches.reduce((max, m) => Math.max(max, m.matchNumber), matchNumber);
    const nextConfig: TournamentConfig = {
      ...config,
      totalMatches: Math.max(highestMatchNum, completedCount),
      currentMatch: highestCompleted,
      activeGroup: cleanGroup,
      status: config.status === 'Upcoming' ? 'Live' : config.status,
      lastPublishId: makeLogId('pub'),
      lastPublishedMatch: matchNumber,
    };
    batch.set(doc(db, 'tournament', 'config'), toConfigDocPayload(nextConfig, actorEmail));

    const winnerResult = sanitizedResults.find((r) => r.placement === 1);
    const winnerTeam = winnerResult ? teams.find((t) => t.id === winnerResult.teamId) : null;
    const groupLabel = cleanGroup === 'ALL' ? '' : ` [Group ${cleanGroup}]`;
    const summaryText = winnerTeam
      ? `${actionLabel || 'Published'} Match #${matchNumber}${groupLabel} (${mapName || 'Classic'}). Chicken Dinner: [${winnerTeam.tag}] ${winnerTeam.name} (${winnerResult?.total ?? 0} pts)`
      : `${actionLabel || 'Published'} Match #${matchNumber}${groupLabel} (${mapName || 'Classic'}) with ${sanitizedResults.length} teams`;

    batch.set(doc(db, 'auditLogs', makeLogId(`m${matchNumber}`)), {
      action: existingMatch ? 'MATCH_UPDATE' : 'MATCH_PUBLISH',
      details: summaryText.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrUpdateScheduledMatch(params: {
  matchNumber: number;
  mapName: string;
  group?: ActiveGroupFilter;
  existingMatches: MatchDocument[];
  config: TournamentConfig;
  actorEmail: string;
}): Promise<void> {
  const { matchNumber, mapName, group = 'ALL', existingMatches, config, actorEmail } = params;
  const cleanGroup = normalizeActiveGroup(group, 'ALL');
  const matchId = resolveMatchDocId(matchNumber, cleanGroup);
  const path = `matches/${matchId}`;
  try {
    const batch = writeBatch(db);
    const existing = findMatchingMatch(existingMatches, matchNumber, cleanGroup);
    const cleanMap = mapName.trim().slice(0, 40) || 'Erangel';

    if (existing) {
      batch.update(doc(db, 'matches', existing.id), {
        matchNumber: Math.trunc(matchNumber),
        mapName: cleanMap,
        group: cleanGroup,
        results: existing.results,
        publishedBy: actorEmail,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'matches', matchId), {
        matchNumber: Math.trunc(matchNumber),
        mapName: cleanMap,
        group: cleanGroup,
        results: [],
        publishedBy: actorEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const scopedMatches = existingMatches.filter(
      (m) => cleanGroup === 'ALL' || normalizeActiveGroup(m.group, 'ALL') === cleanGroup
    );
    const highestExisting = scopedMatches.reduce((max, m) => Math.max(max, m.matchNumber), 0);
    const nextTotal = Math.max(1, existing ? highestExisting : Math.max(highestExisting, matchNumber));
    if (nextTotal !== config.totalMatches) {
      batch.set(
        doc(db, 'tournament', 'config'),
        toConfigDocPayload({ ...config, totalMatches: nextTotal }, actorEmail)
      );
    }

    const groupSuffix = cleanGroup === 'ALL' ? '' : ` [Group ${cleanGroup}]`;
    batch.set(doc(db, 'auditLogs', makeLogId(`sched${matchNumber}`)), {
      action: existing ? 'MATCH_MAP_UPDATE' : 'MATCH_CREATE',
      details: `${existing ? 'Updated' : 'Created'} Match #${matchNumber}${groupSuffix} (${cleanMap})`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createDefault4MatchSchedule(
  existingMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string,
  group: ActiveGroupFilter = 'ALL'
): Promise<void> {
  const cleanGroup = normalizeActiveGroup(group, 'ALL');
  const preset: Array<{ matchNumber: number; mapName: string }> = [
    { matchNumber: 1, mapName: 'Erangel' },
    { matchNumber: 2, mapName: 'Miramar' },
    { matchNumber: 3, mapName: 'Sanhok' },
    { matchNumber: 4, mapName: 'Rondo' },
  ];
  const path = 'matches';
  try {
    const batch = writeBatch(db);
    for (const item of preset) {
      const matchId = resolveMatchDocId(item.matchNumber, cleanGroup);
      const existing = findMatchingMatch(existingMatches, item.matchNumber, cleanGroup);
      if (existing) {
        batch.update(doc(db, 'matches', existing.id), {
          matchNumber: item.matchNumber,
          mapName: item.mapName,
          group: cleanGroup,
          results: existing.results,
          publishedBy: actorEmail,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'matches', matchId), {
          matchNumber: item.matchNumber,
          mapName: item.mapName,
          group: cleanGroup,
          results: [],
          publishedBy: actorEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const scopedMatches = existingMatches.filter(
      (m) => cleanGroup === 'ALL' || normalizeActiveGroup(m.group, 'ALL') === cleanGroup
    );
    const highestMatch = scopedMatches.reduce((max, m) => Math.max(max, m.matchNumber), 4);
    batch.set(
      doc(db, 'tournament', 'config'),
      toConfigDocPayload({ ...config, totalMatches: Math.max(4, highestMatch) }, actorEmail)
    );
    const groupSuffix = cleanGroup === 'ALL' ? '' : ` [Group ${cleanGroup}]`;
    batch.set(doc(db, 'auditLogs', makeLogId('sched4')), {
      action: 'SCHEDULE_4_MAPS',
      details: `Created 4-match schedule${groupSuffix}: M1 Erangel, M2 Miramar, M3 Sanhok, M4 Rondo`,
      actorEmail,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMatchAndRecompute(
  matchToDelete: MatchDocument,
  existingMatches: MatchDocument[],
  teams: Team[],
  config: TournamentConfig,
  actorEmail: string
): Promise<void> {
  const path = `matches/${matchToDelete.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'matches', matchToDelete.id));

    const remainingMatches = existingMatches.filter((m) => m.id !== matchToDelete.id);
    const nextStandings = computeStandings(teams, remainingMatches, config);
    for (const s of nextStandings) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    const highestCompleted = remainingMatches
      .filter((m) => m.results.length > 0)
      .reduce((acc, m) => Math.max(acc, m.matchNumber), 0);
    const highestScheduled = remainingMatches.reduce((acc, m) => Math.max(acc, m.matchNumber), 0);

    batch.set(
      doc(db, 'tournament', 'config'),
      toConfigDocPayload(
        {
          ...config,
          currentMatch: highestCompleted,
          totalMatches: Math.max(1, highestScheduled),
        },
        actorEmail
      )
    );

    batch.set(doc(db, 'auditLogs', makeLogId('del_m')), {
      action: 'MATCH_DELETE',
      details: `Deleted Match #${matchToDelete.matchNumber} and recomputed standings`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleTournament(
  existingTeams: Team[],
  existingMatches: MatchDocument[],
  actorEmail: string
): Promise<void> {
  const path = 'tournament/config';
  try {
    const batch = writeBatch(db);

    for (const oldTeam of existingTeams) {
      batch.delete(doc(db, 'teams', oldTeam.id));
      batch.delete(doc(db, 'standings', oldTeam.id));
    }
    for (const oldMatch of existingMatches) {
      batch.delete(doc(db, 'matches', oldMatch.id));
    }

    batch.set(doc(db, 'tournament', 'config'), toConfigDocPayload(SEED_CONFIG, actorEmail));

    for (const [idx, t] of SEED_TEAMS.entries()) {
      batch.set(doc(db, 'teams', t.id), {
        name: t.name,
        tag: t.tag,
        logoUrl: t.logoUrl,
        players: t.players,
        slot: normalizeSlotNumber(t.slot, idx + 1),
        group: normalizeTeamGroup(t.group, 'A'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const m of SEED_MATCHES) {
      batch.set(doc(db, 'matches', m.id), {
        matchNumber: m.matchNumber,
        mapName: m.mapName,
        results: m.results,
        publishedBy: actorEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const computed = computeStandings(SEED_TEAMS, SEED_MATCHES, SEED_CONFIG);
    for (const s of computed) {
      batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
    }

    batch.set(doc(db, 'auditLogs', makeLogId('seed')), {
      action: 'SEED_DATA',
      details: 'Initialized 18 sample teams and 3 completed sample matches'.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetTournamentData(
  mode: 'scores_only' | 'full',
  existingTeams: Team[],
  existingMatches: MatchDocument[],
  config: TournamentConfig,
  actorEmail: string
): Promise<void> {
  const path = 'tournament/config';
  try {
    const batch = writeBatch(db);

    for (const m of existingMatches) {
      batch.delete(doc(db, 'matches', m.id));
    }

    if (mode === 'full') {
      for (const t of existingTeams) {
        batch.delete(doc(db, 'teams', t.id));
        batch.delete(doc(db, 'standings', t.id));
      }
    } else {
      const zeroStandings = computeStandings(existingTeams, [], config);
      for (const s of zeroStandings) {
        batch.set(doc(db, 'standings', s.teamId), toStandingDocPayload(s));
      }
    }

    batch.set(
      doc(db, 'tournament', 'config'),
      toConfigDocPayload(
        {
          ...config,
          currentMatch: 0,
          totalMatches: 1,
          status: 'Upcoming',
        },
        actorEmail
      )
    );

    batch.set(doc(db, 'auditLogs', makeLogId('reset')), {
      action: mode === 'full' ? 'TOURNAMENT_FULL_RESET' : 'TOURNAMENT_SCORE_RESET',
      details:
        mode === 'full'
          ? 'Performed full tournament reset (cleared all teams, matches, and standings)'
          : 'Reset all match results and standings while keeping team roster',
      actorEmail,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addAdminEmail(email: string, actorEmail: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const path = `admins/${cleanEmail}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', cleanEmail), {
      email: cleanEmail,
      addedBy: actorEmail,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'auditLogs', makeLogId('adm_add')), {
      action: 'ADMIN_ADD',
      details: `Added ${cleanEmail} to admin allowlist`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminEmail(email: string, actorEmail: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const path = `admins/${cleanEmail}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', cleanEmail));
    batch.set(doc(db, 'auditLogs', makeLogId('adm_del')), {
      action: 'ADMIN_REMOVE',
      details: `Removed ${cleanEmail} from admin allowlist`.slice(0, 400),
      actorEmail,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function getSeededFallbackBundle(): {
  config: TournamentConfig;
  teams: Team[];
  matches: MatchDocument[];
  standings: Standing[];
} {
  return {
    config: SEED_CONFIG,
    teams: SEED_TEAMS,
    matches: SEED_MATCHES,
    standings: computeStandings(SEED_TEAMS, SEED_MATCHES, SEED_CONFIG),
  };
}

export function createTeamDocId(tag: string): string {
  const clean = tag.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  const rand = Math.random().toString(36).slice(2, 6);
  return `team_${clean || 'squad'}_${Date.now().toString(36)}_${rand}`.slice(0, 64);
}

export function getAdminDocRef(email: string) {
  return doc(collection(db, 'admins'), email);
}
