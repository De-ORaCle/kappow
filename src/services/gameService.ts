import { supabase } from '../lib/supabase';
import { GameSettings, Player, Team, TeamVote, TournamentState } from '../types';
import { DEFAULT_GAME_SETTINGS } from '../utils/gameLogic';

export const gameService = {
  /**
   * Create a new game session in Supabase.
   */
  async createSession(
    code: string,
    hostId: string,
    questionIds: string[] = [],
    settings: GameSettings = DEFAULT_GAME_SETTINGS,
    teams: Team[] = []
  ) {
    const { data, error } = await supabase
      .from('game_sessions')
      .insert([
        {
          code,
          host_id: hostId,
          status: 'lobby',
          current_question_index: 0,
          question_ids: questionIds,
          settings,
          teams,
          tournament_state: null,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating session:', error.message);
      throw error;
    }
    return data;
  },

  /**
   * Find a session by its unique room code.
   */
  async getSessionByCode(code: string) {
    const { data, error } = await supabase
      .from('game_sessions')
      .select('*')
      .eq('code', code.toUpperCase())
      .single();

    if (error) {
      console.error('Error finding session:', error.message);
      return null;
    }
    return data;
  },

  /**
   * Find a session by its UUID.
   */
  async getSessionById(sessionId: string) {
    const { data, error } = await supabase
      .from('game_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error) {
      console.error('Error finding session by ID:', error.message);
      return null;
    }
    return data;
  },

  /**
   * Fetch all players currently in a session.
   */
  async getPlayers(sessionId: string): Promise<Player[]> {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('session_id', sessionId);

    if (error) {
      console.error('Error fetching players:', error.message);
      return [];
    }

    return data.map((p) => ({
      id: p.external_id,
      name: p.name,
      score: p.score ?? 0,
      roundScore: p.round_score ?? 0,
      isHost: !!p.is_host,
      lastAnswerCorrect: p.last_answer_correct ?? null,
      teamId: p.team_id ?? null,
      eliminated: !!p.eliminated,
      eliminatedRound: p.eliminated_round ?? null,
    }));
  },

  /**
   * Add a player to an existing session.
   */
  async joinSession(sessionId: string, player: Player) {
    const { error } = await supabase.from('players').insert([
      {
        session_id: sessionId,
        external_id: player.id,
        name: player.name,
        is_host: player.isHost,
        score: player.score,
        round_score: player.roundScore,
        team_id: player.teamId,
        eliminated: player.eliminated,
        eliminated_round: player.eliminatedRound,
      },
    ]);

    if (error) {
      console.error('Error joining session:', error.message);
      throw error;
    }
  },

  /**
   * Update a player's score, team, or elimination status.
   */
  async updatePlayerScore(
    sessionId: string,
    externalId: string,
    updates: {
      score?: number;
      round_score?: number;
      last_answer_correct?: boolean | null;
      team_id?: string | null;
      eliminated?: boolean;
      eliminated_round?: number | null;
    }
  ) {
    const { error } = await supabase
      .from('players')
      .update(updates)
      .eq('session_id', sessionId)
      .eq('external_id', externalId);

    if (error) {
      console.error('Error updating player:', error.message);
      throw error;
    }
  },

  /**
   * Update the game state (Host only).
   */
  async updateGameState(
    sessionId: string,
    updates: {
      current_question_index?: number;
      status?: string;
      question_ids?: string[];
      settings?: GameSettings;
      teams?: Team[];
      tournament_state?: TournamentState | null;
    }
  ) {
    const { error } = await supabase
      .from('game_sessions')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', sessionId);

    if (error) {
      console.error('Error updating game state:', error.message);
      throw error;
    }
  },

  /**
   * Upsert a team vote for the current question.
   */
  async submitTeamVote(vote: TeamVote) {
    const { error } = await supabase.from('team_votes').upsert(
      [
        {
          session_id: vote.sessionId,
          round_number: vote.roundNumber,
          question_index: vote.questionIndex,
          team_id: vote.teamId,
          player_id: vote.playerId,
          selected_option: vote.selectedOption,
          time_left: vote.timeLeft,
        },
      ],
      { onConflict: 'session_id,round_number,question_index,player_id' }
    );

    if (error) {
      console.error('Error submitting team vote:', error.message);
      throw error;
    }
  },

  /**
   * Fetch all team votes for a specific round & question.
   */
  async getTeamVotes(
    sessionId: string,
    roundNumber: number,
    questionIndex: number
  ): Promise<TeamVote[]> {
    const { data, error } = await supabase
      .from('team_votes')
      .select('*')
      .eq('session_id', sessionId)
      .eq('round_number', roundNumber)
      .eq('question_index', questionIndex);

    if (error) {
      console.error('Error fetching team votes:', error.message);
      return [];
    }

    return (data || []).map((v) => ({
      id: v.id,
      sessionId: v.session_id,
      roundNumber: v.round_number,
      questionIndex: v.question_index,
      teamId: v.team_id,
      playerId: v.player_id,
      selectedOption: v.selected_option,
      timeLeft: v.time_left,
    }));
  },

  /**
   * Clear all team votes for a session (on rematch).
   */
  async clearSessionVotes(sessionId: string) {
    const { error } = await supabase.from('team_votes').delete().eq('session_id', sessionId);
    if (error) {
      console.error('Error clearing votes:', error.message);
    }
  },

  /**
   * Atomically claim host for an unclaimed event room using a host claim code.
   */
  async claimHost(
    sessionId: string,
    playerId: string,
    claimCode: string
  ): Promise<{ success: boolean; error?: string }> {
    const { data, error } = await supabase.rpc('claim_session_host', {
      p_session_id: sessionId,
      p_player_id: playerId,
      p_claim_code: claimCode,
    });

    if (error) {
      console.error('Error claiming host:', error.message);
      return { success: false, error: 'Could not claim host. Please try again.' };
    }

    return {
      success: !!data?.success,
      error: data?.error,
    };
  },

  /**
   * Subscribe to real-time changes in a game session.
   */
  subscribeToSession(sessionId: string, onUpdate: (payload: any) => void) {
    return supabase
      .channel(`session:${sessionId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'game_sessions', filter: `id=eq.${sessionId}` },
        onUpdate
      )
      .subscribe();
  },

  /**
   * Subscribe to players joining or updating in a session.
   */
  subscribeToPlayers(sessionId: string, onUpdate: (payload: any) => void) {
    return supabase
      .channel(`players:${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `session_id=eq.${sessionId}` },
        onUpdate
      )
      .subscribe();
  },

  /**
   * Subscribe to team votes in a session.
   */
  subscribeToTeamVotes(sessionId: string, onUpdate: (payload: any) => void) {
    return supabase
      .channel(`votes:${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_votes', filter: `session_id=eq.${sessionId}` },
        onUpdate
      )
      .subscribe();
  },
};
