import { useMemo } from 'react';
import { Calendar, Crosshair, MapPin, Shield, Trophy, Users } from 'lucide-react';
import { motion } from 'motion/react';
import type { ActiveGroupFilter, MatchDocument, Team, TournamentConfig } from '../../types/tournament';
import { normalizeTeamGroup, sortTeamsBySlot } from '../../utils/scoring';

interface StartingSoonStageProps {
  config: TournamentConfig;
  teams: Team[];
  matches: MatchDocument[];
  activeGroup?: ActiveGroupFilter;
}

export function StartingSoonStage({
  config,
  teams,
  matches,
  activeGroup = 'ALL',
}: StartingSoonStageProps) {
  const isFinalStage = config.stage === 'Final';
  const stageLabel = isFinalStage
    ? 'GRAND FINALS'
    : activeGroup !== 'ALL'
      ? `QUALIFIER · GROUP ${activeGroup}`
      : 'QUALIFIER';
  const maxLobbyCap = !isFinalStage && activeGroup === 'ALL' ? 40 : 20;

  const sortedMatches = useMemo(
    () => [...matches].sort((a, b) => a.matchNumber - b.matchNumber),
    [matches]
  );

  const nextPendingMatch = useMemo(() => {
    const pending = sortedMatches.find((m) => m.results.length === 0);
    if (pending) return pending;
    return sortedMatches[sortedMatches.length - 1] ?? null;
  }, [sortedMatches]);

  const completedCount = useMemo(
    () => sortedMatches.filter((m) => m.results.length > 0).length,
    [sortedMatches]
  );

  const orderedTeams = useMemo(() => sortTeamsBySlot(teams), [teams]);

  const headline = config.standbyHeadline?.trim() || 'MATCH STARTING SOON';
  const note =
    config.standbyNote?.trim() ||
    'Squads are joining the custom lobby. Official standings go live automatically after match verification.';

  return (
    <div
      className="flex-1 min-h-0 rounded-2xl bg-[#12131A] text-white border-2 border-[#E6007E]/50 flex flex-col justify-between p-5 sm:p-7 lg:p-8 relative overflow-hidden shadow-[0_24px_64px_rgba(14,14,18,0.45)]"
      data-testid="starting-soon-screen"
    >
      {/* Top gold-magenta broadcast accent bar */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#E6007E] via-[#F5D77F] to-[#E6007E]" />

      {/* GPU-composited soft diagonal shimmer sweep (zero blur, 60fps) */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#E6007E]/[0.09] to-transparent animate-light-sweep pointer-events-none"
      />

      {/* Subtle rotating tactical ring behind center hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.11]"
      >
        <div className="w-[380px] h-[380px] sm:w-[480px] sm:h-[480px] rounded-full border border-dashed border-[#D4AF37] animate-radar-spin flex items-center justify-center">
          <div className="w-[72%] h-[72%] rounded-full border border-[#E6007E]" />
        </div>
      </div>

      {/* Corner tactical brackets */}
      <div aria-hidden="true" className="hidden sm:block absolute top-3.5 left-3.5 w-7 h-7 border-t-2 border-l-2 border-[#D4AF37]/70" />
      <div aria-hidden="true" className="hidden sm:block absolute top-3.5 right-3.5 w-7 h-7 border-t-2 border-r-2 border-[#E6007E]/70" />
      <div aria-hidden="true" className="hidden sm:block absolute bottom-3.5 left-3.5 w-7 h-7 border-b-2 border-l-2 border-[#E6007E]/70" />
      <div aria-hidden="true" className="hidden sm:block absolute bottom-3.5 right-3.5 w-7 h-7 border-b-2 border-r-2 border-[#D4AF37]/70" />

      {/* Top Status Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#E6007E]/20 border border-[#E6007E]/60 text-xs font-esports font-bold tracking-widest uppercase text-[#F5D77F]">
          <span className="w-2 h-2 rounded-full bg-[#E6007E] animate-pulse" aria-hidden="true" />
          {stageLabel} · Broadcast Stand By
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/[0.05] border border-white/15 text-xs font-broadcast font-bold tracking-wider uppercase text-neutral-200">
          <Crosshair className="w-3.5 h-3.5 text-[#E6007E]" aria-hidden="true" />
          <span>
            {completedCount} of {config.totalMatches} Matches Completed
          </span>
        </div>
      </div>

      {/* Center Broadcast Hero */}
      <div className="relative z-10 my-auto py-4 flex flex-col items-center text-center gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="space-y-2.5 max-w-3xl"
        >
          <div className="text-xs sm:text-sm font-broadcast font-bold uppercase tracking-[0.26em] text-[#F472B6]">
            {config.name} · {config.tagline}
          </div>
          <h2 className="font-esports text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-none text-white">
            {headline}
          </h2>
          <p className="text-sm sm:text-base lg:text-lg text-neutral-300 max-w-2xl mx-auto leading-relaxed">
            {note}
          </p>
        </motion.div>

        {/* Match Schedule + Prize + Lobby Cards */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
          className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full max-w-4xl pt-2 text-left"
        >
          {/* Card 1: Up Next & Map Lineup */}
          <div className="rounded-xl bg-white/[0.04] border border-[#E6007E]/45 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-broadcast font-bold uppercase tracking-wider text-[#F472B6]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                Up Next
              </span>
              <span className="text-emerald-400">
                {nextPendingMatch ? `Match #${nextPendingMatch.matchNumber}` : `Match #1`}
              </span>
            </div>
            <div className="font-esports text-lg font-black text-white">
              {nextPendingMatch ? nextPendingMatch.mapName || 'Erangel' : 'Lobby Ready'}
            </div>
            {sortedMatches.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {sortedMatches.slice(0, 6).map((m) => (
                  <span
                    key={m.id}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-tabular font-bold border ${
                      m.results.length > 0
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : m.matchNumber === nextPendingMatch?.matchNumber
                          ? 'bg-[#E6007E]/25 border-[#E6007E] text-white'
                          : 'bg-white/5 border-white/10 text-neutral-400'
                    }`}
                  >
                    M{m.matchNumber}
                    {!isFinalStage && activeGroup === 'ALL' && m.group && m.group !== 'ALL'
                      ? ` (${m.group})`
                      : ''}{' '}
                    {m.mapName}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Prize Pool & Schedule */}
          <div className="rounded-xl bg-white/[0.04] border border-[#D4AF37]/45 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-broadcast font-bold uppercase tracking-wider text-[#F5D77F]">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Prize Pool &amp; Venue
              </span>
            </div>
            <div className="font-esports text-lg font-black gold-gradient-text">
              {config.prizePool}
            </div>
            <div className="text-xs text-neutral-300 flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
              <span className="truncate">{config.eventDate}</span>
            </div>
            <div className="text-[11px] text-neutral-400 truncate">{config.venue}</div>
          </div>

          {/* Card 3: Lobby Readiness */}
          <div className="rounded-xl bg-white/[0.04] border border-white/15 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-broadcast font-bold uppercase tracking-wider text-neutral-300">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#E6007E]" aria-hidden="true" />
                Lobby Lineup
              </span>
              <span className="text-pink-300 font-tabular">
                {orderedTeams.length}/{maxLobbyCap}
              </span>
            </div>
            <div className="font-esports text-lg font-black text-white">
              {orderedTeams.length} Squads Slotted
            </div>
            <div className="text-xs text-neutral-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Scoring: 1st 10 pts · 1 pt/kill</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Smooth 60fps Lobby Slots Marquee Ticker */}
      <div className="relative z-10 rounded-xl bg-black/50 border border-white/10 overflow-hidden py-2">
        <div className="flex items-center">
          <div className="px-3 py-0.5 bg-[#E6007E] text-white font-esports text-[10px] font-black uppercase tracking-widest shrink-0 z-10 rounded-r-md shadow-sm">
            Lobby Slots
          </div>
          <div className="flex-1 overflow-hidden">
            {orderedTeams.length === 0 ? (
              <div className="px-4 text-xs text-neutral-400">
                Teams registering for SIES College Carnival 2026...
              </div>
            ) : (
              <div className="animate-lobby-marquee">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-3 pr-3 shrink-0">
                    {orderedTeams.map((team, idx) => {
                      const slotNum = typeof team.slot === 'number' ? team.slot : idx + 1;
                      const teamGroup = normalizeTeamGroup(team.group, 'A');
                      return (
                        <div
                          key={`${dup}_${team.id}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] border border-white/10 text-xs whitespace-nowrap"
                        >
                          {!isFinalStage && activeGroup === 'ALL' && (
                            <span
                              className={`px-1 py-0.5 rounded text-[9px] font-esports font-bold ${
                                teamGroup === 'B'
                                  ? 'bg-amber-400/20 text-amber-200'
                                  : 'bg-[#E6007E]/25 text-pink-200'
                              }`}
                            >
                              G{teamGroup}
                            </span>
                          )}
                          <span className="font-tabular font-bold text-[#F5D77F]">
                            S{String(slotNum).padStart(2, '0')}
                          </span>
                          <span className="font-mono font-bold text-pink-400">[{team.tag}]</span>
                          <span className="font-semibold text-neutral-100">{team.name}</span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
