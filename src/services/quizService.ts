import { supabase } from '../lib/supabase';
import { DifficultyFilter, Question } from '../types';
import { MOCK_QUIZ_QUESTIONS } from '../constants';

export const quizService = {
  /**
   * Fetch a set of questions from the 'quizzes' table honoring categories,
   * difficulty, question count, and custom time limit.
   */
  async getQuestions(
    categories: string[] = ['All'],
    excludeIds: string[] = [],
    count: number = 10,
    difficulty: DifficultyFilter = 'all',
    timeLimitOverride?: number
  ): Promise<Question[]> {
    const targetCount = Math.max(1, count);
    let query = supabase.from('quizzes').select('*');

    if (!categories.includes('All') && categories.length > 0) {
      query = query.in('category', categories);
    }

    if (difficulty && difficulty !== 'all') {
      query = query.eq('difficulty', difficulty);
    }

    const { data, error } = await query.limit(2000);

    if (error) {
      console.error('Error fetching quizzes:', error.message);
      // Graceful fallback to mock questions if Supabase isn't configured locally
      return MOCK_QUIZ_QUESTIONS.slice(0, targetCount).map((q) => ({
        ...q,
        category: q.category || 'General',
        difficulty: q.difficulty || 'medium',
        timeLimit: timeLimitOverride || q.timeLimit,
      }));
    }

    let filteredData = (data || []).filter((q) => !excludeIds.includes(q.id));

    // Fallback/Padding: If we don't have enough questions for the specific filters, pad from broader pool
    if (filteredData.length < targetCount) {
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('quizzes')
        .select('*')
        .limit(2000);

      if (!fallbackError && fallbackData) {
        const existingIds = new Set(filteredData.map((q) => q.id));
        const needed = targetCount - filteredData.length;

        const extraQuestions = fallbackData
          .filter((q) => !existingIds.has(q.id) && !excludeIds.includes(q.id))
          .sort(() => Math.random() - 0.5)
          .slice(0, needed);

        extraQuestions.forEach((q) => existingIds.add(q.id));

        if (extraQuestions.length < needed) {
          const stillNeeded = needed - extraQuestions.length;
          const repeatQuestions = fallbackData
            .filter((q) => !existingIds.has(q.id))
            .sort(() => Math.random() - 0.5)
            .slice(0, stillNeeded);
          extraQuestions.push(...repeatQuestions);
        }

        filteredData = [...filteredData, ...extraQuestions];
      }
    }

    return filteredData
      .sort(() => Math.random() - 0.5)
      .slice(0, targetCount)
      .map((item) => ({
        id: item.id,
        text: item.text,
        options: item.options,
        correctAnswerIndex: item.correct_answer_index,
        points: item.points || 1000,
        timeLimit: timeLimitOverride || item.time_limit || 20,
        category: item.category || 'General',
        difficulty: item.difficulty || 'medium',
      }));
  },

  /**
   * Fetch a specific set of questions by their IDs.
   */
  async getQuestionsByIds(ids: string[], timeLimitOverride?: number): Promise<Question[]> {
    if (!ids || ids.length === 0) return [];

    const { data, error } = await supabase.from('quizzes').select('*').in('id', ids);

    if (error) {
      console.error('Error fetching questions by IDs:', error.message);
      return [];
    }

    return ids
      .map((id) => {
        const q = data.find((item) => item.id === id);
        if (!q) return null;
        return {
          id: q.id,
          text: q.text,
          options: q.options,
          correctAnswerIndex: q.correct_answer_index,
          points: q.points || 1000,
          timeLimit: timeLimitOverride || q.time_limit || 20,
          category: q.category || 'General',
          difficulty: q.difficulty || 'medium',
        };
      })
      .filter((q): q is Question => q !== null);
  },

  /**
   * Push a final score to the 'leaderboard' table.
   */
  async pushLeaderboardScore(teamName: string, score: number) {
    const { error } = await supabase
      .from('leaderboard')
      .insert([{ team_name: teamName, score }]);

    if (error) {
      console.error('Error pushing to leaderboard:', error.message);
    }
  },
};
