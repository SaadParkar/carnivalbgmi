import { Crosshair, Crown, Sparkles, Trophy, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { PublishTransitionEvent } from '../../hooks/useTournamentLive';
import type { MatchDocument, Team, TournamentStage } from '../../types/tournament';
import { TeamBadge } from '../TeamBadge';

interface BroadcastTransitionOverlayProps {
  transition: PublishTransitionEvent | null;
  stage: TournamentStage;
  matches: MatchDocument[];
  teams: Team[];
  onDismiss: () => void;
}

export function BroadcastTransitionOverlay({
  transition,
  stage,
  matches,
  teams,
  onDismiss,
}: BroadcastTransitionOverlayProps) {
  const matchDoc = transition
    ? matches.find((m) => m.matchNumber === transition.matchNumber)
    : undefined;
  const winnerResult = matchDoc?.results.find((r) => r.placement === 1);
  const winnerTeam = winnerResult ? teams.find((t) => t.id === winnerResult.teamId) : undefined;
  const stageLabel = stage === 'Final' ? 'GRAND FINALS' : 'QUALIFIER STAGE';

  return (
    <AnimatePresence>
      {transition && (
        <motion.div
          key={transition.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center overflow-hidden"
          data-testid="broadcast-transition-overlay"
        >
          {transition.transitionType === 'chicken_dinner' && (
            <div className="relative w-full h-full bg-[#0E0F14]/95 flex items-center justify-center p-6">
              {/* Diagonal esports light beams */}
              <motion.div
                initial={{ x: '-120%', opacity: 0 }}
                animate={{ x: '130%', opacity: [0, 0.7, 0] }}
                transition={{ duration: 1.5, ease: 'easeInOut' }}
                className="absolute inset-y-0 w-72 bg-gradient-to-r from-transparent via-[#E6007E]/45 to-transparent -skew-x-12 pointer-events-none"
              />
              <motion.div
                initial={{ x: '120%', opacity: 0 }}
                animate={{ x: '-130%', opacity: [0, 0.55, 0] }}
                transition={{ duration: 1.6, ease: 'easeInOut', delay: 0.15 }}
                className="absolute inset-y-0 w-72 bg-gradient-to-r from-transparent via-[#D4AF37]/40 to-transparent -skew-x-12 pointer-events-none"
              />

              <motion.div
                initial={{ scale: 0.86, y: 24, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 1.04, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                className="relative max-w-2xl w-full rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-br from-[#191923] via-[#121218] to-[#261122] p-8 text-center text-white shadow-[0_0_80px_rgba(230,0,126,0.35)]"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#E6007E] text-white text-xs font-esports font-bold uppercase tracking-widest mb-4">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {stageLabel} · Match #{transition.matchNumber}
                  {matchDoc?.mapName ? ` · ${matchDoc.mapName}` : ''}
                </div>

                <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-[#F5D77F] via-[#D4AF37] to-[#B8860B] flex items-center justify-center text-[#141418] shadow-[0_0_40px_rgba(212,175,55,0.5)] mb-4">
                  <Trophy className="w-10 h-10" aria-hidden="true" />
                </div>

                <p className="font-broadcast font-bold uppercase tracking-[0.28em] text-[#F5D77F] text-sm">
                  Winner Winner Chicken Dinner
                </p>

                {winnerTeam && winnerResult ? (
                  <>
                    <div className="flex items-center justify-center gap-3 mt-3">
                      <TeamBadge
                        tag={winnerTeam.tag}
                        name={winnerTeam.name}
                        logoUrl={winnerTeam.logoUrl}
                        size="md"
                        dark
                      />
                      <h2 className="font-esports text-3xl sm:text-5xl font-black tracking-tight text-white">
                        {winnerTeam.name}
                      </h2>
                    </div>

                    <div className="mt-6 grid grid-cols-3 gap-3 max-w-md mx-auto">
                      <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                        <div className="text-[11px] font-broadcast uppercase tracking-wider text-neutral-400">
                          Kills
                        </div>
                        <div className="font-tabular text-2xl font-black text-white flex items-center justify-center gap-1 mt-0.5">
                          <Crosshair className="w-4 h-4 text-[#E6007E]" aria-hidden="true" />
                          {winnerResult.kills}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                        <div className="text-[11px] font-broadcast uppercase tracking-wider text-neutral-400">
                          Place Pts
                        </div>
                        <div className="font-tabular text-2xl font-black text-[#F5D77F] mt-0.5">
                          +{winnerResult.placementPts}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#E6007E]/20 border border-[#E6007E]/50 p-3">
                        <div className="text-[11px] font-broadcast uppercase tracking-wider text-pink-200">
                          Match Total
                        </div>
                        <div className="font-tabular text-2xl font-black text-white mt-0.5">
                          +{winnerResult.total}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <h2 className="font-esports text-3xl sm:text-4xl font-black tracking-tight text-white mt-3">
                    LIVE STANDINGS PUBLISHED
                  </h2>
                )}
              </motion.div>
            </div>
          )}

          {transition.transitionType === 'stinger' && (
            <div className="relative w-full h-full flex items-center justify-center">
              <motion.div
                initial={{ x: '-110%' }}
                animate={{ x: ['-110%', '0%', '0%', '110%'] }}
                transition={{ duration: 2.3, times: [0, 0.25, 0.72, 1], ease: 'easeInOut' }}
                className="absolute inset-0 bg-gradient-to-r from-[#141418] via-[#1B121D] to-[#141418] border-y-4 border-[#E6007E] flex flex-col items-center justify-center gap-4 text-white px-6"
              >
                <div className="flex items-center gap-5">
                  <img
                    src="/assets/aistudio/CEWHITE_cf95a697.png"
                    alt="Coreegin logo"
                    className="h-12 sm:h-16 w-auto object-contain bg-white rounded-lg px-3 py-1.5"
                  />
                  <span className="text-[#D4AF37] font-esports text-2xl">×</span>
                  <img
                    src="/assets/aistudio/siess_0707fa31.jpeg"
                    alt="SIES College logo"
                    className="h-12 sm:h-16 w-auto object-contain bg-white rounded-lg px-2 py-1"
                  />
                </div>
                <div className="px-3 py-1 rounded bg-[#D4AF37] text-[#141418] text-xs font-esports font-black tracking-widest uppercase">
                  {stageLabel}
                </div>
                <h2 className="font-esports text-3xl sm:text-5xl font-black tracking-tight text-center">
                  STANDINGS UPDATED · MATCH #{transition.matchNumber}
                </h2>
                <p className="font-broadcast text-lg uppercase tracking-[0.22em] text-[#F472B6]">
                  {matchDoc?.mapName ? `${matchDoc.mapName} Results Locked` : 'Official Live Broadcast Sync'}
                </p>
              </motion.div>
            </div>
          )}

          {transition.transitionType === 'leaderboard_sweep' && (
            <div className="relative w-full h-full pointer-events-none flex items-center justify-center">
              <motion.div
                initial={{ x: '-100%', opacity: 0.4 }}
                animate={{ x: '115%', opacity: [0.4, 1, 0.9, 0] }}
                transition={{ duration: 1.9, ease: 'easeInOut' }}
                className="absolute inset-y-0 w-96 bg-gradient-to-r from-transparent via-[#E6007E]/30 to-transparent -skew-x-12"
              />
              <motion.div
                initial={{ scale: 0.88, opacity: 0, y: 16 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28 }}
                className="relative rounded-2xl bg-[#141418]/95 border-2 border-[#E6007E] px-7 py-4 text-white shadow-[0_18px_50px_rgba(230,0,126,0.45)] flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E6007E] to-[#D4AF37] flex items-center justify-center shrink-0">
                  <Zap className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-[11px] font-esports font-bold uppercase tracking-widest text-[#F5D77F] flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                    {stageLabel} · Live Update
                  </div>
                  <div className="font-esports text-lg sm:text-2xl font-black">
                    Match #{transition.matchNumber}
                    {matchDoc?.mapName ? ` (${matchDoc.mapName})` : ''} Scores Locked
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
