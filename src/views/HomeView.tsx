import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  DiceFive,
  Info,
  Lightning,
  Trophy,
  User,
  UsersThree,
  SlidersHorizontal,
  ArrowRight,
} from '@phosphor-icons/react';
import Card from '../components/Card';
import Button from '../components/Button';
import GameSettingsModal from '../components/GameSettingsModal';
import { useGame } from '../contexts/GameContext';
import { getRandomName } from '../utils/nameGenerator';
import { DEFAULT_GAME_SETTINGS } from '../utils/gameLogic';
import { GameSettings } from '../types';

const HomeView: React.FC = () => {
  const navigate = useNavigate();
  const { createGame, joinGame } = useGame();

  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [hostSettings, setHostSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);
  const [showHostSetup, setShowHostSetup] = useState(false);

  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const handleCreate = async (settingsToUse: GameSettings = hostSettings) => {
    if (isCreating) return;
    setIsCreating(true);
    const finalName = playerName.trim() || getRandomName();
    try {
      const code = await createGame(finalName, settingsToUse);
      setShowHostSetup(false);
      navigate(`/lobby/${code}`);
    } catch {
      alert('Could not create the room. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async () => {
    if (!joinCode.trim() || isJoining) return;
    setIsJoining(true);
    setJoinError(null);
    try {
      const result = await joinGame(joinCode.trim().toUpperCase(), playerName);
      if (!result.success) {
        setJoinError(result.error || 'Failed to join room.');
        return;
      }
      navigate(`/lobby/${joinCode.trim().toUpperCase()}`);
    } catch (err: any) {
      setJoinError(err?.message || 'Connection error.');
    } finally {
      setIsJoining(false);
    }
  };

  const categorySummary = hostSettings.categories.includes('All')
    ? 'Random Mix'
    : hostSettings.categories.length === 1
    ? hostSettings.categories[0]
    : `${hostSettings.categories.length} Categories`;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-8 flex flex-col items-center justify-center flex-1">
      {/* Compact Hero */}
      <motion.div
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-center mb-6 sm:mb-8"
      >
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-heading tracking-tight text-white leading-none drop-shadow-[0_6px_0_rgba(0,0,0,0.3)]">
          Kapoww!
        </h1>
        <p className="text-sm sm:text-lg text-white/90 font-sans font-semibold mt-2">
          Live multiplayer trivia &amp; elimination tournaments
        </p>
      </motion.div>

      {/* Player Identity Bar */}
      <div className="w-full max-w-xl mb-5 sm:mb-6">
        <Card variant="purple" innerClassName="p-3.5 sm:p-4">
          <label
            htmlFor="player-name-input"
            className="block font-heading text-[11px] text-white/85 tracking-wider mb-2"
          >
            Your Name
          </label>
          <div className="flex items-center gap-2">
            <input
              id="player-name-input"
              name="playerName"
              type="text"
              maxLength={24}
              placeholder="Nickname (optional)"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="flex-1 min-w-0 bg-black/35 border-[3px] border-white/30 rounded-xl px-3 py-2.5 sm:px-4 font-sans font-bold text-sm sm:text-base text-white focus:outline-none focus:border-white transition-colors placeholder:text-white/45"
            />
            <Button
              onClick={() => setPlayerName(getRandomName())}
              variant="pink"
              size="xs"
              aria-label="Randomize name"
              className="w-11 h-11 p-0 shrink-0 rounded-xl"
            >
              <DiceFive size={22} weight="fill" />
            </Button>
          </div>
        </Card>
      </div>

      {/* Main Two-Card Grid: Join & Host */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 w-full">
        {/* Join Room Card */}
        <Card variant="blue" className="flex flex-col" innerClassName="flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-heading text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.25)] mb-1">
              Join Room
            </h2>
            <p className="text-xs sm:text-sm font-sans font-semibold text-white/90">
              Got a room code from a friend? Jump right in.
            </p>
          </div>

          <div className="space-y-3">
            <input
              id="room-code-input"
              name="roomCode"
              type="text"
              maxLength={8}
              placeholder="ROOM CODE"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
              className="w-full bg-black/25 border-[3px] border-white/40 rounded-xl px-3 py-3 text-center font-heading text-xl sm:text-2xl tracking-[0.15em] text-white focus:outline-none focus:border-white focus:bg-black/35 transition-all placeholder:text-white/45"
            />

            <AnimatePresence>
              {joinError && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div className="bg-red-950/70 border-2 border-red-300 text-white px-3 py-2 rounded-xl font-sans font-bold text-xs flex items-center justify-center gap-1.5">
                    <Info size={16} weight="fill" className="shrink-0 text-red-300" />
                    <span>{joinError}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              onClick={handleJoin}
              variant="primary"
              fullWidth
              size="md"
              disabled={joinCode.trim().length < 3 || isJoining}
            >
              {isJoining ? 'Joining...' : 'Jump In'}
              {!isJoining && <ArrowRight size={18} weight="bold" />}
            </Button>
          </div>
        </Card>

        {/* Host Room Card (High-contrast ink on bright yellow!) */}
        <Card variant="yellow" className="flex flex-col" innerClassName="flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-heading text-[#2E1065] mb-1">
              Host Room
            </h2>
            <p className="text-xs sm:text-sm font-sans font-semibold text-[#2E1065]/80">
              Pick a mode, set your rules, and invite players.
            </p>
          </div>

          <div className="space-y-3">
            {/* Quick Mode Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setHostSettings((p) => ({ ...p, mode: 'quiz' }))}
                className={`py-2 px-2.5 rounded-xl border-[3px] font-heading text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  hostSettings.mode === 'quiz'
                    ? 'bg-[#2E1065] border-white text-white shadow-[0_3px_0_0_rgba(0,0,0,0.3)]'
                    : 'bg-white/75 border-[#2E1065]/20 text-[#2E1065] hover:bg-white'
                }`}
              >
                <Lightning size={15} weight="fill" />
                Quiz
              </button>
              <button
                type="button"
                onClick={() => setHostSettings((p) => ({ ...p, mode: 'tournament' }))}
                className={`py-2 px-2.5 rounded-xl border-[3px] font-heading text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  hostSettings.mode === 'tournament'
                    ? 'bg-[#2E1065] border-white text-white shadow-[0_3px_0_0_rgba(0,0,0,0.3)]'
                    : 'bg-white/75 border-[#2E1065]/20 text-[#2E1065] hover:bg-white'
                }`}
              >
                <Trophy size={15} weight="fill" />
                Tournament
              </button>
            </div>

            {/* Quick Format Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setHostSettings((p) => ({ ...p, playFormat: 'solo' }))}
                className={`py-2 px-2.5 rounded-xl border-[3px] font-heading text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  hostSettings.playFormat === 'solo'
                    ? 'bg-kapoww-blue-dark border-white text-white shadow-[0_3px_0_0_rgba(0,0,0,0.25)]'
                    : 'bg-white/75 border-[#2E1065]/20 text-[#2E1065] hover:bg-white'
                }`}
              >
                <User size={15} weight="fill" />
                Solo
              </button>
              <button
                type="button"
                onClick={() => setHostSettings((p) => ({ ...p, playFormat: 'teams' }))}
                className={`py-2 px-2.5 rounded-xl border-[3px] font-heading text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  hostSettings.playFormat === 'teams'
                    ? 'bg-kapoww-blue-dark border-white text-white shadow-[0_3px_0_0_rgba(0,0,0,0.25)]'
                    : 'bg-white/75 border-[#2E1065]/20 text-[#2E1065] hover:bg-white'
                }`}
              >
                <UsersThree size={15} weight="fill" />
                Teams
              </button>
            </div>

            {/* Current Settings Pill + Customize */}
            <button
              type="button"
              onClick={() => setShowHostSetup(true)}
              className="w-full px-3 py-2 rounded-xl bg-white/85 hover:bg-white border-2 border-[#2E1065]/20 text-[#2E1065] flex items-center justify-between gap-2 text-xs font-sans font-bold transition-colors cursor-pointer"
            >
              <span className="truncate">
                {categorySummary} &bull; {hostSettings.questionCount}Q &bull; {hostSettings.timeLimit}s
              </span>
              <span className="flex items-center gap-1 font-heading text-[11px] shrink-0 text-[#5B1F91]">
                <SlidersHorizontal size={14} weight="bold" />
                Edit
              </span>
            </button>

            <Button
              onClick={() => handleCreate(hostSettings)}
              variant="success"
              fullWidth
              size="md"
              disabled={isCreating}
            >
              {isCreating ? 'Creating...' : 'Create Room'}
            </Button>
          </div>
        </Card>
      </div>

      {/* Host Setup Modal */}
      <GameSettingsModal
        isOpen={showHostSetup}
        initialSettings={hostSettings}
        title="Configure Game"
        submitLabel="Create Room"
        isSubmitting={isCreating}
        onClose={() => setShowHostSetup(false)}
        onSubmit={(next) => {
          setHostSettings(next);
          handleCreate(next);
        }}
      />
    </div>
  );
};

export default HomeView;
