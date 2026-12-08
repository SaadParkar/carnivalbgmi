import { useEffect, useMemo, useState } from 'react';
import { Award, Eye, EyeOff, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { saveTournamentConfig } from '../../services/tournamentService';
import type {
  Standing,
  Team,
  TournamentConfig,
  WinnerCeremonyMode,
} from '../../types/tournament';
import { TeamBadge } from '../TeamBadge';

interface WinnerControlPanelProps {
  config: TournamentConfig;
  teams: Team[];
  standings: Standing[];
  actorEmail: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function WinnerControlPanel({
  config,
  teams,
  standings,
  actorEmail,
  onToast,
}: WinnerControlPanelProps) {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(config.winnerTeamId || '');
  const [teamName, setTeamName] = useState<string>(config.winnerTeamName || '');
  const [teamTag, setTeamTag] = useState<string>(config.winnerTeamTag || '');
  const [winnerTitle, setWinnerTitle] = useState<string>(
    config.winnerTitle || 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026'
  );
  const [ceremonyMode, setCeremonyMode] = useState<WinnerCeremonyMode>(
    config.winnerCeremonyMode === 'banner' ? 'banner' : 'fullscreen'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedTeamId(config.winnerTeamId || '');
    setTeamName(config.winnerTeamName || '');
    setTeamTag(config.winnerTeamTag || '');
    setWinnerTitle(config.winnerTitle || 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026');
    setCeremonyMode(config.winnerCeremonyMode === 'banner' ? 'banner' : 'fullscreen');
  }, [
    config.winnerTeamId,
    config.winnerTeamName,
    config.winnerTeamTag,
    config.winnerTitle,
    config.winnerCeremonyMode,
  ]);

  const rankedTeams = useMemo(() => {
    const standingById = new Map(standings.map((s) => [s.teamId, s]));
    return [...teams].sort((a, b) => {
      const sa = standingById.get(a.id);
      const sb = standingById.get(b.id);
      if (sa && sb) return sa.rank - sb.rank;
      if (sa) return -1;
      if (sb) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [teams, standings]);

  const standingMap = useMemo(() => new Map(standings.map((s) => [s.teamId, s])), [standings]);

  const handleSelectTeam = (teamId: string) => {
    setSelectedTeamId(teamId);
    if (!teamId) return;
    const foundTeam = teams.find((t) => t.id === teamId);
    const foundStanding = standingMap.get(teamId);
    if (foundTeam) {
      setTeamName(foundTeam.name);
      setTeamTag(foundTeam.tag);
    } else if (foundStanding) {
      setTeamName(foundStanding.teamName);
      setTeamTag(foundStanding.teamTag);
    }
  };

  const previewTeam = useMemo(() => {
    if (selectedTeamId) {
      return teams.find((t) => t.id === selectedTeamId) || null;
    }
    const cleanName = teamName.trim().toLowerCase();
    return cleanName ? teams.find((t) => t.name.toLowerCase() === cleanName) || null : null;
  }, [selectedTeamId, teamName, teams]);

  const previewStanding = useMemo(() => {
    if (selectedTeamId) {
      return standingMap.get(selectedTeamId) || null;
    }
    const cleanName = teamName.trim().toLowerCase();
    return cleanName
      ? standings.find((s) => s.teamName.toLowerCase() === cleanName) || null
      : null;
  }, [selectedTeamId, teamName, standings, standingMap]);

  const publishWinner = async (showOnLive: boolean, forceReplay = false) => {
    const cleanName = teamName.trim();
    if (showOnLive && !cleanName) {
      onToast('Select a squad or enter the Winner Team Name first', 'error');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const announceId = showOnLive
        ? `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
        : config.winnerAnnounceId || '';

      await saveTournamentConfig(
        {
          ...config,
          winnerTeamId: selectedTeamId.trim(),
          winnerTeamName: cleanName,
          winnerTeamTag: teamTag.trim().toUpperCase().slice(0, 12),
          winnerTitle: winnerTitle.trim() || 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026',
          winnerShowOnLive: showOnLive,
          winnerCeremonyMode: ceremonyMode,
          winnerAnnounceId: announceId,
          status: showOnLive ? 'Finished' : config.status,
          liveVisible: showOnLive ? true : config.liveVisible,
        },
        actorEmail,
        showOnLive
          ? `${forceReplay ? 'Replayed' : 'Announced'} Tournament Winner on Live Site: ${cleanName}`
          : 'Cleared Tournament Winner showcase from Live Site'
      );
      onToast(
        showOnLive
          ? `${cleanName} is now live on the main site!`
          : 'Winner display hidden from main site',
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to publish winner', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header Summary */}
      <div className="rounded-xl border border-[#D4AF37]/40 bg-gradient-to-r from-[#17131B] via-[#141418] to-[#24121F] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#FFF4C2] via-[#D4AF37] to-[#B8860B] flex items-center justify-center text-[#141418] shrink-0">
            <Trophy className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-esports font-bold text-white">
              Tournament Winner Reveal
            </h2>
            <p className="text-xs text-neutral-300 mt-0.5">
              Choose the winning squad or enter a custom team name to trigger a live championship animation on the main site.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
              config.winnerShowOnLive && config.winnerTeamName
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-neutral-900 border-neutral-700 text-neutral-400'
            }`}
          >
            {config.winnerShowOnLive && config.winnerTeamName ? (
              <>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Live on Main Site: {config.winnerTeamName}
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                Winner Overlay Off
              </>
            )}
          </span>
        </div>
      </div>

      {/* Quick Select from Current Top 3 Standings */}
      {standings.length > 0 && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
              Quick Select from Live Standings
            </h3>
            {standings[0] && (
              <button
                type="button"
                onClick={() => handleSelectTeam(standings[0].teamId)}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e5c150] text-neutral-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Pick #1 Leader ({standings[0].teamName})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {standings.slice(0, 3).map((row) => {
              const isSelected = selectedTeamId === row.teamId;
              return (
                <button
                  key={row.teamId}
                  type="button"
                  onClick={() => handleSelectTeam(row.teamId)}
                  className={`rounded-xl border p-3 text-left transition-all flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 ring-1 ring-[#D4AF37]'
                      : 'border-neutral-800 bg-neutral-950 hover:border-neutral-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-esports text-xs font-black px-1.5 py-0.5 rounded shrink-0 ${
                        row.rank === 1
                          ? 'bg-[#D4AF37] text-neutral-950'
                          : 'bg-neutral-800 text-neutral-200'
                      }`}
                    >
                      #{row.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{row.teamName}</div>
                      <div className="text-[11px] text-neutral-400 font-tabular">
                        [{row.teamTag}] · {row.totalPoints} pts · {row.totalKills}K
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Configuration & Live Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 items-start">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="winner-team-select" className="block text-xs font-semibold text-neutral-300">
              Select Registered Squad (Optional)
            </label>
            <select
              id="winner-team-select"
              data-testid="winner-team-select"
              value={selectedTeamId}
              onChange={(e) => handleSelectTeam(e.target.value)}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="">— Custom Team Name (Manual Entry) —</option>
              {rankedTeams.map((t) => {
                const st = standingMap.get(t.id);
                return (
                  <option key={t.id} value={t.id}>
                    {st ? `#${st.rank} ` : ''}[{t.tag}] {t.name}
                    {st ? ` · ${st.totalPoints} pts (${st.totalKills}K)` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="winner-team-name" className="block text-xs font-semibold text-neutral-300">
                Winner Team Name (Displayed on Main Site)
              </label>
              <input
                id="winner-team-name"
                data-testid="winner-team-name-input"
                type="text"
                maxLength={80}
                value={teamName}
                onChange={(e) => {
                  setTeamName(e.target.value);
                  if (selectedTeamId) {
                    const matched = teams.find((t) => t.id === selectedTeamId);
                    if (matched && matched.name !== e.target.value) {
                      setSelectedTeamId('');
                    }
                  }
                }}
                placeholder="e.g. Team FABULOUS 4"
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="winner-team-tag" className="block text-xs font-semibold text-neutral-300">
                Tag (Optional)
              </label>
              <input
                id="winner-team-tag"
                type="text"
                maxLength={12}
                value={teamTag}
                onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
                placeholder="CHAMP"
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-mono uppercase text-pink-300 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="winner-title-input" className="block text-xs font-semibold text-neutral-300">
              Championship Headline
            </label>
            <input
              id="winner-title-input"
              type="text"
              maxLength={80}
              value={winnerTitle}
              onChange={(e) => setWinnerTitle(e.target.value)}
              placeholder="GRAND CHAMPIONS · COLLEGE CARNIVAL 2026"
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-neutral-300">
              Main Site Animation Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCeremonyMode('fullscreen')}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  ceremonyMode === 'fullscreen'
                    ? 'border-[#E6007E] bg-[#E6007E]/15 text-white'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-600'
                }`}
              >
                <div className="text-xs font-bold">Full-Screen Celebration + Banner</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Confetti, trophy spotlight & live winner banner
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCeremonyMode('banner')}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  ceremonyMode === 'banner'
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                    : 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-600'
                }`}
              >
                <div className="text-xs font-bold">Animated Banner Only</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Pins winner spotlight cleanly above standings
                </div>
              </button>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="announce-winner-btn"
              disabled={saving || !teamName.trim()}
              onClick={() => publishWinner(true, false)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#E5C150] to-[#E6007E] hover:brightness-110 disabled:opacity-45 text-neutral-950 font-esports font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-lg transition-all"
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
              {saving ? 'Publishing...' : 'Announce Winner on Main Site'}
            </button>

            {config.winnerShowOnLive && (
              <>
                <button
                  type="button"
                  disabled={saving || !teamName.trim()}
                  onClick={() => publishWinner(true, true)}
                  className="px-4 py-2.5 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#F5D77F] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Replay Animation
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => publishWinner(false, false)}
                  className="px-4 py-2.5 rounded-xl border border-red-900/60 bg-red-950/30 hover:bg-red-950/60 text-red-300 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  Hide Winner
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Preview Card */}
        <div className="rounded-xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#17141E] via-[#121218] to-[#231120] p-6 text-center space-y-4">
          <div className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
            Live Broadcast Preview
          </div>
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#FFF4C2] via-[#D4AF37] to-[#9A6B11] flex items-center justify-center text-[#141418] shadow-[0_0_30px_rgba(212,175,55,0.4)]">
            <Award className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#E6007E] text-white text-[10px] font-esports font-bold uppercase tracking-widest">
            {winnerTitle.trim() || 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026'}
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <TeamBadge
              tag={teamTag.trim() || previewTeam?.tag || 'WIN'}
              name={teamName.trim() || 'Winner Team Name'}
              logoUrl={previewTeam?.logoUrl || ''}
              size="md"
              dark
            />
            <span className="font-broadcast font-bold text-sm text-[#F472B6]">
              [{teamTag.trim() || previewTeam?.tag || 'WIN'}]
            </span>
          </div>
          <div className="font-esports text-2xl font-black text-[#F5D77F] break-words">
            {teamName.trim() || 'Select or Enter Winner Name'}
          </div>
          {previewTeam?.players && previewTeam.players.length > 0 && (
            <div className="text-xs text-neutral-300">
              {previewTeam.players.join(' · ')}
            </div>
          )}
          {previewStanding && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-center gap-4 text-xs font-tabular">
              <span className="text-[#F5D77F] font-bold">{previewStanding.totalPoints} PTS</span>
              <span className="text-neutral-300">{previewStanding.totalKills} Kills</span>
              <span className="text-pink-300">{previewStanding.chickenDinners} WWCD</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
