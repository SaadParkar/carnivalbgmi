import { useEffect, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, testConnection } from '../services/firebase';
import { getSeededFallbackBundle } from '../services/tournamentService';
import type {
  MatchDocument,
  PublishTransitionType,
  Standing,
  Team,
  TournamentConfig,
} from '../types/tournament';
import { DEFAULT_TOURNAMENT_CONFIG, compareStandings } from '../utils/scoring';

export interface PublishTransitionEvent {
  id: string;
  transitionType: PublishTransitionType;
  matchNumber: number;
}

export interface LiveTournamentState {
  config: TournamentConfig;
  teams: Team[];
  matches: MatchDocument[];
  standings: Standing[];
  loading: boolean;
  isSeedPreview: boolean;
  isReconnecting: boolean;
  lastSyncedAt: number;
  changedTeamIds: Set<string>;
  activeTransition: PublishTransitionEvent | null;
  dismissTransition: () => void;
}

export function useTournamentLive(): LiveTournamentState {
  const fallback = useRef(getSeededFallbackBundle());

  const [remoteConfig, setRemoteConfig] = useState<TournamentConfig | null>(null);
  const [remoteTeams, setRemoteTeams] = useState<Team[]>([]);
  const [remoteMatches, setRemoteMatches] = useState<MatchDocument[]>([]);
  const [remoteStandings, setRemoteStandings] = useState<Standing[]>([]);

  const [configLoaded, setConfigLoaded] = useState(false);
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [standingsLoaded, setStandingsLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [fromCacheOnly, setFromCacheOnly] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => Date.now());
  const [permissionError, setPermissionError] = useState<Error | null>(null);
  const [changedTeamIds, setChangedTeamIds] = useState<Set<string>>(() => new Set());
  const [activeTransition, setActiveTransition] = useState<PublishTransitionEvent | null>(null);

  const prevStandingsSignature = useRef<Map<string, string>>(new Map());
  const flashTimeoutRef = useRef<number | null>(null);
  const initialPublishIdCaptured = useRef(false);
  const prevPublishIdRef = useRef<string>('');
  const transitionTimeoutRef = useRef<number | null>(null);

  if (permissionError) {
    throw permissionError;
  }

  useEffect(() => {
    void testConnection().then((ok) => {
      if (!ok) setFromCacheOnly(true);
    });

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsubConfig = onSnapshot(
      doc(db, 'tournament', 'config'),
      { includeMetadataChanges: true },
      (snapshot) => {
        setFromCacheOnly(snapshot.metadata.fromCache && !navigator.onLine);
        if (snapshot.exists()) {
          const merged: TournamentConfig = {
            ...DEFAULT_TOURNAMENT_CONFIG,
            ...(snapshot.data() as Partial<TournamentConfig>),
          };
          setRemoteConfig(merged);

          const nextPublishId = merged.lastPublishId || '';
          if (!initialPublishIdCaptured.current) {
            initialPublishIdCaptured.current = true;
            prevPublishIdRef.current = nextPublishId;
          } else if (nextPublishId && nextPublishId !== prevPublishIdRef.current) {
            prevPublishIdRef.current = nextPublishId;
            setActiveTransition({
              id: nextPublishId,
              transitionType: merged.transitionType || 'chicken_dinner',
              matchNumber: merged.lastPublishedMatch || merged.currentMatch || 1,
            });
            if (transitionTimeoutRef.current) {
              window.clearTimeout(transitionTimeoutRef.current);
            }
            transitionTimeoutRef.current = window.setTimeout(() => {
              setActiveTransition(null);
            }, 3400);
          }
        } else {
          setRemoteConfig(null);
          initialPublishIdCaptured.current = true;
        }
        setConfigLoaded(true);
        setLastSyncedAt(Date.now());
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'tournament/config');
        } catch (wrapped) {
          setPermissionError(wrapped as Error);
        }
      }
    );

    const teamsQuery = query(collection(db, 'teams'), limit(60));
    const unsubTeams = onSnapshot(
      teamsQuery,
      (snapshot) => {
        const docs: Team[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Team, 'id'>),
        }));
        setRemoteTeams(docs);
        setTeamsLoaded(true);
        setLastSyncedAt(Date.now());
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'teams');
        } catch (wrapped) {
          setPermissionError(wrapped as Error);
        }
      }
    );

    const matchesQuery = query(collection(db, 'matches'), orderBy('matchNumber', 'asc'), limit(60));
    const unsubMatches = onSnapshot(
      matchesQuery,
      (snapshot) => {
        const docs: MatchDocument[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MatchDocument, 'id'>),
        }));
        setRemoteMatches(docs);
        setLastSyncedAt(Date.now());
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'matches');
        } catch (wrapped) {
          setPermissionError(wrapped as Error);
        }
      }
    );

    const standingsQuery = query(collection(db, 'standings'), limit(60));
    const unsubStandings = onSnapshot(
      standingsQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const docs: Standing[] = snapshot.docs
          .map((d) => d.data() as Standing)
          .sort(compareStandings)
          .map((row, index) => ({ ...row, rank: index + 1 }));

        // Detect rank or score changes to flash updated rows
        const newlyChanged = new Set<string>();
        const nextMap = new Map<string, string>();
        for (const row of docs) {
          const sig = `${row.rank}:${row.totalPoints}:${row.matchesPlayed}`;
          nextMap.set(row.teamId, sig);
          const prev = prevStandingsSignature.current.get(row.teamId);
          if (prev && prev !== sig) {
            newlyChanged.add(row.teamId);
          }
        }
        prevStandingsSignature.current = nextMap;

        if (newlyChanged.size > 0) {
          setChangedTeamIds(newlyChanged);
          if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current);
          flashTimeoutRef.current = window.setTimeout(() => {
            setChangedTeamIds(new Set());
          }, 2800);
        }

        setRemoteStandings(docs);
        setStandingsLoaded(true);
        setLastSyncedAt(Date.now());
        setFromCacheOnly(snapshot.metadata.fromCache && !navigator.onLine);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'standings');
        } catch (wrapped) {
          setPermissionError(wrapped as Error);
        }
      }
    );

    return () => {
      unsubConfig();
      unsubTeams();
      unsubMatches();
      unsubStandings();
      if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current);
      if (transitionTimeoutRef.current) window.clearTimeout(transitionTimeoutRef.current);
    };
  }, []);

  const hasRemoteData = Boolean(remoteConfig) || remoteTeams.length > 0 || remoteStandings.length > 0;
  const loading = !(configLoaded && teamsLoaded && standingsLoaded);
  const isSeedPreview = !loading && !hasRemoteData;

  return {
    config: hasRemoteData ? (remoteConfig ?? fallback.current.config) : fallback.current.config,
    teams: hasRemoteData ? remoteTeams : fallback.current.teams,
    matches: hasRemoteData ? remoteMatches : fallback.current.matches,
    standings: hasRemoteData ? remoteStandings : fallback.current.standings,
    loading,
    isSeedPreview,
    isReconnecting: !isOnline || fromCacheOnly,
    lastSyncedAt,
    changedTeamIds,
    activeTransition,
    dismissTransition: () => setActiveTransition(null),
  };
}
