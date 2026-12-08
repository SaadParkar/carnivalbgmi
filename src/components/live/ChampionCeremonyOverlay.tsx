import { Award, Crosshair, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Standing, Team, TournamentConfig } from '../../types/tournament';
import { resolveWinnerShowcase } from '../../utils/scoring';
import { TeamBadge } from '../TeamBadge';

export const resolveChampionDetails = resolveWinnerShowcase;

const CONFETTI_SPECS = [
  { left: '8%', delay: 0, duration: 4.2, color: '#F5D77F', size: 10, drift: 28 },
  { left: '14%', delay: 0.5, duration: 3.8, color: '#E6007E', size: 8, drift: -22 },
  { left: '21%', delay: 0.2, duration: 4.5, color: '#D4AF37', size: 11, drift: 18 },
  { left: '28%', delay: 0.9, duration: 3.9, color: '#F472B6', size: 9, drift: -30 },
  { left: '35%', delay: 0.3, duration: 4.4, color: '#FFF4C2', size: 8, drift: 24 },
  { left: '43%', delay: 0.7, duration: 4.0, color: '#E6007E', size: 10, drift: -18 },
  { left: '50%', delay: 0.1, duration: 4.6, color: '#F5D77F', size: 12, drift: 20 },
  { left: '57%', delay: 0.6, duration: 3.7, color: '#D4AF37', size: 9, drift: -26 },
  { left: '64%', delay: 0.4, duration: 4.3, color: '#F472B6', size: 10, drift: 22 },
  { left: '72%', delay: 0.8, duration: 4.1, color: '#F5D77F', size: 8, drift: -20 },
  { left: '79%', delay: 0.25, duration: 4.5, color: '#E6007E', size: 11, drift: 26 },
  { left: '86%', delay: 0.65, duration: 3.9, color: '#FFF4C2', size: 9, drift: -24 },
  { left: '92%', delay: 0.15, duration: 4.2, color: '#D4AF37', size: 10, drift: 16 },
];

interface ChampionCeremonyOverlayProps {
  config: TournamentConfig;
  teams: Team[];
  standings: Standing[];
  open: boolean;
  onClose: () => void;
}

