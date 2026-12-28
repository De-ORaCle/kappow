import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useParams } from 'react-router-dom';
import {
  Lightning,
  SpeakerHigh,
  SpeakerSlash,
  HourglassMedium,
  Question as QuestionIcon,
  Trophy,
  Eye,
  CheckCircle,
  XCircle,
  UsersThree,
  ArrowRight,
} from '@phosphor-icons/react';
import { useGame } from '../contexts/GameContext';
import { useSoundSettings } from '../contexts/SoundContext';
import { useSound } from '../hooks/useSound';
import ChoiceButton from '../components/ChoiceButton';
import Card from '../components/Card';
import Button from '../components/Button';
import TournamentBracket from '../components/TournamentBracket';

const GameView: React.FC = () => {
  const { code } = useParams();
  const [showFeedback, setShowFeedback] = useState(false);
  const [teamRevealPhase, setTeamRevealPhase] = useState(false);
  const [isAdvancingRound, setIsAdvancingRound] = useState(false);

  const {
    sessionId,
    syncWithRoom,
    status,
    questions,
    currentQuestionIndex,
    submitAnswer,
    resolveCurrentTeamQuestion,
    timeLeft,
    setTimeLeft,
    selectedAnswer,
    isCorrect,
    pointsEarned,
    currentPlayer,
    nextQuestion,
    startNextRound,
    players,
    teams,
    settings,
    tournamentState,
    currentVotes,
    isEliminated,
  } = useGame();

  const { isSoundEnabled, toggleSound } = useSoundSettings();
  const { playSound } = useSound();

  const question = questions[currentQuestionIndex];
  const questionNumber = currentQuestionIndex + 1;
  const totalQuestions = questions.length;
  const isTeams = settings.playFormat === 'teams';
  const isTournament = settings.mode === 'tournament';

  const myTeam = isTeams && currentPlayer?.teamId
    ? teams.find((t) => t.id === currentPlayer.teamId) || null
    : null;

  useEffect(() => {
    if (code && !sessionId) {
      syncWithRoom(code);
    }
  }, [code, sessionId, syncWithRoom]);

  const getDisplayName = (player: (typeof players)[0]) => {
    if (currentPlayer && player.id === currentPlayer.id && !player.isHost) {
      return `${player.name} (You)`;
    }
    return player.name;
  };

  const hasAutoProgressed = useRef(false);
  const hasTimerStarted = useRef(false);
  const hasShownFeedback = useRef(false);
  const hasResolvedTeamQ = useRef(false);

  useEffect(() => {
    hasAutoProgressed.current = false;
    hasTimerStarted.current = false;
    hasShownFeedback.current = false;
    hasResolvedTeamQ.current = false;
    setTeamRevealPhase(false);
    setShowFeedback(false);
  }, [currentQuestionIndex, tournamentState?.currentRound, status]);

  // Countdown Timer (only while playing)
  useEffect(() => {
    if (status !== 'playing' || !question) return;
    let lastTime = Date.now();
    const timer = setInterval(() => {
      hasTimerStarted.current = true;
      const now = Date.now();
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      setTimeLeft((prev) => {
        const next = prev - delta;
        if (next <= 0) {
          clearInterval(timer);
          return 0;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [currentQuestionIndex, status, question, setTimeLeft]);

  // Team mode resolution + Host auto-progression
  useEffect(() => {
    if (status !== 'playing' || !question) return;
    if (timeLeft !== 0 || !hasTimerStarted.current) return;

    if (isTeams) {
      setTeamRevealPhase(true);
      if (currentPlayer?.isHost && !hasResolvedTeamQ.current) {
        hasResolvedTeamQ.current = true;
        resolveCurrentTeamQuestion().then(() => {
          setTimeout(() => {
            if (!hasAutoProgressed.current) {
              hasAutoProgressed.current = true;
              nextQuestion();
            }
          }, 4200);
        });
      }
    } else if (currentPlayer?.isHost && !hasAutoProgressed.current) {
      hasAutoProgressed.current = true;
      nextQuestion();
    }
  }, [
    timeLeft,
    status,
    question,
    isTeams,
    currentPlayer?.isHost,
    resolveCurrentTeamQuestion,
    nextQuestion,
  ]);

  // Solo audio feedback
  useEffect(() => {
    if (isTeams) return;
    if (isCorrect === true) {
      if (timeLeft > (question?.timeLimit || 20) * 0.8) playSound('perfect');
      else playSound('correct');
    } else if (isCorrect === false) {
      playSound('bad');
    }
  }, [isCorrect, isTeams, playSound, timeLeft, question?.timeLimit]);

  // Solo feedback overlay
  useEffect(() => {
    if (isTeams || status !== 'playing' || isEliminated) return;
    if (!hasShownFeedback.current) {
      if (isCorrect !== null || (timeLeft === 0 && selectedAnswer === null && hasTimerStarted.current)) {
        hasShownFeedback.current = true;
        setShowFeedback(true);
        const timer = setTimeout(() => setShowFeedback(false), 2400);
        return () => clearTimeout(timer);
      }
    }
  }, [isTeams, status, isEliminated, isCorrect, timeLeft, selectedAnswer]);

  // =========================================================================
  // TOURNAMENT ROUND RESULTS / ELIMINATION SCREEN
  // =========================================================================
  if (status === 'round_results' && tournamentState) {
    const nextStep = tournamentState.plan[tournamentState.currentRound];
    const advancedIds = new Set(tournamentState.advancedIdsThisRound || []);
    const eliminatedIds = new Set(tournamentState.eliminatedIdsThisRound || []);

    const rankedList = isTeams
      ? [...teams].sort((a, b) => b.roundScore - a.roundScore || b.score - a.score)
      : [...players].sort((a, b) => b.roundScore - a.roundScore || b.score - a.score);

    return (
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-5 flex flex-col gap-5 flex-1 justify-center">
        <Card variant="purple" innerClassName="space-y-4">
          <div className="text-center space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-kapoww-warning text-[#2E1065] font-heading text-xs">
              <Trophy size={14} weight="fill" />
              Round {tournamentState.currentRound} of {tournamentState.totalRounds}
            </span>
            <h2 className="text-2xl sm:text-4xl font-heading text-white pt-1">
              {tournamentState.roundName} Complete
            </h2>
            {nextStep && (
              <p className="text-xs sm:text-sm font-sans font-semibold text-white/80">
                Up next: <span className="text-kapoww-warning">{nextStep.name}</span> ({nextStep.startCount} &rarr; {nextStep.advanceCount})
              </p>
            )}
          </div>

          {/* Visual Tournament Bracket */}
          {tournamentState.plan.length > 0 && (
            <div className="p-3 rounded-2xl bg-black/25 border-2 border-white/15">
              <TournamentBracket
                entries={isTeams ? teams : players}
                plan={tournamentState.plan}
                rounds={tournamentState.rounds}
                currentRound={tournamentState.currentRound}
                highlightId={isTeams ? currentPlayer?.teamId : currentPlayer?.id}
              />
            </div>
          )}

          <div className="space-y-2">
            {rankedList.map((entry, idx) => {
              const isAdvanced = advancedIds.has(entry.id);
              const isElimThisRound = eliminatedIds.has(entry.id);
              const wasElimEarlier = entry.eliminated && !isElimThisRound;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border-2 ${
                    isAdvanced
                      ? 'bg-kapoww-green/20 border-kapoww-green/80'
                      : isElimThisRound
                      ? 'bg-red-950/50 border-red-400/60 opacity-85'
                      : 'bg-black/25 border-white/10 opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white text-[#2E1065] font-heading text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-sans font-bold text-sm sm:text-base text-white truncate">
                        {entry.name}
                      </p>
                      <p className="text-[11px] font-sans font-semibold text-white/70">
                        Round: {entry.roundScore} pts &bull; Total: {entry.score}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full font-heading text-[10px] shrink-0 flex items-center gap-1 ${
                      isAdvanced
                        ? 'bg-kapoww-green text-slate-950'
                        : isElimThisRound
                        ? 'bg-red-500 text-white'
                        : 'bg-white/15 text-white/70'
                    }`}
                  >
                    {isAdvanced ? (
                      <>
                        <CheckCircle size={13} weight="fill" />
                        Advanced
                      </>
                    ) : isElimThisRound ? (
                      <>
                        <XCircle size={13} weight="fill" />
                        Eliminated
                      </>
                    ) : wasElimEarlier ? (
                      'Out'
                    ) : (
                      ''
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {currentPlayer?.isHost ? (
            <Button
              variant="success"
              fullWidth
              size="md"
              disabled={isAdvancingRound}
              onClick={async () => {
                setIsAdvancingRound(true);
                try {
                  await startNextRound();
                } finally {
                  setIsAdvancingRound(false);
                }
              }}
            >
              {isAdvancingRound
                ? 'Loading Next Round...'
                : `Start ${nextStep?.name || 'Next Round'}`}
              {!isAdvancingRound && <ArrowRight size={18} weight="bold" />}
            </Button>
          ) : (
            <p className="text-center font-heading text-xs text-kapoww-warning">
              Waiting for host to start the next round...
            </p>
          )}
        </Card>
      </div>
    );
  }

  // =========================================================================
  // LOADING STATE
  // =========================================================================
  if (!question) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#7B2CBF] p-4">
        <div className="text-center space-y-3">
          <div className="w-20 h-20 bg-white/15 rounded-full flex items-center justify-center mx-auto border-4 border-white/30">
            <Lightning className="text-kapoww-warning w-10 h-10" weight="fill" />
          </div>
          <h2 className="text-3xl sm:text-5xl font-heading text-white">Get Ready!</h2>
          <p className="font-sans font-semibold text-white/75 text-sm">Loading questions...</p>
        </div>
      </div>
    );
  }

  const effectiveTimeLimit = settings.timeLimit || question.timeLimit || 20;
  const progress = Math.max(0, Math.min(100, (timeLeft / effectiveTimeLimit) * 100));

  // Team voting metrics for the current question
  const myTeamMembers = myTeam ? players.filter((p) => p.teamId === myTeam.id) : [];
  const myTeamVotes = myTeam ? currentVotes.filter((v) => v.teamId === myTeam.id) : [];
  const voteCountsByOption: Record<number, number> = {};
  let maxOptionVotes = 0;
  myTeamVotes.forEach((v) => {
    if (v.selectedOption >= 0) {
      const next = (voteCountsByOption[v.selectedOption] || 0) + 1;
      voteCountsByOption[v.selectedOption] = next;
      if (next > maxOptionVotes) maxOptionVotes = next;
    }
  });
  const leadingOptions =
    maxOptionVotes > 0
      ? Object.entries(voteCountsByOption)
          .filter(([, count]) => count === maxOptionVotes)
          .map(([opt]) => Number(opt))
          .sort((a, b) => a - b)
      : [];

  const roundNum = tournamentState?.currentRound || 1;
  const currentResolutionKey = `${roundNum}-${currentQuestionIndex}`;
  const isResolvedForCurrentQ =
    tournamentState?.lastResolvedQuestionKey === currentResolutionKey;
  const myTeamOutcome =
    isTeams && myTeam && isResolvedForCurrentQ
      ? tournamentState?.lastQuestionOutcomes?.[myTeam.id] || null
      : null;

  const displayScore = isTeams ? myTeam?.score ?? 0 : currentPlayer?.score ?? 0;
  const displayLabel = isTeams ? myTeam?.name || 'No Team' : currentPlayer ? getDisplayName(currentPlayer) : 'Player';

  const standingsList = isTeams
    ? [...teams].sort((a, b) =>
        isTournament ? b.roundScore - a.roundScore || b.score - a.score : b.score - a.score
      )
    : [...players].sort((a, b) =>
        isTournament ? b.roundScore - a.roundScore || b.score - a.score : b.score - a.score
      );

  // Find current 1v1 matchup opponent in knockout rounds
  const myCompetitorId = isTeams ? currentPlayer?.teamId : currentPlayer?.id;
  const activeBracketRound =
    isTournament && tournamentState?.rounds
      ? tournamentState.rounds[tournamentState.currentRound - 1]
      : null;
  const myKnockoutMatch =
    activeBracketRound && activeBracketRound.format === 'knockout' && myCompetitorId
      ? activeBracketRound.matches.find((m) => m.competitorIds.includes(myCompetitorId)) || null
      : null;
  const opponentId = myKnockoutMatch
    ? myKnockoutMatch.competitorIds.find((id) => id !== myCompetitorId) || null
    : null;
  const opponentEntry = opponentId
    ? (isTeams
        ? teams.find((t) => t.id === opponentId)
        : players.find((p) => p.id === opponentId)) || null
    : null;
  const myRoundScore = isTeams ? myTeam?.roundScore ?? 0 : currentPlayer?.roundScore ?? 0;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col gap-3.5 sm:gap-5 flex-1">
      {/* Top HUD */}
      <div className="space-y-2.5">
        {/* Timer Progress Bar */}
        <div className="w-full h-4 sm:h-5 bg-black/30 rounded-full border-[3px] border-white overflow-hidden relative shadow-[0_3px_0_0_rgba(0,0,0,0.25)]">
          <motion.div
            className={`h-full ${timeLeft <= 5 ? 'bg-kapoww-error' : 'bg-kapoww-warning'}`}
            initial={{ width: '100%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.1, ease: 'linear' }}
          />
        </div>

        {/* Score + Meta + Sound Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 bg-white border-[3px] border-white rounded-xl px-2.5 py-1.5 shadow-[0_4px_0_0_rgba(0,0,0,0.25)] min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-kapoww-orange text-white font-heading text-xs sm:text-sm flex items-center justify-center rounded-lg shrink-0">
              {isTeams ? <UsersThree size={16} weight="fill" /> : displayLabel.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-sans font-bold text-xs text-[#2E1065] truncate max-w-[95px] sm:max-w-[160px]">
                {displayLabel}
              </p>
              <p className="font-heading text-xs sm:text-sm text-kapoww-orange leading-none">
                {displayScore} pts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isTournament && tournamentState && (
              <span className="px-2.5 py-1 rounded-xl bg-kapoww-warning text-[#2E1065] border-2 border-white font-heading text-[10px] sm:text-xs">
                {tournamentState.roundName}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-xl bg-black/30 border-2 border-white/30 font-heading text-xs text-white">
              {Math.ceil(timeLeft)}s
            </span>
            <button
              type="button"
              aria-label={isSoundEnabled ? 'Mute sound' : 'Unmute sound'}
              onClick={toggleSound}
              className={`w-9 h-9 rounded-xl flex items-center justify-center border-[3px] border-white shadow-[0_3px_0_0_rgba(0,0,0,0.25)] cursor-pointer ${
                isSoundEnabled ? 'bg-kapoww-warning text-[#2E1065]' : 'bg-white/80 text-[#5B1F91]'
              }`}
            >
              {isSoundEnabled ? (
                <SpeakerHigh size={18} weight="fill" />
              ) : (
                <SpeakerSlash size={18} weight="bold" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Spectator Banner if eliminated in Tournament */}
      {isEliminated && (
        <div className="px-3 py-2 rounded-xl bg-black/40 border-2 border-white/25 text-white flex items-center justify-center gap-2 text-xs font-sans font-bold">
          <Eye size={16} weight="bold" className="text-kapoww-warning shrink-0" />
          <span>You were eliminated &mdash; watching as a spectator</span>
        </div>
      )}

      {/* Live 1v1 Head-to-Head Matchup Banner */}
      {!isEliminated && opponentEntry && (
        <div className="px-3 py-2 rounded-xl bg-black/35 border-2 border-kapoww-warning/50 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-sans font-bold text-white truncate">{displayLabel}</span>
            <span className="font-heading text-kapoww-warning shrink-0">{myRoundScore}</span>
          </div>
          <span className="px-2 py-0.5 rounded bg-kapoww-warning text-[#2E1065] font-heading text-[10px] shrink-0">
            VS
          </span>
          <div className="flex items-center gap-1.5 min-w-0 justify-end">
            <span className="font-heading text-white/80 shrink-0">{opponentEntry.roundScore}</span>
            <span className="font-sans font-bold text-white/90 truncate">{opponentEntry.name}</span>
          </div>
        </div>
      )}

      {/* Question Meta Row */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-heading text-white/90 text-sm sm:text-base">
          Q{questionNumber} <span className="text-white/50">/ {totalQuestions}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-black/30 border border-white/25 font-heading text-[10px] text-white">
            {question.difficulty || 'medium'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-kapoww-orange border border-white font-heading text-[10px] text-white flex items-center gap-1">
            <Lightning size={12} weight="fill" />
            {question.points}
          </span>
        </div>
      </div>

      {/* Question Card */}
      <Card variant="yellow" innerClassName="min-h-[110px] sm:min-h-[150px] flex items-center justify-center text-center p-4 sm:p-6">
        <motion.h2
          key={question.id}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-lg sm:text-2xl md:text-3xl font-heading text-[#2E1065] leading-snug break-words"
        >
          {question.text}
        </motion.h2>
      </Card>

      {/* Main Interactive Area */}
      <div className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          {/* TEAM REVEAL OR SOLO POST-ANSWER STANDINGS */}
          {(isTeams && teamRevealPhase) || (!isTeams && selectedAnswer !== null) ? (
            <motion.div
              key="standings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-black/30 rounded-2xl p-3.5 sm:p-5 border-[3px] border-white/25 space-y-4"
            >
              {/* Correct Answer Banner */}
              <div className="p-3 rounded-xl bg-kapoww-green/20 border-2 border-kapoww-green flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-heading text-[10px] text-kapoww-warning block">
                    Correct Answer
                  </span>
                  <p className="font-sans font-bold text-sm sm:text-lg text-white">
                    {question.options[question.correctAnswerIndex]}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-heading text-white/90 shrink-0">
                  <HourglassMedium size={16} className="animate-spin" />
                  {isTeams ? 'Next question...' : `Next in ${Math.ceil(timeLeft)}s`}
                </div>
              </div>

              {/* Team Vote Outcome Breakdown */}
              {isTeams && myTeamOutcome && (
                <div className="p-3 rounded-xl bg-white/10 border-2 border-white/20 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-xs sm:text-sm text-white">
                      {myTeam?.name} Result
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-heading text-xs ${
                        myTeamOutcome.status === 'correct'
                          ? 'bg-kapoww-green text-slate-950'
                          : myTeamOutcome.status === 'split'
                          ? 'bg-kapoww-warning text-slate-950'
                          : myTeamOutcome.status === 'abstained'
                          ? 'bg-white/25 text-white'
                          : 'bg-red-500 text-white'
                      }`}
                    >
                      {myTeamOutcome.status === 'correct'
                        ? `Majority Correct (+${myTeamOutcome.pointsAwarded})`
                        : myTeamOutcome.status === 'split'
                        ? `Tie Split (+${myTeamOutcome.pointsAwarded})`
                        : myTeamOutcome.status === 'abstained'
                        ? 'No Active Votes (+0)'
                        : 'Wrong Majority (+0)'}
                    </span>
                  </div>
                  <p className="text-xs font-sans text-white/80">
                    {myTeamOutcome.dontKnowCount > 0 && (
                      <span>{myTeamOutcome.dontKnowCount} passed (&ldquo;I don&rsquo;t know&rdquo;) &bull; </span>
                    )}
                    {myTeamOutcome.abstainedCount > 0 && (
                      <span>{myTeamOutcome.abstainedCount} abstained &bull; </span>
                    )}
                    <span>
                      {myTeamOutcome.winningOptions.length > 0
                        ? `Top pick: ${myTeamOutcome.winningOptions
                            .map((o) => String.fromCharCode(65 + o))
                            .join(' & ')}`
                        : 'No option selected'}
                    </span>
                  </p>
                </div>
              )}

              {/* Standings */}
              <div className="space-y-2">
                <h3 className="font-heading text-xs sm:text-sm text-white/85">
                  {isTeams ? 'Team Standings' : 'Standings'}
                </h3>
                {(isTeams ? standingsList : standingsList.slice(0, 5)).map((entry, rank) => {
                  const isMe = isTeams
                    ? entry.id === myTeam?.id
                    : entry.id === currentPlayer?.id;
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-2 ${
                        isMe
                          ? 'bg-kapoww-purple border-white'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-white text-[#2E1065] font-heading text-xs flex items-center justify-center shrink-0">
                          {rank + 1}
                        </span>
                        <span className="font-sans font-bold text-sm text-white truncate">
                          {isTeams ? entry.name : getDisplayName(entry as (typeof players)[0])}
                        </span>
                      </div>
                      <span className="font-heading text-sm sm:text-base text-kapoww-warning shrink-0">
                        {isTournament ? entry.roundScore : entry.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            /* CHOICES VIEW */
            <motion.div
              key="choices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              {/* Team live voting status bar */}
              {isTeams && myTeam && !isEliminated && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/20 text-xs font-sans font-semibold text-white">
                  <span>
                    Team votes: <strong className="text-kapoww-warning">{myTeamVotes.length}</strong> / {myTeamMembers.length}
                  </span>
                  <span>
                    {leadingOptions.length === 1
                      ? `Most selected: ${String.fromCharCode(65 + leadingOptions[0])} (${maxOptionVotes})`
                      : leadingOptions.length > 1
                      ? `Tied: ${leadingOptions.map((o) => String.fromCharCode(65 + o)).join(' & ')} (${maxOptionVotes} each)`
                      : selectedAnswer === -1
                      ? 'You passed (not counted against team)'
                      : 'Vote with your team!'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
                {question.options.map((choice, idx) => (
                  <ChoiceButton
                    key={idx}
                    choice={choice}
                    index={idx}
                    selected={selectedAnswer === idx}
                    correct={null}
                    disabled={isEliminated || selectedAnswer !== null}
                    voteCount={isTeams ? voteCountsByOption[idx] : undefined}
                    isLeading={isTeams && maxOptionVotes > 0 && leadingOptions.includes(idx)}
                    onClick={() => submitAnswer(idx, timeLeft)}
                  />
                ))}
              </div>

              {/* "I Don't Know" Pass Option in Team Mode */}
              {isTeams && !isEliminated && (
                <button
                  type="button"
                  disabled={selectedAnswer !== null}
                  onClick={() => submitAnswer(-1, timeLeft)}
                  className={`w-full py-2.5 px-4 rounded-xl border-2 font-sans font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    selectedAnswer === -1
                      ? 'bg-white text-[#2E1065] border-white'
                      : 'bg-black/30 hover:bg-black/45 text-white border-white/30'
                  } ${selectedAnswer !== null && selectedAnswer !== -1 ? 'opacity-45 cursor-not-allowed' : ''}`}
                >
                  <QuestionIcon size={18} weight="bold" className="shrink-0" />
                  <span>
                    {selectedAnswer === -1
                      ? "Passed — won't count against your team"
                      : "I Don't Know (Pass — won't count against team)"}
                  </span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Solo Instant Feedback Overlay */}
      <AnimatePresence>
        {showFeedback && !isTeams && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFeedback(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#5B1F91]/95 backdrop-blur-md cursor-pointer"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="text-center space-y-4 max-w-sm w-full"
            >
              <img
                src={`/assets/status-${
                  isCorrect
                    ? timeLeft > effectiveTimeLimit * 0.8
                      ? 'perfect'
                      : 'good'
                    : 'bad'
                }.svg`}
                alt={isCorrect ? 'Correct' : 'Wrong'}
                className="w-32 h-32 sm:w-44 sm:h-44 mx-auto object-contain drop-shadow-xl"
              />
              <h4
                className={`text-4xl sm:text-6xl font-heading leading-none ${
                  isCorrect ? 'text-kapoww-success' : 'text-kapoww-error'
                }`}
              >
                {isCorrect ? (timeLeft > effectiveTimeLimit * 0.8 ? 'BOOM!' : 'NICE!') : isCorrect === false ? 'OOPS!' : "TIME'S UP!"}
              </h4>
              <p className="text-xl sm:text-3xl font-heading text-white">
                {isCorrect ? `+${pointsEarned} pts` : 'No points'}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GameView;
