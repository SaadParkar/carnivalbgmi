import { Crosshair, Flame } from 'lucide-react';
import type { MatchDocument, Team } from '../../types/tournament';
import { computeTopFraggers } from '../../utils/scoring';
import { TeamBadge } from '../TeamBadge';

interface TopFraggersViewProps {
  teams: Team[];
  matches: MatchDocument[];
}

export function TopFraggersView({ teams, matches }: TopFraggersViewProps) {
  const fraggers = computeTopFraggers(teams, matches);
  const top3 = fraggers.slice(0, 3);
  const rest = fraggers.slice(3);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {/* Top 3 Fragging Squads */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
        {top3.map((row, idx) => (
          <div
            key={row.teamId}
            className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
              idx === 0
                ? 'bg-[#141418] text-white border-[#D4AF37]/70 shadow-md'
                : 'bg-white/92 text-[#141418] border-[#E6007E]/25'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-lg font-esports font-black text-lg flex items-center justify-center shrink-0 ${
                  idx === 0
                    ? 'bg-gradient-to-br from-[#D4AF37] to-[#B8860B] text-[#141418]'
                    : idx === 1
                      ? 'bg-slate-200 text-slate-800'
                      : 'bg-amber-100 text-amber-900'
                }`}
              >
                #{row.rank}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TeamBadge
                    tag={row.teamTag}
                    name={row.teamName}
                    logoUrl={row.logoUrl}
                    size="sm"
                    dark={idx === 0}
                  />
                  <span className="font-bold text-base truncate">{row.teamName}</span>
                </div>
                <div
                  className={`text-xs mt-0.5 truncate ${
                    idx === 0 ? 'text-neutral-300' : 'text-neutral-600'
                  }`}
                >
                  {row.players.length > 0 ? row.players.join(' · ') : `Squad [${row.teamTag}]`}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-tabular text-2xl font-black text-[#E6007E] flex items-center justify-end gap-1">
                <Crosshair className="w-4 h-4" aria-hidden="true" />
                {row.totalKills}
              </div>
              <div
                className={`text-[11px] font-tabular ${
                  idx === 0 ? 'text-neutral-400' : 'text-neutral-500'
                }`}
              >
                {row.avgKills}/match · Best {row.bestMatchKills}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Full Elimination Leaderboard */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden bg-white/90 border border-[#E6007E]/25">
        <div className="grid grid-cols-[48px_minmax(0,1fr)_84px] sm:grid-cols-[72px_minmax(220px,1fr)_100px_110px_110px_120px] px-3 sm:px-4 py-2 bg-[#141418] text-white text-xs font-broadcast font-bold uppercase tracking-wider shrink-0">
          <div className="text-center">Rank</div>
          <div>Squad &amp; Roster</div>
          <div className="hidden sm:block text-center">Matches</div>
          <div className="hidden sm:block text-right">Avg Kills</div>
          <div className="hidden sm:block text-right">Best Match</div>
          <div className="text-right text-[#F472B6]">Total Kills</div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid"
          style={{
            gridTemplateRows: `repeat(${Math.max(rest.length, 1)}, minmax(28px, 1fr))`,
          }}
        >
          {rest.map((row) => (
            <div
              key={row.teamId}
              className="grid grid-cols-[48px_minmax(0,1fr)_84px] sm:grid-cols-[72px_minmax(220px,1fr)_100px_110px_110px_120px] items-center px-3 sm:px-4 py-1 sm:py-0 border-b border-neutral-200/80 last:border-b-0 bg-white/65"
            >
              <div className="text-center font-esports font-bold text-xs sm:text-sm text-neutral-700">
                #{String(row.rank).padStart(2, '0')}
              </div>
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <TeamBadge tag={row.teamTag} name={row.teamName} logoUrl={row.logoUrl} size="sm" />
                <span className="font-bold text-xs sm:text-sm text-[#141418] truncate">{row.teamName}</span>
                {row.players.length > 0 && (
                  <span className="hidden xl:inline text-xs text-neutral-500 truncate">
                    · {row.players.join(', ')}
                  </span>
                )}
              </div>
              <div className="hidden sm:block text-center font-tabular text-sm text-neutral-600">
                {row.matchesPlayed}
              </div>
              <div className="hidden sm:block text-right font-tabular text-sm text-neutral-700">
                {row.avgKills.toFixed(1)}
              </div>
              <div className="hidden sm:inline-flex items-center justify-end gap-1 text-right font-tabular text-sm font-semibold text-neutral-800">
                {row.bestMatchKills >= 8 && <Flame className="w-3.5 h-3.5 text-[#E6007E]" aria-hidden="true" />}
                {row.bestMatchKills}
              </div>
              <div className="text-right font-tabular text-sm sm:text-base font-extrabold text-[#E6007E]">
                {row.totalKills}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
