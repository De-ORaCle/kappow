import React from 'react';
import { Trophy, Crown, CheckCircle, XCircle } from '@phosphor-icons/react';
import { TournamentRoundStep } from '../types';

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
  currentRound: number; // 0 in lobby, 1..N during/after rounds
  highlightId?: string | null;
  compact?: boolean;
}

/**
 * Visual Tournament Bracket showing teams/players arranged in tournament form
 * (e.g., Quarterfinals -> Semifinals -> Grand Final -> Champion).
 * Horizontally scrollable on narrow (300px) screens so matchups never clip.
 */
const TournamentBracket: React.FC<TournamentBracketProps> = ({
  entries,
  plan,
  currentRound,
  highlightId,
  compact = false,
}) => {
  if (!plan || plan.length === 0 || entries.length === 0) return null;

  // Build the list of entries present in each round column
  const getRoundParticipants = (roundIndex: number): Array<BracketEntry | null> => {
    const step = plan[roundIndex];
    const targetSlots = step.startCount;

    // Round 1 always has all starting entries
    if (roundIndex === 0) {
      const list: Array<BracketEntry | null> = [...entries];
      while (list.length < targetSlots) list.push(null);
      return list.slice(0, targetSlots);
    }

    // Future rounds (not yet reached) show TBD slots unless previous round finished
    const prevRoundNumber = plan[roundIndex - 1].roundNumber;
    if (currentRound < prevRoundNumber) {
      return Array.from({ length: targetSlots }, () => null);
    }

    // Competitors who survived past the previous round
    const survivors = entries
      .filter((e) => !e.eliminated || (e.eliminatedRound !== null && e.eliminatedRound > prevRoundNumber))
      .sort((a, b) => b.score - a.score);

    const list: Array<BracketEntry | null> = [...survivors];
    while (list.length < targetSlots) list.push(null);
    return list.slice(0, targetSlots);
  };

  // Pair participants into matchups (1v2, 3v4, ...) or group if odd
  const pairIntoMatches = (list: Array<BracketEntry | null>) => {
    const matches: Array<Array<BracketEntry | null>> = [];
    for (let i = 0; i < list.length; i += 2) {
      if (i + 1 < list.length) {
        matches.push([list[i], list[i + 1]]);
      } else {
        matches.push([list[i]]);
      }
    }
    return matches;
  };

  // Determine champion if final round is complete
  const finalStep = plan[plan.length - 1];
  const isFinished =
    currentRound >= finalStep.roundNumber &&
    entries.filter((e) => !e.eliminated).length === 1;
  const champion = isFinished ? entries.find((e) => !e.eliminated) || null : null;

  return (
    <div className="w-full overflow-x-auto pb-2 -mx-1 px-1">
      <div className="flex items-stretch gap-3 sm:gap-4 min-w-max">
        {plan.map((step, roundIdx) => {
          const participants = getRoundParticipants(roundIdx);
          const matches = pairIntoMatches(participants);
          const isCurrent = currentRound === step.roundNumber;
          const isCompleted = currentRound > step.roundNumber || (isCurrent && isFinished);

          return (
            <div
              key={step.roundNumber}
              className={`flex flex-col ${compact ? 'w-[195px] sm:w-[220px]' : 'w-[210px] sm:w-[240px]'} shrink-0`}
            >
              {/* Column Header */}
              <div
                className={`mb-2.5 px-2.5 py-1.5 rounded-xl border-2 text-center ${
                  isCurrent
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
                    isCurrent ? 'text-[#2E1065]/80' : 'text-white/65'
                  }`}
                >
                  Top {step.advanceCount} advance
                </div>
              </div>

              {/* Matchup Cards */}
              <div className="flex-1 flex flex-col justify-around gap-2.5">
                {matches.map((pair, matchIdx) => (
                  <div
                    key={matchIdx}
                    className="rounded-xl bg-black/30 border-2 border-white/20 overflow-hidden"
                  >
                    {pair.map((entry, slotIdx) => {
                      const wasEliminatedHere =
                        entry && entry.eliminated && entry.eliminatedRound === step.roundNumber;
                      const advancedPastHere =
                        entry &&
                        currentRound >= step.roundNumber &&
                        (!entry.eliminated ||
                          (entry.eliminatedRound !== null && entry.eliminatedRound > step.roundNumber));
                      const isMe = entry && highlightId && entry.id === highlightId;

                      return (
                        <div
                          key={slotIdx}
                          className={`px-2.5 py-2 flex items-center justify-between gap-2 ${
                            slotIdx > 0 ? 'border-t border-white/15' : ''
                          } ${
                            wasEliminatedHere
                              ? 'bg-red-950/45 text-white/55 line-through'
                              : advancedPastHere
                              ? 'bg-kapoww-green/15 text-white'
                              : isMe
                              ? 'bg-kapoww-purple/50 text-white'
                              : 'text-white'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {advancedPastHere ? (
                              <CheckCircle
                                size={13}
                                weight="fill"
                                className="text-kapoww-green shrink-0"
                              />
                            ) : wasEliminatedHere ? (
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

                          {entry && currentRound >= step.roundNumber && (
                            <span className="font-heading text-[11px] text-kapoww-warning shrink-0">
                              {entry.score}
                            </span>
                          )}
                        </div>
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
