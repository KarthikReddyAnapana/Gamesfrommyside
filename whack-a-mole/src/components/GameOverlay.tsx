import { motion, AnimatePresence } from 'motion/react';
import { Crown, Play, RotateCcw, Star, Trophy, Target, Flame, Bomb } from 'lucide-react';
import { DIFFICULTY_CONFIG, getRank } from '../lib/constants';
import type { Difficulty, GamePhase, GameStats, HighScoreEntry } from '../types/game';
import { DifficultyPicker, StatPill } from './HUD';

interface GameOverlayProps {
  phase: GamePhase;
  score: number;
  countdown: number;
  difficulty: Difficulty;
  stats: GameStats;
  highScores: HighScoreEntry[];
  isNewRecord: boolean;
  onStart: (difficulty: Difficulty) => void;
  onSelectDifficulty: (d: Difficulty) => void;
  compact?: boolean;
}

export function GameOverlay({
  phase,
  score,
  countdown,
  difficulty,
  stats,
  highScores,
  isNewRecord,
  onStart,
  onSelectDifficulty,
  compact = false,
}: GameOverlayProps) {
  const show = phase === 'idle' || phase === 'countdown' || phase === 'gameover';
  if (!show) return null;

  const rank = getRank(score);
  const config = DIFFICULTY_CONFIG[difficulty];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-xl cursor-default p-3 md:p-4"
      >
        <motion.div
          initial={{ scale: 0.92, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.92, y: 20 }}
          className={`glass-panel-strong glass-noise glass-shine flex flex-col items-center text-center w-full relative overflow-hidden ${
            compact
              ? 'max-w-sm p-5 rounded-[2rem] max-h-[92dvh] overflow-y-auto'
              : 'max-w-md p-6 md:p-10 rounded-[2.5rem]'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),transparent_60%)] pointer-events-none" />

          {phase === 'countdown' ? (
            <div className={`relative z-10 ${compact ? 'py-8' : 'py-12'}`}>
              <p className="text-emerald-300/70 uppercase tracking-[0.3em] text-xs font-bold mb-4">
                Get Ready
              </p>
              <motion.div
                key={countdown}
                initial={{ scale: 2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                className={`font-display text-white drop-shadow-[0_0_30px_rgba(251,191,36,0.5)] ${
                  compact ? 'text-7xl' : 'text-8xl md:text-9xl'
                }`}
              >
                {countdown || 'GO!'}
              </motion.div>
            </div>
          ) : (
            <>
              <div
                className={`mb-4 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-xl relative z-10 border border-amber-200/25 ${
                  compact ? 'w-16 h-16' : 'w-20 h-20 mb-5'
                }`}
              >
                {phase === 'gameover' ? (
                  <Trophy size={compact ? 32 : 40} className="text-white" />
                ) : (
                  <Play size={compact ? 32 : 40} className="text-white ml-1" fill="currentColor" />
                )}
              </div>

              <div className="relative z-10 w-full">
                {phase === 'gameover' ? (
                  <>
                    {isNewRecord && (
                      <motion.div
                        initial={{ y: -10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="flex items-center justify-center gap-2 mb-3 text-amber-300 font-black uppercase text-xs tracking-widest"
                      >
                        <Crown size={16} />
                        New High Score!
                        <Crown size={16} />
                      </motion.div>
                    )}

                    <h2
                      className={`font-display text-white uppercase tracking-wide mb-1 ${
                        compact ? 'text-2xl' : 'text-3xl md:text-4xl'
                      }`}
                    >
                      Time&apos;s Up!
                    </h2>
                    <p className="text-emerald-300/80 text-sm font-semibold mb-1">{rank.title}</p>

                    <div className="flex justify-center gap-1 mb-3">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={18}
                          className={
                            i < rank.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-emerald-800/80 fill-emerald-800/80'
                          }
                        />
                      ))}
                    </div>

                    <div
                      className={`font-black text-transparent bg-clip-text bg-gradient-to-br from-amber-200 to-orange-500 mb-4 leading-none ${
                        compact ? 'text-5xl' : 'text-6xl md:text-7xl'
                      }`}
                    >
                      {score}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <StatPill icon={Target} label="Accuracy" value={`${stats.accuracy}%`} />
                      <StatPill icon={Flame} label="Max Combo" value={`${stats.maxCombo}x`} />
                      <StatPill icon={Trophy} label="Hits" value={stats.hits} />
                      <StatPill icon={Bomb} label="Bombs Hit" value={stats.bombsHit} />
                    </div>
                  </>
                ) : (
                  <>
                    <h2
                      className={`font-display text-white mb-2 uppercase tracking-wide ${
                        compact ? 'text-3xl' : 'text-4xl md:text-5xl'
                      }`}
                    >
                      Ready?
                    </h2>
                    <p className="text-emerald-300/75 mb-4 text-sm leading-relaxed px-1">
                      Whack moles, chain combos, grab golden moles, dodge bombs.
                    </p>

                    <div className="mb-4 w-full">
                      <p className="text-[10px] uppercase tracking-widest text-emerald-400/60 font-bold mb-2">
                        Difficulty
                      </p>
                      <DifficultyPicker selected={difficulty} onSelect={onSelectDifficulty} />
                      <p className="text-xs text-emerald-400/50 mt-2">{config.description}</p>
                    </div>
                  </>
                )}

                {phase === 'idle' && highScores.length > 0 && (
                  <div className="mb-4 w-full text-left">
                    <p className="text-[10px] uppercase tracking-widest text-emerald-400/60 font-bold mb-2 text-center">
                      Leaderboard
                    </p>
                    <div className="glass-pill rounded-xl overflow-hidden">
                      {highScores.slice(0, 5).map((entry, i) => (
                        <div
                          key={`${entry.date}-${i}`}
                          className="flex items-center justify-between px-3 py-2 text-xs border-b border-white/5 last:border-0"
                        >
                          <span className="font-bold text-emerald-400/70">#{i + 1}</span>
                          <span className="font-black text-white tabular-nums">{entry.score}</span>
                          <span className="text-emerald-500/70 capitalize">{entry.difficulty}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onStart(difficulty)}
                  className="w-full bg-gradient-to-b from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-orange-950 font-black text-base md:text-lg py-3.5 md:py-4 px-8 rounded-2xl uppercase tracking-widest shadow-[0_6px_0_#9a3412,0_15px_30px_rgba(0,0,0,0.35)] active:shadow-[0_0_0_#9a3412,0_4px_8px_rgba(0,0,0,0.35)] active:translate-y-[6px] transition-all flex items-center justify-center gap-3 border border-orange-300/40 cursor-pointer"
                >
                  {phase === 'gameover' ? <RotateCcw size={22} /> : <Play size={22} fill="currentColor" />}
                  {phase === 'gameover' ? 'Play Again' : 'Start Game'}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
