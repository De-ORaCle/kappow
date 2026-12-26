import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sparkle,
  Atom,
  RocketLaunch,
  Book,
  VideoCamera,
  Globe,
  Trophy,
  Calculator,
  BookOpen,
  Lightning,
  User,
  UsersThree,
  Timer,
  ListNumbers,
  Gauge,
} from '@phosphor-icons/react';
import { DifficultyFilter, GameSettings } from '../types';
import {
  DIFFICULTY_OPTIONS,
  QUESTION_COUNT_OPTIONS,
  TEAM_COUNT_OPTIONS,
  TIME_LIMIT_OPTIONS,
} from '../utils/gameLogic';
import Card from './Card';
import Button from './Button';

export const CATEGORY_OPTIONS = [
  { id: 'All', name: 'Random Mix', icon: Sparkle },
  { id: 'Science & Nature', name: 'Science', icon: Atom },
  { id: 'Technology', name: 'Tech', icon: RocketLaunch },
  { id: 'History', name: 'History', icon: Book },
  { id: 'Pop Culture', name: 'Pop Culture', icon: VideoCamera },
  { id: 'Geography', name: 'Geography', icon: Globe },
  { id: 'Sports', name: 'Sports', icon: Trophy },
  { id: 'Math', name: 'Math', icon: Calculator },
  { id: 'English', name: 'English', icon: BookOpen },
] as const;

interface GameSettingsModalProps {
  isOpen: boolean;
  initialSettings: GameSettings;
  title?: string;
  submitLabel?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (settings: GameSettings) => void | Promise<void>;
}

