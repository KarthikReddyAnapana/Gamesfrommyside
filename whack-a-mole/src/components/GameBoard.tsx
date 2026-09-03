import { motion, AnimatePresence } from 'motion/react';
import type { ScorePopup } from '../types/game';
import { MoleHole } from './MoleHole';
import type { MoleState } from '../types/game';
import type { DisplayMode } from '../hooks/useDisplayMode';

interface GameBoardProps {
  moles: MoleState[];
  popups: ScorePopup[];
  isPlaying: boolean;
  shake: boolean;
  onWhack: (index: number) => void;
  isCoarsePointer?: boolean;
  compact?: boolean;
  mode?: DisplayMode;
}

export function GameBoard({
  moles,
  popups,
  isPlaying,
  shake,
  onWhack,
  isCoarsePointer = false,
  compact = false,
}: GameBoardProps) {
  return (
    <div className="board-scale-wrapper w-full max-w-3xl">
      <div
        className={`relative w-full [perspective:1200px] ${
          compact ? 'mt-1 mb-2' : 'mt-6 mb-12 md:mb-16'
        } ${shake ? 'animate-shake' : ''}`}
      >
        <div className="absolute -inset-3 rounded-[3rem] bg-emerald-400/8 blur-2xl pointer-events-none" />

        <div
          className={`board-3d grid grid-cols-3 glass-panel-strong glass-noise glass-shine rounded-[2rem] md:rounded-[3rem] shadow-[0_40px_80px_rgba(0,0,0,0.5)] border-b-[14px] border-emerald-950/80 border-x border-t border-white/10 ${
            compact
              ? 'gap-y-4 gap-x-2 p-4 md:p-6'
              : 'gap-y-10 md:gap-y-14 gap-x-4 md:gap-x-10 p-8 md:p-14'
          }`}
          style={{
            background:
              'linear-gradient(180deg, rgba(16,185,129,0.35) 0%, rgba(6,78,59,0.55) 100%)',
          }}
        >
          {moles.map((mole) => (
            <div key={mole.index} className="relative">
              <MoleHole
                mole={mole}
                onWhack={onWhack}
                isPlaying={isPlaying}
                isCoarsePointer={isCoarsePointer}
                compact={compact}
              />

              <AnimatePresence>
                {popups
                  .filter((p) => p.index === mole.index)
                  .map((popup) => (
                    <motion.div
                      key={popup.id}
                      initial={{ opacity: 0, y: 10, scale: 0.5 }}
                      animate={{ opacity: 1, y: -36, scale: 1 }}
                      exit={{ opacity: 0, y: -60, scale: 0.8 }}
                      className={`absolute left-1/2 -translate-x-1/2 top-0 z-30 font-black whitespace-nowrap pointer-events-none ${
                        compact ? 'text-xs' : 'text-sm md:text-base'
                      }`}
                    >
                      <span
                        className={`glass-pill px-2 py-0.5 rounded-lg ${
                          popup.value < 0 ? 'text-red-300' : 'text-amber-200'
                        }`}
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}
                      >
                        {popup.label ?? (popup.value > 0 ? `+${popup.value}` : popup.value)}
                      </span>
                    </motion.div>
                  ))}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
