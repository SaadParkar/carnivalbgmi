import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  MapPin,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  createDefault4MatchSchedule,
  createOrUpdateScheduledMatch,
  deleteMatchAndRecompute,
  publishMatchAndStandings,
  saveTournamentConfig,
} from '../../services/tournamentService';
import type {
  ActiveGroupFilter,
  DraftMatchEntry,
  MatchDocument,
  PublishTransitionType,
  Team,
  TournamentConfig,
} from '../../types/tournament';
import {
  DEFAULT_POINTS_TABLE,
  calculateMatchEntry,
  computeStandings,
  getPlacementPoints,
  normalizeActiveGroup,
  normalizeTeamGroup,
  sortTeamsBySlot,
  validateMatchEntries,
} from '../../utils/scoring';
import { TeamBadge } from '../TeamBadge';

const MAPS = ['Erangel', 'Miramar', 'Sanhok', 'Vikendi', 'Rondo'];

const TRANSITION_OPTIONS: Array<{ value: PublishTransitionType; label: string }> = [
  { value: 'chicken_dinner', label: 'Chicken Dinner Reveal' },
  { value: 'stinger', label: 'Esports Stinger Wipe' },
  { value: 'leaderboard_sweep', label: 'Leaderboard Sweep' },
];

interface MatchEntryPanelProps {
  config: TournamentConfig;
  teams: Team[];
  matches: MatchDocument[];
  actorEmail: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export function MatchEntryPanel({
  config,
  teams,
  matches,
  actorEmail,
  onToast,
}: MatchEntryPanelProps) {
  const [matchGroup, setMatchGroup] = useState<ActiveGroupFilter>(() =>
    config.stage === 'Qualifier' ? normalizeActiveGroup(config.activeGroup, 'A') : 'ALL'
  );

  // When stage switches to Final, default to ALL; when Qualifier, follow config.activeGroup if A/B
  useEffect(() => {
    if (config.stage === 'Final') {
      setMatchGroup('ALL');
    } else if (config.activeGroup === 'A' || config.activeGroup === 'B') {
      setMatchGroup(config.activeGroup);
    }
  }, [config.stage, config.activeGroup]);

  const scopedTeams = useMemo(() => {
    const filtered =
      matchGroup === 'ALL'
        ? teams
        : teams.filter((t) => normalizeTeamGroup(t.group, 'A') === matchGroup);
    return sortTeamsBySlot(filtered);
  }, [teams, matchGroup]);

  const sortedMatches = useMemo(() => {
    const filtered =
      matchGroup === 'ALL'
        ? matches.filter((m) => normalizeActiveGroup(m.group, 'ALL') === 'ALL')
        : matches.filter((m) => {
            const g = normalizeActiveGroup(m.group, 'ALL');
            return g === matchGroup || (g === 'ALL' && matchGroup === 'A' && m.results.length === 0);
          });
    const list = filtered.length > 0 || matchGroup !== 'ALL' ? filtered : matches;
    return [...list].sort((a, b) => a.matchNumber - b.matchNumber);
  }, [matches, matchGroup]);

  const defaultMatchNum = useMemo(() => {
    const firstPending = sortedMatches.find((m) => m.results.length === 0);
    if (firstPending) return firstPending.matchNumber;
    if (sortedMatches.length > 0) return sortedMatches[sortedMatches.length - 1].matchNumber;
    return 1;
  }, [sortedMatches]);

  const [selectedMatch, setSelectedMatch] = useState<number>(defaultMatchNum);
  const [mapName, setMapName] = useState<string>('Erangel');
  const [transitionType, setTransitionType] = useState<PublishTransitionType>(
    config.transitionType || 'chicken_dinner'
  );
  const [newMatchNumber, setNewMatchNumber] = useState<number>(() =>
    sortedMatches.length === 0
      ? 1
      : Math.min(30, sortedMatches[sortedMatches.length - 1].matchNumber + 1)
  );
  const [newMatchMap, setNewMatchMap] = useState<string>('Erangel');

  const [entries, setEntries] = useState<DraftMatchEntry[]>([]);
  const [undoStack, setUndoStack] = useState<DraftMatchEntry[][]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setTransitionType(config.transitionType || 'chicken_dinner');
  }, [config.transitionType]);

  // Suggest next unused match number & map whenever matches change
  useEffect(() => {
    if (sortedMatches.length === 0) {
      setNewMatchNumber(1);
      setNewMatchMap('Erangel');
      return;
    }
    const maxNum = sortedMatches[sortedMatches.length - 1].matchNumber;
    const nextNum = Math.min(30, maxNum + 1);
    setNewMatchNumber(nextNum);
    setNewMatchMap(MAPS[(nextNum - 1) % MAPS.length]);
  }, [sortedMatches]);

  // If selected match was deleted or switched group, switch cleanly to available match
  useEffect(() => {
    if (sortedMatches.length > 0 && !sortedMatches.some((m) => m.matchNumber === selectedMatch)) {
      const next = sortedMatches.find((m) => m.results.length === 0) || sortedMatches[0];
      setSelectedMatch(next.matchNumber);
    } else if (sortedMatches.length === 0 && selectedMatch !== 1) {
      setSelectedMatch(1);
    }
  }, [sortedMatches, selectedMatch]);

  const existingMatch = useMemo(
    () => sortedMatches.find((m) => m.matchNumber === selectedMatch) ?? null,
    [sortedMatches, selectedMatch]
  );

  // Sync draft rows when match selector/group changes, or cleanly merge if teams change in background
  useEffect(() => {
    setEntries((prev) => {
      if (isDirty && prev.length > 0) {
        const prevMap = new Map(prev.map((row) => [row.teamId, row]));
        return scopedTeams.map((team) => {
          const existingDraft = prevMap.get(team.id);
          if (existingDraft) return existingDraft;
          const found = existingMatch?.results.find((r) => r.teamId === team.id);
          return {
            teamId: team.id,
            placement: found && found.placement > 0 ? String(found.placement) : '',
            kills: found ? String(found.kills) : '0',
          };
        });
      }
      return scopedTeams.map((team) => {
        const found = existingMatch?.results.find((r) => r.teamId === team.id);
        return {
          teamId: team.id,
          placement: found && found.placement > 0 ? String(found.placement) : '',
          kills: found ? String(found.kills) : '0',
        };
      });
    });

    if (!isDirty) {
      setMapName(existingMatch?.mapName || 'Erangel');
      setUndoStack([]);
      setConfirmDelete(false);
    }
  }, [selectedMatch, existingMatch, scopedTeams, isDirty]);

  const selectGroupSafely = (nextGroup: ActiveGroupFilter) => {
    if (nextGroup === matchGroup) return;
    if (isDirty && !window.confirm('You have unsaved changes. Switch group anyway?')) {
      return;
    }
    setIsDirty(false);
    setUndoStack([]);
    setConfirmDelete(false);
    setMatchGroup(nextGroup);
  };

  const selectMatchSafely = (nextMatchNum: number) => {
    if (nextMatchNum === selectedMatch) return;
    if (isDirty && !window.confirm('You have unsaved changes. Switch match anyway?')) {
      return;
    }
    setIsDirty(false);
    setUndoStack([]);
    setConfirmDelete(false);
    setSelectedMatch(nextMatchNum);
  };

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const updateEntry = (teamId: string, field: 'placement' | 'kills', value: string) => {
    setUndoStack((prev) => [...prev.slice(-19), entries]);
    setEntries((prev) =>
      prev.map((row) => (row.teamId === teamId ? { ...row, [field]: value } : row))
    );
    setIsDirty(true);
    setPublishedBanner(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setEntries(previous);
    setIsDirty(true);
  };

  const handleCreateMatchSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await createOrUpdateScheduledMatch({
        matchNumber: newMatchNumber,
        mapName: newMatchMap,
        group: matchGroup,
        existingMatches: matches,
        config,
        actorEmail,
      });
      setIsDirty(false);
      setUndoStack([]);
      setSelectedMatch(newMatchNumber);
      onToast(
        `Match #${newMatchNumber}${matchGroup === 'ALL' ? '' : ` (Group ${matchGroup})`} · ${newMatchMap} added`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create match', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreate4Preset = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await createDefault4MatchSchedule(matches, config, actorEmail, matchGroup);
      setSelectedMatch(1);
      onToast(
        `4-Match map lineup created${matchGroup === 'ALL' ? '' : ` for Group ${matchGroup}`}`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create preset schedule', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSpecificMatch = async (matchDoc: MatchDocument) => {
    if (saving) return;
    setSaving(true);
    try {
      await deleteMatchAndRecompute(matchDoc, matches, teams, config, actorEmail);
      setIsDirty(false);
      setConfirmDelete(false);
      onToast(`Match #${matchDoc.matchNumber} removed`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete match', 'error');
    } finally {
      setSaving(false);
    }
  };

  const validation = useMemo(
    () =>
      validateMatchEntries(
        entries,
        config.pointsTable,
        config.killPoint,
        Math.max(20, scopedTeams.length)
      ),
    [entries, config.pointsTable, config.killPoint, scopedTeams.length]
  );

  const duplicatePlacements = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      const p = e.placement.trim();
      if (p !== '' && p !== '0') counts.set(p, (counts.get(p) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, v] of counts.entries()) {
      if (v > 1) dups.add(k);
    }
    return dups;
  }, [entries]);

  const previewStandings = useMemo(() => {
    const draftMatch: MatchDocument = {
      id: matchGroup === 'ALL' ? `match_${selectedMatch}` : `match_${matchGroup}_${selectedMatch}`,
      matchNumber: selectedMatch,
      mapName,
      group: matchGroup,
      results: validation.parsedResults,
    };
    const relevantMatches = sortedMatches.map((m) =>
      m.id === existingMatch?.id ? draftMatch : m
    );
    if (!existingMatch) {
      relevantMatches.push(draftMatch);
    }
    return computeStandings(scopedTeams, relevantMatches, config);
  }, [selectedMatch, mapName, matchGroup, validation.parsedResults, existingMatch, sortedMatches, scopedTeams, config]);

  const handlePublish = async () => {
    if (!validation.valid || saving) return;
    setSaving(true);
    try {
      await publishMatchAndStandings({
        matchNumber: selectedMatch,
        mapName,
        group: matchGroup,
        results: validation.parsedResults,
        existingMatches: matches,
        teams,
        config: { ...config, transitionType },
        actorEmail,
        actionLabel: existingMatch && existingMatch.results.length > 0 ? 'Updated' : 'Published',
      });
      setIsDirty(false);
      setUndoStack([]);
      const timestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setPublishedBanner(`Published to live screen at ${timestamp}`);
      onToast(
        `Match #${selectedMatch}${matchGroup === 'ALL' ? '' : ` (Group ${matchGroup})`} published with ${
          TRANSITION_OPTIONS.find((t) => t.value === transitionType)?.label
        } transition`,
        'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to publish match', 'error');
    } finally {
      setSaving(false);
    }
  };

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const matchDropdownOptions = useMemo(() => {
    const nums = sortedMatches.map((m) => m.matchNumber);
    if (!nums.includes(selectedMatch)) nums.push(selectedMatch);
    return [...new Set(nums)].sort((a, b) => a - b);
  }, [sortedMatches, selectedMatch]);

  return (
    <div className="space-y-4">
      {/* Match & Map Schedule Builder */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="w-4 h-4 text-pink-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-white">
                {matchGroup === 'ALL' ? 'Matches & Maps Lineup' : `Group ${matchGroup} · Matches & Maps`} ({sortedMatches.length} Scheduled)
              </h2>
              <p className="text-xs text-neutral-400">
                Select Group A, Group B, or All Teams to manage group-wise matches, maps, and live scores.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded-lg bg-neutral-950 border border-neutral-800 p-0.5"
              role="group"
              aria-label="Match Entry Group"
            >
              {(
                [
                  { id: 'A', label: 'Group A' },
                  { id: 'B', label: 'Group B' },
                  { id: 'ALL', label: 'All Teams' },
                ] as const
              ).map((gOpt) => (
                <button
                  key={gOpt.id}
                  type="button"
                  onClick={() => selectGroupSafely(gOpt.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    matchGroup === gOpt.id
                      ? gOpt.id === 'B'
                        ? 'bg-[#D4AF37] text-neutral-950'
                        : 'bg-[#E6007E] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {gOpt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCreate4Preset}
              disabled={saving}
              className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-bold text-[#F5D77F] inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Setup 4-Match Lineup
            </button>
          </div>
        </div>

        {/* Scheduled Match Cards */}
        {sortedMatches.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-700 bg-neutral-950/60 px-4 py-3 text-xs text-neutral-400">
            No matches created yet. Click &ldquo;+ Add Match&rdquo; below or &ldquo;Setup 4-Match Lineup&rdquo; above.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {sortedMatches.map((m) => {
              const hasScores = m.results.length > 0;
              const isSelected = selectedMatch === m.matchNumber;
              return (
                <div
                  key={m.id}
                  className={`rounded-lg border flex items-stretch overflow-hidden transition-all ${
                    isSelected
                      ? 'border-[#E6007E] bg-[#E6007E]/15 text-white ring-1 ring-[#E6007E]'
                      : 'border-neutral-800 bg-neutral-950 hover:border-neutral-600 text-neutral-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectMatchSafely(m.matchNumber)}
                    className="px-3 py-2 text-left min-w-[112px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span>Match {m.matchNumber}</span>
                      <span
                        className={`text-[10px] font-semibold ${
                          hasScores ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {hasScores ? 'Live' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-pink-400 shrink-0" aria-hidden="true" />
                      <span>{m.mapName || 'Erangel'}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSpecificMatch(m)}
                    disabled={saving}
                    aria-label={`Delete Match ${m.matchNumber}`}
                    title={`Delete Match ${m.matchNumber}`}
                    className="px-2 border-l border-neutral-800/80 hover:bg-red-950/60 text-neutral-500 hover:text-red-300 transition-colors flex items-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Add New Match Form */}
        <form
          onSubmit={handleCreateMatchSlot}
          className="pt-2 border-t border-neutral-800/80 flex flex-wrap items-end gap-2.5"
        >
          <div>
            <label
              htmlFor="new-match-num"
              className="block text-[11px] font-semibold text-neutral-400 mb-1"
            >
              Match #
            </label>
            <input
              id="new-match-num"
              type="number"
              min={1}
              max={30}
              value={newMatchNumber}
              onChange={(e) => setNewMatchNumber(Math.max(1, Number(e.target.value)))}
              className="w-20 rounded-lg bg-neutral-950 border border-neutral-700 px-2.5 py-1.5 text-xs font-tabular text-white focus:outline-none focus:border-pink-500"
            />
          </div>
          <div>
            <label
              htmlFor="new-match-map"
              className="block text-[11px] font-semibold text-neutral-400 mb-1"
            >
              Map
            </label>
            <select
              id="new-match-map"
              value={newMatchMap}
              onChange={(e) => setNewMatchMap(e.target.value)}
              className="rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-pink-500"
            >
              {MAPS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-1.5 rounded-lg bg-[#E6007E] hover:bg-pink-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Match #{newMatchNumber} ({newMatchMap})
          </button>
        </form>
      </div>

      {scopedTeams.length === 0 ? (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-8 text-center space-y-3">
          <h3 className="text-lg font-bold text-white">
            No Teams in {matchGroup === 'ALL' ? 'Tournament' : `Group ${matchGroup}`} Yet
          </h3>
          <p className="text-sm text-neutral-400">
            Add teams or import an Excel sheet for {matchGroup === 'ALL' ? 'your tournament' : `Group ${matchGroup}`} in the Teams tab to enter scores.
          </p>
        </div>
      ) : (
        <>
          {/* Score Entry & Publish Toolbar */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label
                  htmlFor="match-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
                >
                  Active Match
                </label>
                <select
                  id="match-select"
                  value={selectedMatch}
                  onChange={(e) => selectMatchSafely(Number(e.target.value))}
                  className="rounded-lg bg-neutral-950 border border-neutral-700 text-white px-3 py-2 text-sm font-semibold focus:outline-none focus:border-pink-500"
                >
                  {matchDropdownOptions.map((num) => {
                    const m = sortedMatches.find((item) => item.matchNumber === num);
                    const isDone = Boolean(m && m.results.length > 0);
                    return (
                      <option key={num} value={num}>
                        Match #{num} ({m?.mapName || mapName}){' '}
                        {!m ? '· New' : isDone ? '· Published' : '· Pending'}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label
                  htmlFor="map-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
                >
                  Map
                </label>
                <select
                  id="map-select"
                  value={mapName}
                  onChange={(e) => {
                    setMapName(e.target.value);
                    setIsDirty(true);
                  }}
                  className="rounded-lg bg-neutral-950 border border-neutral-700 text-white px-3 py-2 text-sm font-semibold focus:outline-none focus:border-pink-500"
                >
                  {MAPS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="transition-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1"
                >
                  Live Publish Transition
                </label>
                <select
                  id="transition-select"
                  value={transitionType}
                  onChange={(e) => setTransitionType(e.target.value as PublishTransitionType)}
                  className="rounded-lg bg-neutral-950 border border-neutral-700 text-pink-300 px-3 py-2 text-sm font-semibold focus:outline-none focus:border-pink-500"
                >
                  {TRANSITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-40 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Undo
                </button>

                {existingMatch && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-2 rounded-lg border border-red-900/60 bg-red-950/30 hover:bg-red-950/60 text-xs font-semibold text-red-300 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Delete Match
                  </button>
                )}

                {existingMatch && confirmDelete && (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteSpecificMatch(existingMatch)}
                      disabled={saving}
                      className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-2 rounded-lg bg-neutral-800 text-xs text-neutral-300"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isDirty && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Unsaved changes
                </span>
              )}
              {publishedBanner && !isDirty && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {publishedBanner}
                </span>
              )}
              <button
                type="button"
                onClick={handlePublish}
                disabled={!validation.valid || saving}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#E6007E] to-[#C2006A] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-esports font-bold text-sm tracking-wider inline-flex items-center gap-2 shadow-lg shadow-pink-950/40 transition-all whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {saving ? 'PUBLISHING...' : 'SAVE & PUBLISH'}
              </button>
            </div>
          </div>

          {validation.errors.length > 0 && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3.5 text-xs text-red-200 space-y-1">
              <div className="font-bold text-red-300 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                Fix validation issues before publishing:
              </div>
              {validation.errors.map((err, i) => (
                <div key={i}>· {err}</div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-4 items-start">
            <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-white">
                    {matchGroup === 'ALL' ? '' : `Group ${matchGroup} · `}Match #{selectedMatch} · {mapName} Score Sheet ({scopedTeams.length} Teams)
                  </h3>
                  <div className="text-[11px] text-neutral-400 mt-0.5 font-tabular">
                    Placement: 1st={getPlacementPoints(1, config.pointsTable)}, 2nd={getPlacementPoints(2, config.pointsTable)}, 3rd={getPlacementPoints(3, config.pointsTable)}, 4th={getPlacementPoints(4, config.pointsTable)}, 5th={getPlacementPoints(5, config.pointsTable)}, 6th={getPlacementPoints(6, config.pointsTable)}, 7th–8th={getPlacementPoints(7, config.pointsTable)} · Kill={config.killPoint} pt · Leave Place blank for kills-only
                  </div>
                </div>
                {(getPlacementPoints(1, config.pointsTable) !== 10 || config.killPoint !== 1) && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await saveTournamentConfig(
                          { ...config, pointsTable: { ...DEFAULT_POINTS_TABLE }, killPoint: 1 },
                          actorEmail,
                          'Applied Official BGMI 10-Point System (10,6,5,4,3,2,1,1 + 1 pt/kill)',
                          { teams, matches }
                        );
                        onToast('Updated to 10-Point System (1st = 10 pts, 1 pt/kill)', 'success');
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Failed to update scoring', 'error');
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e5c150] text-neutral-950 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Switch to 10-Pt System
                  </button>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-neutral-950/90 text-[11px] uppercase tracking-wider text-neutral-400 border-b border-neutral-800">
                    <tr>
                      <th className="py-2.5 px-3">Team</th>
                      <th className="py-2.5 px-2 w-24">Place (Opt)</th>
                      <th className="py-2.5 px-2 w-20">Kills</th>
                      <th className="py-2.5 px-2.5 text-right">Place Pts</th>
                      <th className="py-2.5 px-2.5 text-right">Kill Pts</th>
                      <th className="py-2.5 px-3 text-right text-pink-400">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry, idx) => {
                      const team = teamMap.get(entry.teamId);
                      if (!team) return null;
                      const slotNum = typeof team.slot === 'number' ? team.slot : idx + 1;
                      const rawP = entry.placement.trim();
                      const rawK = entry.kills.trim();
                      const pNum = Number(rawP);
                      const kNum = rawK === '' ? 0 : Number(rawK);
                      const maxP = Math.max(20, scopedTeams.length);
                      const validK = Number.isInteger(kNum) && kNum >= 0 && kNum <= 100;
                      const hasPlaced =
                        rawP !== '' &&
                        rawP !== '0' &&
                        Number.isInteger(pNum) &&
                        pNum >= 1 &&
                        pNum <= maxP &&
                        validK;
                      const hasKillsOnly =
                        (rawP === '' || rawP === '0') && validK && (kNum > 0 || rawP === '0');
                      const calc = hasPlaced
                        ? calculateMatchEntry(
                            team.id,
                            pNum,
                            kNum,
                            config.pointsTable,
                            config.killPoint
                          )
                        : hasKillsOnly
                          ? calculateMatchEntry(
                              team.id,
                              0,
                              kNum,
                              config.pointsTable,
                              config.killPoint
                            )
                          : null;
                      const isDup =
                        rawP !== '' &&
                        rawP !== '0' &&
                        duplicatePlacements.has(rawP);
                      const isNegKills =
                        rawK !== '' && (!Number.isInteger(kNum) || kNum < 0 || kNum > 100);

                      return (
                        <tr
                          key={team.id}
                          className="border-b border-neutral-800/70 last:border-b-0 hover:bg-neutral-800/30"
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-tabular text-[10px] font-bold text-neutral-300 shrink-0">
                                S{String(slotNum).padStart(2, '0')}
                              </span>
                              <TeamBadge
                                tag={team.tag}
                                name={team.name}
                                logoUrl={team.logoUrl}
                                size="sm"
                                dark
                              />
                              <span className="font-tabular text-xs font-bold text-pink-400 shrink-0">
                                [{team.tag}]
                              </span>
                              <span className="text-sm font-medium text-neutral-100 truncate">
                                {team.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              max={maxP}
                              value={entry.placement}
                              aria-label={`${team.name} placement`}
                              onChange={(e) => updateEntry(team.id, 'placement', e.target.value)}
                              placeholder="—"
                              className={`w-20 rounded-lg bg-neutral-950 border px-2 py-1.5 text-sm font-tabular text-white focus:outline-none ${
                                isDup
                                  ? 'border-red-500 ring-1 ring-red-500'
                                  : 'border-neutral-700 focus:border-pink-500'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={entry.kills}
                              aria-label={`${team.name} kills`}
                              onChange={(e) => updateEntry(team.id, 'kills', e.target.value)}
                              className={`w-18 rounded-lg bg-neutral-950 border px-2 py-1.5 text-sm font-tabular text-white focus:outline-none ${
                                isNegKills
                                  ? 'border-red-500 ring-1 ring-red-500'
                                  : 'border-neutral-700 focus:border-pink-500'
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-tabular text-sm text-neutral-300">
                            {calc ? calc.placementPts : 0}
                          </td>
                          <td className="py-2 px-2.5 text-right font-tabular text-sm text-neutral-300">
                            {calc ? calc.killPts : 0}
                          </td>
                          <td className="py-2 px-3 text-right font-tabular text-sm font-bold text-pink-400">
                            {calc ? calc.total : 0}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 overflow-hidden sticky top-4">
              <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                  <h3 className="font-bold text-sm text-white">Projected Overall Standings</h3>
                </div>
                <span className="text-[11px] text-neutral-400">
                  {config.stage} · {matchGroup === 'ALL' ? 'All Teams' : `Group ${matchGroup}`}
                </span>
              </div>

              <div className="divide-y divide-neutral-800/70 max-h-[680px] overflow-y-auto">
                {previewStandings.map((row) => (
                  <div
                    key={row.teamId}
                    className="px-4 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-tabular font-bold w-7 ${
                          row.rank === 1
                            ? 'text-[#F5D77F]'
                            : row.rank <= 3
                              ? 'text-pink-400'
                              : 'text-neutral-500'
                        }`}
                      >
                        #{String(row.rank).padStart(2, '0')}
                      </span>
                      <span className="font-bold text-neutral-200 truncate">{row.teamName}</span>
                    </div>
                    <div className="flex items-center gap-3 font-tabular shrink-0">
                      <span className="text-neutral-400">WWCD {row.chickenDinners}</span>
                      <span className="text-neutral-400">{row.totalKills}K</span>
                      <span className="font-bold text-sm text-white w-12 text-right">
                        {row.totalPoints}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
