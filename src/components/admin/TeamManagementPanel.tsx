import { useEffect, useMemo, useRef, useState } from 'react';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Edit3,
  FileSpreadsheet,
  ListOrdered,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth } from '../../services/firebase';
import {
  bulkCreateTeamsAndStandings,
  createTeamDocId,
  deleteTeamAndRecompute,
  reorderTeamSlots,
  seedSampleTournament,
  upsertTeamAndRecompute,
} from '../../services/tournamentService';
import type {
  ActiveGroupFilter,
  MatchDocument,
  Team,
  TeamGroup,
  TournamentConfig,
} from '../../types/tournament';
import {
  downloadExcelTeamTemplate,
  parseExcelFileBuffer,
  type ParsedSpreadsheetTeam,
} from '../../utils/excelImport';
import {
  getNextAvailableSlot,
  normalizeSlotNumber,
  normalizeTeamGroup,
  parseBulkTeamInput,
  sanitizeTag,
  sortTeamsBySlot,
} from '../../utils/scoring';
import { TeamBadge } from '../TeamBadge';

interface TeamManagementPanelProps {
  teams: Team[];
  matches: MatchDocument[];
  config: TournamentConfig;
  actorEmail: string;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

const MAX_TEAMS_PER_GROUP = 20;

export function TeamManagementPanel({
  teams,
  matches,
  config,
  actorEmail,
  onToast,
}: TeamManagementPanelProps) {
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const [rosterFilter, setRosterFilter] = useState<ActiveGroupFilter>('ALL');

  const groupCounts = useMemo(() => {
    let a = 0;
    let b = 0;
    for (const t of teams) {
      if (normalizeTeamGroup(t.group, 'A') === 'B') b += 1;
      else a += 1;
    }
    return { A: a, B: b };
  }, [teams]);

  const sortedTeams = useMemo(() => {
    const filtered =
      rosterFilter === 'ALL'
        ? teams
        : teams.filter((t) => normalizeTeamGroup(t.group, 'A') === rosterFilter);

    if (rosterFilter === 'ALL') {
      return [...filtered].sort((a, b) => {
        const gA = normalizeTeamGroup(a.group, 'A');
        const gB = normalizeTeamGroup(b.group, 'A');
        if (gA !== gB) return gA.localeCompare(gB);
        const sA = typeof a.slot === 'number' ? a.slot : 999;
        const sB = typeof b.slot === 'number' ? b.slot : 999;
        if (sA !== sB) return sA - sB;
        return a.name.localeCompare(b.name);
      });
    }
    return sortTeamsBySlot(filtered);
  }, [teams, rosterFilter]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [teamGroup, setTeamGroup] = useState<TeamGroup>('A');
  const [slot, setSlot] = useState<number>(() =>
    getNextAvailableSlot(
      teams.filter((t) => normalizeTeamGroup(t.group, 'A') === 'A'),
      MAX_TEAMS_PER_GROUP
    )
  );
  const [slotManuallyEdited, setSlotManuallyEdited] = useState(false);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [tagManuallyEdited, setTagManuallyEdited] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [playersText, setPlayersText] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [bulkTargetGroup, setBulkTargetGroup] = useState<TeamGroup>('A');
  const [showBulk, setShowBulk] = useState(false);

  const [showExcel, setShowExcel] = useState(false);
  const [excelTargetGroup, setExcelTargetGroup] = useState<TeamGroup | 'AUTO'>('AUTO');
  const [excelFileName, setExcelFileName] = useState('');
  const [excelBuffer, setExcelBuffer] = useState<ArrayBuffer | null>(null);
  const [excelPreview, setExcelPreview] = useState<ParsedSpreadsheetTeam[]>([]);

  const [busy, setBusy] = useState(false);

  const teamsInFormGroup = useMemo(
    () => teams.filter((t) => normalizeTeamGroup(t.group, 'A') === teamGroup),
    [teams, teamGroup]
  );

  useEffect(() => {
    if (!editingId && !slotManuallyEdited) {
      setSlot(getNextAvailableSlot(teamsInFormGroup, MAX_TEAMS_PER_GROUP));
    }
  }, [teamsInFormGroup, editingId, slotManuallyEdited]);

  // Re-parse uploaded Excel buffer live if user toggles Import Target Group (AUTO / A / B)
  useEffect(() => {
    if (!excelBuffer) return;
    try {
      const parsed = parseExcelFileBuffer(excelBuffer, teams, MAX_TEAMS_PER_GROUP, excelTargetGroup);
      setExcelPreview(parsed);
    } catch {
      setExcelPreview([]);
    }
  }, [excelBuffer, excelTargetGroup, teams]);

  const resetForm = (preserveGroup = true) => {
    const nextGroup = preserveGroup ? teamGroup : 'A';
    setEditingId(null);
    setTeamGroup(nextGroup);
    setSlot(
      getNextAvailableSlot(
        teams.filter((t) => normalizeTeamGroup(t.group, 'A') === nextGroup),
        MAX_TEAMS_PER_GROUP
      )
    );
    setSlotManuallyEdited(false);
    setName('');
    setTag('');
    setTagManuallyEdited(false);
    setLogoUrl('');
    setPlayersText('');
  };

  const startEdit = (team: Team, fallbackIndex: number) => {
    const g = normalizeTeamGroup(team.group, 'A');
    setEditingId(team.id);
    setTeamGroup(g);
    setSlot(normalizeSlotNumber(team.slot, fallbackIndex + 1));
    setSlotManuallyEdited(true);
    setName(team.name);
    setTag(team.tag);
    setTagManuallyEdited(true);
    setLogoUrl(team.logoUrl);
    setPlayersText(team.players.join(', '));
    nameInputRef.current?.focus();
    nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!tagManuallyEdited && !editingId) {
      const existing = new Set(teams.map((t) => t.tag.toUpperCase()));
      const initials = val.trim().split(/\s+/).map((w) => w[0] || '').join('');
      setTag(val.trim() ? sanitizeTag(initials.length >= 2 ? initials : val, existing) : '');
    }
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleanName = name.trim();
    const existingTags = new Set(
      teams.filter((t) => t.id !== editingId).map((t) => t.tag.toUpperCase())
    );
    const cleanTag =
      tag.trim().toUpperCase().replace(/[^A-Za-z0-9_-]/g, '') ||
      sanitizeTag(cleanName, existingTags);
    if (!cleanName || !cleanTag) {
      onToast('Team name is required.', 'error');
      return;
    }

    const otherTeamsInGroup = teams.filter(
      (t) => t.id !== editingId && normalizeTeamGroup(t.group, 'A') === teamGroup
    );
    if (otherTeamsInGroup.length >= MAX_TEAMS_PER_GROUP) {
      onToast(`Group ${teamGroup} already has ${MAX_TEAMS_PER_GROUP} teams.`, 'error');
      return;
    }

    const cleanSlot = normalizeSlotNumber(
      slot,
      getNextAvailableSlot(otherTeamsInGroup, MAX_TEAMS_PER_GROUP)
    );
    const players = playersText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 4);

    setBusy(true);
    try {
      const id = editingId || createTeamDocId(cleanTag);
      await upsertTeamAndRecompute(
        {
          id,
          name: cleanName,
          tag: cleanTag,
          logoUrl: logoUrl.trim(),
          players,
          slot: cleanSlot,
          group: teamGroup,
        },
        !editingId,
        teams,
        matches,
        config,
        actorEmail
      );
      onToast(
        editingId
          ? `Updated Group ${teamGroup} · Slot #${cleanSlot} · ${cleanName}`
          : `Added ${cleanName} to Group ${teamGroup} (Slot #${cleanSlot})`,
        'success'
      );
      resetForm(true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save team', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickMoveGroup = async (team: Team) => {
    if (busy) return;
    const currentGroup = normalizeTeamGroup(team.group, 'A');
    const nextGroup: TeamGroup = currentGroup === 'A' ? 'B' : 'A';
    const targetGroupTeams = teams.filter(
      (t) => normalizeTeamGroup(t.group, 'A') === nextGroup
    );
    if (targetGroupTeams.length >= MAX_TEAMS_PER_GROUP) {
      onToast(`Group ${nextGroup} is full (${MAX_TEAMS_PER_GROUP} teams).`, 'error');
      return;
    }
    const nextSlot = getNextAvailableSlot(targetGroupTeams, MAX_TEAMS_PER_GROUP);

    setBusy(true);
    try {
      await upsertTeamAndRecompute(
        {
          id: team.id,
          name: team.name,
          tag: team.tag,
          logoUrl: team.logoUrl,
          players: team.players,
          slot: nextSlot,
          group: nextGroup,
        },
        false,
        teams,
        matches,
        config,
        actorEmail
      );
      onToast(`Moved ${team.name} to Group ${nextGroup} (Slot #${nextSlot})`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to move team group', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveSlot = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (busy || targetIdx < 0 || targetIdx >= sortedTeams.length) return;

    const currentTeam = sortedTeams[index];
    const targetTeam = sortedTeams[targetIdx];
    const gA = normalizeTeamGroup(currentTeam.group, 'A');
    const gB = normalizeTeamGroup(targetTeam.group, 'A');
    if (gA !== gB) return;

    const sameGroupList = sortedTeams.filter(
      (t) => normalizeTeamGroup(t.group, 'A') === gA
    );
    const localIdxA = sameGroupList.findIndex((t) => t.id === currentTeam.id);
    const localIdxB = sameGroupList.findIndex((t) => t.id === targetTeam.id);
    if (localIdxA === -1 || localIdxB === -1) return;

    const reindexed = sameGroupList.map((t, i) => ({
      team: t,
      slot: typeof t.slot === 'number' ? t.slot : i + 1,
    }));
    const hasDuplicates =
      new Set(reindexed.map((r) => r.slot)).size !== reindexed.length;
    const baseline = hasDuplicates
      ? sameGroupList.map((t, i) => ({ team: t, slot: i + 1 }))
      : reindexed;

    const tmp = baseline[localIdxA].slot;
    baseline[localIdxA].slot = baseline[localIdxB].slot;
    baseline[localIdxB].slot = tmp;

    const changed = baseline.filter((item) => item.slot !== item.team.slot);
    if (changed.length === 0) return;

    setBusy(true);
    try {
      await reorderTeamSlots(
        changed,
        teams,
        matches,
        config,
        actorEmail,
        `Swapped Group ${gA} slots for ${currentTeam.name} and ${targetTeam.name}`
      );
      onToast(`Updated Group ${gA} lobby slot order`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to reorder slots', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoNumberSlots = async () => {
    if (busy || sortedTeams.length === 0) return;

    const updates: Array<{ team: Team; slot: number }> = [];
    const groupsToNumber: TeamGroup[] = rosterFilter === 'ALL' ? ['A', 'B'] : [rosterFilter];

    for (const grp of groupsToNumber) {
      const grpList = sortTeamsBySlot(
        teams.filter((t) => normalizeTeamGroup(t.group, 'A') === grp)
      );
      grpList.forEach((team, idx) => {
        if (team.slot !== idx + 1) {
          updates.push({ team, slot: idx + 1 });
        }
      });
    }

    if (updates.length === 0) {
      onToast('Slots are already cleanly numbered 1–N per group', 'success');
      return;
    }

    setBusy(true);
    try {
      await reorderTeamSlots(
        updates,
        teams,
        matches,
        config,
        actorEmail,
        rosterFilter === 'ALL'
          ? 'Auto-numbered Slots 1–N independently for Group A and Group B'
          : `Auto-numbered Group ${rosterFilter} into Slots 1–${sortedTeams.length}`
      );
      onToast('Assigned clean Slots 1–N per group', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to auto-number slots', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (team: Team) => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteTeamAndRecompute(team, teams, matches, config, actorEmail);
      if (editingId === team.id) resetForm(true);
      onToast(`Removed ${team.name}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete team', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkAdd = async () => {
    if (busy) return;
    const parsed = parseBulkTeamInput(bulkText, teams, MAX_TEAMS_PER_GROUP, bulkTargetGroup);
    if (parsed.length === 0) {
      onToast('No valid new teams found (or 20-team group limit reached).', 'error');
      return;
    }
    setBusy(true);
    try {
      const running = [...teams];
      const newDocs: Team[] = parsed.map((p) => {
        const sameGroupRunning = running.filter(
          (t) => normalizeTeamGroup(t.group, 'A') === p.group
        );
        const nextSlot = getNextAvailableSlot(sameGroupRunning, MAX_TEAMS_PER_GROUP);
        const doc: Team = {
          id: createTeamDocId(p.tag),
          name: p.name,
          tag: p.tag,
          logoUrl: '',
          players: p.players,
          slot: nextSlot,
          group: p.group,
        };
        running.push(doc);
        return doc;
      });
      await bulkCreateTeamsAndStandings(newDocs, teams, matches, config, actorEmail);
      setBulkText('');
      setShowBulk(false);
      onToast(`Added ${newDocs.length} teams to Group ${bulkTargetGroup}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Bulk add failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExcelFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelFileBuffer(buffer, teams, MAX_TEAMS_PER_GROUP, excelTargetGroup);
      setExcelFileName(file.name);
      setExcelBuffer(buffer);
      setExcelPreview(parsed);
      setShowExcel(true);
      setShowBulk(false);
      if (parsed.length === 0) {
        onToast('No valid rows found in spreadsheet (or 20-team group limit reached).', 'error');
      } else {
        onToast(`Parsed ${parsed.length} teams from ${file.name}`, 'success');
      }
    } catch {
      onToast('Could not read Excel/CSV file. Use .xlsx, .xls, or .csv format.', 'error');
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleConfirmExcelImport = async () => {
    if (busy || excelPreview.length === 0) return;
    setBusy(true);
    try {
      const running = [...teams];
      const newDocs: Team[] = excelPreview.map((p) => {
        const sameGroupRunning = running.filter(
          (t) => normalizeTeamGroup(t.group, 'A') === p.group
        );
        const assignedSlot = p.slot ?? getNextAvailableSlot(sameGroupRunning, MAX_TEAMS_PER_GROUP);
        const doc: Team = {
          id: createTeamDocId(p.tag),
          name: p.name,
          tag: p.tag,
          logoUrl: p.logoUrl,
          players: p.players,
          slot: assignedSlot,
          group: p.group,
        };
        running.push(doc);
        return doc;
      });
      await bulkCreateTeamsAndStandings(newDocs, teams, matches, config, actorEmail);
      onToast(`Imported ${newDocs.length} teams from Excel sheet`, 'success');
      setExcelPreview([]);
      setExcelBuffer(null);
      setExcelFileName('');
      setShowExcel(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Excel import failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await seedSampleTournament(teams, matches, actorEmail);
      onToast('Seeded Group A & Group B sample teams and 3 matches', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to seed data', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onToast('Logo image must be under 2 MB.', 'error');
      return;
    }
    setBusy(true);
    try {
      const storage = getStorage(auth.app);
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const storageRef = ref(storage, `team-logos/${safeName}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setLogoUrl(url);
      onToast('Logo uploaded successfully', 'success');
    } catch {
      onToast('Firebase Storage upload unavailable; paste an image URL instead.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const currentGroupFull =
    teams.filter((t) => t.id !== editingId && normalizeTeamGroup(t.group, 'A') === teamGroup)
      .length >= MAX_TEAMS_PER_GROUP;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Users className="w-5 h-5 text-pink-400" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-white">
              Registered Squads &amp; Qualifier Groups ({teams.length} / 40)
            </h2>
            <p className="text-xs text-neutral-400">
              Group A: <strong className="text-pink-300">{groupCounts.A}/20</strong> · Group B:{' '}
              <strong className="text-[#F5D77F]">{groupCounts.B}/20</strong> · Import or add teams group-wise with Slots 1–20.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {teams.length > 0 && (
            <button
              type="button"
              onClick={handleAutoNumberSlots}
              disabled={busy}
              className="px-3 py-2 rounded-lg border border-pink-500/40 bg-pink-950/30 hover:bg-pink-900/40 text-xs font-bold text-pink-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
              Auto-Number Slots
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowExcel((v) => !v);
              setShowBulk(false);
            }}
            className="px-3.5 py-2 rounded-lg border border-emerald-500/50 bg-emerald-950/40 hover:bg-emerald-900/50 text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Import Excel / CSV
          </button>

          <button
            type="button"
            onClick={() => {
              downloadExcelTeamTemplate();
              onToast('Downloaded Excel template with Group column (.xlsx)', 'success');
            }}
            className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Excel Template
          </button>

          <button
            type="button"
            onClick={() => {
              setShowBulk((v) => !v);
              setShowExcel(false);
            }}
            className="px-3.5 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Bulk Paste List
          </button>

          <button
            type="button"
            onClick={handleSeed}
            disabled={busy}
            className="px-3.5 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-bold text-[#F5D77F] inline-flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Seed Sample (Grp A &amp; B)
          </button>
        </div>
      </div>

      {/* Excel / CSV Import Drawer */}
      {showExcel && (
        <div className="rounded-xl border border-emerald-500/40 bg-neutral-900/95 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                Import Teams from Excel (.xlsx / .xls / .csv)
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                Supports <span className="text-neutral-200">Group (A/B), Slot, Team Name, Short Tag, Player 1..4</span> or import an entire sheet directly into Group A or Group B.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExcel(false)}
              aria-label="Close Excel import"
              className="p-1.5 rounded-lg bg-neutral-800 text-neutral-300 hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg bg-neutral-950 border border-neutral-700 p-0.5">
              {(
                [
                  { id: 'AUTO', label: 'From Excel Group Col' },
                  { id: 'A', label: 'Import into Group A' },
                  { id: 'B', label: 'Import into Group B' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExcelTargetGroup(opt.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    excelTargetGroup === opt.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer inline-flex items-center gap-2 transition-colors">
              <Upload className="w-4 h-4" aria-hidden="true" />
              Choose Excel / CSV File
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelFileSelect}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => downloadExcelTeamTemplate()}
              className="px-3.5 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-neutral-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Sample .xlsx
            </button>
            {excelFileName && (
              <span className="text-xs text-emerald-300 font-medium">
                Loaded: {excelFileName} ({excelPreview.length} squads ready)
              </span>
            )}
          </div>

          {excelPreview.length > 0 && (
            <div className="space-y-3">
              <div className="max-h-56 overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-950 divide-y divide-neutral-800/80">
                {excelPreview.map((row, idx) => (
                  <div
                    key={`${row.tag}_${idx}`}
                    className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                          row.group === 'B'
                            ? 'bg-[#D4AF37]/20 text-[#F5D77F] border border-[#D4AF37]/40'
                            : 'bg-[#E6007E]/20 text-pink-300 border border-[#E6007E]/40'
                        }`}
                      >
                        GRP {row.group}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 font-tabular text-[11px] shrink-0">
                        S{String(row.slot ?? idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono font-bold text-pink-400">[{row.tag}]</span>
                      <span className="font-semibold text-white truncate">{row.name}</span>
                    </div>
                    <span className="text-neutral-400 truncate max-w-[45%]">
                      {row.players.length > 0 ? row.players.join(', ') : 'No players'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExcelPreview([]);
                    setExcelBuffer(null);
                    setExcelFileName('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-neutral-800 text-xs font-semibold text-neutral-300"
                >
                  Clear Preview
                </button>
                <button
                  type="button"
                  onClick={handleConfirmExcelImport}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#E6007E] hover:bg-pink-500 disabled:opacity-45 text-xs font-bold text-white inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Import {excelPreview.length} Teams Now
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bulk Paste Drawer */}
      {showBulk && (
        <div className="rounded-xl border border-pink-500/30 bg-neutral-900/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Bulk Add Teams (One Per Line)</h3>
              <span className="text-xs text-neutral-400">
                Format: Team Name | TAG | Player1, Player2, Player3, Player4 | Group (A or B)
              </span>
            </div>
            <div className="inline-flex items-center rounded-lg bg-neutral-950 border border-neutral-700 p-0.5">
              {(['A', 'B'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setBulkTargetGroup(g)}
                  className={`px-3 py-1 rounded-md text-xs font-bold ${
                    bulkTargetGroup === g
                      ? g === 'B'
                        ? 'bg-[#D4AF37] text-neutral-950'
                        : 'bg-[#E6007E] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Default Group {g}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={5}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={
              'Team Soul | SOUL | Omega, Goblin, Hector, Akshat | A\nGodLike Esports | GODL | Jonathan, Neyoo, ClutchGod, Zgod | B\nHydra Official'
            }
            className="w-full rounded-lg bg-neutral-950 border border-neutral-700 p-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-pink-500 font-mono"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBulk(false)}
              className="px-3 py-1.5 rounded-lg bg-neutral-800 text-xs font-semibold text-neutral-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleBulkAdd}
              disabled={busy || !bulkText.trim()}
              className="px-4 py-1.5 rounded-lg bg-[#E6007E] hover:bg-pink-500 disabled:opacity-45 text-xs font-bold text-white"
            >
              Add to Group {bulkTargetGroup}
            </button>
          </div>
        </div>
      )}

      {/* Split Layout: Manual Form + Group-Filtered Slot-Ordered Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start">
        <form
          onSubmit={handleSaveTeam}
          className={`rounded-xl border bg-neutral-900/80 p-4 space-y-3.5 transition-colors ${
            editingId ? 'border-[#D4AF37]/60 ring-1 ring-[#D4AF37]/30' : 'border-neutral-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {editingId ? 'Edit Team, Group & Slot' : 'Add New Team (Manual)'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm(true)}
                className="text-xs text-pink-400 hover:text-pink-300 font-semibold"
              >
                Cancel / Add New
              </button>
            )}
          </div>

          {/* Qualifier Group Selector */}
          <div>
            <span className="block text-xs font-semibold text-neutral-400 mb-1">
              Qualifier Group
            </span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Team Qualifier Group">
              {(['A', 'B'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setTeamGroup(g);
                    if (!editingId) setSlotManuallyEdited(false);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                    teamGroup === g
                      ? g === 'B'
                        ? 'bg-[#D4AF37] text-neutral-950 border-[#D4AF37]'
                        : 'bg-[#E6007E] text-white border-[#E6007E]'
                      : 'bg-neutral-950 text-neutral-400 border-neutral-700 hover:text-white'
                  }`}
                >
                  Group {g} ({groupCounts[g]}/20)
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[96px_1fr] gap-2.5">
            <div>
              <label htmlFor="team-slot" className="block text-xs font-semibold text-neutral-400 mb-1">
                Slot # (1-20)
              </label>
              <input
                id="team-slot"
                type="number"
                min={1}
                max={25}
                value={slot}
                onChange={(e) => {
                  setSlotManuallyEdited(true);
                  setSlot(Math.max(1, Math.min(25, Number(e.target.value) || 1)));
                }}
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-tabular font-bold text-pink-300 focus:outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <label htmlFor="team-name" className="block text-xs font-semibold text-neutral-400 mb-1">
                Team Name
              </label>
              <input
                ref={nameInputRef}
                id="team-name"
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. SIES Phantoms"
                className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="team-tag" className="block text-xs font-semibold text-neutral-400 mb-1">
              Short Tag (max 8 chars, auto-generated)
            </label>
            <input
              id="team-tag"
              type="text"
              maxLength={8}
              value={tag}
              onChange={(e) => {
                setTagManuallyEdited(true);
                setTag(e.target.value.toUpperCase());
              }}
              placeholder="e.g. SIES"
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm font-mono text-white uppercase focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label htmlFor="team-logo" className="block text-xs font-semibold text-neutral-400 mb-1">
              Logo URL or Upload (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="team-logo"
                type="url"
                maxLength={500}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 min-w-0 rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
              />
              <label className="px-3 py-2 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 text-xs font-semibold text-neutral-200 cursor-pointer inline-flex items-center shrink-0">
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="team-players" className="block text-xs font-semibold text-neutral-400 mb-1">
              4 Players (comma-separated)
            </label>
            <input
              id="team-players"
              type="text"
              value={playersText}
              onChange={(e) => setPlayersText(e.target.value)}
              placeholder="Player1, Player2, Player3, Player4"
              className="w-full rounded-lg bg-neutral-950 border border-neutral-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          <button
            type="submit"
            disabled={busy || currentGroupFull}
            className="w-full py-2.5 rounded-lg bg-[#E6007E] hover:bg-pink-500 disabled:opacity-45 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {editingId ? 'Save Changes' : `Add to Group ${teamGroup}`}
          </button>
        </form>

        {/* Group Tabs + Slot-Ordered Roster List */}
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-neutral-800 bg-neutral-950/70 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-lg bg-neutral-900 border border-neutral-800 p-0.5">
              {(
                [
                  { id: 'ALL', label: `All Squads (${teams.length})` },
                  { id: 'A', label: `Group A (${groupCounts.A}/20)` },
                  { id: 'B', label: `Group B (${groupCounts.B}/20)` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRosterFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    rosterFilter === tab.id
                      ? tab.id === 'B'
                        ? 'bg-[#D4AF37] text-neutral-950'
                        : 'bg-[#E6007E] text-white'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-neutral-400">
              Click <strong className="text-neutral-200">Move Grp</strong> to swap between A &amp; B
            </span>
          </div>

          {sortedTeams.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-400">
              No teams in {rosterFilter === 'ALL' ? 'Firestore' : `Group ${rosterFilter}`} yet. Import an Excel sheet or add teams on the left.
            </div>
          ) : (
            <div className="divide-y divide-neutral-800/80">
              {sortedTeams.map((team, idx) => {
                const grp = normalizeTeamGroup(team.group, 'A');
                const displaySlot = typeof team.slot === 'number' ? team.slot : idx + 1;
                const prevSameGroup =
                  idx > 0 && normalizeTeamGroup(sortedTeams[idx - 1].group, 'A') === grp;
                const nextSameGroup =
                  idx < sortedTeams.length - 1 &&
                  normalizeTeamGroup(sortedTeams[idx + 1].group, 'A') === grp;

                return (
                  <div
                    key={team.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-neutral-800/30 ${
                      editingId === team.id ? 'bg-[#D4AF37]/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 border ${
                          grp === 'B'
                            ? 'bg-[#D4AF37]/15 text-[#F5D77F] border-[#D4AF37]/40'
                            : 'bg-[#E6007E]/15 text-pink-300 border-[#E6007E]/40'
                        }`}
                      >
                        GRP {grp}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-neutral-950 border border-neutral-700 font-tabular text-[11px] font-bold text-neutral-200 shrink-0">
                        Slot {String(displaySlot).padStart(2, '0')}
                      </span>
                      <TeamBadge tag={team.tag} name={team.name} logoUrl={team.logoUrl} size="sm" dark />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-tabular text-xs font-bold text-pink-400">
                            [{team.tag}]
                          </span>
                          <span className="text-sm font-semibold text-white truncate">{team.name}</span>
                        </div>
                        <div className="text-xs text-neutral-400 truncate">
                          {team.players.length > 0 ? team.players.join(' · ') : 'No players listed'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQuickMoveGroup(team)}
                        disabled={busy}
                        title={`Move to Group ${grp === 'A' ? 'B' : 'A'}`}
                        className="px-2 py-1 rounded border border-neutral-700 bg-neutral-950 hover:border-pink-500 text-[10px] font-bold text-neutral-300 hover:text-white transition-colors"
                      >
                        → {grp === 'A' ? 'B' : 'A'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSlot(idx, -1)}
                        disabled={busy || !prevSameGroup}
                        aria-label={`Move ${team.name} up`}
                        title="Move slot up"
                        className="p-1.5 rounded-lg hover:bg-neutral-800 disabled:opacity-25 text-neutral-400 hover:text-white transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSlot(idx, 1)}
                        disabled={busy || !nextSameGroup}
                        aria-label={`Move ${team.name} down`}
                        title="Move slot down"
                        className="p-1.5 rounded-lg hover:bg-neutral-800 disabled:opacity-25 text-neutral-400 hover:text-white transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(team, idx)}
                        aria-label={`Edit ${team.name}`}
                        className="px-2 py-1.5 rounded-lg hover:bg-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(team)}
                        aria-label={`Delete ${team.name}`}
                        className="p-2 rounded-lg hover:bg-red-950/60 text-neutral-400 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