const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  isOpen,
  initialSettings,
  title = 'Game Settings',
  submitLabel = 'Save Settings',
  isSubmitting = false,
  onClose,
  onSubmit,
}) => {
  const [draft, setDraft] = useState<GameSettings>(initialSettings);

  useEffect(() => {
    if (isOpen) {
      setDraft(initialSettings);
    }
  }, [isOpen, initialSettings]);

  const toggleCategory = (id: string) => {
    if (id === 'All') {
      setDraft((prev) => ({ ...prev, categories: ['All'] }));
      return;
    }
    setDraft((prev) => {
      const withoutAll = prev.categories.filter((c) => c !== 'All');
      const next = withoutAll.includes(id)
        ? withoutAll.filter((c) => c !== id)
        : [...withoutAll, id];
      return { ...prev, categories: next.length === 0 ? ['All'] : next };
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-sm overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 16 }}
            className="w-full max-w-2xl my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <Card variant="purple" className="flex flex-col max-h-[92vh]" innerClassName="flex flex-col p-3.5 sm:p-6 overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-white/15 shrink-0">
                <h2 className="text-lg sm:text-2xl font-heading text-white">{title}</h2>
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={onClose}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-kapoww-orange text-white border-[3px] border-white shadow-[0_3px_0_0_#C96D00] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto py-4 space-y-5 pr-1 flex-1">
                {/* 1. Mode */}
                <div>
                  <label className="block font-heading text-xs text-white/90 tracking-wider mb-2">
                    Game Mode
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, mode: 'quiz' }))}
                      className={`p-3 rounded-xl border-[3px] text-left transition-all cursor-pointer ${
                        draft.mode === 'quiz'
                          ? 'bg-kapoww-warning border-white text-slate-950 shadow-[0_4px_0_0_#C7A600]'
                          : 'bg-black/30 border-white/25 text-white hover:bg-black/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-heading text-sm mb-0.5">
                        <Lightning size={18} weight="fill" />
                        Quiz Mode
                      </div>
                      <p
                        className={`text-xs font-sans font-medium ${
                          draft.mode === 'quiz' ? 'text-slate-800' : 'text-white/75'
                        }`}
                      >
                        Classic trivia showdown. Most points wins.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, mode: 'tournament' }))}
                      className={`p-3 rounded-xl border-[3px] text-left transition-all cursor-pointer ${
                        draft.mode === 'tournament'
                          ? 'bg-kapoww-warning border-white text-slate-950 shadow-[0_4px_0_0_#C7A600]'
                          : 'bg-black/30 border-white/25 text-white hover:bg-black/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-heading text-sm mb-0.5">
                        <Trophy size={18} weight="fill" />
                        Tournament
                      </div>
                      <p
                        className={`text-xs font-sans font-medium ${
                          draft.mode === 'tournament' ? 'text-slate-800' : 'text-white/75'
                        }`}
                      >
                        Elimination rounds (up to 4). Lowest scorers drop out.
                      </p>
                    </button>
                  </div>
                </div>

                {/* 2. Solo vs Teams */}
                <div>
                  <label className="block font-heading text-xs text-white/90 tracking-wider mb-2">
                    Players
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, playFormat: 'solo' }))}
                      className={`p-2.5 sm:p-3 rounded-xl border-[3px] font-heading text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        draft.playFormat === 'solo'
                          ? 'bg-kapoww-blue border-white text-white shadow-[0_4px_0_0_#1A8278]'
                          : 'bg-black/30 border-white/25 text-white hover:bg-black/40'
                      }`}
                    >
                      <User size={18} weight="fill" />
                      Solo
                    </button>

                    <button
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, playFormat: 'teams' }))}
                      className={`p-2.5 sm:p-3 rounded-xl border-[3px] font-heading text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        draft.playFormat === 'teams'
                          ? 'bg-kapoww-blue border-white text-white shadow-[0_4px_0_0_#1A8278]'
                          : 'bg-black/30 border-white/25 text-white hover:bg-black/40'
                      }`}
                    >
                      <UsersThree size={18} weight="fill" />
                      Teams
                    </button>
                  </div>

                  {draft.playFormat === 'teams' && (
                    <div className="mt-2.5 p-3 rounded-xl bg-black/25 border-2 border-white/15">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="font-heading text-[11px] text-white/90">
                          Number of Teams
                        </span>
                        <span className="text-[11px] font-sans text-white/75">
                          Players pick teams in the lobby
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {TEAM_COUNT_OPTIONS.map((count) => (
                          <button
                            key={count}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, teamCount: count }))}
                            className={`px-3 py-1.5 rounded-lg border-2 font-heading text-xs transition-all cursor-pointer ${
                              draft.teamCount === count
                                ? 'bg-kapoww-warning border-white text-slate-950'
                                : 'bg-black/30 border-white/25 text-white hover:bg-black/50'
                            }`}
                          >
                            {count} Teams
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Categories */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-heading text-xs text-white/90 tracking-wider">
                      Categories
                    </label>
                    <span className="text-[11px] font-sans text-white/70">
                      {draft.categories.includes('All')
                        ? 'All topics'
                        : `${draft.categories.length} selected`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CATEGORY_OPTIONS.map((cat) => {
                      const isSelected = draft.categories.includes(cat.id);
                      const Icon = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          className={`px-2.5 py-2 rounded-xl border-2 font-sans font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-kapoww-warning border-white text-slate-950 shadow-[0_3px_0_0_#C7A600]'
                              : 'bg-black/30 border-white/20 text-white hover:bg-black/45'
                          }`}
                        >
                          <Icon size={16} weight={isSelected ? 'fill' : 'bold'} className="shrink-0" />
                          <span className="truncate">{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Questions, Time Limit, Difficulty */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-black/25 border-2 border-white/15">
                    <div className="flex items-center gap-1.5 font-heading text-[11px] text-white/90 mb-2">
                      <ListNumbers size={15} weight="bold" />
                      {draft.mode === 'tournament' ? 'Qs / Round' : 'Questions'}
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5">
                      {QUESTION_COUNT_OPTIONS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, questionCount: n }))}
                          className={`py-1.5 rounded-lg border-2 font-heading text-xs cursor-pointer ${
                            draft.questionCount === n
                              ? 'bg-kapoww-warning border-white text-slate-950'
                              : 'bg-black/30 border-white/20 text-white'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/25 border-2 border-white/15">
                    <div className="flex items-center gap-1.5 font-heading text-[11px] text-white/90 mb-2">
                      <Timer size={15} weight="bold" />
                      Timer
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5">
                      {TIME_LIMIT_OPTIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, timeLimit: sec }))}
                          className={`py-1.5 rounded-lg border-2 font-heading text-xs cursor-pointer ${
                            draft.timeLimit === sec
                              ? 'bg-kapoww-warning border-white text-slate-950'
                              : 'bg-black/30 border-white/20 text-white'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/25 border-2 border-white/15">
                    <div className="flex items-center gap-1.5 font-heading text-[11px] text-white/90 mb-2">
                      <Gauge size={15} weight="bold" />
                      Difficulty
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5">
                      {DIFFICULTY_OPTIONS.map((diff) => (
                        <button
                          key={diff.id}
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({ ...p, difficulty: diff.id as DifficultyFilter }))
                          }
                          className={`py-1.5 rounded-lg border-2 font-heading text-[11px] cursor-pointer ${
                            draft.difficulty === diff.id
                              ? 'bg-kapoww-warning border-white text-slate-950'
                              : 'bg-black/30 border-white/20 text-white'
                          }`}
                        >
                          {diff.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t-2 border-white/15 shrink-0">
                <Button
                  variant="success"
                  fullWidth
                  size="md"
                  disabled={isSubmitting}
                  onClick={() => onSubmit(draft)}
                >
                  {isSubmitting ? 'Applying...' : submitLabel}
                </Button>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GameSettingsModal;
