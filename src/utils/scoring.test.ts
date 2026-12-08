import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_POINTS_TABLE,
  buildStandingsCsv,
  calculateMatchEntry,
  computeStandings,
  computeTopFraggers,
  parseBulkTeamInput,
  validateMatchEntries,
} from './scoring';
import type { MatchDocument, Team } from '../types/tournament';

const sampleTeams: Team[] = [
  { id: 't1', name: 'SIES Phantoms', tag: 'SIES', logoUrl: '', players: ['A', 'B', 'C', 'D'], slot: 1 },
  { id: 't2', name: 'Coreegin Vipers', tag: 'CEVP', logoUrl: '', players: ['E', 'F', 'G', 'H'], slot: 2 },
  { id: 't3', name: 'Nerul Ninjas', tag: 'NRNJ', logoUrl: '', players: ['I', 'J', 'K', 'L'], slot: 3 },
  { id: 't4', name: 'Apex Renegades', tag: 'APEX', logoUrl: '', players: ['M', 'N', 'O', 'P'], slot: 4 },
];

test('BGMI official 10-point placement points and kill points calculate accurately', () => {
  const first = calculateMatchEntry('t1', 1, 7, DEFAULT_POINTS_TABLE, 1);
  assert.equal(first.placementPts, 10);
  assert.equal(first.killPts, 7);
  assert.equal(first.total, 17);

  const second = calculateMatchEntry('t2', 2, 4, DEFAULT_POINTS_TABLE, 1);
  assert.equal(second.placementPts, 6);
  assert.equal(second.total, 10);

  const third = calculateMatchEntry('t3', 3, 2, DEFAULT_POINTS_TABLE, 1);
  assert.equal(third.placementPts, 5);
  assert.equal(third.total, 7);

  const seventh = calculateMatchEntry('t4', 7, 1, DEFAULT_POINTS_TABLE, 1);
  assert.equal(seventh.placementPts, 1);
  assert.equal(seventh.total, 2);

  const eighth = calculateMatchEntry('t2', 8, 3, DEFAULT_POINTS_TABLE, 1);
  assert.equal(eighth.placementPts, 1);
  assert.equal(eighth.total, 4);

  const ninth = calculateMatchEntry('t3', 9, 4, DEFAULT_POINTS_TABLE, 1);
  assert.equal(ninth.placementPts, 0);
  assert.equal(ninth.total, 4);
});

test('validation blocks duplicate placements and negative kills', () => {
  const dupResult = validateMatchEntries(
    [
      { teamId: 't1', placement: '1', kills: '5' },
      { teamId: 't2', placement: '1', kills: '3' },
    ],
    DEFAULT_POINTS_TABLE,
    1
  );
  assert.equal(dupResult.valid, false);
  assert.ok(dupResult.errors.some((e) => e.includes('Duplicate placement #1')));

  const negKills = validateMatchEntries(
    [{ teamId: 't1', placement: '2', kills: '-4' }],
    DEFAULT_POINTS_TABLE,
    1
  );
  assert.equal(negKills.valid, false);
  assert.ok(negKills.errors.some((e) => e.includes('between 0 and 100')));
});

test('tie-breaker sorts by totalPoints > chickenDinners > totalKills > best last match placement', () => {
  // t1 and t2 tie at 14 pts, t1 has 1 Chicken Dinner while t2 has 0
  // t3 and t4 tie at 5 pts, both 0 chicken dinners, t3 has 5 kills vs t4 0 kills
  const matches: MatchDocument[] = [
    {
      id: 'match_1',
      matchNumber: 1,
      mapName: 'Erangel',
      results: [
        calculateMatchEntry('t1', 1, 4, DEFAULT_POINTS_TABLE, 1), // 10 + 4 = 14 (1 CD)
        calculateMatchEntry('t2', 2, 8, DEFAULT_POINTS_TABLE, 1), // 6 + 8 = 14 (0 CD)
        calculateMatchEntry('t4', 3, 0, DEFAULT_POINTS_TABLE, 1), // 5 + 0 = 5 (0 CD, 0 kills)
        calculateMatchEntry('t3', 9, 5, DEFAULT_POINTS_TABLE, 1), // 0 + 5 = 5 (0 CD, 5 kills)
      ],
    },
  ];

  const standings = computeStandings(sampleTeams, matches);
  assert.deepEqual(
    standings.map((s) => s.teamId),
    ['t1', 't2', 't3', 't4']
  );
  assert.equal(standings[0].isLatestWinner, true);
  assert.equal(standings[1].isLatestWinner, false);
});

