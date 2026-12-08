import type { MatchDocument, Team, TournamentConfig } from '../types/tournament';
import { DEFAULT_POINTS_TABLE, calculateMatchEntry } from '../utils/scoring';

export const SEED_CONFIG: TournamentConfig = {
  name: 'BGMI TOURNAMENT - Carnival 2026',
  subtitle: 'Battlegrounds Mobile India',
  tagline: 'Who will claim the Chicken Dinner?',
  standbyHeadline: 'MATCH STARTING SOON',
  standbyNote: 'Squads are joining the custom lobby. Official standings go live immediately after match verification.',
  prizePool: 'Rs 3000',
  eventDate: '8 Dec, 10 AM onwards',
  venue: 'SIES College Campus Grounds',
  totalMatches: 4,
  currentMatch: 3,
  status: 'Live',
  pointsTable: DEFAULT_POINTS_TABLE,
  killPoint: 1,
  liveVisible: true,
  stage: 'Qualifier',
  activeGroup: 'ALL',
  transitionType: 'chicken_dinner',
  lastPublishId: 'seed_initial',
  lastPublishedMatch: 3,
  winnerTeamId: '',
  winnerTeamName: '',
  winnerTeamTag: '',
  winnerTitle: 'GRAND CHAMPIONS · COLLEGE CARNIVAL 2026',
  winnerShowOnLive: false,
  winnerCeremonyMode: 'fullscreen',
  winnerAnnounceId: '',
};

export const SEED_TEAMS: Team[] = [
  { id: 'team_01', name: 'SIES Phantoms', tag: 'SIES', logoUrl: '', players: ['AaravX', 'ViperOP', 'RohanIGL', 'KaranYT'], slot: 1, group: 'A' },
  { id: 'team_02', name: 'Coreegin Vipers', tag: 'CEVP', logoUrl: '', players: ['Siddharth', 'ZerefOP', 'Neel99', 'Raghav'], slot: 2, group: 'A' },
  { id: 'team_03', name: 'Nerul Ninjas', tag: 'NRNJ', logoUrl: '', players: ['Devansh', 'ShadowX', 'Ishaan', 'MortalJr'], slot: 3, group: 'A' },
  { id: 'team_04', name: 'Apex Renegades', tag: 'APEX', logoUrl: '', players: ['Pranav', 'KabirOP', 'Tushar', 'Yash24'], slot: 4, group: 'A' },
  { id: 'team_05', name: 'Inferno Squad', tag: 'INF', logoUrl: '', players: ['Harsh', 'Kshitij', 'OmkarX', 'Sahil'], slot: 5, group: 'A' },
  { id: 'team_06', name: 'Reckoning X', tag: 'RCKX', logoUrl: '', players: ['Vedant', 'Tanmay', 'AdityaOP', 'Nikhil'], slot: 6, group: 'A' },
  { id: 'team_07', name: 'Titan Syndicate', tag: 'TITN', logoUrl: '', players: ['Aniket', 'Soham', 'VarunX', 'Manav'], slot: 7, group: 'A' },
  { id: 'team_08', name: 'Shadow Raiders', tag: 'SHDW', logoUrl: '', players: ['Sanket', 'AryanOP', 'Kunal', 'Mayank'], slot: 8, group: 'A' },
  { id: 'team_09', name: 'Zenith Esports', tag: 'ZNTH', logoUrl: '', players: ['Chirag', 'Rishabh', 'Parth', 'Naman'], slot: 9, group: 'A' },
  { id: 'team_10', name: 'Nova Spartans', tag: 'NOVA', logoUrl: '', players: ['Tejas', 'Shubham', 'Utkarsh', 'Arjun'], slot: 1, group: 'B' },
  { id: 'team_11', name: 'Crimson Fury', tag: 'CRMS', logoUrl: '', players: ['Gaurav', 'Piyush', 'Hemant', 'Vikram'], slot: 2, group: 'B' },
  { id: 'team_12', name: 'Velocity Crew', tag: 'VELC', logoUrl: '', players: ['Dheeraj', 'Kartik', 'AkashOP', 'Samar'], slot: 3, group: 'B' },
  { id: 'team_13', name: 'Valkyrie Four', tag: 'VLKY', logoUrl: '', players: ['RheaX', 'NehaOP', 'Sneha', 'Ananya'], slot: 4, group: 'B' },
  { id: 'team_14', name: 'Omega Wolves', tag: 'OMGW', logoUrl: '', players: ['Jatin', 'Deepak', 'Mohit', 'Tarun'], slot: 5, group: 'B' },
  { id: 'team_15', name: 'Cyber Samurai', tag: 'CYBR', logoUrl: '', players: ['Atharva', 'Pratik', 'Sagar', 'Nitin'], slot: 6, group: 'B' },
  { id: 'team_16', name: 'Blitzkrieg IX', tag: 'BLTZ', logoUrl: '', players: ['Lakshya', 'Dhruv', 'Sumit', 'Raj'], slot: 7, group: 'B' },
  { id: 'team_17', name: 'Eclipse Gaming', tag: 'ECLP', logoUrl: '', players: ['Vivek', 'Saurabh', 'Abhishek', 'Kishor'], slot: 8, group: 'B' },
  { id: 'team_18', name: 'Royal Strikers', tag: 'RYLS', logoUrl: '', players: ['Uday', 'Chetan', 'Harish', 'Anuj'], slot: 9, group: 'B' },
];

