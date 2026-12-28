import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { useParams } from 'react-router-dom';
import { House, Repeat, Crown, ChartBar, Trophy } from '@phosphor-icons/react';
import { useGame } from '../contexts/GameContext';
import Card from '../components/Card';
import Button from '../components/Button';
import TournamentBracket from '../components/TournamentBracket';

const ResultsView: React.FC = () => {
  const { code } = useParams();
  const { sessionId, syncWithRoom, players, teams, settings, tournamentState, resetGame, currentPlayer, playRematch } = useGame();

  useEffect(() => {
    if (code && !sessionId) {
      syncWithRoom(code);
    }
  }, [code, sessionId, syncWithRoom]);

  const isTeams = settings.playFormat === 'teams';
  const isTournament = settings.mode === 'tournament';

  const getDisplayName = (player: (typeof players)[0]) => {
    if (player.id === currentPlayer?.id && !player.isHost) {
      return `${player.name} (You)`;
    }
    return player.name;
  };

  type ResultEntry = {
    id: string;
    name: string;
    score: number;
    subtitle?: string;
  };

  const sortedEntries: ResultEntry[] = isTeams
    ? [...teams]
        .sort((a, b) => {
          // In tournament mode, non-eliminated (champion) ranks first, then latest eliminated round, then score
          if (isTournament) {
            if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
            const roundDiff = (b.eliminatedRound || 99) - (a.eliminatedRound || 99);
            if (roundDiff !== 0) return roundDiff;
          }
          return b.score - a.score;
        })
        .map((t) => {
          const memberNames = players
            .filter((p) => p.teamId === t.id)
            .map((p) => p.name);
          return {
            id: t.id,
            name: t.name,
            score: t.score,
            subtitle: memberNames.length > 0 ? memberNames.join(', ') : 'No players joined',
          };
        })
    : [...players]
        .sort((a, b) => {
          if (isTournament) {
            if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
            const roundDiff = (b.eliminatedRound || 99) - (a.eliminatedRound || 99);
            if (roundDiff !== 0) return roundDiff;
          }
          return b.score - a.score;
        })
        .map((p) => ({
          id: p.id,
          name: getDisplayName(p),
          score: p.score,
        }));

  const podium = sortedEntries.slice(0, 3);
  const others = sortedEntries.slice(3);

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-8 flex flex-col items-center gap-6 sm:gap-8">
      {/* Header */}
      <motion.div
        initial={{ y: -16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-center space-y-1"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 font-heading text-[11px] text-kapoww-warning">
          <Trophy size={14} weight="fill" />
          {isTournament ? 'Tournament Final' : 'Final Results'}
        </span>
        <h2 className="text-3xl sm:text-6xl font-heading text-white drop-shadow-[0_6px_0_rgba(0,0,0,0.25)]">
          Victory!
        </h2>
      </motion.div>

      {/* Podium */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        {/* 2nd Place */}
        {podium[1] && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="order-2 sm:order-1"
          >
            <div className="text-center font-heading text-sm text-white/70 mb-1.5">2nd Place</div>
            <Card variant="blue" innerClassName="text-center space-y-2 p-4 sm:p-5">
              <div className="w-12 h-12 bg-black/25 rounded-2xl mx-auto flex items-center justify-center border-[3px] border-white font-heading text-xl text-white">
                {podium[1].name.charAt(0).toUpperCase()}
              </div>
              <h3 className="text-lg sm:text-xl font-heading text-white break-words leading-tight">
                {podium[1].name}
              </h3>
              {podium[1].subtitle && (
                <p className="text-xs font-sans text-white/80 line-clamp-2">{podium[1].subtitle}</p>
              )}
              <p className="font-heading text-lg text-kapoww-warning">{podium[1].score} pts</p>
            </Card>
          </motion.div>
        )}

        {/* 1st Place */}
        {podium[0] && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="order-1 sm:order-2 sm:-mt-4"
          >
            <div className="text-center font-heading text-base text-kapoww-warning mb-1.5">
              {isTournament ? 'Champion' : '1st Place'}
            </div>
            <Card variant="yellow" innerClassName="text-center space-y-2.5 p-5 sm:p-6">
              <div className="w-16 h-16 bg-kapoww-orange rounded-2xl mx-auto flex items-center justify-center border-[3px] border-white text-white shadow-[0_4px_0_0_rgba(0,0,0,0.25)]">
                <Crown size={34} weight="fill" />
              </div>
              <h3 className="text-xl sm:text-2xl font-heading text-[#2E1065] break-words leading-tight">
                {podium[0].name}
              </h3>
              {podium[0].subtitle && (
                <p className="text-xs font-sans font-semibold text-[#2E1065]/80 line-clamp-2">
                  {podium[0].subtitle}
                </p>
              )}
              <p className="font-heading text-2xl text-kapoww-orange">{podium[0].score} pts</p>
            </Card>
          </motion.div>
        )}

        {/* 3rd Place */}
        {podium[2] && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="order-3"
          >
            <div className="text-center font-heading text-sm text-white/60 mb-1.5">3rd Place</div>
            <Card variant="purple" innerClassName="text-center space-y-2 p-4 sm:p-5">
              <div className="w-12 h-12 bg-black/25 rounded-2xl mx-auto flex items-center justify-center border-[3px] border-white font-heading text-xl text-white">
                {podium[2].name.charAt(0).toUpperCase()}
              </div>
              <h3 className="text-lg sm:text-xl font-heading text-white break-words leading-tight">
                {podium[2].name}
              </h3>
              {podium[2].subtitle && (
                <p className="text-xs font-sans text-white/80 line-clamp-2">{podium[2].subtitle}</p>
              )}
              <p className="font-heading text-lg text-kapoww-warning">{podium[2].score} pts</p>
            </Card>
          </motion.div>
        )}
      </div>

      {/* Rest of the Leaderboard */}
      {others.length > 0 && (
        <div className="w-full">
          <Card variant="dark" innerClassName="p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b-2 border-white/10">
              <ChartBar size={20} className="text-kapoww-warning" />
              <h3 className="font-heading text-sm sm:text-base text-white">Full Standings</h3>
            </div>
            <div className="space-y-2">
              {others.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-heading text-sm text-white/50 w-5 shrink-0">
                      {idx + 4}
                    </span>
                    <div className="min-w-0">
                      <p className="font-sans font-bold text-sm text-white truncate">
                        {entry.name}
                      </p>
                      {entry.subtitle && (
                        <p className="text-[11px] font-sans text-white/60 truncate">
                          {entry.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="font-heading text-sm text-kapoww-warning shrink-0">
                    {entry.score} pts
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Completed Tournament Bracket */}
      {isTournament && tournamentState && tournamentState.plan.length > 0 && (
        <div className="w-full">
          <Card variant="dark" innerClassName="p-3.5 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b-2 border-white/10">
              <Trophy size={20} weight="fill" className="text-kapoww-warning" />
              <h3 className="font-heading text-sm sm:text-base text-white">Tournament Bracket</h3>
            </div>
            <TournamentBracket
              entries={isTeams ? teams : players}
              plan={tournamentState.plan}
              rounds={tournamentState.rounds}
              currentRound={tournamentState.currentRound}
              highlightId={isTeams ? currentPlayer?.teamId : currentPlayer?.id}
            />
          </Card>
        </div>
      )}

      {/* Action Buttons */}
      <div className="w-full max-w-md flex flex-col sm:flex-row gap-3">
        {currentPlayer?.isHost && (
          <Button fullWidth size="md" variant="success" onClick={playRematch}>
            <Repeat size={20} weight="bold" />
            Rematch
          </Button>
        )}
        <Button
          fullWidth
          size="md"
          variant="outline"
          onClick={() => {
            resetGame();
            window.location.href = '/';
          }}
        >
          <House size={20} weight="bold" />
          Home
        </Button>
      </div>
    </div>
  );
};

export default ResultsView;
