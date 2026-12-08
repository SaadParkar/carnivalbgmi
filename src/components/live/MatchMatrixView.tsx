import type { MatchDocument, Standing } from '../../types/tournament';
import { TeamBadge } from '../TeamBadge';

interface MatchMatrixViewProps {
  standings: Standing[];
  matches: MatchDocument[];
  totalMatches: number;
}

export function MatchMatrixView({ standings, matches, totalMatches }: MatchMatrixViewProps) {
  const sortedMatches = [...matches].sort((a, b) => a.matchNumber - b.matchNumber);
  const matchSlots = Array.from({ length: Math.max(totalMatches, sortedMatches.length) }, (_, idx) => idx + 1);
  const matchByNum = new Map(sortedMatches.map((m) => [m.matchNumber, m]));

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden bg-white/92 border border-[#E6007E]/25">
      <div className="overflow-auto flex-1 min-h-0">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[#141418] text-white text-xs font-broadcast uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3 text-center w-14">Rank</th>
              <th className="py-2.5 px-3 min-w-[180px]">Squad</th>
              {matchSlots.map((num) => {
                const m = matchByNum.get(num);
                return (
                  <th key={num} className="py-2.5 px-2 text-center min-w-[74px]">
                    <div>M{num}</div>
                    {m?.mapName && (
                      <div className="text-[10px] text-neutral-400 font-normal normal-case">
                        {m.mapName}
                      </div>
                    )}
                  </th>
                );
              })}
              <th className="py-2.5 px-3 text-right text-[#F472B6] min-w-[84px]">Total</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((row) => (
              <tr
                key={row.teamId}
                className="border-b border-neutral-200/80 last:border-b-0 hover:bg-pink-50/40 transition-colors"
              >
                <td className="py-1.5 px-3 text-center font-esports font-bold text-xs sm:text-sm text-[#141418]">
                  #{String(row.rank).padStart(2, '0')}
                </td>
                <td className="py-1.5 px-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <TeamBadge tag={row.teamTag} name={row.teamName} logoUrl={row.logoUrl} size="sm" />
                    <span className="font-broadcast font-bold text-xs text-[#E6007E]">
                      {row.teamTag}
                    </span>
                    <span className="font-semibold text-sm text-[#141418] truncate">
                      {row.teamName}
                    </span>
                  </div>
                </td>
                {matchSlots.map((num) => {
                  const matchDoc = matchByNum.get(num);
                  const res = matchDoc?.results.find((r) => r.teamId === row.teamId);
                  if (!res) {
                    return (
                      <td
                        key={num}
                        className="py-1.5 px-2 text-center font-tabular text-xs text-neutral-400"
                      >
                        —
                      </td>
                    );
                  }
                  const isWin = res.placement === 1;
                  return (
                    <td
                      key={num}
                      className={`py-1.5 px-2 text-center font-tabular text-xs ${
                        isWin ? 'bg-[#FFF3CD]/90 font-bold text-[#9A5B1F]' : 'text-neutral-800'
                      }`}
                    >
                      <div className="font-bold">+{res.total}</div>
                      <div className="text-[10px] text-neutral-500">
                        {res.placement > 0 ? `#${res.placement} · ` : ''}
                        {res.kills}K
                      </div>
                    </td>
                  );
                })}
                <td className="py-1.5 px-3 text-right font-tabular text-sm sm:text-base font-extrabold text-[#E6007E]">
                  {row.totalPoints}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
