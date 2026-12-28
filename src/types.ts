export type GameMode = 'quiz' | 'tournament';
export type PlayFormat = 'solo' | 'teams';
export type DifficultyFilter = 'all' | 'easy' | 'medium' | 'hard';
export type TeamColor = 'orange' | 'blue' | 'green' | 'pink' | 'yellow' | 'purple';

export interface GameSettings {
  mode: GameMode;
  playFormat: PlayFormat;
  categories: string[];
  questionCount: number;
  timeLimit: number; // seconds per question
  difficulty: DifficultyFilter;
  teamCount: number;
  /** Optional custom question UUIDs keyed by round name (e.g. "Semifinals", "Grand Final") or round number */
  roundQuestionIds?: Record<string, string[]>;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswerIndex: number;
  category: string;
  difficulty: string;
  points: number;
  timeLimit: number; // in seconds
}

export interface Team {
  id: string;
  name: string;
  color: TeamColor;
  score: number;
  roundScore: number;
  eliminated: boolean;
  eliminatedRound: number | null;
}

export interface Player {
  id: string;
  name: string;
  score: number;
  roundScore: number;
  lastAnswerCorrect: boolean | null;
  isHost: boolean;
  teamId: string | null;
  eliminated: boolean;
  eliminatedRound: number | null;
}

export interface TeamVote {
  id?: string;
  sessionId: string;
  roundNumber: number;
  questionIndex: number;
  teamId: string;
  playerId: string;
  /** 0..3 for an option index, or -1 for "I don't know" */
  selectedOption: number;
  timeLeft: number;
}

export interface TeamQuestionOutcome {
  teamId: string;
  /** Option indices that tied for majority (length 1 = clear majority, >1 = tie, 0 = all abstained/passed) */
  winningOptions: number[];
  voteCounts: Record<number, number>;
  dontKnowCount: number;
  abstainedCount: number;
  totalMembers: number;
  pointsAwarded: number;
  status: 'correct' | 'split' | 'wrong' | 'abstained';
}

export interface TournamentRoundStep {
  roundNumber: number;
  name: string;
  startCount: number;
  advanceCount: number;
  /** 'knockout' = true 1v1 head-to-head matchups (1 winner per match); 'group' = pool cut (top N advance) */
  format: 'knockout' | 'group';
}

export interface BracketMatch {
  matchIndex: number;
  competitorIds: string[]; // [teamA, teamB] for knockout, or all active IDs for group stage
  scores: Record<string, number>; // round scores recorded for this specific round
  winnerIds: string[]; // 1 winner for knockout, or top N for group stage
  eliminatedIds: string[]; // 1 loser for knockout, or bottom eliminated for group stage
  completed: boolean;
}

export interface BracketRound {
  roundNumber: number;
  name: string;
  format: 'knockout' | 'group';
  advanceCount: number;
  matches: BracketMatch[];
}

export interface TournamentState {
  currentRound: number;
  totalRounds: number;
  roundName: string;
  plan: TournamentRoundStep[];
  rounds?: BracketRound[];
  eliminatedIdsThisRound: string[];
  advancedIdsThisRound: string[];
  lastQuestionOutcomes?: Record<string, TeamQuestionOutcome>;
  lastResolvedQuestionKey?: string;
}

export type SessionStatus = 'lobby' | 'playing' | 'round_results' | 'results' | 'finished';

export interface GameSession {
  id: string;
  code: string;
  hostId: string | null;
  hostClaimCode?: string | null;
  status: SessionStatus;
  currentQuestionIndex: number;
  questionIds: string[];
  settings: GameSettings;
  teams: Team[];
  tournamentState: TournamentState | null;
  createdAt: string;
  updatedAt: string;
}
