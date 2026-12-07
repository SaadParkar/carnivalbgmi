import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import type { Team } from '../types/tournament';
import { parseExcelFileBuffer, parseSpreadsheetRowsToTeams } from './excelImport';

const EXISTING: Team[] = [
  { id: 't1', name: 'Existing Squad', tag: 'SIES', logoUrl: '', players: [], slot: 1 },
];

test('parses headered Excel rows with Slot and Player 1..4 columns and deduplicates tags', () => {
  const rows = [
    ['Slot', 'Team Name', 'Short Tag', 'Player 1', 'Player 2', 'Player 3', 'Player 4'],
    [5, 'SIES Phantoms', 'SIES', 'Aarav', 'Rohan', 'Vihaan', 'Karan'],
    ['', 'Nerul Ninjas', '', 'Devansh', 'ShadowX', 'Ishaan', 'MortalJr'],
  ];

  const parsed = parseSpreadsheetRowsToTeams(rows, EXISTING, 20);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'SIES Phantoms');
  assert.equal(parsed[0].slot, 5);
  assert.notEqual(parsed[0].tag, 'SIES'); // deduplicated against EXISTING
  assert.deepEqual(parsed[0].players, ['Aarav', 'Rohan', 'Vihaan', 'Karan']);
  assert.equal(parsed[1].name, 'Nerul Ninjas');
  assert.equal(parsed[1].tag, 'NERU');
  assert.equal(parsed[1].slot, 2);
});

test('parses comma-separated Players column and ignores empty rows', () => {
  const rows = [
    ['Squad', 'Tag', 'Players'],
    ['', '', ''],
    ['GodLike Esports', 'GODL', 'Jonathan, Neyoo, ClutchGod, Zgod'],
  ];

  const parsed = parseSpreadsheetRowsToTeams(rows, [], 20);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].tag, 'GODL');
  assert.equal(parsed[0].slot, 1);
  assert.deepEqual(parsed[0].players, ['Jonathan', 'Neyoo', 'ClutchGod', 'Zgod']);
});

test('parses a real XLSX workbook buffer and enforces max 20 team cap', () => {
  const data = [
    ['Team Name', 'Tag', 'Player 1', 'Player 2'],
    ['Team Alpha', 'ALPH', 'P1', 'P2'],
    ['Team Beta', 'BETA', 'P3', 'P4'],
    ['Team Gamma', 'GAMM', 'P5', 'P6'],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const ab = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const existing18 = Array.from({ length: 18 }, (_, i) => ({
    id: `e_${i}`,
    name: `Squad ${i}`,
    tag: `SQ${i}`,
    logoUrl: '',
    players: [],
    slot: i + 1,
  }));

  const parsed = parseExcelFileBuffer(ab, existing18, 20);
  assert.equal(parsed.length, 2); // 20 - 18 = 2 slots left
  assert.equal(parsed[0].name, 'Team Alpha');
  assert.equal(parsed[0].slot, 19);
  assert.equal(parsed[1].name, 'Team Beta');
  assert.equal(parsed[1].slot, 20);
  assert.equal(parsed[0].group, 'A');
});

test('imports Group A and Group B teams with independent slots and targetGroup override', () => {
  const rows = [
    ['Group', 'Team Name', 'Short Tag', 'Player 1', 'Player 2'],
    ['Group A', 'Alpha Squad', 'ALPH', 'A1', 'A2'],
    ['B', 'Bravo Squad', 'BRAV', 'B1', 'B2'],
    ['Group B', 'Charlie Crew', 'CHRL', 'C1', 'C2'],
  ];

  const autoParsed = parseSpreadsheetRowsToTeams(rows, EXISTING, 20, 'AUTO');
  assert.equal(autoParsed.length, 3);
  assert.equal(autoParsed[0].group, 'A');
  assert.equal(autoParsed[0].slot, 2); // Slot 1 taken by EXISTING in Group A
  assert.equal(autoParsed[1].group, 'B');
  assert.equal(autoParsed[1].slot, 1); // Group B starts fresh at Slot 1
  assert.equal(autoParsed[2].group, 'B');
  assert.equal(autoParsed[2].slot, 2);

  const forcedB = parseSpreadsheetRowsToTeams(rows, EXISTING, 20, 'B');
  assert.equal(forcedB.every((t) => t.group === 'B'), true);
  assert.deepEqual(
    forcedB.map((t) => t.slot),
    [1, 2, 3]
  );
});