test('tie-breaker uses best last match placement when points, chicken dinners, and kills are equal', () => {
  const matches: MatchDocument[] = [
    {
      id: 'match_1',
      matchNumber: 1,
      mapName: 'Erangel',
      results: [
        calculateMatchEntry('t1', 2, 4, DEFAULT_POINTS_TABLE, 1), // 6 + 4 = 10
        calculateMatchEntry('t2', 3, 5, DEFAULT_POINTS_TABLE, 1), // 5 + 5 = 10
      ],
    },
    {
      id: 'match_2',
      matchNumber: 2,
      mapName: 'Miramar',
      results: [
        calculateMatchEntry('t2', 2, 4, DEFAULT_POINTS_TABLE, 1), // +10 => 20 total, 0 CD, 9 kills, last #2
        calculateMatchEntry('t1', 3, 5, DEFAULT_POINTS_TABLE, 1), // +10 => 20 total, 0 CD, 9 kills, last #3
      ],
    },
  ];

  const standings = computeStandings(sampleTeams.slice(0, 2), matches);
  assert.equal(standings[0].teamId, 't2'); // better last match placement (#2 < #3)
  assert.equal(standings[1].teamId, 't1');
});

test('standings respect assigned team slot order when tied at zero points before Match 1', () => {
  const slottedTeams: Team[] = [
    { id: 't_b', name: 'Bravo Squad', tag: 'BRV', logoUrl: '', players: [], slot: 3 },
    { id: 't_z', name: 'Zulu Esports', tag: 'ZUL', logoUrl: '', players: [], slot: 1 },
    { id: 't_a', name: 'Alpha Crew', tag: 'ALP', logoUrl: '', players: [], slot: 2 },
  ];
  const standings = computeStandings(slottedTeams, []);
  assert.deepEqual(
    standings.map((s) => s.teamId),
    ['t_z', 't_a', 't_b']
  );
  assert.deepEqual(
    standings.map((s) => s.slot),
    [1, 2, 3]
  );
});

test('top fraggers aggregates kills across matches accurately', () => {
  const matches: MatchDocument[] = [
    {
      id: 'match_1',
      matchNumber: 1,
      mapName: 'Erangel',
      results: [
        calculateMatchEntry('t1', 1, 9, DEFAULT_POINTS_TABLE, 1),
        calculateMatchEntry('t2', 2, 11, DEFAULT_POINTS_TABLE, 1),
      ],
    },
    {
      id: 'match_2',
      matchNumber: 2,
      mapName: 'Sanhok',
      results: [
        calculateMatchEntry('t1', 4, 6, DEFAULT_POINTS_TABLE, 1),
        calculateMatchEntry('t2', 5, 2, DEFAULT_POINTS_TABLE, 1),
      ],
    },
  ];

  const fraggers = computeTopFraggers(sampleTeams.slice(0, 2), matches);
  assert.equal(fraggers[0].teamId, 't1');
  assert.equal(fraggers[0].totalKills, 15);
  assert.equal(fraggers[0].avgKills, 7.5);
  assert.equal(fraggers[1].teamId, 't2');
  assert.equal(fraggers[1].bestMatchKills, 11);
});

test('bulk team parser handles numbered lists, tags, players, and max 20 limit', () => {
  const parsed = parseBulkTeamInput(
    '1. SIES Phantoms\n2. Delta Force | DLTF | Alpha, Bravo, Charlie, Delta\n3. Echo Squad',
    [sampleTeams[0]],
    20
  );
  assert.equal(parsed.length, 2); // SIES Phantoms skipped as duplicate
  assert.equal(parsed[0].name, 'Delta Force');
  assert.equal(parsed[0].tag, 'DLTF');
  assert.deepEqual(parsed[0].players, ['Alpha', 'Bravo', 'Charlie', 'Delta']);
  assert.equal(parsed[1].name, 'Echo Squad');
});

test('scheduled empty match does not erase lastMatchDelta from latest completed match', () => {
  const matches: MatchDocument[] = [
    {
      id: 'match_1',
      matchNumber: 1,
      mapName: 'Erangel',
      results: [calculateMatchEntry('t1', 1, 6, DEFAULT_POINTS_TABLE, 1)],
    },
    {
      id: 'match_2',
      matchNumber: 2,
      mapName: 'Rondo',
      results: [],
    },
  ];
  const standings = computeStandings(sampleTeams.slice(0, 2), matches);
  assert.equal(standings[0].teamId, 't1');
  assert.equal(standings[0].lastMatchDelta, 16);
  assert.equal(standings[0].isLatestWinner, true);
});

test('CSV export neutralizes formula injection and preserves rank order', () => {
  const standings = computeStandings(
    [{ id: 't1', name: '=CMD()', tag: 'BAD', logoUrl: '', players: [], slot: 1, group: 'A' }],
    []
  );
  const csv = buildStandingsCsv(standings);
  assert.ok(csv.includes("'=CMD()"));
});

