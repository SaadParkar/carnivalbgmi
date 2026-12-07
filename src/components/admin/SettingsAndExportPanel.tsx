import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Printer,
  Save,
  ShieldPlus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../services/firebase';
import {
  addAdminEmail,
  removeAdminEmail,
  resetTournamentData,
  saveTournamentConfig,
} from '../../services/tournamentService';
import type {
  AdminUser,
  MatchDocument,
  Standing,
  Team,
  TournamentConfig,
  TournamentStatus,
} from '../../types/tournament';
import { DEFAULT_POINTS_TABLE, buildStandingsCsv } from '../../utils/scoring';
import { exportWinnerPosterPng } from '../../utils/posterExport';

interface SettingsAndExportPanelProps {
  config: TournamentConfig;
  teams: Team[];
  matches: MatchDocument[];
  standings: Standing[];
  admins: AdminUser[];
  actorEmail: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function SettingsAndExportPanel({
  config,
  teams,
  matches,
  standings,
  admins,
  actorEmail,
  onToast,
}: SettingsAndExportPanelProps) {
  const [draft, setDraft] = useState<TournamentConfig>(config);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [resetStep, setResetStep] = useState<0 | 1>(0);
  const [resetMode, setResetMode] = useState<'scores_only' | 'full'>('scores_only');
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await saveTournamentConfig(
        draft,
        actorEmail,
        'Updated tournament settings & points table',
        { teams, matches }
      );
      onToast('Tournament settings saved & standings recalculated live', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyBgmiOfficial10Pt = async () => {
    if (busy) return;
    const nextConfig: TournamentConfig = {
      ...draft,
      pointsTable: { ...DEFAULT_POINTS_TABLE },
      killPoint: 1,
    };
    setDraft(nextConfig);
    setBusy(true);
    try {
      await saveTournamentConfig(
        nextConfig,
        actorEmail,
        'Applied BGMI Official 10-Point System (10, 6, 5, 4, 3, 2, 1, 1 + 1 pt/kill)',
        { teams, matches }
      );
      onToast('Applied BGMI Official 10-Pt points system & updated standings', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to apply points preset', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLiveVisible = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = { ...draft, liveVisible: !draft.liveVisible };
      setDraft(next);
      await saveTournamentConfig(
        next,
        actorEmail,
        next.liveVisible ? 'Switched public display to LIVE leaderboard' : 'Switched public display to STARTING SOON screen'
      );
      onToast(next.liveVisible ? 'Live leaderboard is now visible' : 'Public screen switched to Starting Soon', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to toggle live screen', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildStandingsCsv(standings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'BGMI_Carnival_2026_Standings.csv';
    link.click();
    URL.revokeObjectURL(url);
    onToast('Standings CSV exported', 'success');
  };

  const handleDownloadPoster = async () => {
    await exportWinnerPosterPng(config, standings);
    onToast('Winner announcement PNG generated', 'success');
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newAdminEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      onToast('Enter a valid email address.', 'error');
      return;
    }
    setBusy(true);
    try {
      await addAdminEmail(clean, actorEmail);
      setNewAdminEmail('');
      onToast(`Added ${clean} to admin allowlist`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add admin', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    if (email === BOOTSTRAPPED_ADMIN_EMAIL) return;
    setBusy(true);
    try {
      await removeAdminEmail(email, actorEmail);
      onToast(`Removed ${email} from admin allowlist`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to remove admin', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET' || busy) return;
    setBusy(true);
    try {
      await resetTournamentData(resetMode, teams, matches, config, actorEmail);
      setResetStep(0);
      setResetConfirmText('');
      onToast('Tournament reset complete', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to reset tournament', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Visibility & Exports Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">Public Screen Mode</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {draft.liveVisible
                ? 'Live leaderboard is currently visible to the venue & stream.'
                : 'Public screen is showing the Starting Soon stand-by slate.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleLiveVisible}
            disabled={busy}
            className={`px-4 py-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              draft.liveVisible
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-neutral-950'
            }`}
          >
            {draft.liveVisible ? (
              <>
                <Eye className="w-4 h-4" aria-hidden="true" />
                Live Screen: ON
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4" aria-hidden="true" />
                Starting Soon: ON
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Export Standings &amp; Winner Graphic</h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Download official results as CSV, PNG broadcast poster, or print/PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadPoster}
              className="px-3 py-2 rounded-lg bg-[#E6007E] hover:bg-pink-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              Winner PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              PDF / Print
            </button>
          </div>
        </div>
      </div>

      {/* Tournament Settings + Points Table */}
      <form
        onSubmit={handleSaveConfig}
        className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-5 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <h3 className="text-sm font-bold text-white">Tournament Configuration &amp; Scoring</h3>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#E6007E] hover:bg-pink-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save Settings
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-2">
            <label htmlFor="cfg-name" className="block text-xs font-semibold text-neutral-400 mb-1">
              Tournament Name
            </label>
            <input
              id="cfg-name"
              type="text"
              maxLength={120}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-stage" className="block text-xs font-semibold text-neutral-400 mb-1">
              Tournament Stage
            </label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tournament Stage">
              {(['Qualifier', 'Final'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDraft({ ...draft, stage: opt })}
                  className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                    draft.stage === opt
                      ? opt === 'Final'
                        ? 'bg-[#D4AF37] text-neutral-950 border-[#D4AF37]'
                        : 'bg-[#E6007E] text-white border-[#E6007E]'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-700 hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="cfg-status" className="block text-xs font-semibold text-neutral-400 mb-1">
              Status
            </label>
            <select
              id="cfg-status"
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as TournamentStatus })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            >
              <option value="Upcoming">Upcoming</option>
              <option value="Live">Live</option>
              <option value="Finished">Finished</option>
            </select>
          </div>

          <div>
            <label htmlFor="cfg-prize" className="block text-xs font-semibold text-neutral-400 mb-1">
              Prize Pool
            </label>
            <input
              id="cfg-prize"
              type="text"
              maxLength={60}
              value={draft.prizePool}
              onChange={(e) => setDraft({ ...draft, prizePool: e.target.value })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-total-matches" className="block text-xs font-semibold text-neutral-400 mb-1">
              Total Matches
            </label>
            <input
              id="cfg-total-matches"
              type="number"
              min={1}
              max={30}
              value={draft.totalMatches}
              onChange={(e) => setDraft({ ...draft, totalMatches: Math.max(1, Number(e.target.value)) })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-tabular text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-current-match" className="block text-xs font-semibold text-neutral-400 mb-1">
              Current Match Override
            </label>
            <input
              id="cfg-current-match"
              type="number"
              min={0}
              max={30}
              value={draft.currentMatch}
              onChange={(e) => setDraft({ ...draft, currentMatch: Math.max(0, Number(e.target.value)) })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-tabular text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-kill-pt" className="block text-xs font-semibold text-neutral-400 mb-1">
              Points Per Kill
            </label>
            <input
              id="cfg-kill-pt"
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={draft.killPoint}
              onChange={(e) => setDraft({ ...draft, killPoint: Math.max(0, Number(e.target.value)) })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-tabular text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-venue" className="block text-xs font-semibold text-neutral-400 mb-1">
              Venue
            </label>
            <input
              id="cfg-venue"
              type="text"
              maxLength={120}
              value={draft.venue}
              onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-event-date" className="block text-xs font-semibold text-neutral-400 mb-1">
              Event Date &amp; Time
            </label>
            <input
              id="cfg-event-date"
              type="text"
              maxLength={80}
              value={draft.eventDate}
              onChange={(e) => setDraft({ ...draft, eventDate: e.target.value })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="cfg-tagline" className="block text-xs font-semibold text-neutral-400 mb-1">
              Broadcast Tagline
            </label>
            <input
              id="cfg-tagline"
              type="text"
              maxLength={160}
              value={draft.tagline}
              onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="cfg-transition" className="block text-xs font-semibold text-neutral-400 mb-1">
              Default Publish Transition
            </label>
            <select
              id="cfg-transition"
              value={draft.transitionType}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  transitionType: e.target.value as TournamentConfig['transitionType'],
                })
              }
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            >
              <option value="chicken_dinner">Chicken Dinner Reveal</option>
              <option value="stinger">Esports Stinger Wipe</option>
              <option value="leaderboard_sweep">Leaderboard Sweep</option>
            </select>
          </div>
        </div>

        {/* Editable Starting Soon / Standby Stage Controls */}
        <div className="rounded-xl border border-pink-500/25 bg-neutral-950/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-pink-300">
                Starting Soon Screen Message (Editable)
              </h4>
              <p className="text-[11px] text-neutral-400">
                Shown on the live projector &amp; mobile screen whenever Public Screen Mode is set to &ldquo;Starting Soon&rdquo;.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'Lobby Open',
                  headline: 'LOBBY ROOM OPEN',
                  note: 'Check your Slot # below and join the custom room before countdown ends.',
                },
                {
                  label: 'Starting Soon',
                  headline: 'MATCH STARTING SOON',
                  note: 'Squads are locking in. Live standings appear automatically after match verification.',
                },
                {
                  label: 'Short Break',
                  headline: 'INTERMISSION · NEXT DROP SOON',
                  note: 'Teams are rotating maps. Grab a seat — next match goes live shortly!',
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      standbyHeadline: preset.headline,
                      standbyNote: preset.note,
                    })
                  }
                  className="px-2.5 py-1 rounded-md border border-neutral-700 bg-neutral-900 hover:border-pink-500 text-[11px] font-semibold text-neutral-200 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-standby-headline" className="block text-xs font-semibold text-neutral-400 mb-1">
                Starting Soon Headline
              </label>
              <input
                id="cfg-standby-headline"
                type="text"
                maxLength={80}
                value={draft.standbyHeadline}
                onChange={(e) => setDraft({ ...draft, standbyHeadline: e.target.value })}
                placeholder="MATCH STARTING SOON"
                className="w-full rounded-lg bg-neutral-900 border border-neutral-700 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-pink-500"
              />
            </div>
            <div>
              <label htmlFor="cfg-standby-note" className="block text-xs font-semibold text-neutral-400 mb-1">
                Announcement Note
              </label>
              <input
                id="cfg-standby-note"
                type="text"
                maxLength={240}
                value={draft.standbyNote}
                onChange={(e) => setDraft({ ...draft, standbyNote: e.target.value })}
                placeholder="Squads are joining the custom lobby..."
                className="w-full rounded-lg bg-neutral-900 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>
        </div>

        {/* Editable Placement Points Table */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Placement Points Table (Rank 1 to 12 · Ranks 9–20 = 0 pts)
              </h4>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                BGMI Official: 1st=10, 2nd=6, 3rd=5, 4th=4, 5th=3, 6th=2, 7th–8th=1, 9th+=0, Elimination=1 pt
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyBgmiOfficial10Pt}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-bold text-[#F5D77F] inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Apply Official BGMI Points (10,6,5,4,3,2,1,1) &amp; Save
            </button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
            {Array.from({ length: 12 }, (_, idx) => String(idx + 1)).map((rankKey) => (
              <div key={rankKey} className="rounded-lg bg-neutral-950 border border-neutral-800 p-2">
                <label
                  htmlFor={`pt-${rankKey}`}
                  className="block text-[10px] font-bold text-neutral-400 mb-1"
                >
                  #{rankKey}
                </label>
                <input
                  id={`pt-${rankKey}`}
                  type="number"
                  min={0}
                  max={100}
                  value={draft.pointsTable[rankKey] ?? 0}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pointsTable: {
                        ...draft.pointsTable,
                        [rankKey]: Math.max(0, Number(e.target.value)),
                      },
                    })
                  }
                  className="w-full bg-transparent text-sm font-tabular font-bold text-white focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Admin Allowlist + Danger Zone Reset */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Admin Allowlist */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldPlus className="w-4 h-4 text-pink-400" aria-hidden="true" />
            <h3 className="text-sm font-bold text-white">Authorized Admins</h3>
          </div>
          <form onSubmit={handleAddAdmin} className="flex gap-2">
            <input
              type="email"
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="organizer@sies.edu.in"
              className="flex-1 rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-white"
            >
              Add Admin
            </button>
          </form>
          <div className="divide-y divide-neutral-800/80 text-xs">
            <div className="py-2 flex items-center justify-between text-neutral-200">
              <span>{BOOTSTRAPPED_ADMIN_EMAIL}</span>
              <span className="text-[#F5D77F] font-semibold">Primary Owner</span>
            </div>
            {admins
              .filter((a) => a.email !== BOOTSTRAPPED_ADMIN_EMAIL)
              .map((a) => (
                <div key={a.email} className="py-2 flex items-center justify-between text-neutral-300">
                  <span>{a.email}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAdmin(a.email)}
                    aria-label={`Remove admin ${a.email}`}
                    className="p-1 text-neutral-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* Tournament Reset (Double Confirmation) */}
        <div className="rounded-xl border border-red-900/50 bg-red-950/15 p-4 space-y-3">
          <div className="flex items-center gap-2 text-red-400">
            <AlertOctagon className="w-4 h-4" aria-hidden="true" />
            <h3 className="text-sm font-bold">Reset Tournament</h3>
          </div>
          <p className="text-xs text-neutral-400">
            Clear match history and standings for a new event. Requires two-step confirmation.
          </p>

          {resetStep === 0 ? (
            <button
              type="button"
              onClick={() => setResetStep(1)}
              className="px-4 py-2 rounded-lg border border-red-700/60 bg-red-950/40 hover:bg-red-900/60 text-xs font-bold text-red-300"
            >
              Initiate Tournament Reset
            </button>
          ) : (
            <div className="space-y-2.5 rounded-lg bg-neutral-950 border border-red-800/60 p-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetMode('scores_only')}
                  className={`flex-1 py-1.5 rounded text-xs font-semibold border ${
                    resetMode === 'scores_only'
                      ? 'border-pink-500 bg-pink-500/15 text-white'
                      : 'border-neutral-700 text-neutral-400'
                  }`}
                >
                  Scores Only (Keep Teams)
                </button>
                <button
                  type="button"
                  onClick={() => setResetMode('full')}
                  className={`flex-1 py-1.5 rounded text-xs font-semibold border ${
                    resetMode === 'full'
                      ? 'border-red-500 bg-red-500/15 text-white'
                      : 'border-neutral-700 text-neutral-400'
                  }`}
                >
                  Full Reset (Clear All)
                </button>
              </div>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type RESET to confirm"
                className="w-full rounded bg-neutral-900 border border-neutral-700 px-3 py-1.5 text-xs text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetStep(0);
                    setResetConfirmText('');
                  }}
                  className="px-3 py-1.5 rounded bg-neutral-800 text-xs text-neutral-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={resetConfirmText.trim().toUpperCase() !== 'RESET' || busy}
                  className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-40 text-xs font-bold text-white"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
