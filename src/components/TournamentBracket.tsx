import React from 'react';
import { Trophy, Crown, CheckCircle, XCircle } from '@phosphor-icons/react';
import { BracketMatch, BracketRound, TournamentRoundStep } from '../types';

export interface BracketEntry {
  id: string;
  name: string;
  score: number;
  roundScore: number;
  eliminated: boolean;
  eliminatedRound: number | null;
}

interface TournamentBracketProps {
  entries: BracketEntry[];
  plan: TournamentRoundStep[];
  rounds?: BracketRound[];
  currentRound: number; // 0 in lobby, 1..N during/after rounds
  highlightId?: string | null;
  compact?: boolean;
}

/**
 * True Head-to-Head Tournament Bracket.
 * - Uses recorded `rounds` (exact 1v1 matchups + per-round scores + 1 winner / 1 loser per match)
 *   when available, and falls back to initial seeding preview in the lobby.
 * - Horizontally scrollable on narrow (300px) screens so matchups never clip.
 */
const TournamentBracket: React.FC<TournamentBracketProps> = ({
  entries,
  plan,
  rounds,
  currentRound,
  highlightId,
  compact = false,
}) => {
  if (!plan || plan.length === 0 || entries.length === 0) return null;

  const entryMap = new Map<string, BracketEntry>(entries.map((e) => [e.id, e]));

  const buildPreviewMatches = (step: TournamentRoundStep, roundIdx: number): BracketMatch[] => {
    const isGroup = step.format === 'group';
    if (roundIdx === 0) {
      const ids = entries.slice(0, step.startCount).map((e) => e.id);
      if (isGroup) {
        return [
          {
            matchIndex: 0,
            competitorIds: ids,
            scores: {},
            winnerIds: [],
            eliminatedIds: [],
            completed: false,
          },
        ];
      }
      const matches: BracketMatch[] = [];
      for (let i = 0; i < step.startCount; i += 2) {
        const pair: string[] = [];
        if (ids[i]) pair.push(ids[i]);
        if (ids[i + 1]) pair.push(ids[i + 1]);
        matches.push({
          matchIndex: matches.length,
          competitorIds: pair,
          scores: {},
          winnerIds: [],
          eliminatedIds: [],
          completed: false,
        });
      }
      return matches;
    }

    // Future round TBD slots
    if (isGroup) {
      return [
        {
          matchIndex: 0,
          competitorIds: Array.from({ length: step.startCount }, () => ''),
          scores: {},
          winnerIds: [],
          eliminatedIds: [],
          completed: false,
        },
      ];
    }

    const matchCount = Math.max(1, Math.ceil(step.startCount / 2));
    return Array.from({ length: matchCount }, (_, idx) => ({
      matchIndex: idx,
      competitorIds: ['', ''],
      scores: {},
      winnerIds: [],
      eliminatedIds: [],
      completed: false,
    }));
  };

  // Determine champion from the completed final round (or sole remaining survivor)
  const finalStep = plan[plan.length - 1];
  const finalRecordedRound = rounds?.[plan.length - 1];
  const finalWinnerId =
    finalRecordedRound?.matches?.[0]?.completed
      ? finalRecordedRound.matches[0].winnerIds[0]
      : null;
  const champion = finalWinnerId
    ? entryMap.get(finalWinnerId) || null
    : currentRound >= finalStep.roundNumber && entries.filter((e) => !e.eliminated).length === 1
    ? entries.find((e) => !e.eliminated) || null
    : null;

  return (
    <div className="w-full overflow-x-auto pb-2 -mx-1 px-1">
      <div className="flex items-stretch gap-3 sm:gap-5 min-w-max">
        {plan.map((step, roundIdx) => {
          const recordedRound = rounds?.[roundIdx];
          const matches = recordedRound ? recordedRound.matches : buildPreviewMatches(step, roundIdx);
          const isKnockout = (recordedRound?.format || step.format) !== 'group';
          const isCurrent = currentRound === step.roundNumber;
          const isCompleted =
            recordedRound
              ? recordedRound.matches.every((m) => m.completed)
              : currentRound > step.roundNumber;

          return (
            <div
              key={step.roundNumber}
              className={`flex flex-col ${compact ? 'w-[205px] sm:w-[230px]' : 'w-[220px] sm:w-[250px]'} shrink-0`}
            >
              {/* Column Header */}
              <div
                className={`mb-2.5 px-2.5 py-1.5 rounded-xl border-2 text-center ${
                  isCurrent && !isCompleted
                    ? 'bg-kapoww-warning text-[#2E1065] border-white'
                    : isCompleted
                    ? 'bg-kapoww-green/25 text-white border-kapoww-green/60'
                    : 'bg-black/30 text-white/85 border-white/20'
                }`}
              >
                <div className="font-heading text-[11px] sm:text-xs leading-tight">
                  {step.name}
                </div>
                <div
                  className={`text-[10px] font-sans font-bold ${
                    isCurrent && !isCompleted ? 'text-[#2E1065]/80' : 'text-white/65'
                  }`}
                >
                  {isKnockout
                    ? `${matches.length} ${matches.length === 1 ? 'Match' : 'Matches'} • 1v1`
                    : `Group Cut • Top ${step.advanceCount}`}
                </div>
              </div>

              {/* Matchup Cards */}
              <div className="flex-1 flex flex-col justify-around gap-3">
                {matches.map((match, matchIdx) => (
                  <div
                    key={matchIdx}
                    className="relative rounded-xl bg-black/35 border-2 border-white/20 overflow-hidden"
                  >
                    {match.competitorIds.map((compId, slotIdx) => {
                      const entry = compId ? entryMap.get(compId) || null : null;
                      const isWinner =
                        match.completed && !!compId && match.winnerIds.includes(compId);
                      const isLoser =
                        match.completed && !!compId && match.eliminatedIds.includes(compId);
                      const isMe = !!compId && highlightId === compId;

                      // Show exact score for THIS round (not cumulative total from later rounds)
                      const roundScoreToShow =
                        match.completed && compId && compId in match.scores
                          ? match.scores[compId]
                          : isCurrent && entry
                          ? entry.roundScore
                          : null;

                      return (
                        <React.Fragment key={slotIdx}>
                          {isKnockout && slotIdx === 1 && (
                            <div className="relative h-0 flex items-center justify-center z-10">
                              <span className="px-1.5 py-0.5 rounded bg-[#2E1065] border border-white/30 font-heading text-[8px] text-kapoww-warning tracking-wider">
                                VS
                              </span>
                            </div>
                          )}
                          <div
                            className={`px-2.5 py-2 flex items-center justify-between gap-2 ${
                              slotIdx > 0 ? 'border-t border-white/15' : ''
                            } ${
                              isLoser
                                ? 'bg-red-950/45 text-white/55 line-through'
                                : isWinner
                                ? 'bg-kapoww-green/20 text-white'
                                : isMe
                                ? 'bg-kapoww-purple/50 text-white'
                                : 'text-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isWinner ? (
                                <CheckCircle
                                  size={13}
                                  weight="fill"
                                  className="text-kapoww-green shrink-0"
                                />
                              ) : isLoser ? (
                                <XCircle size={13} weight="fill" className="text-red-400 shrink-0" />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-white/30 shrink-0" />
                              )}
                              <span
                                className={`text-xs font-sans font-bold truncate ${
                                  !entry ? 'text-white/40 italic font-semibold' : ''
                                }`}
                                title={entry?.name || 'TBD'}
                              >
                                {entry ? entry.name : 'TBD'}
                              </span>
                            </div>

                            {roundScoreToShow !== null && (
                              <span
                                className={`font-heading text-[11px] shrink-0 ${
                                  isLoser ? 'text-white/45' : 'text-kapoww-warning'
                                }`}
                              >
                                {roundScoreToShow}
                              </span>
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Champion Column */}
        <div className="flex flex-col w-[160px] sm:w-[180px] shrink-0">
          <div className="mb-2.5 px-2.5 py-1.5 rounded-xl border-2 border-kapoww-warning/70 bg-kapoww-warning/20 text-center">
            <div className="font-heading text-[11px] sm:text-xs text-kapoww-warning flex items-center justify-center gap-1">
              <Trophy size={13} weight="fill" />
              Champion
            </div>
            <div className="text-[10px] font-sans font-bold text-white/70">Winner</div>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <div
              className={`w-full p-3 rounded-2xl border-[3px] text-center space-y-1.5 ${
                champion
                  ? 'bg-kapoww-warning border-white text-[#2E1065] shadow-[0_5px_0_0_#C7A600]'
                  : 'bg-black/25 border-dashed border-white/25 text-white/50'
              }`}
            >
              <Crown
                size={24}
                weight="fill"
                className={`mx-auto ${champion ? 'text-kapoww-orange' : 'text-white/30'}`}
              />
              <p className="font-heading text-xs sm:text-sm break-words leading-tight">
                {champion ? champion.name : 'TBD'}
              </p>
              {champion && (
                <p className="font-heading text-xs text-kapoww-orange">{champion.score} pts</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TournamentBracket;