export function ChampionCeremonyOverlay({
  config,
  teams,
  standings,
  open,
  onClose,
}: ChampionCeremonyOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const champion = resolveChampionDetails(config, teams, standings);

  return (
    <AnimatePresence>
      {open && champion && (
        <motion.div
          key={config.winnerAnnounceId || champion.teamName}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A0F]/95 p-4 sm:p-8 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Tournament Champion Celebration"
          data-testid="champion-ceremony-overlay"
        >
          {/* Radial Arena Glows */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(212,175,55,0.22), transparent 55%), radial-gradient(circle at 20% 80%, rgba(230,0,126,0.22), transparent 45%), radial-gradient(circle at 80% 75%, rgba(212,175,55,0.16), transparent 45%)',
            }}
          />

          {/* Diagonal Sweeping Spotlight Beams */}
          {!prefersReducedMotion && (
            <>
              <motion.div
                initial={{ x: '-130%', opacity: 0 }}
                animate={{ x: '135%', opacity: [0, 0.75, 0] }}
                transition={{ duration: 2.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 2.5 }}
                className="absolute inset-y-0 w-72 bg-gradient-to-r from-transparent via-[#F5D77F]/25 to-transparent -skew-x-12 pointer-events-none"
              />
              <motion.div
                initial={{ x: '130%', opacity: 0 }}
                animate={{ x: '-135%', opacity: [0, 0.55, 0] }}
                transition={{ duration: 2.4, ease: 'easeInOut', delay: 0.8, repeat: Infinity, repeatDelay: 2.5 }}
                className="absolute inset-y-0 w-64 bg-gradient-to-r from-transparent via-[#E6007E]/25 to-transparent -skew-x-12 pointer-events-none"
              />
            </>
          )}

          {/* Celebratory Metallic Confetti Ribbons */}
          {!prefersReducedMotion && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
              {CONFETTI_SPECS.map((c, idx) => (
                <motion.span
                  key={idx}
                  initial={{ y: '-10vh', x: 0, rotate: 0, opacity: 0 }}
                  animate={{
                    y: '110vh',
                    x: [0, c.drift, -c.drift / 2, c.drift],
                    rotate: [0, 180, 360],
                    opacity: [0, 0.95, 0.9, 0],
                  }}
                  transition={{
                    duration: c.duration,
                    delay: c.delay,
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                  style={{
                    left: c.left,
                    width: c.size,
                    height: c.size * 1.6,
                    backgroundColor: c.color,
                  }}
                  className="absolute top-0 rounded-[2px] shadow-sm"
                />
              ))}
            </div>
          )}

          {/* Center Championship Card */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { scale: 0.84, y: 28, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative max-w-3xl w-full rounded-3xl border-2 border-[#D4AF37]/80 bg-gradient-to-b from-[#1A1822]/95 via-[#121218]/98 to-[#22101F]/95 px-6 py-8 sm:px-10 sm:py-10 text-center text-white shadow-[0_0_100px_rgba(212,175,55,0.28)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close champion celebration"
              className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/15 text-neutral-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Spinning Golden Crest Halo + Trophy */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-5 flex items-center justify-center">
              {!prefersReducedMotion && (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-dashed border-[#F5D77F]/50"
                />
              )}
              <motion.div
                initial={prefersReducedMotion ? undefined : { scale: 0.5, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 280, damping: 16, delay: 0.1 }}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-[#FFF4C2] via-[#D4AF37] to-[#9A6B11] flex items-center justify-center text-[#141418] shadow-[0_0_50px_rgba(212,175,55,0.55)]"
              >
                <Trophy className="w-10 h-10 sm:w-12 sm:h-12" aria-hidden="true" />
              </motion.div>
            </div>

            {/* Championship Kicker */}
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-md bg-[#E6007E] text-white text-xs sm:text-sm font-esports font-bold uppercase tracking-[0.2em] mb-4"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {champion.title}
            </motion.div>

            {/* Winner Team Crest + Huge Animated Team Name */}
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.28 }}
              className="flex flex-col items-center gap-3 mt-1"
            >
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                <TeamBadge
                  tag={champion.teamTag}
                  name={champion.teamName}
                  logoUrl={champion.logoUrl}
                  size="lg"
                  dark
                />
                <span className="font-broadcast font-bold text-lg sm:text-2xl text-[#F472B6] tracking-widest">
                  [{champion.teamTag}]
                </span>
              </div>

              <h2
                data-testid="champion-ceremony-team-name"
                className="font-esports text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight bg-gradient-to-r from-[#FFF6D6] via-[#F5D77F] to-[#D4AF37] bg-clip-text text-transparent drop-shadow-[0_4px_24px_rgba(212,175,55,0.35)] leading-tight"
              >
                {champion.teamName}
              </h2>
            </motion.div>

            {/* Squad Players */}
            {champion.players.length > 0 && (
              <motion.p
                initial={prefersReducedMotion ? undefined : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.38 }}
                className="mt-3 text-xs sm:text-sm text-neutral-300 font-medium tracking-wide"
              >
                Champions Roster: <span className="text-white font-semibold">{champion.players.join(' · ')}</span>
              </motion.p>
            )}

            {/* Tournament Performance Summary (if matched on leaderboard) */}
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.44 }}
              className={`mt-6 grid gap-3 max-w-xl mx-auto ${
                champion.standing ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 max-w-xs'
              }`}
            >
              {champion.standing && (
                <>
                  <div className="rounded-xl bg-white/5 border border-[#D4AF37]/30 p-3">
                    <div className="text-[11px] font-broadcast uppercase tracking-wider text-neutral-400">
                      Total Points
                    </div>
                    <div className="font-tabular text-2xl font-black text-[#F5D77F] mt-0.5">
                      {champion.standing.totalPoints}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <div className="text-[11px] font-broadcast uppercase tracking-wider text-neutral-400">
                      Eliminations
                    </div>
                    <div className="font-tabular text-2xl font-black text-white flex items-center justify-center gap-1 mt-0.5">
                      <Crosshair className="w-4 h-4 text-[#E6007E]" aria-hidden="true" />
                      {champion.standing.totalKills}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3">
                    <div className="text-[11px] font-broadcast uppercase tracking-wider text-neutral-400">
                      WWCD Wins
                    </div>
                    <div className="font-tabular text-2xl font-black text-white mt-0.5">
                      {champion.standing.chickenDinners}
                    </div>
                  </div>
                </>
              )}
              <div className="rounded-xl bg-[#E6007E]/20 border border-[#E6007E]/50 p-3">
                <div className="text-[11px] font-broadcast uppercase tracking-wider text-pink-200">
                  Prize Pool
                </div>
                <div className="font-tabular text-xl sm:text-2xl font-black text-white mt-0.5">
                  {config.prizePool}
                </div>
              </div>
            </motion.div>

            {/* Footer Actions */}
            <motion.div
              initial={prefersReducedMotion ? undefined : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
              className="mt-7 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B8860B] hover:brightness-110 text-[#141418] font-esports font-black text-xs sm:text-sm uppercase tracking-wider transition-all shadow-lg"
              >
                View Official Standings
              </button>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ChampionBannerStripProps {
  config: TournamentConfig;
  teams: Team[];
  standings: Standing[];
  onReplay: () => void;
}

export function ChampionBannerStrip({
  config,
  teams,
  standings,
  onReplay,
}: ChampionBannerStripProps) {
  const prefersReducedMotion = useReducedMotion();
  const champion = resolveChampionDetails(config, teams, standings);
  if (!champion) return null;

  return (
    <motion.div
      initial={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      data-testid="champion-banner-strip"
      className="relative overflow-hidden rounded-xl border border-[#D4AF37]/75 bg-gradient-to-r from-[#17131B] via-[#1E141D] to-[#271813] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_10px_30px_rgba(212,175,55,0.18)] shrink-0"
    >
      {!prefersReducedMotion && (
        <motion.div
          initial={{ x: '-120%' }}
          animate={{ x: '220%' }}
          transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 3.5, ease: 'easeInOut' }}
          className="absolute inset-y-0 w-44 bg-gradient-to-r from-transparent via-[#F5D77F]/18 to-transparent -skew-x-12 pointer-events-none"
        />
      )}

      <div className="relative flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#FFF4C2] via-[#D4AF37] to-[#B8860B] flex items-center justify-center text-[#141418] shrink-0 shadow-sm">
          <Award className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-[10px] sm:text-xs font-broadcast font-bold uppercase tracking-widest text-[#F5D77F] truncate">
            {champion.title}
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <TeamBadge
              tag={champion.teamTag}
              name={champion.teamName}
              logoUrl={champion.logoUrl}
              size="sm"
              dark
            />
            <span className="font-broadcast font-bold text-xs text-[#F472B6] shrink-0">
              [{champion.teamTag}]
            </span>
            <span className="font-esports font-black text-base sm:text-xl text-white truncate">
              {champion.teamName}
            </span>
          </div>
        </div>
      </div>

      <div className="relative flex items-center gap-4 shrink-0">
        {champion.standing && (
          <div className="hidden sm:flex items-center gap-3 text-xs font-tabular">
            <span className="text-[#F5D77F] font-bold">
              {champion.standing.totalPoints} PTS
            </span>
            <span className="text-neutral-500" aria-hidden="true">·</span>
            <span className="text-neutral-200 font-semibold">
              {champion.standing.totalKills} KILLS
            </span>
            <span className="text-neutral-500" aria-hidden="true">·</span>
            <span className="text-pink-300 font-semibold">
              {champion.standing.chickenDinners} WWCD
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={onReplay}
          className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/35 border border-[#D4AF37]/60 text-[#F5D77F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Replay Winner Reveal
        </button>
      </div>
    </motion.div>
  );
}
