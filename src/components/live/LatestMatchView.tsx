import { Crosshair, MapPin, Trophy } from 'lucide-react';
import type { MatchDocument, Team } from '../../types/tournament';
import { TeamBadge } from '../TeamBadge';

interface LatestMatchViewProps {
  matches: MatchDocument[];
  teams: Team[];
}

export function LatestMatchView({ matches, teams }: LatestMatchViewProps) {
  const sorted = [...matches]
    .filter((m) => m.results.length > 0)
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const latest = sorted[sorted.length - 1];
  const teamMap = new Map(teams.map((t) => [t.id, t]));

  if (!latest) {
    return (
      <div className="flex-1 flex items-center justify-center rounded-xl bg-white/95 border border-[#E6007E]/25 p-8 text-center">
        <div className="space-y-2">
          <h2 className="font-esports text-xl font-bold text-[#141418]">No Matches Published Yet</h2>
          <p className="text-sm text-neutral-600">
            Waiting for Match 1 results from the tournament control desk.
          </p>
        </div>
      </div>
    );
  }

  const orderedResults = [...latest.results].sort((a, b) => {
    if (a.placement > 0 && b.placement > 0) return a.placement - b.placement;
    if (a.placement > 0) return -1;
    if (b.placement > 0) return 1;
    if (b.total !== a.total) return b.total - a.total;
    return b.kills - a.kills;
  });
  const winner = orderedResults.find((r) => r.placement === 1) ?? null;
  const winnerTeam = winner ? teamMap.get(winner.teamId) : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Winner Spotlight */}
      {winner && winnerTeam && (
        <div className="rounded-xl bg-[#141418] text-white border border-[#D4AF37]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-[#D4AF37] to-[#B8860B] flex items-center justify-center text-[#141418] shrink-0">
              <Trophy className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-broadcast font-bold uppercase tracking-widest text-[#F5D77F] flex items-center gap-2">
                <span>Winner Winner Chicken Dinner</span>
                <span aria-hidden="true">·</span>
                <span>Match #{latest.matchNumber}</span>
                {latest.mapName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      {latest.mapName}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2.5 mt-0.5">
                <TeamBadge tag={winnerTeam.tag} name={winnerTeam.name} logoUrl={winnerTeam.logoUrl} size="sm" dark />
                <span className="font-esports text-xl sm:text-2xl font-extrabold truncate">
                  [{winnerTeam.tag}] {winnerTeam.name}
                </span>
              </div>
              {winnerTeam.players.length > 0 && (
                <div className="text-xs text-neutral-300 mt-0.5 truncate">
                  Squad: {winnerTeam.players.join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-broadcast">
                Eliminations
              </div>
              <div className="font-tabular text-xl font-bold text-white flex items-center justify-end gap-1">
                <Crosshair className="w-4 h-4 text-[#E6007E]" aria-hidden="true" />
                {winner.kills}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-broadcast">
                Place Pts
              </div>
              <div className="font-tabular text-xl font-bold text-[#F5D77F]">
                {winner.placementPts}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-neutral-400 font-broadcast">
                Match Total
              </div>
              <div className="font-tabular text-2xl font-extrabold text-[#F472B6]">
                +{winner.total}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Match Breakdown Table */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden bg-white/90 border border-[#E6007E]/25">
        <div className="grid grid-cols-[50px_minmax(0,1fr)_56px_74px] sm:grid-cols-[84px_minmax(220px,1fr)_110px_110px_110px_120px] px-3 sm:px-4 py-1.5 bg-[#141418] text-white text-xs font-broadcast font-bold uppercase tracking-wider shrink-0">
          <div className="text-center">Pos</div>
          <div>Squad</div>
          <div className="text-right">Kills</div>
          <div className="hidden sm:block text-right">Place Pts</div>
          <div className="hidden sm:block text-right">Kill Pts</div>
          <div className="text-right text-[#F472B6]">Match Pts</div>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid"
          style={{
            gridTemplateRows: `repeat(${Math.max(orderedResults.length, 1)}, minmax(24px, 1fr))`,
          }}
        >
          {orderedResults.map((res) => {
            const team = teamMap.get(res.teamId);
            if (!team) return null;
            const isFirst = res.placement === 1;
            return (
              <div
                key={res.teamId}
                className={`grid grid-cols-[50px_minmax(0,1fr)_56px_74px] sm:grid-cols-[84px_minmax(220px,1fr)_110px_110px_110px_120px] items-center px-3 sm:px-4 py-1 sm:py-0 border-b border-neutral-200/80 last:border-b-0 ${
                  isFirst ? 'bg-[#FFF8DC]/90 font-semibold' : 'bg-white/60'
                }`}
              >
                <div className="text-center font-esports font-bold text-sm text-[#141418]">
                  {res.placement > 0 ? `#${String(res.placement).padStart(2, '0')}` : '—'}
                </div>
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <TeamBadge tag={team.tag} name={team.name} logoUrl={team.logoUrl} size="sm" />
                  <span className="font-broadcast font-bold text-xs text-[#E6007E] shrink-0">
                    {team.tag}
                  </span>
                  <span className="font-bold text-sm sm:text-base text-[#141418] truncate">
                    {team.name}
                  </span>
                </div>
                <div className="text-right font-tabular text-sm font-semibold text-neutral-800">
                  {res.kills}
                </div>
                <div className="hidden sm:block text-right font-tabular text-sm text-neutral-700">
                  {res.placementPts}
                </div>
                <div className="hidden sm:block text-right font-tabular text-sm text-neutral-700">
                  {res.killPts}
                </div>
                <div className="text-right font-tabular text-sm sm:text-base font-extrabold text-[#E6007E]">
                  {res.total}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
