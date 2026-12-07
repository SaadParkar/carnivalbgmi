import * as XLSX from 'xlsx';
import type { Team, TeamGroup } from '../types/tournament';
import { normalizeTeamGroup, sanitizeTag } from './scoring';

export interface ParsedSpreadsheetTeam {
  name: string;
  tag: string;
  logoUrl: string;
  players: string[];
  slot?: number;
  group: TeamGroup;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function looksLikeTagValue(val: string): boolean {
  return /^[a-zA-Z0-9_-]{2,8}$/.test(val.trim()) && !val.includes(',');
}

export function parseSpreadsheetRowsToTeams(
  rawRows: unknown[][],
  existingTeams: Team[],
  maxPerGroup = 20,
  targetGroup: TeamGroup | 'AUTO' = 'AUTO'
): ParsedSpreadsheetTeam[] {
  const rows = rawRows
    .map((r) => (Array.isArray(r) ? r.map(cellToString) : []))
    .filter((r) => r.some((cell) => cell.length > 0));

  if (rows.length === 0) return [];

  const firstRowNorm = rows[0].map(normalizeHeader);
  const slotColIdx = firstRowNorm.findIndex((h) =>
    ['slot', 'slotno', 'slotnumber', 'sl', 'no', 'lobbyslot'].includes(h)
  );
  const groupColIdx = firstRowNorm.findIndex((h) =>
    ['group', 'grp', 'pool', 'batch', 'division', 'lobbygroup'].includes(h)
  );
  const nameColIdx = firstRowNorm.findIndex((h) =>
    ['teamname', 'team', 'squad', 'squadname', 'name'].includes(h)
  );
  const tagColIdx = firstRowNorm.findIndex((h) =>
    ['tag', 'shorttag', 'teamtag', 'code', 'abbr'].includes(h)
  );
  const playersSingleColIdx = firstRowNorm.findIndex((h) =>
    ['players', 'roster', 'members', 'playerlist'].includes(h)
  );
  const logoColIdx = firstRowNorm.findIndex((h) =>
    ['logo', 'logourl', 'logooptional', 'logourloptional', 'image', 'badge'].includes(h)
  );
  const playerColIndices = firstRowNorm
    .map((h, idx) => ({ h, idx }))
    .filter(({ h }) => /^player[1-4]$|^p[1-4]$|^ign[1-4]$/.test(h))
    .map(({ idx }) => idx);

  const hasHeader =
    slotColIdx !== -1 ||
    groupColIdx !== -1 ||
    nameColIdx !== -1 ||
    tagColIdx !== -1 ||
    playersSingleColIdx !== -1 ||
    playerColIndices.length > 0;

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const resolvedNameCol = nameColIdx !== -1 ? nameColIdx : 0;

  const usedTags = new Set(existingTeams.map((t) => t.tag.toUpperCase()));
  const usedSlotsByGroup: Record<TeamGroup, Set<number>> = {
    A: new Set(
      existingTeams
        .filter((t) => normalizeTeamGroup(t.group, 'A') === 'A')
        .map((t) => t.slot)
        .filter((s): s is number => typeof s === 'number')
    ),
    B: new Set(
      existingTeams
        .filter((t) => normalizeTeamGroup(t.group, 'A') === 'B')
        .map((t) => t.slot)
        .filter((s): s is number => typeof s === 'number')
    ),
  };
  const groupCount: Record<TeamGroup, number> = {
    A: existingTeams.filter((t) => normalizeTeamGroup(t.group, 'A') === 'A').length,
    B: existingTeams.filter((t) => normalizeTeamGroup(t.group, 'A') === 'B').length,
  };

  const nextFreeSlot = (grp: TeamGroup) => {
    const used = usedSlotsByGroup[grp];
    for (let i = 1; i <= maxPerGroup; i += 1) {
      if (!used.has(i)) return i;
    }
    return Math.min(25, used.size + 1);
  };

  const parsed: ParsedSpreadsheetTeam[] = [];

  for (const row of dataRows) {
    const rawName = (row[resolvedNameCol] || '').trim().slice(0, 60);
    if (!rawName) continue;

    const assignedGroup: TeamGroup =
      targetGroup !== 'AUTO'
        ? targetGroup
        : groupColIdx !== -1 && row[groupColIdx]
          ? normalizeTeamGroup(row[groupColIdx], 'A')
          : 'A';

    if (groupCount[assignedGroup] >= maxPerGroup) continue;
    groupCount[assignedGroup] += 1;

    let rawTag = '';
    if (tagColIdx !== -1) {
      rawTag = row[tagColIdx] || '';
    } else if (!hasHeader && row[1] && looksLikeTagValue(row[1])) {
      rawTag = row[1];
    }

    const tag = sanitizeTag(rawTag || rawName, usedTags);
    usedTags.add(tag);

    let assignedSlot: number;
    const rawSlotVal = slotColIdx !== -1 ? Number(row[slotColIdx]) : NaN;
    if (
      Number.isInteger(rawSlotVal) &&
      rawSlotVal >= 1 &&
      rawSlotVal <= 25 &&
      !usedSlotsByGroup[assignedGroup].has(rawSlotVal)
    ) {
      assignedSlot = rawSlotVal;
    } else {
      assignedSlot = nextFreeSlot(assignedGroup);
    }
    usedSlotsByGroup[assignedGroup].add(assignedSlot);

    let players: string[] = [];
    if (playerColIndices.length > 0) {
      players = playerColIndices
        .map((idx) => (row[idx] || '').trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 4);
    } else if (playersSingleColIdx !== -1) {
      players = (row[playersSingleColIdx] || '')
        .split(/[,;/]/)
        .map((p) => p.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 4);
    } else if (!hasHeader) {
      const startCol = rawTag ? 2 : 1;
      const tail = row.slice(startCol).filter(Boolean);
      if (tail.length === 1 && tail[0].includes(',')) {
        players = tail[0]
          .split(/[,;/]/)
          .map((p) => p.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 4);
      } else {
        players = tail
          .map((p) => p.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 4);
      }
    }

    const logoRaw = logoColIdx !== -1 ? (row[logoColIdx] || '').trim() : '';
    const logoUrl = /^https?:\/\//i.test(logoRaw) ? logoRaw.slice(0, 500) : '';

    parsed.push({
      name: rawName,
      tag,
      logoUrl,
      players,
      slot: assignedSlot,
      group: assignedGroup,
    });
  }

  return parsed;
}

export function parseExcelFileBuffer(
  buffer: ArrayBuffer,
  existingTeams: Team[],
  maxPerGroup = 20,
  targetGroup: TeamGroup | 'AUTO' = 'AUTO'
): ParsedSpreadsheetTeam[] {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
  return parseSpreadsheetRowsToTeams(rows, existingTeams, maxPerGroup, targetGroup);
}

export function downloadExcelTeamTemplate(): void {
  const sheetData = [
    ['Group', 'Slot', 'Team Name', 'Short Tag', 'Player 1', 'Player 2', 'Player 3', 'Player 4', 'Logo URL (Optional)'],
    ['A', 1, 'SIES Phantoms', 'SIES', 'Aarav', 'Rohan', 'Vihaan', 'Karan', ''],
    ['A', 2, 'Nerul Ninjas', 'NRNJ', 'Devansh', 'ShadowX', 'Ishaan', 'MortalJr', ''],
    ['B', 1, 'Coreegin Vipers', 'CEVP', 'Siddharth', 'ZerefOP', 'Neel99', 'Raghav', ''],
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 7 },
    { wch: 24 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 28 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Teams');
  XLSX.writeFile(workbook, 'BGMI_Carnival_Teams_Template.xlsx');
}
