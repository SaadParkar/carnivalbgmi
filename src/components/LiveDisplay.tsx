import { useEffect, useMemo, useState } from 'react';
import {
  Pause,
  Play,
  Radio,
  Sparkles,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTournamentLive } from '../hooks/useTournamentLive';
import { useWakeLock } from '../hooks/useWakeLock';
import type { ActiveGroupFilter } from '../types/tournament';
import { filterTournamentByGroup, normalizeActiveGroup } from '../utils/scoring';
import { MarbleBackdrop } from './MarbleBackdrop';
import { BroadcastSpotlightRail } from './live/BroadcastSpotlightRail';
import { BroadcastTransitionOverlay } from './live/BroadcastTransitionOverlay';
import {
  ChampionBannerStrip,
  ChampionCeremonyOverlay,
  resolveChampionDetails,
} from './live/ChampionCeremonyOverlay';
import { LatestMatchView } from './live/LatestMatchView';
import { MatchMatrixView } from './live/MatchMatrixView';
import { OverallStandingsView } from './live/OverallStandingsView';
import { StartingSoonStage } from './live/StartingSoonStage';
import { TopFraggersView } from './live/TopFraggersView';

type LiveTab = 'standings' | 'latest' | 'fraggers' | 'matrix';

const TABS: Array<{ id: LiveTab; label: string }> = [
  { id: 'standings', label: 'Overall Standings' },
  { id: 'latest', label: 'Latest Match Result' },
  { id: 'fraggers', label: 'Top Fraggers' },
  { id: 'matrix', label: 'Match-by-Match' },
];

