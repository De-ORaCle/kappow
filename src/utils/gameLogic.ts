import {
  BracketMatch,
  BracketRound,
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
        format: 'knockout',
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
      format: 'group',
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
      format: 'group',
    });
    current = targetEven;
  }

  // Remaining rounds (guaranteed <= 4 total rounds)
  while (current > 1 && steps.length < 4) {
    let nextCount: number;
    let name: string;
    let format: 'knockout' | 'group' = 'knockout';

    if (current === 8) {
      nextCount = 4;
      name = 'Quarterfinals';
      format = 'knockout';
    } else if (current === 6) {
      // 6 -> 4 is a play-in group stage so Semifinals (4->2) & Final (2->1) are pure 1v1 brackets
      nextCount = 4;
      name = 'Play-In Stage';
      format = 'group';
    } else if (current === 4) {
      nextCount = 2;
      name = 'Semifinals';
      format = 'knockout';
    } else if (current === 2) {
      nextCount = 1;
      name = 'Grand Final';
      format = 'knockout';
    } else {
      nextCount = Math.max(1, Math.floor(current / 2));
      name = nextCount === 1 ? 'Grand Final' : `Round ${roundNumber}`;
      format = current % 2 === 0 && nextCount === current / 2 ? 'knockout' : 'group';
    }

    steps.push({
      roundNumber: roundNumber++,
      name,
      startCount: current,
      advanceCount: nextCount,
      format,
    });
    current = nextCount;
  }

  return steps;
}

/**
 * Builds the matchup structure for a round given the ordered list of active competitor IDs.
 * - For 'knockout' rounds: pairs adjacent competitors into true 1v1 matches ([0 vs 1], [2 vs 3], ...).
 *   Winner of Match 0 plays Winner of Match 1 in the next round, preserving real bracket topology!
 * - For 'group' rounds: puts all active competitors in one group pool where top `advanceCount` advance.
 */
export function createBracketRound(
  step: TournamentRoundStep,
  activeIds: string[]
): BracketRound {
  if (step.format === 'group') {
    return {
      roundNumber: step.roundNumber,
      name: step.name,
      format: 'group',
      advanceCount: step.advanceCount,
      matches: [
        {
          matchIndex: 0,
          competitorIds: [...activeIds],
          scores: {},
          winnerIds: [],
          eliminatedIds: [],
          completed: false,
        },
      ],
    };
  }

  const matches: BracketMatch[] = [];
  for (let i = 0; i < activeIds.length; i += 2) {
    const pair = i + 1 < activeIds.length ? [activeIds[i], activeIds[i + 1]] : [activeIds[i]];
    matches.push({
      matchIndex: matches.length,
      competitorIds: pair,
      scores: {},
      winnerIds: [],
      eliminatedIds: [],
      completed: false,
    });
  }

  return {
    roundNumber: step.roundNumber,
    name: step.name,
    format: 'knockout',
    advanceCount: step.advanceCount,
    matches,
  };
}

/**
 * Resolves a BracketRound using each competitor's roundScore (with total score as tiebreaker):
 * - In 'knockout' rounds, EACH 1v1 match independently crowns 1 winner and eliminates 1 loser!
 *   Winners stay in bracket order (Winner of Match 0, Winner of Match 1, ...) so the next round
 *   automatically pairs Match 0 Winner vs Match 1 Winner, Match 2 Winner vs Match 3 Winner, etc.
 * - In 'group' rounds, top `advanceCount` advance in seeded order.
 */
export function resolveBracketRound<
  T extends { id: string; roundScore: number; score: number }
>(
  round: BracketRound,
  competitors: T[]
): { resolvedRound: BracketRound; advancedIds: string[]; eliminatedIds: string[] } {
  const byId = new Map(competitors.map((c) => [c.id, c]));

  const advancedIds: string[] = [];
  const eliminatedIds: string[] = [];

  const resolvedMatches: BracketMatch[] = round.matches.map((match) => {
    const scores: Record<string, number> = {};
    match.competitorIds.forEach((id) => {
      scores[id] = byId.get(id)?.roundScore ?? 0;
    });

    const ranked = [...match.competitorIds].sort((aId, bId) => {
      const a = byId.get(aId);
      const b = byId.get(bId);
      const rDiff = (b?.roundScore ?? 0) - (a?.roundScore ?? 0);
      if (rDiff !== 0) return rDiff;
      const sDiff = (b?.score ?? 0) - (a?.score ?? 0);
      if (sDiff !== 0) return sDiff;
      // Preserve bracket seed order on exact tie
      return match.competitorIds.indexOf(aId) - match.competitorIds.indexOf(bId);
    });

    const takeCount = round.format === 'knockout' ? 1 : Math.min(ranked.length, round.advanceCount);
    const matchWinners = ranked.slice(0, Math.max(1, takeCount));
    const matchLosers = ranked.slice(Math.max(1, takeCount));

    advancedIds.push(...matchWinners);
    eliminatedIds.push(...matchLosers);

    return {
      ...match,
      scores,
      winnerIds: matchWinners,
      eliminatedIds: matchLosers,
      completed: true,
    };
  });

  return {
    resolvedRound: {
      ...round,
      matches: resolvedMatches,
    },
    advancedIds,
    eliminatedIds,
  };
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
