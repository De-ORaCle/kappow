-- Supabase Database Schema for Kapoww Quiz Platform
-- Safe to run on both fresh databases and existing installations.

-- 1. Quizzes Table (Questions)
CREATE TABLE IF NOT EXISTS quizzes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  text TEXT NOT NULL,
  options JSONB NOT NULL, -- Array of strings: ["Option A", "Option B", ...]
  correct_answer_index INTEGER NOT NULL,
  points INTEGER DEFAULT 1000,
  time_limit INTEGER DEFAULT 20,
  category TEXT DEFAULT 'General',
  difficulty TEXT DEFAULT 'medium',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Game Sessions Table (Real-time Sync)
CREATE TABLE IF NOT EXISTS game_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT UNIQUE NOT NULL, -- e.g. "KAPOWW"
  host_id TEXT NOT NULL,
  current_question_index INTEGER DEFAULT 0,
  status TEXT DEFAULT 'lobby', -- 'lobby', 'playing', 'round_results', 'results'
  question_ids JSONB DEFAULT '[]'::jsonb,
  settings JSONB DEFAULT '{"mode":"quiz","playFormat":"solo","categories":["All"],"questionCount":10,"timeLimit":20,"difficulty":"all","teamCount":2}'::jsonb,
  teams JSONB DEFAULT '[]'::jsonb,
  tournament_state JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Players Table (Users in a Session)
CREATE TABLE IF NOT EXISTS players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES game_sessions(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER DEFAULT 0,
  round_score INTEGER DEFAULT 0,
  is_host BOOLEAN DEFAULT false,
  last_answer_correct BOOLEAN,
  team_id TEXT DEFAULT NULL,
  eliminated BOOLEAN DEFAULT false,
  eliminated_round INTEGER DEFAULT NULL,
  joined_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Team Votes Table (Per-question votes in Team mode)
CREATE TABLE IF NOT EXISTS team_votes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID REFERENCES game_sessions(id) ON DELETE CASCADE,
  round_number INTEGER DEFAULT 1,
  question_index INTEGER NOT NULL,
  team_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  selected_option INTEGER NOT NULL, -- 0..3 for answer option, -1 for "I don't know"
  time_left REAL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(session_id, round_number, question_index, player_id)
);

-- 5. Leaderboard Table (Persistent High Scores)
CREATE TABLE IF NOT EXISTS leaderboard (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  team_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  played_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================================
-- Idempotent Migrations for Existing Databases
-- =====================================================================
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'medium';

ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS question_ids JSONB DEFAULT '[]'::jsonb;
ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{"mode":"quiz","playFormat":"solo","categories":["All"],"questionCount":10,"timeLimit":20,"difficulty":"all","teamCount":2}'::jsonb;
ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS teams JSONB DEFAULT '[]'::jsonb;
ALTER TABLE game_sessions ADD COLUMN IF NOT EXISTS tournament_state JSONB DEFAULT NULL;

ALTER TABLE players ADD COLUMN IF NOT EXISTS round_score INTEGER DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS team_id TEXT DEFAULT NULL;
ALTER TABLE players ADD COLUMN IF NOT EXISTS eliminated BOOLEAN DEFAULT false;
ALTER TABLE players ADD COLUMN IF NOT EXISTS eliminated_round INTEGER DEFAULT NULL;

-- Enable Realtime publications (ignore errors if already added)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE game_sessions;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE players;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE team_votes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
