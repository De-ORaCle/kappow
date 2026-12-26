import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Question, X, Trophy, UsersThree, Lightning } from '@phosphor-icons/react';
import { useLocation } from 'react-router-dom';
import Button from './Button';
import Card from './Card';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [showInstructions, setShowInstructions] = React.useState(false);
  const location = useLocation();
  const isGameRoute = location.pathname.startsWith('/game/');

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-[#7B2CBF]">
      {/* Global Background Pattern */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-35"
        style={{
          backgroundImage: 'url(/assets/bg-purple.svg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      {/* Subtle Halftone Global Texture */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-[0.04] bg-[url('/assets/halftone.svg')] bg-[length:180px]" />

      {/* Header (hidden on active game screen since GameView has its own HUD) */}
      {!isGameRoute && (
        <header className="relative z-40 w-full max-w-5xl mx-auto flex items-center justify-between px-3 py-3 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={() => (window.location.href = '/')}
            className="text-xl sm:text-3xl font-heading tracking-tight text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.35)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Kapoww!
          </button>

          <button
            type="button"
            aria-label="How to play"
            onClick={() => setShowInstructions(true)}
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl bg-white border-[3px] border-white text-[#5B1F91] shadow-[0_4px_0_0_rgba(0,0,0,0.3)] hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <Question size={20} weight="bold" />
          </button>
        </header>
      )}

      <main className="relative z-10 flex-1 flex flex-col w-full">
        {children}
      </main>

      {!isGameRoute && (
        <footer className="relative z-20 py-4 px-3 text-center">
          <p className="text-white/60 font-sans font-semibold text-xs">
            &copy; 2026 Kapoww! by VersionPhi
          </p>
        </footer>
      )}

      {/* How to Play Modal */}
      <AnimatePresence>
        {showInstructions && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={() => setShowInstructions(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 16 }}
              className="w-full max-w-2xl my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <Card variant="purple" innerClassName="p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-xl sm:text-3xl font-heading text-white">
                    How to Play
                  </h2>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setShowInstructions(false)}
                    className="w-9 h-9 rounded-xl bg-kapoww-orange text-white border-[3px] border-white shadow-[0_4px_0_0_#C96D00] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X size={18} weight="bold" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
                  <div className="p-3.5 rounded-2xl bg-black/25 border-2 border-white/20">
                    <div className="flex items-center gap-2 mb-1.5 text-kapoww-warning">
                      <Lightning size={20} weight="fill" />
                      <h3 className="text-sm font-heading text-white">Quiz Mode</h3>
                    </div>
                    <p className="text-xs sm:text-sm text-white/85 font-sans leading-snug">
                      Answer fast for speed bonuses. Highest total score at the end takes the crown.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/25 border-2 border-white/20">
                    <div className="flex items-center gap-2 mb-1.5 text-kapoww-orange">
                      <Trophy size={20} weight="fill" />
                      <h3 className="text-sm font-heading text-white">Tournament</h3>
                    </div>
                    <p className="text-xs sm:text-sm text-white/85 font-sans leading-snug">
                      Up to 4 elimination rounds. Lowest scorers are knocked out each round until 1 winner remains.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/25 border-2 border-white/20">
                    <div className="flex items-center gap-2 mb-1.5 text-kapoww-blue">
                      <UsersThree size={20} weight="fill" />
                      <h3 className="text-sm font-heading text-white">Team Voting</h3>
                    </div>
                    <p className="text-xs sm:text-sm text-white/85 font-sans leading-snug">
                      Majority vote wins. Ties split points. Unsure? Hit &ldquo;I Don&rsquo;t Know&rdquo; or abstain &mdash; it won&rsquo;t hurt your team.
                    </p>
                  </div>
                </div>

                <Button
                  variant="success"
                  fullWidth
                  size="md"
                  onClick={() => setShowInstructions(false)}
                >
                  Got It!
                </Button>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Layout;
