import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useParams } from 'react-router-dom';
import {
  Users,
  Crown,
  ShareNetwork,
  ArrowLeft,
  SlidersHorizontal,
  Trophy,
  Lightning,
  Check,
  User,
  DiceFive,
  Key,
  X,
  Info,
} from '@phosphor-icons/react';
import Card, { CardVariant } from '../components/Card';
import Button from '../components/Button';
import GameSettingsModal from '../components/GameSettingsModal';
import TournamentBracket from '../components/TournamentBracket';
import { useGame } from '../contexts/GameContext';
import { getRandomName } from '../utils/nameGenerator';
import { getTournamentRoundPlan } from '../utils/gameLogic';
import { GameSettings } from '../types';

const LobbyView: React.FC = () => {
  const { code } = useParams();
  const {
    gameCode,
    players,
    currentPlayer,
    settings,
    teams,
    canClaimHost,
    startGame,
    joinGame,
    claimHost,
    updateSettings,
    selectTeam,
    sessionId,
    syncWithRoom,
    resetGame,
  } = useGame();

  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showClaimHostModal, setShowClaimHostModal] = useState(false);
  const [hostClaimInput, setHostClaimInput] = useState('');
  const [claimHostError, setClaimHostError] = useState<string | null>(null);
  const [isClaimingHost, setIsClaimingHost] = useState(false);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [playerName, setPlayerName] = useState(sessionStorage.getItem('kapoww_player_name') || '');
  const [isJoining, setIsJoining] = useState(false);
  const [copied, setCopied] = useState(false);

  const getDisplayName = (player: (typeof players)[0]) => {
    if (player.id === currentPlayer?.id && !player.isHost) {
      return `${player.name} (You)`;
    }
    return player.name;
  };

  useEffect(() => {
    if (code && !sessionId) {
      syncWithRoom(code);
    }
  }, [code, sessionId, syncWithRoom]);

  useEffect(() => {
    if (!currentPlayer && code) {
      setShowJoinModal(true);
    } else {
      setShowJoinModal(false);
    }
  }, [currentPlayer, code]);

  const handleJoin = async () => {
    if (!code || isJoining) return;
    setIsJoining(true);
    const result = await joinGame(code, playerName.trim());
    if (
      result.success &&
      result.name &&
      playerName.trim() !== '' &&
      result.name.toLowerCase() !== playerName.trim().toLowerCase()
    ) {
      alert(`Name taken! You joined as: ${result.name}`);
    }
    setIsJoining(false);
    setShowJoinModal(false);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveSettings = async (next: GameSettings) => {
    setIsUpdatingSettings(true);
    try {
      await updateSettings(next);
      setShowSettingsModal(false);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleClaimHostSubmit = async () => {
    if (!hostClaimInput.trim() || isClaimingHost) return;
    setIsClaimingHost(true);
    setClaimHostError(null);
    try {
      const result = await claimHost(hostClaimInput.trim());
      if (!result.success) {
        setClaimHostError(result.error || 'Invalid host code.');
        return;
      }
      setHostClaimInput('');
      setShowClaimHostModal(false);
    } finally {
      setIsClaimingHost(false);
    }
  };

  const formattedCode = (code || gameCode || '').toUpperCase();

  const activeCompetitorCount =
    settings.playFormat === 'teams' ? teams.length : players.length;

  const tournamentPlan =
    settings.mode === 'tournament' ? getTournamentRoundPlan(activeCompetitorCount) : [];

  const categorySummary = settings.categories.includes('All')
    ? 'Random Mix'
    : settings.categories.length === 1
    ? settings.categories[0]
    : `${settings.categories.length} Topics`;

  const playerVariants: CardVariant[] = ['orange', 'blue', 'purple', 'green', 'pink'];

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6 flex flex-col gap-5 sm:gap-6 pb-24">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="xs"
          onClick={() => {
            resetGame();
            window.location.href = '/';
          }}
        >
          <ArrowLeft size={14} weight="bold" />
          Leave
        </Button>

        <div className="flex items-center gap-2">
          {canClaimHost && currentPlayer && !currentPlayer.isHost && (
            <Button
              variant="primary"
              size="xs"
              onClick={() => {
                setClaimHostError(null);
                setShowClaimHostModal(true);
              }}
            >
              <Crown size={14} weight="fill" />
              Claim Host
            </Button>
          )}
          <span className="px-3 py-1 rounded-full bg-white text-[#5B1F91] font-heading text-[11px] shadow-[0_3px_0_0_rgba(0,0,0,0.25)]">
            {players.length} {players.length === 1 ? 'Player' : 'Players'}
          </span>
        </div>
      </div>

      {/* Room Code + Settings Overview */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {/* Room Code Card */}
        <Card variant="blue" className="md:col-span-2" innerClassName="flex flex-col items-center justify-center text-center gap-3">
          <span className="font-heading text-[11px] text-white/85 tracking-widest">
            Room Code
          </span>
          <h2 className="font-heading text-3xl sm:text-5xl text-white tracking-[0.12em] drop-shadow-[0_4px_0_rgba(0,0,0,0.25)] break-all">
            {formattedCode}
          </h2>
          <Button variant="outline" size="xs" onClick={handleCopyLink}>
            {copied ? <Check size={14} weight="bold" /> : <ShareNetwork size={14} weight="bold" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </Button>
        </Card>

        {/* Settings Card */}
        <Card variant="purple" className="md:col-span-3" innerClassName="flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {settings.mode === 'tournament' ? (
                <Trophy size={20} weight="fill" className="text-kapoww-warning shrink-0" />
              ) : (
                <Lightning size={20} weight="fill" className="text-kapoww-warning shrink-0" />
              )}
              <h3 className="font-heading text-base sm:text-xl text-white">
                {settings.mode === 'tournament' ? 'Tournament Mode' : 'Quiz Mode'}
              </h3>
            </div>

            {currentPlayer?.isHost && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => setShowSettingsModal(true)}
                className="shrink-0"
              >
                <SlidersHorizontal size={14} weight="bold" />
                Settings
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/20 text-xs font-sans font-bold text-white">
              {settings.playFormat === 'teams' ? `${settings.teamCount} Teams` : 'Solo'}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/20 text-xs font-sans font-bold text-white">
              {categorySummary}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/20 text-xs font-sans font-bold text-white">
              {settings.questionCount} Qs{settings.mode === 'tournament' ? ' / round' : ''}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/20 text-xs font-sans font-bold text-white">
              {settings.timeLimit}s timer
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/20 text-xs font-sans font-bold text-white capitalize">
              {settings.difficulty === 'all' ? 'Any difficulty' : settings.difficulty}
            </span>
          </div>

          {settings.mode === 'tournament' && tournamentPlan.length > 0 && (
            <div className="text-xs font-sans font-semibold text-kapoww-warning bg-black/25 px-3 py-2 rounded-xl border border-white/15">
              Bracket ({tournamentPlan.length} {tournamentPlan.length === 1 ? 'round' : 'rounds'}):{' '}
              {tournamentPlan.map((s) => `${s.name} (${s.startCount}→${s.advanceCount})`).join(' • ')}
            </div>
          )}

          {currentPlayer?.isHost && (
            <Button onClick={startGame} size="md" variant="success" fullWidth>
              Start Game
            </Button>
          )}
        </Card>
      </div>

      {/* Tournament Bracket Preview (in Tournament Mode) */}
      {settings.mode === 'tournament' && tournamentPlan.length > 0 && (
        <Card variant="dark" innerClassName="p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy size={18} weight="fill" className="text-kapoww-warning" />
              <h3 className="font-heading text-sm sm:text-base text-white">Tournament Bracket</h3>
            </div>
            <span className="text-[11px] font-sans font-semibold text-white/65">
              {tournamentPlan.length} {tournamentPlan.length === 1 ? 'round' : 'rounds'}
            </span>
          </div>
          <TournamentBracket
            entries={settings.playFormat === 'teams' ? teams : players}
            plan={tournamentPlan}
            currentRound={0}
            highlightId={settings.playFormat === 'teams' ? currentPlayer?.teamId : currentPlayer?.id}
            compact
          />
        </Card>
      )}

      {/* Team Picker (when Teams format is active) */}
      {settings.playFormat === 'teams' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl sm:text-2xl font-heading text-white">Pick Your Team</h3>
            <span className="text-xs font-sans font-semibold text-white/80">
              Tap a team to join or switch
            </span>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 ${
              teams.length === 2 || teams.length === 4 ? '' : 'lg:grid-cols-3'
            }`}
          >
            {teams.map((team) => {
              const members = players.filter((p) => p.teamId === team.id);
              const isMyTeam = currentPlayer?.teamId === team.id;
              const isYellow = team.color === 'yellow';
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => selectTeam(team.id)}
                  className="text-left cursor-pointer focus:outline-none"
                >
                  <Card
                    variant={team.color}
                    className={`h-full transition-transform ${
                      isMyTeam ? 'ring-4 ring-white scale-[1.01]' : 'opacity-95 hover:opacity-100'
                    }`}
                    innerClassName="flex flex-col gap-2.5 p-3.5 sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-heading text-base sm:text-lg truncate ${
                          isYellow ? 'text-[#2E1065]' : 'text-white'
                        }`}
                      >
                        {team.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-heading text-[11px] shrink-0 ${
                          isMyTeam
                            ? 'bg-white text-[#2E1065]'
                            : isYellow
                            ? 'bg-[#2E1065]/15 text-[#2E1065]'
                            : 'bg-black/25 text-white'
                        }`}
                      >
                        {isMyTeam ? 'Your Team' : `${members.length}`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 min-h-[28px]">
                      {members.length === 0 ? (
                        <span
                          className={`text-xs font-sans font-semibold ${
                            isYellow ? 'text-[#2E1065]/60' : 'text-white/70'
                          }`}
                        >
                          No players yet — tap to join
                        </span>
                      ) : (
                        members.map((m) => (
                          <span
                            key={m.id}
                            className={`px-2 py-1 rounded-lg text-xs font-sans font-bold flex items-center gap-1 ${
                              isYellow
                                ? 'bg-white/80 text-[#2E1065]'
                                : 'bg-black/25 text-white'
                            }`}
                          >
                            {m.isHost && <Crown size={12} weight="fill" className="text-kapoww-warning" />}
                            {getDisplayName(m)}
                          </span>
                        ))
                      )}
                    </div>
                  </Card>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Solo Players Grid */
        <div className="space-y-3">
          <h3 className="text-xl sm:text-2xl font-heading text-white">Players</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <AnimatePresence mode="popLayout">
              {players.map((player, idx) => (
                <motion.div
                  key={player.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                >
                  <Card
                    variant={playerVariants[idx % playerVariants.length]}
                    innerClassName="p-3.5 sm:p-4 flex items-center gap-3"
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-heading text-lg border-[3px] border-white shrink-0 ${
                        player.isHost ? 'bg-kapoww-warning text-slate-950' : 'bg-black/25 text-white'
                      }`}
                    >
                      {player.isHost ? <Crown size={20} weight="fill" /> : player.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-sans font-bold text-sm sm:text-base text-white truncate">
                        {getDisplayName(player)}
                      </p>
                      <p className="font-heading text-[10px] text-white/75 tracking-wider">
                        {player.isHost ? 'Host' : 'Player'}
                      </p>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>

            {players.length < 2 && (
              <div className="rounded-2xl border-[3px] border-dashed border-white/25 p-4 flex items-center justify-center gap-2 text-white/60">
                <Users size={20} weight="bold" />
                <span className="font-sans font-semibold text-xs sm:text-sm">
                  Waiting for more players...
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Waiting Banner for Non-Hosts */}
      {!currentPlayer?.isHost && currentPlayer && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-sm z-40 bg-kapoww-warning text-[#2E1065] border-[3px] border-white px-4 py-3 rounded-2xl shadow-[0_6px_0_0_rgba(0,0,0,0.3)] flex items-center justify-center gap-2.5">
          <span className="w-2.5 h-2.5 bg-[#2E1065] rounded-full animate-pulse shrink-0" />
          <p className="font-heading text-xs sm:text-sm">
            {canClaimHost ? 'Waiting for a host to claim room...' : 'Waiting for host to start...'}
          </p>
        </div>
      )}

      {/* Claim Host Modal */}
      <AnimatePresence>
        {showClaimHostModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm"
            onClick={() => setShowClaimHostModal(false)}
          >
            <div className="w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
              <Card variant="purple" innerClassName="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Key size={20} weight="fill" className="text-kapoww-warning" />
                    <h2 className="text-lg sm:text-xl font-heading text-white">Claim Host</h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setShowClaimHostModal(false)}
                    className="w-8 h-8 rounded-xl bg-kapoww-orange text-white border-[3px] border-white flex items-center justify-center cursor-pointer"
                  >
                    <X size={16} weight="bold" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm font-sans text-white/85">
                  Enter the event host code to take control of this room. Only one person can claim host.
                </p>

                <input
                  id="host-claim-code-input"
                  name="hostClaimCode"
                  type="text"
                  placeholder="ENTER HOST CODE"
                  value={hostClaimInput}
                  onChange={(e) => setHostClaimInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleClaimHostSubmit()}
                  className="w-full bg-black/30 border-[3px] border-white/35 rounded-xl px-3 py-3 text-center font-heading text-lg tracking-[0.12em] text-white focus:outline-none focus:border-white placeholder:text-white/45"
                />

                {claimHostError && (
                  <div className="bg-red-950/70 border-2 border-red-300 text-white px-3 py-2 rounded-xl font-sans font-bold text-xs flex items-center justify-center gap-1.5">
                    <Info size={16} weight="fill" className="shrink-0 text-red-300" />
                    <span>{claimHostError}</span>
                  </div>
                )}

                <Button
                  variant="success"
                  fullWidth
                  size="md"
                  disabled={!hostClaimInput.trim() || isClaimingHost}
                  onClick={handleClaimHostSubmit}
                >
                  {isClaimingHost ? 'Claiming...' : 'Confirm & Claim Host'}
                </Button>
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Direct Link Join Modal */}
      <AnimatePresence>
        {showJoinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-3 bg-black/75 backdrop-blur-sm"
          >
            <div className="w-full max-w-md">
              <Card variant="blue" innerClassName="text-center space-y-4">
                <div className="w-14 h-14 bg-kapoww-blue-dark text-white rounded-2xl border-[3px] border-white flex items-center justify-center mx-auto">
                  <User size={28} weight="fill" />
                </div>
                <h2 className="text-2xl sm:text-3xl font-heading text-white">Pick Your Name</h2>
                <div className="flex gap-2">
                  <input
                    id="lobby-player-name"
                    name="playerName"
                    type="text"
                    maxLength={24}
                    placeholder="Nickname"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && playerName.trim() && handleJoin()}
                    className="flex-1 min-w-0 bg-black/25 border-[3px] border-white/40 rounded-xl px-3 py-3 font-sans font-bold text-base text-white focus:outline-none focus:border-white placeholder:text-white/50"
                  />
                  <Button
                    onClick={() => setPlayerName(getRandomName())}
                    variant="pink"
                    size="xs"
                    aria-label="Randomize name"
                    className="w-12 h-12 p-0 shrink-0 rounded-xl"
                  >
                    <DiceFive size={22} weight="fill" />
                  </Button>
                </div>
                <Button
                  onClick={handleJoin}
                  variant="success"
                  fullWidth
                  size="md"
                  disabled={isJoining || !playerName.trim()}
                >
                  {isJoining ? 'Joining...' : 'Join Lobby'}
                </Button>
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Host Edit Settings Modal */}
      <GameSettingsModal
        isOpen={showSettingsModal}
        initialSettings={settings}
        title="Edit Lobby Settings"
        submitLabel="Save Settings"
        isSubmitting={isUpdatingSettings}
        onClose={() => setShowSettingsModal(false)}
        onSubmit={handleSaveSettings}
      />
    </div>
  );
};

export default LobbyView;