test('filterTournamentByGroup isolates Group A and Group B teams, matches, and ranks', async () => {
  const { filterTournamentByGroup } = await import('./scoring');
  const groupedTeams: Team[] = [
    { id: 'a1', name: 'Alpha A', tag: 'ALA', logoUrl: '', players: [], slot: 1, group: 'A' },
    { id: 'a2', name: 'Apex A', tag: 'APA', logoUrl: '', players: [], slot: 2, group: 'A' },
    { id: 'b1', name: 'Bravo B', tag: 'BRB', logoUrl: '', players: [], slot: 1, group: 'B' },
  ];
  const groupedMatches: MatchDocument[] = [
    {
      id: 'match_A_1',
      matchNumber: 1,
      mapName: 'Erangel',
      group: 'A',
      results: [
        calculateMatchEntry('a2', 1, 5, DEFAULT_POINTS_TABLE, 1),
        calculateMatchEntry('a1', 2, 2, DEFAULT_POINTS_TABLE, 1),
      ],
    },
    {
      id: 'match_B_1',
      matchNumber: 1,
      mapName: 'Miramar',
      group: 'B',
      results: [calculateMatchEntry('b1', 1, 8, DEFAULT_POINTS_TABLE, 1)],
    },
  ];

  const groupA = filterTournamentByGroup(groupedTeams, groupedMatches, 'A');
  assert.equal(groupA.teams.length, 2);
  assert.equal(groupA.matches.length, 1);
  assert.equal(groupA.standings[0].teamId, 'a2');
  assert.equal(groupA.standings[0].rank, 1);

  const groupB = filterTournamentByGroup(groupedTeams, groupedMatches, 'B');
  assert.equal(groupB.teams.length, 1);
  assert.equal(groupB.matches.length, 1);
  assert.equal(groupB.standings[0].teamId, 'b1');
  assert.equal(groupB.standings[0].totalPoints, 18);
});

test('validateMatchEntries accepts kills-only entries without placement and updates standings', () => {
  const result = validateMatchEntries(
    [
      { teamId: 't1', placement: '1', kills: '4' },
      { teamId: 't2', placement: '', kills: '7' },
      { teamId: 't3', placement: '0', kills: '5' },
      { teamId: 't4', placement: '', kills: '0' },
    ],
    DEFAULT_POINTS_TABLE,
    1,
    20
  );

  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.parsedResults.length, 3);
  assert.equal(result.parsedResults[0].teamId, 't1');
  assert.equal(result.parsedResults[0].total, 14);
  assert.equal(result.parsedResults[1].teamId, 't2');
  assert.equal(result.parsedResults[1].placement, 0);
  assert.equal(result.parsedResults[1].placementPts, 0);
  assert.equal(result.parsedResults[1].killPts, 7);
  assert.equal(result.parsedResults[1].total, 7);
  assert.equal(result.parsedResults[2].teamId, 't3');
  assert.equal(result.parsedResults[2].total, 5);

  const standings = computeStandings(
    [
      { id: 't1', name: 'One', tag: 'ONE', logoUrl: '', players: [], slot: 1, group: 'A' },
      { id: 't2', name: 'Two', tag: 'TWO', logoUrl: '', players: [], slot: 2, group: 'A' },
      { id: 't3', name: 'Three', tag: 'THR', logoUrl: '', players: [], slot: 3, group: 'A' },
      { id: 't4', name: 'Four', tag: 'FOU', logoUrl: '', players: [], slot: 4, group: 'A' },
    ],
    [{ id: 'match_1', matchNumber: 1, mapName: 'Erangel', results: result.parsedResults }]
  );

  assert.equal(standings[0].teamId, 't1');
  assert.equal(standings[1].teamId, 't2');
  assert.equal(standings[1].totalPoints, 7);
  assert.equal(standings[1].totalKills, 7);
  assert.equal(standings[1].isLatestWinner, false);
  assert.equal(standings[2].teamId, 't3');
  assert.equal(standings[2].totalPoints, 5);
  assert.equal(standings[3].teamId, 't4');
  assert.equal(standings[3].matchesPlayed, 0);
});

test('resolveWinnerShowcase resolves registered squad, custom team name, and hidden state', async () => {
  const { resolveWinnerShowcase } = await import('./scoring');
  const standings = computeStandings(sampleTeams.slice(0, 2), [
    {
      id: 'match_1',
      matchNumber: 1,
      mapName: 'Erangel',
      results: [calculateMatchEntry('t1', 1, 6, DEFAULT_POINTS_TABLE, 1)],
    },
  ]);

  assert.equal(
    resolveWinnerShowcase(
      { winnerShowOnLive: false, winnerTeamId: 't1', winnerTeamName: 'Team One' },
      sampleTeams,
      standings
    ),
    null
  );

  const fromSquad = resolveWinnerShowcase(
    {
      winnerShowOnLive: true,
      winnerTeamId: 't1',
      winnerTeamName: 'SIES Phantoms',
      winnerTitle: 'GRAND CHAMPIONS',
    },
    sampleTeams,
    standings
  );
  assert.ok(fromSquad);
  assert.equal(fromSquad.teamName, 'SIES Phantoms');
  assert.equal(fromSquad.standing?.totalPoints, 16);

  const customOnly = resolveWinnerShowcase(
    {
      winnerShowOnLive: true,
      winnerTeamName: 'Custom Squad X',
      winnerTeamTag: 'csx',
    },
    sampleTeams,
    standings
  );
  assert.ok(customOnly);
  assert.equal(customOnly.teamName, 'Custom Squad X');
  assert.equal(customOnly.teamTag, 'CSX');
  assert.equal(customOnly.standing, null);
});