const m1Order: Array<[string, number, number]> = [
  ['team_01', 1, 9],
  ['team_02', 2, 7],
  ['team_04', 3, 6],
  ['team_03', 4, 8],
  ['team_06', 5, 4],
  ['team_05', 6, 5],
  ['team_07', 7, 3],
  ['team_09', 8, 4],
  ['team_08', 9, 5],
  ['team_10', 10, 2],
  ['team_11', 11, 3],
  ['team_12', 12, 1],
  ['team_14', 13, 2],
  ['team_13', 14, 1],
  ['team_15', 15, 0],
  ['team_16', 16, 1],
  ['team_17', 17, 0],
  ['team_18', 18, 0],
];

const m2Order: Array<[string, number, number]> = [
  ['team_02', 1, 10],
  ['team_03', 2, 8],
  ['team_01', 3, 5],
  ['team_05', 4, 7],
  ['team_04', 5, 3],
  ['team_08', 6, 4],
  ['team_06', 7, 3],
  ['team_11', 8, 4],
  ['team_07', 9, 2],
  ['team_09', 10, 2],
  ['team_13', 11, 3],
  ['team_10', 12, 1],
  ['team_15', 13, 2],
  ['team_12', 14, 1],
  ['team_16', 15, 0],
  ['team_14', 16, 1],
  ['team_18', 17, 0],
  ['team_17', 18, 0],
];

const m3Order: Array<[string, number, number]> = [
  ['team_03', 1, 11],
  ['team_01', 2, 6],
  ['team_02', 3, 5],
  ['team_06', 4, 7],
  ['team_04', 5, 4],
  ['team_07', 6, 5],
  ['team_05', 7, 3],
  ['team_10', 8, 4],
  ['team_09', 9, 2],
  ['team_08', 10, 2],
  ['team_12', 11, 3],
  ['team_11', 12, 1],
  ['team_13', 13, 2],
  ['team_15', 14, 1],
  ['team_14', 15, 1],
  ['team_17', 16, 2],
  ['team_16', 17, 0],
  ['team_18', 18, 1],
];

function buildMatch(id: string, matchNumber: number, mapName: string, rows: Array<[string, number, number]>): MatchDocument {
  return {
    id,
    matchNumber,
    mapName,
    results: rows.map(([teamId, placement, kills]) =>
      calculateMatchEntry(teamId, placement, kills, DEFAULT_POINTS_TABLE, 1)
    ),
  };
}

export const SEED_MATCHES: MatchDocument[] = [
  buildMatch('match_1', 1, 'Erangel', m1Order),
  buildMatch('match_2', 2, 'Miramar', m2Order),
  buildMatch('match_3', 3, 'Sanhok', m3Order),
  {
    id: 'match_4',
    matchNumber: 4,
    mapName: 'Rondo',
    results: [],
  },
];