function SiesCollegeCrest({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden bg-white rounded-lg shrink-0 ${
        compact
          ? 'w-[126px] h-[54px]'
          : 'w-[122px] h-[56px] sm:w-[144px] sm:h-[68px]'
      }`}
    >
      <img
        src="/assets/aistudio/siess_0707fa31.jpeg"
        alt="SIES (Nerul) College of Arts, Science and Commerce (Autonomous) logo"
        className={`max-w-none object-contain absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-[45.5%] ${
          compact
            ? 'w-[136px] h-[136px]'
            : 'w-[132px] h-[132px] sm:w-[158px] sm:h-[158px]'
        }`}
      />
    </div>
  );
}

function CoreeginSponsorMark({ onDoubleClick }: { onDoubleClick?: () => void }) {
  return (
    <div
      onDoubleClick={onDoubleClick}
      className="flex flex-col items-center justify-center shrink-0 pr-2 border-r border-neutral-200/90 select-none"
    >
      <div className="w-[46px] sm:w-[54px] h-[22px] sm:h-[26px] overflow-hidden relative flex items-center justify-center">
        <img
          src="/assets/aistudio/CEWHITE_cf95a697.png"
          alt="Coreegin logo"
          className="w-full h-full object-contain scale-125"
        />
      </div>
      <span className="text-[7px] sm:text-[8px] font-bold text-neutral-500 tracking-wider uppercase leading-none mt-0.5 whitespace-nowrap">
        Powered by Coreegin
      </span>
    </div>
  );
}

interface LiveDisplayProps {
  onSecretAdminTrigger?: () => void;
}

export function LiveDisplay({ onSecretAdminTrigger }: LiveDisplayProps) {
  const searchParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const obsMode = searchParams.get('mode') === 'obs';
  const autostart = searchParams.get('autostart') === '1';

  const {
    config,
    teams,
    matches,
    standings,
    loading,
    isReconnecting,
    changedTeamIds,
    activeTransition,
    dismissTransition,
  } = useTournamentLive();

  useWakeLock(true);

  const [activeTab, setActiveTab] = useState<LiveTab>('standings');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [selectedGroup, setSelectedGroup] = useState<ActiveGroupFilter>('ALL');
  const [showIntro, setShowIntro] = useState<boolean>(() => !obsMode && !autostart);
  const [dismissedWinnerKey, setDismissedWinnerKey] = useState<string | null>(null);
  const [replayWinnerCeremony, setReplayWinnerCeremony] = useState<boolean>(false);

  const winnerKey = config.winnerAnnounceId || config.winnerTeamName || '';
  const hasActiveWinner = Boolean(resolveChampionDetails(config, teams, standings));
  const isWinnerCeremonyOpen =
    hasActiveWinner &&
    (replayWinnerCeremony ||
      (config.winnerCeremonyMode !== 'banner' && Boolean(winnerKey) && dismissedWinnerKey !== winnerKey));

  useEffect(() => {
    if (config.stage === 'Final') {
      setSelectedGroup('ALL');
    } else {
      setSelectedGroup(normalizeActiveGroup(config.activeGroup, 'ALL'));
    }
  }, [config.activeGroup, config.stage]);

  useEffect(() => {
    if (!showIntro) return;
    const timer = window.setTimeout(() => setShowIntro(false), 1800);
    return () => window.clearTimeout(timer);
  }, [showIntro]);

  useEffect(() => {
    if (!autoRotate || obsMode || !config.liveVisible) return;
    const interval = window.setInterval(() => {
      setActiveTab((prev) => {
        const idx = TABS.findIndex((t) => t.id === prev);
        return TABS[(idx + 1) % TABS.length].id;
      });
    }, 15000);
    return () => window.clearInterval(interval);
  }, [autoRotate, obsMode, config.liveVisible]);

  const isFinalStage = config.stage === 'Final';
  const obsGroupParam = searchParams.get('group');
  const effectiveGroup: ActiveGroupFilter = isFinalStage
    ? 'ALL'
    : obsMode && (obsGroupParam === 'A' || obsGroupParam === 'B' || obsGroupParam === 'ALL')
      ? normalizeActiveGroup(obsGroupParam, selectedGroup)
      : selectedGroup;

  const { teams: visibleTeams, matches: visibleMatches, standings: computedGroupStandings } = useMemo(
    () => filterTournamentByGroup(teams, matches, effectiveGroup, config),
    [teams, matches, effectiveGroup, config]
  );

  const visibleStandings =
    effectiveGroup === 'ALL' && standings.length > 0 ? standings : computedGroupStandings;

  const sortedMatches = useMemo(
    () => [...visibleMatches].sort((a, b) => a.matchNumber - b.matchNumber),
    [visibleMatches]
  );

  const activeMapName = useMemo(() => {
    const current = sortedMatches.find((m) => m.matchNumber === config.currentMatch);
    if (current?.mapName) return current.mapName;
    const nextPending = sortedMatches.find((m) => m.results.length === 0);
    return nextPending?.mapName || '';
  }, [sortedMatches, config.currentMatch]);

  const chickenDinnerWinners = useMemo(() => {
    const teamMap = new Map(visibleTeams.map((t) => [t.id, t]));
    return sortedMatches
      .map((m) => {
        const winner = m.results.find((r) => r.placement === 1);
        const team = winner ? teamMap.get(winner.teamId) : undefined;
        if (!winner || !team) return null;
        return {
          key: m.id,
          matchNumber: m.matchNumber,
          group: m.group,
          mapName: m.mapName,
          teamName: team.name,
          teamTag: team.tag,
          total: winner.total,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [sortedMatches, visibleTeams]);

  const stageBadgeLabel = isFinalStage
    ? 'GRAND FINALS'
    : effectiveGroup !== 'ALL'
      ? `QUALIFIER · GROUP ${effectiveGroup}`
      : 'QUALIFIER';

  // OBS Transparent Stream Overlay Mode
  if (obsMode) {
    return (
      <div
        className="min-h-screen w-full bg-transparent p-4 flex flex-col gap-3"
        data-testid="obs-overlay-root"
      >
        <BroadcastTransitionOverlay
          transition={activeTransition}
          stage={config.stage}
          matches={matches}
          teams={teams}
          onDismiss={dismissTransition}
        />
        <ChampionCeremonyOverlay
          config={config}
          teams={teams}
          standings={standings}
          open={isWinnerCeremonyOpen}
          onClose={() => {
            if (winnerKey) setDismissedWinnerKey(winnerKey);
            setReplayWinnerCeremony(false);
          }}
        />

        <div className="flex items-center justify-between rounded-xl bg-neutral-950/92 border border-[#E6007E]/50 px-4 py-2.5 text-white">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/CEWHITE_cf95a697.png"
              alt="Coreegin logo"
              className="h-6 w-auto object-contain bg-white rounded px-1.5 py-0.5"
            />
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-esports font-black uppercase tracking-wider ${
                isFinalStage
                  ? 'bg-[#D4AF37] text-[#141418]'
                  : 'bg-[#E6007E] text-white'
              }`}
            >
              {stageBadgeLabel}
            </span>
            <span className="font-esports font-bold text-sm sm:text-base tracking-wide">
              {config.name}
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-broadcast font-bold uppercase tracking-wider">
            <span className="text-[#F5D77F]">
              Match {config.currentMatch} of {config.totalMatches}
              {activeMapName ? ` · ${activeMapName}` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              LIVE
            </span>
          </div>
        </div>

        <OverallStandingsView
          standings={visibleStandings}
          changedTeamIds={changedTeamIds}
          obsMode
          stage={config.stage}
          activeGroup={effectiveGroup}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col text-[#141418] relative">
      <MarbleBackdrop />

      {/* Broadcast Save & Publish Stinger / Transition */}
      <BroadcastTransitionOverlay
        transition={activeTransition}
        stage={config.stage}
        matches={matches}
        teams={teams}
        onDismiss={dismissTransition}
      />

      {/* Grand Tournament Champion Celebration */}
      <ChampionCeremonyOverlay
        config={config}
        teams={teams}
        standings={standings}
        open={isWinnerCeremonyOpen && !showIntro}
        onClose={() => {
          if (winnerKey) setDismissedWinnerKey(winnerKey);
          setReplayWinnerCeremony(false);
        }}
      />

      {/* Cinematic Intro Slate */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-50 bg-[#111217] text-white flex flex-col items-center justify-center p-6 text-center overflow-hidden"
            data-testid="cinematic-intro"
          >
            <motion.div
              initial={{ x: '-120%', opacity: 0.2 }}
              animate={{ x: '130%', opacity: [0.2, 0.7, 0] }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
              className="absolute inset-y-0 w-72 bg-gradient-to-r from-transparent via-[#E6007E]/30 to-transparent -skew-x-12 pointer-events-none"
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.45 }}
              className="relative max-w-2xl space-y-5"
            >
              <div className="flex flex-wrap items-center justify-center gap-5">
                <div className="flex flex-col items-center bg-white rounded-lg px-2.5 py-1.5">
                  <img
                    src="/assets/aistudio/CEWHITE_cf95a697.png"
                    alt="Coreegin logo"
                    className="h-7 w-auto object-contain"
                  />
                  <span className="text-[8px] font-bold text-neutral-600 uppercase tracking-wider">
                    Powered by Coreegin
                  </span>
                </div>
                <span className="text-[#D4AF37] font-esports text-xl">×</span>
                <SiesCollegeCrest />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#E6007E]/20 border border-[#E6007E]/60 text-xs font-esports font-bold uppercase tracking-[0.22em] text-[#F5D77F]">
                <Sparkles className="w-3.5 h-3.5 text-[#E6007E]" aria-hidden="true" />
                {stageBadgeLabel} · Department of Information Technology
              </div>
              <h1 className="font-esports text-3xl sm:text-5xl font-black tracking-tight text-white">
                COLLEGE CARNIVAL 2026
              </h1>
              <p className="font-display-tall text-2xl sm:text-4xl text-[#E6007E]">
                BGMI TOURNAMENT · {config.tagline}
              </p>
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className="mt-4 px-5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold tracking-wider uppercase transition-colors"
              >
                Skip Intro
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Broadcast Shell */}
      <div className="flex-1 min-h-0 flex flex-col max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-6 py-2.5 sm:py-3 gap-2">
        {/* Top Broadcast Header */}
        <header className="rounded-xl bg-white/95 border border-[#D4AF37]/45 px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 shadow-[0_8px_28px_rgba(20,20,24,0.08)] shrink-0 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#E6007E] via-[#D4AF37] to-[#E6007E]" />

          {/* Brand Lockup: Smaller Coreegin Sponsor + BIG SIES College Crest + Carnival Title */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <CoreeginSponsorMark onDoubleClick={onSecretAdminTrigger} />
              <SiesCollegeCrest />
            </div>

            <div className="min-w-0 sm:border-l sm:border-neutral-200 sm:pl-3.5">
              <div className="text-[10px] sm:text-xs font-broadcast font-bold uppercase tracking-widest text-[#E6007E]">
                Department of Information Technology Presents
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-esports font-black text-base sm:text-xl lg:text-2xl tracking-tight text-[#141418]">
                  College Carnival 2026
                </h1>
                <span
                  data-testid="live-stage-badge"
                  className={`px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-esports font-black uppercase tracking-wider shrink-0 shadow-2xs ${
                    isFinalStage
                      ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5D77F] text-[#141418] border border-[#B8860B]/40'
                      : 'bg-[#E6007E] text-white'
                  }`}
                >
                  {stageBadgeLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Match Status + Live Telemetry + Admin Link */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 ml-auto shrink-0">
            <div className="text-right">
              <div className="font-esports font-bold text-xs sm:text-sm text-[#141418]">
                Match {config.currentMatch} of {config.totalMatches}
                {activeMapName && (
                  <span className="text-[#E6007E] ml-1.5">· {activeMapName}</span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-neutral-600 flex items-center justify-end gap-1.5">
                <span>{config.status}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#B8860B] font-bold">Prize Pool {config.prizePool}</span>
              </div>
            </div>

            {/* Real connection telemetry */}
            {isReconnecting ? (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold whitespace-nowrap shrink-0"
                role="status"
              >
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                Reconnecting
              </div>
            ) : (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141418] text-white text-xs font-esports font-bold tracking-wider whitespace-nowrap shrink-0 border border-[#E6007E]/45 shadow-xs"
                role="status"
              >
                <span
                  className="w-2 h-2 rounded-full bg-[#E6007E] animate-pulse"
                  aria-hidden="true"
                />
                <Radio className="w-3.5 h-3.5 text-[#F472B6]" aria-hidden="true" />
                LIVE
              </div>
            )}
          </div>
        </header>

        {/* Event Banner & View Switcher Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 shrink-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
            <h2 className="font-display-tall text-xl sm:text-2xl lg:text-[26px] text-[#141418] leading-none">
              BGMI TOURNAMENT · <span className="text-[#E6007E]">Battlegrounds Mobile India</span>
            </h2>
            <span className="text-xs sm:text-sm font-medium text-neutral-600 hidden md:inline">
              {config.tagline}
            </span>
          </div>

          {/* Qualifier Group Switcher + Interactive View Tabs + Auto-Rotate */}
          <div className="flex items-center gap-2 flex-wrap">
            {!isFinalStage && (
              <div
                className="inline-flex items-center rounded-lg bg-white/95 border border-neutral-200 p-0.5 shadow-2xs"
                role="group"
                aria-label="Qualifier group filter"
              >
                {(['ALL', 'A', 'B'] as const).map((grp) => {
                  const active = selectedGroup === grp;
                  const testId =
                    grp === 'ALL'
                      ? 'live-group-all'
                      : grp === 'A'
                        ? 'live-group-a'
                        : 'live-group-b';
                  return (
                    <button
                      key={grp}
                      type="button"
                      data-testid={testId}
                      aria-pressed={active}
                      onClick={() => setSelectedGroup(grp)}
                      className={`px-2.5 py-1 rounded-md text-xs font-esports font-bold tracking-wide transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#141418] text-[#F5D77F]'
                          : 'text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {grp === 'ALL' ? 'All Teams' : `Group ${grp}`}
                    </button>
                  );
                })}
              </div>
            )}

            {config.liveVisible && (
              <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Leaderboard views">
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-gradient-to-r from-[#E6007E] to-[#C8006E] text-white shadow-sm'
                          : 'bg-white/95 hover:bg-white text-neutral-700 border border-neutral-200 hover:border-[#E6007E]/40'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  aria-pressed={autoRotate}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    autoRotate
                      ? 'bg-[#141418] text-[#F5D77F] border-[#D4AF37]/60'
                      : 'bg-white/95 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {autoRotate ? (
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Auto 15s</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Persistent Animated Champion Banner (when winner is live) */}
        {hasActiveWinner && (
          <ChampionBannerStrip
            config={config}
            teams={teams}
            standings={standings}
            onReplay={() => setReplayWinnerCeremony(true)}
          />
        )}

        {/* Main Broadcast Viewport */}
        {loading ? (
          <div className="flex-1 rounded-xl bg-white/90 border border-[#E6007E]/25 p-6 flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="w-8 h-8 rounded-full border-2 border-[#E6007E] border-t-transparent animate-spin mx-auto" />
              <p className="text-sm font-semibold text-neutral-700">Connecting to live standings...</p>
            </div>
          </div>
        ) : !config.liveVisible ? (
          <StartingSoonStage
            config={config}
            teams={visibleTeams}
            matches={visibleMatches}
            activeGroup={effectiveGroup}
          />
        ) : (
          <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[296px_minmax(0,1fr)] xl:grid-cols-[318px_minmax(0,1fr)] gap-3">
            {/* Left Broadcast Spotlight Column (Desktop & Projector) */}
            <BroadcastSpotlightRail
              config={config}
              standings={visibleStandings}
              matches={visibleMatches}
              teams={visibleTeams}
              activeGroup={effectiveGroup}
            />

            {/* Right Animated Stage Viewport */}
            <div className="min-h-0 min-w-0 flex flex-col">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTab}_${effectiveGroup}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="flex-1 min-h-0 flex flex-col"
                >
                  {activeTab === 'standings' && (
                    <OverallStandingsView
                      standings={visibleStandings}
                      changedTeamIds={changedTeamIds}
                      stage={config.stage}
                      activeGroup={effectiveGroup}
                    />
                  )}
                  {activeTab === 'latest' && (
                    <LatestMatchView matches={visibleMatches} teams={visibleTeams} />
                  )}
                  {activeTab === 'fraggers' && (
                    <TopFraggersView teams={visibleTeams} matches={visibleMatches} />
                  )}
                  {activeTab === 'matrix' && (
                    <MatchMatrixView
                      standings={visibleStandings}
                      matches={visibleMatches}
                      totalMatches={config.totalMatches}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        )}

        {/* Bottom Prize Pool & Chicken Dinner Winners Strip */}
        <footer className="rounded-xl bg-[#141418] text-white px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 border border-[#D4AF37]/30 shadow-xs">
          <div className="flex items-center gap-2 font-broadcast font-bold tracking-wider uppercase">
            <Trophy className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
            <span className="text-[#F5D77F]">Prize Pool {config.prizePool}</span>
            <span className="text-neutral-500" aria-hidden="true">·</span>
            <span className="text-neutral-300">Tie-Break: Pts → WWCD → Kills → Last Match</span>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto max-w-full">
            <span className="font-broadcast font-bold uppercase tracking-wider text-[#F472B6] shrink-0">
              Chicken Dinner Winners:
            </span>
            {chickenDinnerWinners.length === 0 ? (
              <span className="text-neutral-400">Awaiting Match 1 Champion</span>
            ) : (
              chickenDinnerWinners.map((w, idx) => (
                <span key={w.key} className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  {idx > 0 && <span className="text-neutral-600" aria-hidden="true">·</span>}
                  <span className="text-[#F5D77F] font-bold">
                    {effectiveGroup === 'ALL' && w.group && w.group !== 'ALL' ? `G${w.group}-` : ''}
                    M{w.matchNumber}
                    {w.mapName ? ` (${w.mapName})` : ''}:
                  </span>
                  <span className="font-semibold text-white">
                    [{w.teamTag}] {w.teamName}
                  </span>
                </span>
              ))
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
