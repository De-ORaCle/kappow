import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import {
  GameSettings,
  Player,
  Question,
  SessionStatus,
  Team,
  TeamQuestionOutcome,
  TeamVote,
  TournamentState,
} from '../types';
import { gameService } from '../services/gameService';
import { quizService } from '../services/quizService';
import { useSound } from '../hooks/useSound';
import { getRandomName, getAvailableName } from '../utils/nameGenerator';
import {
  computeEliminations,
  createBracketRound,
  createInitialTeams,
  DEFAULT_GAME_SETTINGS,
  getTournamentRoundPlan,
  resolveBracketRound,
  resolveTeamVote,
} from '../utils/gameLogic';

type ContextStatus = SessionStatus | 'home';

interface GameContextType {
  sessionId: string | null;
  gameCode: string;
  players: Player[];
  questions: Question[];
  currentQuestionIndex: number;
  status: ContextStatus;
  currentPlayer: Player | null;
  settings: GameSettings;
  teams: Team[];
  tournamentState: TournamentState | null;
  currentVotes: TeamVote[];
  isEliminated: boolean;
  canClaimHost: boolean;
  createGame: (name: string, settings?: Partial<GameSettings>) => Promise<string>;
  joinGame: (code: string, name: string) => Promise<{ success: boolean; error?: string; name?: string }>;
  claimHost: (claimCode: string) => Promise<{ success: boolean; error?: string }>;
  updateSettings: (nextSettings: Partial<GameSettings>) => Promise<void>;
  selectTeam: (teamId: string) => Promise<void>;
  startGame: () => Promise<void>;
  submitAnswer: (index: number, timeLeft: number) => Promise<void>;
  resolveCurrentTeamQuestion: () => Promise<void>;
  nextQuestion: () => Promise<void>;
  startNextRound: () => Promise<void>;
  resetGame: () => void;
  playRematch: () => Promise<void>;
  syncWithRoom: (code: string) => Promise<void>;
  // Feedback states
  selectedAnswer: number | null; // 0..3 for choice, -1 for "I don't know"
  isCorrect: boolean | null;
  pointsEarned: number;
  timeLeft: number;
  setTimeLeft: React.Dispatch<React.SetStateAction<number>>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [gameCode, setGameCode] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [status, setStatus] = useState<ContextStatus>('home');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tournamentState, setTournamentState] = useState<TournamentState | null>(null);
  const [currentVotes, setCurrentVotes] = useState<TeamVote[]>([]);
  const [hostId, setHostId] = useState<string | null>(null);
  const [hasClaimCode, setHasClaimCode] = useState(false);

  const canClaimHost = !hostId && hasClaimCode;

  // Feedback / Game Loop states
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [pointsEarned, setPointsEarned] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState(0);

  const { playSound } = useSound();

  const currentPlayerId = sessionStorage.getItem('kapoww_player_id') || '';
  const currentPlayer = players.find((p) => p.id === currentPlayerId) || null;

  const currentTeam =
    settings.playFormat === 'teams' && currentPlayer?.teamId
      ? teams.find((t) => t.id === currentPlayer.teamId) || null
      : null;

  const isEliminated =
    settings.mode === 'tournament' &&
    (settings.playFormat === 'teams' ? !!currentTeam?.eliminated : !!currentPlayer?.eliminated);

  const currentQuestionIdsRef = useRef<string[]>([]);
  const playedQuestionIdsRef = useRef<string[]>([]);
  const settingsRef = useRef<GameSettings>(settings);
  const teamsRef = useRef<Team[]>(teams);
  const playersRef = useRef<Player[]>(players);
  const tournamentStateRef = useRef<TournamentState | null>(tournamentState);
  const currentQuestionIndexRef = useRef<number>(currentQuestionIndex);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    teamsRef.current = teams;
  }, [teams]);
  useEffect(() => {
    playersRef.current = players;
  }, [players]);
  useEffect(() => {
    tournamentStateRef.current = tournamentState;
  }, [tournamentState]);
  useEffect(() => {
    currentQuestionIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  const applySessionPayload = useCallback(async (session: any) => {
    if (!session) return;
    if (session.code) setGameCode(session.code);
    if ('host_id' in session) setHostId(session.host_id || null);
    if ('host_claim_code' in session) setHasClaimCode(!!session.host_claim_code);

    let activeSettings = settingsRef.current;
    if (
      session.settings &&
      typeof session.settings === 'object' &&
      Object.keys(session.settings).length > 0
    ) {
      activeSettings = {
        ...DEFAULT_GAME_SETTINGS,
        ...session.settings,
      };
      setSettings(activeSettings);
      settingsRef.current = activeSettings;
    }

    if (Array.isArray(session.teams)) {
      if (session.teams.length > 0 || activeSettings.playFormat !== 'teams') {
        setTeams(session.teams);
        teamsRef.current = session.teams;
      }
    }

    if ('tournament_state' in session) {
      setTournamentState(session.tournament_state || null);
      tournamentStateRef.current = session.tournament_state || null;
    }

    if (typeof session.current_question_index === 'number') {
      setCurrentQuestionIndex(session.current_question_index);
    }
    if (session.status) {
      setStatus(session.status as ContextStatus);
    }

    if (Array.isArray(session.question_ids) && session.question_ids.length > 0) {
      const oldIds = currentQuestionIdsRef.current;
      const isDifferent =
        oldIds.length !== session.question_ids.length ||
        oldIds.some((id, i) => id !== session.question_ids[i]);
      if (isDifferent) {
        currentQuestionIdsRef.current = session.question_ids;
        const syncedQuestions = await quizService.getQuestionsByIds(
          session.question_ids,
          activeSettings.timeLimit
        );
        setQuestions(syncedQuestions);
      }
    }
  }, []);

  // Real-time Subscriptions
  useEffect(() => {
    if (!sessionId) return;

    const loadInitialData = async () => {
      try {
        const [initialPlayers, session] = await Promise.all([
          gameService.getPlayers(sessionId),
          gameService.getSessionById(sessionId),
        ]);
        setPlayers(initialPlayers);
        if (session) {
          await applySessionPayload(session);
        }
      } catch (err) {
        console.error('Context load error:', err);
      }
    };
    loadInitialData();

    const channel = gameService.subscribeToSession(sessionId, (payload) => {
      applySessionPayload(payload.new);
    });

    const playerChannel = gameService.subscribeToPlayers(sessionId, (payload) => {
      if (payload.eventType === 'INSERT') {
        const newPlayer = payload.new;
        setPlayers((prev) => {
          if (prev.find((p) => p.id === newPlayer.external_id)) return prev;
          playSound('join');
          return [
            ...prev,
            {
              id: newPlayer.external_id,
              name: newPlayer.name,
              score: newPlayer.score ?? 0,
              roundScore: newPlayer.round_score ?? 0,
              isHost: !!newPlayer.is_host,
              lastAnswerCorrect: newPlayer.last_answer_correct ?? null,
              teamId: newPlayer.team_id ?? null,
              eliminated: !!newPlayer.eliminated,
              eliminatedRound: newPlayer.eliminated_round ?? null,
            },
          ];
        });
      } else if (payload.eventType === 'UPDATE') {
        const updated = payload.new;
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === updated.external_id
              ? {
                  ...p,
                  score: updated.score ?? p.score,
                  roundScore: updated.round_score ?? p.roundScore,
                  isHost: updated.is_host !== undefined ? !!updated.is_host : p.isHost,
                  lastAnswerCorrect: updated.last_answer_correct ?? null,
                  teamId: updated.team_id !== undefined ? updated.team_id : p.teamId,
                  eliminated: updated.eliminated !== undefined ? !!updated.eliminated : p.eliminated,
                  eliminatedRound:
                    updated.eliminated_round !== undefined
                      ? updated.eliminated_round
                      : p.eliminatedRound,
                }
              : p
          )
        );
      }
    });

    const votesChannel = gameService.subscribeToTeamVotes(sessionId, (payload) => {
      const row = payload.new;
      if (!row) return;
      const activeRound = tournamentStateRef.current?.currentRound || 1;
      if (row.round_number !== activeRound || row.question_index !== currentQuestionIndexRef.current) {
        return;
      }
      const mapped: TeamVote = {
        id: row.id,
        sessionId: row.session_id,
        roundNumber: row.round_number,
        questionIndex: row.question_index,
        teamId: row.team_id,
        playerId: row.player_id,
        selectedOption: row.selected_option,
        timeLeft: row.time_left,
      };
      setCurrentVotes((prev) => {
        const exists = prev.some((v) => v.playerId === mapped.playerId);
        if (exists) {
          return prev.map((v) => (v.playerId === mapped.playerId ? mapped : v));
        }
        return [...prev, mapped];
      });
    });

    return () => {
      channel.unsubscribe();
      playerChannel.unsubscribe();
      votesChannel.unsubscribe();
    };
  }, [sessionId, playSound, applySessionPayload]);

  // Reset per-question UI state & load current votes when question changes
  useEffect(() => {
    if (status === 'playing' && questions[currentQuestionIndex]) {
      setSelectedAnswer(null);
      setIsCorrect(null);
      setPointsEarned(0);
      setCurrentVotes([]);
      setTimeLeft(settings.timeLimit || questions[currentQuestionIndex].timeLimit);

      if (sessionId && settings.playFormat === 'teams') {
        const roundNumber = tournamentState?.currentRound || 1;
        gameService
          .getTeamVotes(sessionId, roundNumber, currentQuestionIndex)
          .then(setCurrentVotes)
          .catch(() => {});
      }
    }
  }, [currentQuestionIndex, status, questions, settings.timeLimit, settings.playFormat, sessionId, tournamentState?.currentRound]);

  const createGame = async (name: string, customSettings?: Partial<GameSettings>) => {
    playSound('join');
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const id = `player-${Math.random().toString(36).substring(2, 6)}`;
    const finalName = name.trim() || getRandomName();

    const mergedSettings: GameSettings = {
      ...DEFAULT_GAME_SETTINGS,
      ...(customSettings || {}),
    };

    const initialTeams =
      mergedSettings.playFormat === 'teams' ? createInitialTeams(mergedSettings.teamCount) : [];

    try {
      const filteredQuestions = await quizService.getQuestions(
        mergedSettings.categories,
        [],
        mergedSettings.questionCount,
        mergedSettings.difficulty,
        mergedSettings.timeLimit
      );
      if (filteredQuestions.length === 0) throw new Error('No questions found');

      const qIds = filteredQuestions.map((q) => q.id);
      playedQuestionIdsRef.current = [...qIds];
      currentQuestionIdsRef.current = [...qIds];

      const session = await gameService.createSession(code, id, qIds, mergedSettings, initialTeams);
      const host: Player = {
        id,
        name: `${finalName} (Host)`,
        score: 0,
        roundScore: 0,
        lastAnswerCorrect: null,
        isHost: true,
        teamId: initialTeams[0]?.id || null,
        eliminated: false,
        eliminatedRound: null,
      };

      await gameService.joinSession(session.id, host);

      sessionStorage.setItem('kapoww_player_id', id);
      sessionStorage.setItem('kapoww_player_name', host.name);

      setSessionId(session.id);
      setGameCode(code);
      setSettings(mergedSettings);
      setTeams(initialTeams);
      setTournamentState(null);
      setQuestions(filteredQuestions);
      setPlayers([host]);
      setStatus('lobby');
      return code;
    } catch (err) {
      console.error('Critical error during game creation:', err);
      throw err;
    }
  };

  const joinGame = async (code: string, name: string) => {
    try {
      const session = await gameService.getSessionByCode(code);
      if (!session) {
        return { success: false, error: 'Room not found!' };
      }

      const existingPlayers = await gameService.getPlayers(session.id);
      const storedPlayerId = sessionStorage.getItem('kapoww_player_id');
      const existingPlayer = existingPlayers.find((p) => p.id === storedPlayerId);

      if (existingPlayer) {
        setSessionId(session.id);
        await applySessionPayload(session);
        playSound('join');
        return { success: true, name: existingPlayer.name };
      }

      if (session.status !== 'lobby') {
        return { success: false, error: 'Game already started!' };
      }

      const existingNames = existingPlayers.map((p) => p.name);
      const finalName = getAvailableName(name.trim() || getRandomName(), existingNames);
      const id = storedPlayerId || `player-${Math.random().toString(36).substring(2, 6)}`;

      const sessionSettings: GameSettings = {
        ...DEFAULT_GAME_SETTINGS,
        ...(session.settings || {}),
      };
      const sessionTeams: Team[] = Array.isArray(session.teams) ? session.teams : [];

      // Auto-assign to the least-populated team if team mode is active (player can switch in lobby)
      let defaultTeamId: string | null = null;
      if (sessionSettings.playFormat === 'teams' && sessionTeams.length > 0) {
        const counts = new Map<string, number>();
        sessionTeams.forEach((t) => counts.set(t.id, 0));
        existingPlayers.forEach((p) => {
          if (p.teamId && counts.has(p.teamId)) {
            counts.set(p.teamId, (counts.get(p.teamId) || 0) + 1);
          }
        });
        defaultTeamId = [...counts.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] || sessionTeams[0].id;
      }

      const joiner: Player = {
        id,
        name: finalName,
        score: 0,
        roundScore: 0,
        lastAnswerCorrect: null,
        isHost: false,
        teamId: defaultTeamId,
        eliminated: false,
        eliminatedRound: null,
      };
      await gameService.joinSession(session.id, joiner);

      sessionStorage.setItem('kapoww_player_id', id);
      sessionStorage.setItem('kapoww_player_name', finalName);

      setSessionId(session.id);
      await applySessionPayload(session);
      playSound('join');
      return { success: true, name: finalName };
    } catch (err) {
      console.error('Critical error during join flow:', err);
      return { success: false, error: 'Connection error!' };
    }
  };

  const updateSettings = async (nextPartial: Partial<GameSettings>) => {
    if (!sessionId || !currentPlayer?.isHost) return;
    const merged: GameSettings = {
      ...settingsRef.current,
      ...nextPartial,
    };

    const nextTeams =
      merged.playFormat === 'teams'
        ? teamsRef.current.length === merged.teamCount
          ? teamsRef.current
          : createInitialTeams(merged.teamCount)
        : [];

    // Re-fetch questions if categories, count, difficulty, or timeLimit changed
    const needNewQuestions =
      nextPartial.categories !== undefined ||
      nextPartial.questionCount !== undefined ||
      nextPartial.difficulty !== undefined ||
      nextPartial.timeLimit !== undefined;

    let qIds = currentQuestionIdsRef.current;
    if (needNewQuestions) {
      const fresh = await quizService.getQuestions(
        merged.categories,
        [],
        merged.questionCount,
        merged.difficulty,
        merged.timeLimit
      );
      qIds = fresh.map((q) => q.id);
      playedQuestionIdsRef.current = [...qIds];
      currentQuestionIdsRef.current = [...qIds];
      setQuestions(fresh);
    }

    setSettings(merged);
    setTeams(nextTeams);

    await gameService.updateGameState(sessionId, {
      settings: merged,
      teams: nextTeams,
      question_ids: qIds,
    });

    // Ensure players have valid team assignments when toggling teams or changing teamCount
    if (merged.playFormat === 'teams' && nextTeams.length > 0) {
      const validIds = new Set(nextTeams.map((t) => t.id));
      await Promise.all(
        playersRef.current.map((p, idx) => {
          if (!p.teamId || !validIds.has(p.teamId)) {
            const assigned = nextTeams[idx % nextTeams.length].id;
            return gameService.updatePlayerScore(sessionId, p.id, { team_id: assigned });
          }
          return Promise.resolve();
        })
      );
    }
  };

  const claimHost = async (claimCode: string) => {
    if (!sessionId || !currentPlayerId) {
      return { success: false, error: 'Join the room first.' };
    }
    const result = await gameService.claimHost(sessionId, currentPlayerId, claimCode);
    if (result.success) {
      playSound('join');
      setHostId(currentPlayerId);
      setPlayers((prev) =>
        prev.map((p) => (p.id === currentPlayerId ? { ...p, isHost: true } : p))
      );
    }
    return result;
  };

  const selectTeam = async (teamId: string) => {
    if (!sessionId || !currentPlayerId) return;
    playSound('click');
    setPlayers((prev) =>
      prev.map((p) => (p.id === currentPlayerId ? { ...p, teamId } : p))
    );
    await gameService.updatePlayerScore(sessionId, currentPlayerId, { team_id: teamId });
  };

  const startGame = async () => {
    if (!sessionId || !currentPlayer?.isHost) return;
    playSound('start');

    const activeSettings = settingsRef.current;
    let activeTeams = teamsRef.current;

    // Auto-assign any unassigned players in team mode
    if (activeSettings.playFormat === 'teams' && activeTeams.length > 0) {
      const counts = new Map<string, number>();
      activeTeams.forEach((t) => counts.set(t.id, 0));
      playersRef.current.forEach((p) => {
        if (p.teamId && counts.has(p.teamId)) {
          counts.set(p.teamId, (counts.get(p.teamId) || 0) + 1);
        }
      });

      const updates: Promise<void>[] = [];
      for (const p of playersRef.current) {
        if (!p.teamId || !counts.has(p.teamId)) {
          const targetTeamId =
            [...counts.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] || activeTeams[0].id;
          counts.set(targetTeamId, (counts.get(targetTeamId) || 0) + 1);
          updates.push(gameService.updatePlayerScore(sessionId, p.id, { team_id: targetTeamId }));
        }
      }
      if (updates.length > 0) await Promise.all(updates);

      // Reset team scores for fresh start
      activeTeams = activeTeams.map((t) => ({
        ...t,
        score: 0,
        roundScore: 0,
        eliminated: false,
        eliminatedRound: null,
      }));
    }

    // Build initial TournamentState if tournament mode is active
    let initialTournament: TournamentState | null = null;
    if (activeSettings.mode === 'tournament') {
      const competitorIds =
        activeSettings.playFormat === 'teams'
          ? activeTeams.map((t) => t.id)
          : playersRef.current.map((p) => p.id);

      const plan = getTournamentRoundPlan(competitorIds.length);
      const firstRound = createBracketRound(plan[0], competitorIds);

      initialTournament = {
        currentRound: 1,
        totalRounds: plan.length,
        roundName: plan[0].name,
        plan,
        rounds: [firstRound],
        eliminatedIdsThisRound: [],
        advancedIdsThisRound: [],
        lastQuestionOutcomes: {},
      };
    }

    await gameService.updateGameState(sessionId, {
      status: 'playing',
      current_question_index: 0,
      teams: activeTeams,
      tournament_state: initialTournament,
    });
  };

  const submitAnswer = async (index: number, currentTimeLeft: number) => {
    if (isEliminated || selectedAnswer !== null || !questions[currentQuestionIndex]) return;

    const question = questions[currentQuestionIndex];
    setSelectedAnswer(index);

    // Team mode: record vote in team_votes (index === -1 means "I don't know")
    if (settingsRef.current.playFormat === 'teams') {
      if (!sessionId || !currentPlayerId || !currentPlayer?.teamId) return;
      const roundNumber = tournamentStateRef.current?.currentRound || 1;
      const vote: TeamVote = {
        sessionId,
        roundNumber,
        questionIndex: currentQuestionIndex,
        teamId: currentPlayer.teamId,
        playerId: currentPlayerId,
        selectedOption: index,
        timeLeft: currentTimeLeft,
      };
      // Optimistically add vote locally
      setCurrentVotes((prev) => {
        const filtered = prev.filter((v) => v.playerId !== currentPlayerId);
        return [...filtered, vote];
      });
      await gameService.submitTeamVote(vote);
      return;
    }

    // Solo mode
    const correct = index === question.correctAnswerIndex;
    setIsCorrect(correct);

    if (correct) {
      const timeBonus = Math.floor(
        (Math.max(0, currentTimeLeft) / Math.max(1, question.timeLimit)) * 500
      );
      const totalPointsAdded = question.points + timeBonus;
      setPointsEarned(totalPointsAdded);

      if (sessionId && currentPlayerId) {
        await gameService.updatePlayerScore(sessionId, currentPlayerId, {
          score: (currentPlayer?.score || 0) + totalPointsAdded,
          round_score: (currentPlayer?.roundScore || 0) + totalPointsAdded,
          last_answer_correct: true,
        });
      }
    } else if (sessionId && currentPlayerId) {
      await gameService.updatePlayerScore(sessionId, currentPlayerId, {
        last_answer_correct: false,
      });
    }
  };

  /**
   * Host-only: resolves all teams' majority votes for the current question
   * and writes updated team scores + vote breakdown to game_sessions.
   */
  const resolveCurrentTeamQuestion = useCallback(async () => {
    if (!sessionId || !currentPlayer?.isHost) return;
    if (settingsRef.current.playFormat !== 'teams') return;

    const question = questions[currentQuestionIndex];
    if (!question) return;

    const roundNumber = tournamentStateRef.current?.currentRound || 1;
    const resolutionKey = `${roundNumber}-${currentQuestionIndex}`;
    if (tournamentStateRef.current?.lastResolvedQuestionKey === resolutionKey) {
      return;
    }

    const votes = await gameService.getTeamVotes(sessionId, roundNumber, currentQuestionIndex);
    const outcomes: Record<string, TeamQuestionOutcome> = {};

    const updatedTeams = teamsRef.current.map((team) => {
      if (team.eliminated) return team;
      const members = playersRef.current.filter((p) => p.teamId === team.id);
      const teamVotes = votes.filter((v) => v.teamId === team.id);
      const outcome = resolveTeamVote(
        team.id,
        teamVotes,
        members.length,
        question.correctAnswerIndex,
        question.points,
        settingsRef.current.timeLimit || question.timeLimit
      );
      outcomes[team.id] = outcome;
      return {
        ...team,
        score: team.score + outcome.pointsAwarded,
        roundScore: team.roundScore + outcome.pointsAwarded,
      };
    });

    const nextTournamentState: TournamentState = tournamentStateRef.current
      ? {
          ...tournamentStateRef.current,
          lastQuestionOutcomes: outcomes,
          lastResolvedQuestionKey: resolutionKey,
        }
      : {
          currentRound: 1,
          totalRounds: 1,
          roundName: 'Quiz',
          plan: [],
          eliminatedIdsThisRound: [],
          advancedIdsThisRound: [],
          lastQuestionOutcomes: outcomes,
          lastResolvedQuestionKey: resolutionKey,
        };

    await gameService.updateGameState(sessionId, {
      teams: updatedTeams,
      tournament_state: nextTournamentState,
    });
  }, [sessionId, currentPlayer?.isHost, questions, currentQuestionIndex]);

  const nextQuestion = useCallback(async () => {
    if (!sessionId) return;
    if (currentQuestionIndex < questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      await gameService.updateGameState(sessionId, { current_question_index: nextIndex });
      return;
    }

    // End of question set!
    const activeSettings = settingsRef.current;
    const tState = tournamentStateRef.current;

    if (activeSettings.mode === 'tournament' && tState) {
      const currentStep = tState.plan[tState.currentRound - 1];
      const nextStep = tState.plan[tState.currentRound];
      const isFinalRound =
        tState.currentRound >= tState.totalRounds || (currentStep && currentStep.advanceCount <= 1);

      const existingRounds = Array.isArray(tState.rounds) ? [...tState.rounds] : [];

      if (activeSettings.playFormat === 'teams') {
        const activeTeams = teamsRef.current.filter((t) => !t.eliminated);
        const currentRoundObj =
          existingRounds[tState.currentRound - 1] ||
          createBracketRound(currentStep, activeTeams.map((t) => t.id));

        const { resolvedRound, advancedIds, eliminatedIds } = resolveBracketRound(
          currentRoundObj,
          activeTeams
        );

        existingRounds[tState.currentRound - 1] = resolvedRound;
        if (!isFinalRound && nextStep) {
          existingRounds[tState.currentRound] = createBracketRound(nextStep, advancedIds);
        }

        const updatedTeams = teamsRef.current.map((t) =>
          eliminatedIds.includes(t.id)
            ? { ...t, eliminated: true, eliminatedRound: tState.currentRound }
            : t
        );

        const nextTState: TournamentState = {
          ...tState,
          rounds: existingRounds,
          advancedIdsThisRound: advancedIds,
          eliminatedIdsThisRound: eliminatedIds,
        };

        await gameService.updateGameState(sessionId, {
          status: isFinalRound ? 'results' : 'round_results',
          teams: updatedTeams,
          tournament_state: nextTState,
        });

        if (isFinalRound && updatedTeams.length > 0) {
          const winner =
            updatedTeams.find((t) => advancedIds.includes(t.id)) ||
            [...updatedTeams].sort((a, b) => b.score - a.score)[0];
          if (winner) await quizService.pushLeaderboardScore(winner.name, winner.score);
        }
      } else {
        // Solo tournament head-to-head / group elimination
        const activePlayers = playersRef.current.filter((p) => !p.eliminated);
        const currentRoundObj =
          existingRounds[tState.currentRound - 1] ||
          createBracketRound(currentStep, activePlayers.map((p) => p.id));

        const { resolvedRound, advancedIds, eliminatedIds } = resolveBracketRound(
          currentRoundObj,
          activePlayers
        );

        existingRounds[tState.currentRound - 1] = resolvedRound;
        if (!isFinalRound && nextStep) {
          existingRounds[tState.currentRound] = createBracketRound(nextStep, advancedIds);
        }

        await Promise.all(
          eliminatedIds.map((pid) =>
            gameService.updatePlayerScore(sessionId, pid, {
              eliminated: true,
              eliminated_round: tState.currentRound,
            })
          )
        );

        const nextTState: TournamentState = {
          ...tState,
          rounds: existingRounds,
          advancedIdsThisRound: advancedIds,
          eliminatedIdsThisRound: eliminatedIds,
        };

        await gameService.updateGameState(sessionId, {
          status: isFinalRound ? 'results' : 'round_results',
          tournament_state: nextTState,
        });

        if (isFinalRound && currentPlayer) {
          await quizService.pushLeaderboardScore(currentPlayer.name, currentPlayer.score);
        }
      }
      return;
    }

    // Standard Quiz mode finish
    await gameService.updateGameState(sessionId, { status: 'results' });
    if (activeSettings.playFormat === 'teams') {
      const winner = [...teamsRef.current].sort((a, b) => b.score - a.score)[0];
      if (winner) await quizService.pushLeaderboardScore(winner.name, winner.score);
    } else if (currentPlayer) {
      await quizService.pushLeaderboardScore(currentPlayer.name, currentPlayer.score);
    }
  }, [currentQuestionIndex, questions.length, sessionId, currentPlayer]);

  const startNextRound = async () => {
    if (!sessionId || !currentPlayer?.isHost || !tournamentStateRef.current) return;
    playSound('start');

    const tState = tournamentStateRef.current;
    const nextRoundNum = tState.currentRound + 1;
    const nextStep = tState.plan[nextRoundNum - 1];
    const activeSettings = settingsRef.current;

    // Check if this specific round has custom pre-configured question IDs (e.g., Semifinals / Grand Final)
    const customRoundIds =
      (nextStep?.name && activeSettings.roundQuestionIds?.[nextStep.name]) ||
      activeSettings.roundQuestionIds?.[String(nextRoundNum)] ||
      null;

    const newQuestions =
      customRoundIds && customRoundIds.length > 0
        ? await quizService.getQuestionsByIds(customRoundIds, activeSettings.timeLimit)
        : await quizService.getQuestions(
            activeSettings.categories,
            playedQuestionIdsRef.current,
            activeSettings.questionCount,
            activeSettings.difficulty,
            activeSettings.timeLimit
          );
    const qIds = newQuestions.map((q) => q.id);
    playedQuestionIdsRef.current = [...playedQuestionIdsRef.current, ...qIds];
    currentQuestionIdsRef.current = [...qIds];
    setQuestions(newQuestions);

    // Reset roundScore for the new round (total score stays as cumulative tiebreaker)
    const resetTeams = teamsRef.current.map((t) => ({ ...t, roundScore: 0 }));
    await Promise.all(
      playersRef.current.map((p) =>
        gameService.updatePlayerScore(sessionId, p.id, {
          round_score: 0,
          last_answer_correct: null,
        })
      )
    );

    const existingRounds = Array.isArray(tState.rounds) ? [...tState.rounds] : [];
    if (nextStep && !existingRounds[nextRoundNum - 1]) {
      const survivorIds =
        tState.advancedIdsThisRound.length > 0
          ? tState.advancedIdsThisRound
          : activeSettings.playFormat === 'teams'
          ? teamsRef.current.filter((t) => !t.eliminated).map((t) => t.id)
          : playersRef.current.filter((p) => !p.eliminated).map((p) => p.id);
      existingRounds[nextRoundNum - 1] = createBracketRound(nextStep, survivorIds);
    }

    const nextTState: TournamentState = {
      ...tState,
      currentRound: nextRoundNum,
      roundName: nextStep?.name || `Round ${nextRoundNum}`,
      rounds: existingRounds,
      eliminatedIdsThisRound: [],
      advancedIdsThisRound: [],
      lastQuestionOutcomes: {},
      lastResolvedQuestionKey: undefined,
    };

    await gameService.updateGameState(sessionId, {
      status: 'playing',
      current_question_index: 0,
      question_ids: qIds,
      teams: resetTeams,
      tournament_state: nextTState,
    });
  };

  const resetGame = () => {
    setSessionId(null);
    setGameCode('');
    setStatus('home');
    setPlayers([]);
    setQuestions([]);
    setTeams([]);
    setTournamentState(null);
    setCurrentVotes([]);
    setHostId(null);
    setHasClaimCode(false);
  };

  const playRematch = async () => {
    if (!sessionId || !currentPlayer?.isHost) return;
    playSound('join');

    try {
      const activeSettings = settingsRef.current;
      const newQuestions = await quizService.getQuestions(
        activeSettings.categories,
        playedQuestionIdsRef.current,
        activeSettings.questionCount,
        activeSettings.difficulty,
        activeSettings.timeLimit
      );
      const qIds = newQuestions.map((q) => q.id);
      playedQuestionIdsRef.current = [...playedQuestionIdsRef.current, ...qIds];
      currentQuestionIdsRef.current = [...qIds];

      const resetTeams =
        activeSettings.playFormat === 'teams'
          ? teamsRef.current.map((t) => ({
              ...t,
              score: 0,
              roundScore: 0,
              eliminated: false,
              eliminatedRound: null,
            }))
          : [];

      await gameService.clearSessionVotes(sessionId);

      await gameService.updateGameState(sessionId, {
        status: 'lobby',
        current_question_index: 0,
        question_ids: qIds,
        teams: resetTeams,
        tournament_state: null,
      });

      await Promise.all(
        playersRef.current.map((p) =>
          gameService.updatePlayerScore(sessionId, p.id, {
            score: 0,
            round_score: 0,
            last_answer_correct: null,
            eliminated: false,
            eliminated_round: null,
          })
        )
      );
    } catch (err) {
      console.error('Error setting up rematch:', err);
    }
  };

  const syncWithRoom = async (code: string) => {
    if (sessionId || !code) return;
    try {
      const session = await gameService.getSessionByCode(code);
      if (session) {
        setSessionId(session.id);
        await applySessionPayload(session);
      }
    } catch (err) {
      console.error('Sync error:', err);
    }
  };

  return (
    <GameContext.Provider
      value={{
        sessionId,
        gameCode,
        players,
        questions,
        currentQuestionIndex,
        status,
        currentPlayer,
        settings,
        teams,
        tournamentState,
        currentVotes,
        isEliminated,
        canClaimHost,
        createGame,
        joinGame,
        claimHost,
        updateSettings,
        selectTeam,
        startGame,
        submitAnswer,
        resolveCurrentTeamQuestion,
        nextQuestion,
        startNextRound,
        resetGame,
        playRematch,
        syncWithRoom,
        selectedAnswer,
        isCorrect,
        pointsEarned,
        timeLeft,
        setTimeLeft,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
