import {
  GameSettings,
  Team,
  TeamColor,
  TeamQuestionOutcome,
  TeamVote,
  TournamentRoundStep,
} from '../types';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  mode: 'quiz',
  playFormat: 'solo',
  categories: ['All'],
  questionCount: 10,
  timeLimit: 20,
  difficulty: 'all',
  teamCount: 2,
};

export const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20] as const;
export const TIME_LIMIT_OPTIONS = [10, 15, 20, 30] as const;
export const TEAM_COUNT_OPTIONS = [2, 3, 4, 6, 8] as const;
export const DIFFICULTY_OPTIONS = [
  { id: 'all', label: 'Any' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
] as const;

export const TEAM_PRESETS: Array<{ id: string; name: string; color: TeamColor }> = [
  { id: 'team-1', name: 'Solar Flare', color: 'orange' },
  { id: 'team-2', name: 'Tidal Wave', color: 'blue' },
  { id: 'team-3', name: 'Neon Viper', color: 'green' },
  { id: 'team-4', name: 'Hotshot', color: 'pink' },
  { id: 'team-5', name: 'Gold Rush', color: 'yellow' },
  { id: 'team-6', name: 'Hyper Nova', color: 'purple' },
  { id: 'team-7', name: 'Blaze Squad', color: 'orange' },
  { id: 'team-8', name: 'Frostbite', color: 'blue' },
];

export function createInitialTeams(teamCount: number): Team[] {
  const safeCount = Math.max(2, Math.min(8, teamCount));
  return TEAM_PRESETS.slice(0, safeCount).map((preset) => ({
    id: preset.id,
    name: preset.name,
    color: preset.color,
    score: 0,
    roundScore: 0,
    eliminated: false,
    eliminatedRound: null,
  }));
}

/**
 * Generates an elimination tournament plan with at most 4 rounds:
 * - If startCount > 8: Round 1 (Qualifiers) cuts to best 8 -> Quarterfinals (8->4) -> Semifinals (4->2) -> Grand Final (2->1).
 * - If startCount is odd and <= 8 (7, 5, 3): Round 1 (Group Stage) eliminates 1 to reach the closest even <= 8 (6, 4, 2),
 *   then progresses cleanly to Grand Final in <= 4 rounds.
 * - If startCount is even and <= 8 (8, 6, 4, 2): progresses cleanly (8->4->2->1, 6->4->2->1, 4->2->1, 2->1).
 */
export function getTournamentRoundPlan(startCount: number): TournamentRoundStep[] {
  if (startCount <= 1) {
    return [
      {
        roundNumber: 1,
        name: 'Grand Final',
        startCount: Math.max(1, startCount),
        advanceCount: 1,
      },
    ];
  }

  const steps: TournamentRoundStep[] = [];
  let current = startCount;
  let roundNumber = 1;

  // Step 1: If more than 8 competitors, qualifiers cut directly to the top 8 for Quarterfinals
  if (current > 8) {
    steps.push({
      roundNumber: roundNumber++,
      name: 'Qualifiers',
      startCount: current,
      advanceCount: 8,
    });
    current = 8;
  } else if (current % 2 === 1 && current > 2) {
    // Odd number <= 8 (7, 5, 3): group stage eliminates to closest even not greater than 8
    const targetEven = current - 1;
    steps.push({
      roundNumber: roundNumber++,
      name: 'Group Stage',
      startCount: current,
      advanceCount: targetEven,
    });
    current = targetEven;
  }

  // Remaining bracket rounds (guaranteed <= 4 total rounds)
  while (current > 1 && steps.length < 4) {
    let nextCount: number;
    let name: string;

    if (current === 8) {
      nextCount = 4;
      name = 'Quarterfinals';
    } else if (current === 6) {
      nextCount = 4;
      name = 'Quarterfinals';
    } else if (current === 4) {
      nextCount = 2;
      name = 'Semifinals';
    } else if (current === 2) {
      nextCount = 1;
      name = 'Grand Final';
    } else {
      nextCount = Math.max(1, Math.floor(current / 2));
      name = nextCount === 1 ? 'Grand Final' : `Round ${roundNumber}`;
    }

    steps.push({
      roundNumber: roundNumber++,
      name,
      startCount: current,
      advanceCount: nextCount,
    });
    current = nextCount;
  }

  return steps;
}

/**
 * Resolves a team's answer for a single question:
 * - Ignores "I don't know" (-1) and abstainers (players with no vote).
 * - Majority vote among active option voters becomes the team's answer.
 * - Tie among top options splits points if the correct answer is among the tied top options.
 * - Wrong votes never reduce team points; they only dilute the majority.
 */
export function resolveTeamVote(
  teamId: string,
  votes: TeamVote[],
  totalMembers: number,
  correctAnswerIndex: number,
  basePoints: number,
  timeLimit: number
): TeamQuestionOutcome {
  const voteCounts: Record<number, number> = {};
  let dontKnowCount = 0;

  const activeVotes: TeamVote[] = [];

  for (const vote of votes) {
    if (vote.selectedOption === -1) {
      dontKnowCount += 1;
    } else if (vote.selectedOption >= 0) {
      activeVotes.push(vote);
      voteCounts[vote.selectedOption] = (voteCounts[vote.selectedOption] || 0) + 1;
    }
  }

  const abstainedCount = Math.max(0, totalMembers - activeVotes.length - dontKnowCount);

  if (activeVotes.length === 0) {
    return {
      teamId,
      winningOptions: [],
      voteCounts,
      dontKnowCount,
      abstainedCount,
      totalMembers,
      pointsAwarded: 0,
      status: 'abstained',
    };
  }

  let maxVotes = 0;
  for (const count of Object.values(voteCounts)) {
    if (count > maxVotes) maxVotes = count;
  }

  const winningOptions = Object.entries(voteCounts)
    .filter(([, count]) => count === maxVotes)
    .map(([opt]) => Number(opt))
    .sort((a, b) => a - b);

  const correctInWinners = winningOptions.includes(correctAnswerIndex);

  if (!correctInWinners) {
    return {
      teamId,
      winningOptions,
      voteCounts,
      dontKnowCount,
      abstainedCount,
      totalMembers,
      pointsAwarded: 0,
      status: 'wrong',
    };
  }

  // Average speed bonus of teammates who voted for the correct option
  const correctVoters = activeVotes.filter((v) => v.selectedOption === correctAnswerIndex);
  const avgTimeLeft =
    correctVoters.length > 0
      ? correctVoters.reduce((sum, v) => sum + Math.max(0, v.timeLeft), 0) / correctVoters.length
      : 0;
  const speedBonus = Math.floor((avgTimeLeft / Math.max(1, timeLimit)) * 500);
  const fullPoints = basePoints + speedBonus;

  if (winningOptions.length === 1) {
    return {
      teamId,
      winningOptions,
      voteCounts,
      dontKnowCount,
      abstainedCount,
      totalMembers,
      pointsAwarded: fullPoints,
      status: 'correct',
    };
  }

  // Tie: split points across tied options
  const splitPoints = Math.round(fullPoints / winningOptions.length);
  return {
    teamId,
    winningOptions,
    voteCounts,
    dontKnowCount,
    abstainedCount,
    totalMembers,
    pointsAwarded: splitPoints,
    status: 'split',
  };
}

/**
 * Ranks active competitors by roundScore (then total score as tiebreaker)
 * and returns IDs of advancing vs. eliminated competitors.
 */
export function computeEliminations<T extends { id: string; roundScore: number; score: number }>(
  activeCompetitors: T[],
  advanceCount: number
): { advancedIds: string[]; eliminatedIds: string[] } {
  const sorted = [...activeCompetitors].sort((a, b) => {
    if (b.roundScore !== a.roundScore) return b.roundScore - a.roundScore;
    if (b.score !== a.score) return b.score - a.score;
    return a.id.localeCompare(b.id);
  });

  const safeAdvance = Math.max(1, Math.min(sorted.length, advanceCount));
  const advancedIds = sorted.slice(0, safeAdvance).map((c) => c.id);
  const eliminatedIds = sorted.slice(safeAdvance).map((c) => c.id);

  return { advancedIds, eliminatedIds };
}
