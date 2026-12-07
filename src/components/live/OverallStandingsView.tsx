import { Crown, Flame, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import type { ActiveGroupFilter, Standing, TournamentStage } from '../../types/tournament';
import { normalizeTeamGroup } from '../../utils/scoring';
import { AnimatedNumber } from '../AnimatedNumber';
import { TeamBadge } from '../TeamBadge';

interface OverallStandingsViewProps {
  standings: Standing[];
  changedTeamIds: Set<string>;
  obsMode?: boolean;
  stage?: TournamentStage;
  activeGroup?: ActiveGroupFilter;
}

export function OverallStandingsView({
  standings,
  changedTeamIds,
  obsMode = false,
  stage = 'Qualifier',
  activeGroup = 'ALL',
}: OverallStandingsViewProps) {
  const rowCount = Math.max(standings.length, 1);
  const showGroupChips = stage === 'Qualifier' && activeGroup === 'ALL';

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col rounded-xl overflow-hidden border-2 ${
        obsMode
          ? 'bg-neutral-950/92 border-[#E6007E]/50 text-white shadow-[0_14px_40px_rgba(0,0,0,0.45)]'
          : 'bg-white/95 border-[#141418]/15 shadow-[0_18px_48px_rgba(20,20,24,0.12)]'
      }`}
    >
      {/* Table Header */}
      <div
        className={`grid grid-cols-[48px_minmax(0,1fr)_58px_54px] sm:grid-cols-[74px_minmax(180px,1fr)_56px_84px_76px_94px_82px] items-center px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-broadcast font-bold tracking-wider uppercase border-b-2 shrink-0 ${
          obsMode
            ? 'bg-neutral-900/95 border-[#E6007E]/50 text-pink-300'
            : 'bg-gradient-to-r from-[#141418] via-[#1C1720] to-[#141418] text-white border-[#E6007E]'
        }`}
      >
        <div className="text-center">Rank</div>
        <div>Squad</div>
        <div className="hidden sm:block text-center">MP</div>
        <div className="hidden sm:block text-right">Place Pts</div>
        <div className="hidden sm:block text-right">Kill Pts</div>
        <div className="text-right text-[#F472B6]">Total</div>
        <div className="text-right">Last</div>
      </div>

      {/* Rows container: auto-scales height on desktop/projector so 18-20 teams fit without scrolling */}
      <div
        className="flex-1 min-h-0 overflow-y-auto lg:overflow-y-auto grid"
        style={{
          gridTemplateRows: standings.length > 20 ? undefined : `repeat(${rowCount}, minmax(26px, 1fr))`,
        }}
        data-testid="overall-standings-rows"
      >
        {standings.length === 0 ? (
          <div className="flex items-center justify-center p-8 text-center text-sm text-neutral-500">
            No squads registered in {activeGroup === 'ALL' ? 'this lobby' : `Group ${activeGroup}`} yet.
          </div>
        ) : (
          standings.map((row, idx) => {
          const isTop1 = row.rank === 1;
          const isTop2 = row.rank === 2;
          const isTop3 = row.rank === 3;
          const isChanged = changedTeamIds.has(row.teamId);
          const isCutline = !obsMode && stage === 'Qualifier' && row.rank === 8 && standings.length > 8;

          let rowStyle = obsMode
            ? idx % 2 === 0
              ? 'bg-neutral-900/60 border-white/10 text-neutral-100'
              : 'bg-neutral-950/75 border-white/10 text-neutral-100'
            : idx % 2 === 0
              ? 'bg-white/95 border-neutral-200/80 text-[#141418]'
              : 'bg-[#FAF7F1]/95 border-neutral-200/80 text-[#141418]';

          if (isTop1) {
            rowStyle = obsMode
              ? 'bg-gradient-to-r from-[#D4AF37]/30 via-neutral-900/90 to-[#E6007E]/25 border-[#D4AF37]/60 text-white'
              : 'bg-gradient-to-r from-[#191612] via-[#141418] to-[#2B1224] border-l-4 border-l-[#D4AF37] border-b border-b-[#D4AF37]/60 text-white';
          } else if (isTop2) {
            rowStyle = obsMode
              ? 'bg-gradient-to-r from-slate-400/20 via-neutral-900/85 to-neutral-900/75 border-slate-400/40 text-white'
              : 'bg-gradient-to-r from-slate-200/90 via-slate-50 to-white border-l-4 border-l-slate-400 border-b border-b-slate-300 text-[#141418]';
          } else if (isTop3) {
            rowStyle = obsMode
              ? 'bg-gradient-to-r from-amber-700/25 via-neutral-900/85 to-neutral-900/75 border-amber-600/40 text-white'
              : 'bg-gradient-to-r from-amber-100/90 via-amber-50/60 to-white border-l-4 border-l-amber-600 border-b border-b-amber-300/80 text-[#141418]';
          }

          const darkRow = obsMode || isTop1;

          return (
            <motion.div
              key={row.teamId}
              layout
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className={`grid grid-cols-[48px_minmax(0,1fr)_58px_54px] sm:grid-cols-[74px_minmax(180px,1fr)_56px_84px_76px_94px_82px] items-center px-2.5 sm:px-4 py-1.5 sm:py-0 border-b last:border-b-0 transition-colors duration-300 ${rowStyle} ${
                isCutline ? 'border-b-2 border-b-[#E6007E]/60' : ''
              } ${
                isChanged
                  ? 'ring-2 ring-inset ring-[#E6007E] bg-gradient-to-r from-[#E6007E]/20 via-[#D4AF37]/15 to-[#E6007E]/20'
                  : ''
              }`}
            >
              {/* Rank Shield */}
              <div className="flex items-center justify-center gap-1">
                {isTop1 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gradient-to-r from-[#F5D77F] to-[#D4AF37] text-[#141418] font-esports font-black text-[11px] sm:text-xs shadow-xs">
                    <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#141418]" aria-label="Rank 1 Crown" />
                    01
                  </span>
                ) : isTop2 ? (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-slate-800 border border-slate-300 text-white font-esports font-black text-[11px] sm:text-xs">
                    #02
                  </span>
                ) : isTop3 ? (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-amber-800 border border-amber-400/70 text-amber-50 font-esports font-black text-[11px] sm:text-xs">
                    #03
                  </span>
                ) : (
                  <span
                    className={`font-esports font-bold text-xs sm:text-sm ${
                      darkRow ? 'text-neutral-300' : 'text-neutral-600'
                    }`}
                  >
                    #{String(row.rank).padStart(2, '0')}
                  </span>
                )}
              </div>

              {/* Team Name + Tag + Chicken Dinner marker */}
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 pr-2">
                <TeamBadge
                  tag={row.teamTag}
                  name={row.teamName}
                  logoUrl={row.logoUrl}
                  size="sm"
                  dark={darkRow}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span
                      className={`hidden sm:inline font-broadcast font-bold text-xs px-1.5 py-0.5 rounded shrink-0 tracking-wide ${
                        isTop1
                          ? 'bg-[#D4AF37]/25 text-[#F5D77F] border border-[#D4AF37]/40'
                          : darkRow
                            ? 'bg-white/10 text-pink-300'
                            : 'bg-[#E6007E]/10 text-[#E6007E]'
                      }`}
                    >
                      {row.teamTag}
                    </span>
                    {showGroupChips && (
                      <span
                        className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-esports font-bold shrink-0 ${
                          normalizeTeamGroup(row.group, 'A') === 'B'
                            ? darkRow
                              ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                            : darkRow
                              ? 'bg-pink-500/20 text-pink-200 border border-pink-400/35'
                              : 'bg-pink-50 text-[#C8006E] border border-pink-200'
                        }`}
                      >
                        G{normalizeTeamGroup(row.group, 'A')}
                      </span>
                    )}
                    <span className="font-bold text-xs sm:text-[15px] lg:text-base truncate tracking-tight">
                      {row.teamName}
                    </span>
                    {row.isLatestWinner && (
                      <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gradient-to-r from-[#D4AF37] to-[#E6007E] text-white text-[10px] font-broadcast font-bold uppercase tracking-wider shrink-0 shadow-xs">
                        <Trophy className="w-3 h-3" aria-hidden="true" />
                        Chicken Dinner
                      </span>
                    )}
                    {row.chickenDinners > 0 && !row.isLatestWinner && (
                      <span
                        className={`hidden xl:inline-flex items-center gap-0.5 text-[11px] font-tabular font-semibold shrink-0 ${
                          darkRow ? 'text-[#F5D77F]' : 'text-[#B45309]'
                        }`}
                        title={`${row.chickenDinners} Chicken Dinners`}
                      >
                        <Flame className="w-3 h-3 text-[#D4AF37]" aria-hidden="true" />
                        {row.chickenDinners}
                      </span>
                    )}
                  </div>
                  <div
                    className={`sm:hidden text-[10px] font-tabular ${
                      darkRow ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    MP {row.matchesPlayed} · PL {row.placementPoints} · KP {row.killPoints}
                  </div>
                </div>
              </div>

              {/* Matches Played */}
              <div
                className={`hidden sm:block text-center font-tabular text-xs sm:text-sm font-semibold ${
                  darkRow ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                {row.matchesPlayed}
              </div>

              {/* Placement Points */}
              <div
                className={`hidden sm:block text-right font-tabular text-xs sm:text-sm lg:text-base font-semibold ${
                  darkRow ? 'text-neutral-200' : 'text-neutral-700'
                }`}
              >
                <AnimatedNumber value={row.placementPoints} />
              </div>

              {/* Kill Points */}
              <div
                className={`hidden sm:block text-right font-tabular text-xs sm:text-sm lg:text-base font-semibold ${
                  darkRow ? 'text-neutral-200' : 'text-neutral-700'
                }`}
              >
                <AnimatedNumber value={row.killPoints} />
              </div>

              {/* Total Points */}
              <div className="text-right">
                <AnimatedNumber
                  value={row.totalPoints}
                  className={`text-sm sm:text-lg lg:text-xl font-extrabold ${
                    isTop1
                      ? 'gold-gradient-text'
                      : darkRow
                        ? 'text-pink-400'
                        : 'text-[#E6007E]'
                  }`}
                />
              </div>

              {/* Last Match Delta */}
              <div className="text-right font-tabular text-xs sm:text-sm font-bold">
                {row.lastMatchDelta > 0 ? (
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded ${
                      darkRow
                        ? 'bg-emerald-500/20 border border-emerald-400/30 text-emerald-300'
                        : 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                    }`}
                  >
                    +{row.lastMatchDelta}
                  </span>
                ) : (
                  <span className={darkRow ? 'text-neutral-500' : 'text-neutral-400'}>0</span>
                )}
              </div>
            </motion.div>
          );
        })
        )}
      </div>
    </div>
  );
}
