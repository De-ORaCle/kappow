import React from 'react';
import { motion } from 'motion/react';
import { useSound } from '../hooks/useSound';

interface ChoiceButtonProps {
  choice: string;
  index: number;
  selected: boolean;
  correct?: boolean | null;
  disabled?: boolean;
  voteCount?: number;
  isLeading?: boolean;
  onClick: () => void;
}

const ARROW_ASSETS = [
  { base: 'arrow-red-left', color: 'bg-kapoww-error', shadow: 'shadow-[0_6px_0_0_#B30000]' },
  { base: 'arrow-blue-diagonalleft', color: 'bg-kapoww-blue', shadow: 'shadow-[0_6px_0_0_#1A8278]' },
  { base: 'arrow-green-diagonalright', color: 'bg-kapoww-green', shadow: 'shadow-[0_6px_0_0_#3F7F00]' },
  { base: 'arrow-orange-right', color: 'bg-kapoww-orange', shadow: 'shadow-[0_6px_0_0_#C96D00]' },
];

const ChoiceButton: React.FC<ChoiceButtonProps> = ({
  choice,
  index,
  selected,
  correct,
  disabled,
  voteCount,
  isLeading = false,
  onClick,
}) => {
  const { playSound } = useSound();
  const assetInfo = ARROW_ASSETS[index % ARROW_ASSETS.length];

  let state = 'default';
  if (selected) state = 'active';
  if (correct === true) state = 'perfect';
  if (correct === false && selected) state = 'miss';

  const assetPath = `/assets/${assetInfo.base}-${state}.svg`;

  const isHighlighted = selected || correct === true;

  return (
    <motion.button
      type="button"
      whileHover={!disabled ? { scale: 1.01, y: -2 } : {}}
      whileTap={!disabled ? { scale: 0.98, y: 1 } : {}}
      onClick={() => {
        if (!disabled) {
          playSound('click');
          onClick();
        }
      }}
      disabled={disabled}
      className={`
        relative w-full p-3 sm:p-4 text-left rounded-2xl border-[3px] sm:border-4 transition-all duration-150
        flex items-center gap-3 sm:gap-4 group overflow-hidden cursor-pointer
        ${
          correct === true
            ? 'border-white bg-kapoww-success text-slate-950 shadow-[0_6px_0_0_#3F7F00]'
            : correct === false && selected
            ? 'border-white bg-kapoww-error text-white shadow-[0_6px_0_0_#A60000]'
            : selected
            ? `border-white ${assetInfo.color} text-white ${assetInfo.shadow}`
            : 'border-white bg-white text-[#2E1065] shadow-[0_6px_0_0_rgba(0,0,0,0.28)] hover:bg-slate-50'
        }
        ${disabled && !selected && correct === null ? 'opacity-45 grayscale-[0.5] cursor-not-allowed' : ''}
      `}
    >
      {/* Choice Icon */}
      <div className="relative w-10 h-10 sm:w-12 sm:h-12 shrink-0 z-20">
        <img
          src={assetPath}
          alt={`Choice ${String.fromCharCode(65 + index)}`}
          className="w-full h-full object-contain drop-shadow-sm"
        />
        <span className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-lg bg-white text-slate-950 font-heading text-xs flex items-center justify-center shadow border-2 border-slate-900/10">
          {String.fromCharCode(65 + index)}
        </span>
      </div>

      {/* Choice Text */}
      <span
        className={`font-sans font-bold text-sm sm:text-lg flex-1 z-20 leading-snug break-words min-w-0 ${
          correct === true
            ? 'text-slate-950'
            : isHighlighted
            ? 'text-white'
            : 'text-[#2E1065]'
        }`}
      >
        {choice}
      </span>

      {/* Optional live team vote badge */}
      {typeof voteCount === 'number' && voteCount > 0 && (
        <div className="z-20 shrink-0 flex items-center gap-1.5">
          {isLeading && (
            <span className="px-2 py-0.5 rounded-full bg-kapoww-warning text-[#2E1065] font-heading text-[10px]">
              Top Pick
            </span>
          )}
          <span className="px-2.5 py-1 rounded-full bg-black/30 text-white font-heading text-xs">
            {voteCount} {voteCount === 1 ? 'vote' : 'votes'}
          </span>
        </div>
      )}
    </motion.button>
  );
};

export default ChoiceButton;
