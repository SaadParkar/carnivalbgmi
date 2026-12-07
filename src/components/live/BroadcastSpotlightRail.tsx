import { Calendar, Crosshair, Crown, Flame, Map as MapIcon, MapPin, Trophy } from 'lucide-react';
import type {
  ActiveGroupFilter,
  MatchDocument,
  Standing,
  Team,
  TournamentConfig,
} from '../../types/tournament';
import { AnimatedNumber } from '../AnimatedNumber';
import { TeamBadge } from '../TeamBadge';

interface BroadcastSpotlightRailProps {
  config: TournamentConfig;
  standings: Standing[];
  matches: MatchDocument[];
  teams: Team[];
  activeGroup?: ActiveGroupFilter;
}

export function BroadcastSpotlightRail({
  config,
  standings,
  matches,
  teams,
  activeGroup = 'ALL',
}: BroadcastSpotlightRailProps) {
  const leader = standings[0];
  const sortedMatches = [...matches].sort((a, b) => a.matchNumber - b.matchNumber);
  const completedMatches = sortedMatches.filter((m) => m.results.length > 0);
  const latestCompleted = completedMatches[completedMatches.length - 1];
  const latestWinnerResult = latestCompleted?.results.find((r) => r.placement === 1);
  const latestWinnerTeam = latestWinnerResult
    ? teams.find((t) => t.id === latestWinnerResult.teamId)
    : undefined;

  const isFinal = config.stage === 'Final';
  const totalSlots = Math.max(config.totalMatches, sortedMatches.length, 4);
  const matchSlots = Array.from({ length: totalSlots }, (_, idx) => {
    const num = idx + 1;
    const matchDoc = sortedMatches.find((m) => m.matchNumber === num);
    const done = Boolean(matchDoc && matchDoc.results.length > 0);
    return {
      matchNumber: num,
      mapName: matchDoc?.mapName || 'TBA',
      done,
      isCurrent: num === config.currentMatch || (!done && num === completedMatches.length + 1),
    };
  });

  const progressPct = Math.min(100, Math.round((completedMatches.length / totalSlots) * 100));

  return (
    <aside
      aria-label="Tournament broadcast spotlight"
      className="hidden lg:flex flex-col gap-2.5 min-h-0"
    >
      {/* 1. Stage & Map Lineup Card */}
      <div className="rounded-xl bg-[#141418] text-white border border-[#E6007E]/40 p-3 shadow-md shrink-0 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#E6007E] via-[#D4AF37] to-[#E6007E]" />
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className={`px-2.5 py-0.5 rounded text-[11px] font-esports font-black uppercase tracking-widest ${
              isFinal
                ? 'bg-gradient-to-r from-[#D4AF37] to-[#F5D77F] text-[#141418]'
                : 'bg-[#E6007E] text-white'
            }`}
          >
            {isFinal
              ? 'GRAND FINALS'
              : activeGroup !== 'ALL'
                ? `QUALIFIER · GROUP ${activeGroup}`
                : 'QUALIFIER STAGE'}
          </span>
          <span className="text-[11px] font-tabular font-bold text-neutral-300">
            M{config.currentMatch}/{config.totalMatches}
          </span>
        </div>

        {/* Tournament match progress bar */}
        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-2">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E6007E] to-[#D4AF37] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-broadcast font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
          <MapIcon className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
          Map Rotation Schedule
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {matchSlots.slice(0, 6).map((slot) => (
            <div
              key={slot.matchNumber}
              className={`rounded-lg px-2 py-1 border text-[11px] flex items-center justify-between gap-1 ${
                slot.done
                  ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
                  : slot.isCurrent
                    ? 'bg-[#E6007E]/25 border-[#E6007E]/70 text-white'
                    : 'bg-white/5 border-white/10 text-neutral-400'
              }`}
            >
              <span className="font-esports font-bold">M{slot.matchNumber}</span>
              <span className="truncate font-semibold">{slot.mapName}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. #1 Championship Leader Card */}
      {leader && (
        <div className="rounded-xl bg-gradient-to-br from-[#1B1813] via-[#141418] to-[#271122] text-white border-2 border-[#D4AF37]/75 p-3.5 shadow-lg flex flex-col justify-between gap-2.5 relative overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-esports font-bold uppercase tracking-widest text-[#F5D77F]">
              <Crown className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
              Table Leader #01
            </span>
            {leader.chickenDinners > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[10px] font-broadcast font-bold text-[#F5D77F] uppercase">
                <Flame className="w-3 h-3" aria-hidden="true" />
                {leader.chickenDinners} WWCD
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <TeamBadge
              tag={leader.teamTag}
              name={leader.teamName}
              logoUrl={leader.logoUrl}
              size="md"
              dark
            />
            <div className="min-w-0">
              <div className="text-[11px] font-broadcast font-bold uppercase tracking-wider text-[#F472B6]">
                [{leader.teamTag}]
              </div>
              <div className="font-esports font-extrabold text-base xl:text-lg leading-tight truncate">
                {leader.teamName}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <div className="rounded-lg bg-white/5 border border-[#D4AF37]/30 px-2 py-1.5 text-center">
              <div className="text-[10px] font-broadcast uppercase text-neutral-400">Total</div>
              <AnimatedNumber
                value={leader.totalPoints}
                className="text-lg font-extrabold gold-gradient-text"
              />
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1.5 text-center">
              <div className="text-[10px] font-broadcast uppercase text-neutral-400">Place</div>
              <div className="font-tabular text-base font-bold text-neutral-100">
                {leader.placementPoints}
              </div>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-2 py-1.5 text-center">
              <div className="text-[10px] font-broadcast uppercase text-neutral-400">Kills</div>
              <div className="font-tabular text-base font-bold text-[#F472B6]">
                {leader.totalKills}
              </div>
            </div>
          </div>

          {leader.players.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {leader.players.slice(0, 4).map((p) => (
                <span
                  key={p}
                  className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-medium text-neutral-300 truncate max-w-[120px]"
                >
                  {p}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Latest Chicken Dinner Spotlight */}
      {latestCompleted && latestWinnerTeam && latestWinnerResult ? (
        <div className="rounded-xl bg-gradient-to-br from-white via-[#FFFDF9] to-[#FCE7F3]/50 border-2 border-[#E6007E]/35 p-3 shadow-sm space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-esports font-bold uppercase tracking-wider text-[#E6007E]">
              <Trophy className="w-3.5 h-3.5 text-[#C89B3C]" aria-hidden="true" />
              Latest WWCD · M{latestCompleted.matchNumber}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#141418] text-[10px] font-bold text-[#F5D77F]">
              {latestCompleted.mapName}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamBadge
                tag={latestWinnerTeam.tag}
                name={latestWinnerTeam.name}
                logoUrl={latestWinnerTeam.logoUrl}
                size="sm"
              />
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#141418] truncate">
                  {latestWinnerTeam.name}
                </div>
                <div className="text-[11px] text-neutral-600 font-tabular flex items-center gap-1">
                  <Crosshair className="w-3 h-3 text-[#E6007E]" aria-hidden="true" />
                  {latestWinnerResult.kills} kills
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-tabular text-lg font-black text-[#E6007E]">
                +{latestWinnerResult.total}
              </div>
              <div className="text-[10px] uppercase font-broadcast text-neutral-500">Match Pts</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-white/95 border border-neutral-200 p-3 text-xs text-neutral-600">
          <div className="font-esports font-bold text-[#141418] uppercase text-[11px] mb-1">
            Latest Chicken Dinner
          </div>
          Awaiting Match #1 official finish.
        </div>
      )}

      {/* 4. Prize Pool & Venue Details */}
      <div className="mt-auto rounded-xl bg-gradient-to-br from-[#FFFDF7] via-white to-[#FFF7E2] border-2 border-[#D4AF37]/55 p-3 space-y-1.5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-esports font-bold uppercase tracking-wider text-neutral-600">
            Tournament Prize Pool
          </span>
          <span className="font-esports text-base font-black text-[#B8860B]">
            {config.prizePool}
          </span>
        </div>
        <div className="text-[11px] font-medium text-neutral-700 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#E6007E] shrink-0" aria-hidden="true" />
          <span className="truncate">{config.eventDate}</span>
        </div>
        <div className="text-[11px] font-medium text-neutral-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" aria-hidden="true" />
          <span className="truncate">{config.venue}</span>
        </div>
      </div>
    </aside>
  );
}
