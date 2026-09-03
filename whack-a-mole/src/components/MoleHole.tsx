import { motion } from 'motion/react';
import { Bomb, Sparkles, Star } from 'lucide-react';
import type { MoleState } from '../types/game';

interface MoleHoleProps {
  mole: MoleState;
  onWhack: (index: number) => void;
  isPlaying: boolean;
  isCoarsePointer?: boolean;
  compact?: boolean;
}

export function MoleHole({
  mole,
  onWhack,
  isPlaying,
  isCoarsePointer = false,
  compact = false,
}: MoleHoleProps) {
  const { index, active, whacked, type } = mole;
  const isGolden = type === 'golden';
  const isBomb = type === 'bomb';

  return (
    <div
      className="mole-hit-area relative w-full aspect-square mx-auto flex flex-col items-center justify-end"
      style={{ maxWidth: compact ? 'clamp(64px, 9vw, 100px)' : 'clamp(80px, 10vw, 128px)' }}
      data-coarse={isCoarsePointer ? 'true' : 'false'}
    >
      <div className="absolute w-full h-[40%] bottom-[15%] bg-[#120a05] rounded-[50%] shadow-[inset_0_-5px_10px_rgba(0,0,0,1),inset_0_5px_10px_rgba(0,0,0,1)] border border-emerald-900/60 z-0" />

      <div className="absolute w-[75%] h-[110%] bottom-[25%] overflow-hidden z-10 rounded-t-full">
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: active ? (whacked ? '15%' : '4%') : '100%' }}
          transition={{
            type: 'spring',
            stiffness: isBomb ? 500 : 420,
            damping: whacked ? 18 : 24,
          }}
          className={`absolute w-full h-full flex items-end justify-center pointer-events-auto transition-transform ${
            active && !whacked && isPlaying
              ? isCoarsePointer
                ? 'active:scale-95'
                : 'cursor-none hover:scale-[1.03]'
              : ''
          }`}
          onPointerDown={() => onWhack(index)}
        >
          <div
            className={`relative w-full h-[95%] rounded-t-[40px] flex flex-col items-center overflow-hidden shadow-[inset_-4px_0_12px_rgba(0,0,0,0.6),inset_4px_0_12px_rgba(255,255,255,0.2)] ${
              isGolden
                ? 'bg-gradient-to-r from-amber-700 via-yellow-500 to-amber-800'
                : isBomb
                  ? 'bg-gradient-to-r from-zinc-700 via-neutral-600 to-zinc-800'
                  : 'bg-gradient-to-r from-[#5c2a13] via-[#a0522d] to-[#4a210f]'
            }`}
          >
            {isGolden && active && !whacked && (
              <motion.div
                animate={{ opacity: [0.3, 0.7, 0.3] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
                className="absolute inset-0 bg-gradient-to-t from-amber-300/30 to-transparent pointer-events-none"
              />
            )}

            <div
              className={`relative w-full flex flex-col items-center justify-start gap-1 flex-grow ${
                compact ? 'pt-3' : 'pt-4 md:pt-6'
              }`}
            >
              {whacked ? (
                <div className={`flex ${compact ? 'gap-2 mt-1' : 'gap-3 md:gap-4 mt-2'}`}>
                  <span
                    className={`text-black font-black leading-none rotate-45 ${
                      compact ? 'text-lg' : 'text-xl md:text-2xl'
                    }`}
                  >
                    X
                  </span>
                  <span
                    className={`text-black font-black leading-none -rotate-45 ${
                      compact ? 'text-lg' : 'text-xl md:text-2xl'
                    }`}
                  >
                    X
                  </span>
                </div>
              ) : isBomb ? (
                <div className="mt-1 p-1.5 rounded-full bg-red-500/20 border border-red-400/40">
                  <Bomb size={compact ? 18 : 22} className="text-red-200" />
                </div>
              ) : isGolden ? (
                <div className="mt-1 flex items-center gap-1">
                  <Sparkles size={compact ? 14 : 18} className="text-amber-100" />
                  <Star
                    size={compact ? 13 : 16}
                    className="text-yellow-200 fill-yellow-200"
                  />
                  <Sparkles size={compact ? 14 : 18} className="text-amber-100" />
                </div>
              ) : (
                <div className={`flex ${compact ? 'gap-2 mt-1' : 'gap-3 md:gap-4 mt-2'}`}>
                  {[0, 1].map((eye) => (
                    <div
                      key={eye}
                      className={`bg-black rounded-full overflow-hidden relative shadow-sm ${
                        compact ? 'w-2.5 h-2.5' : 'w-3 h-3 md:w-4 md:h-4'
                      }`}
                    >
                      <div
                        className={`absolute top-[1px] right-[1px] bg-white rounded-full ${
                          compact ? 'w-[3px] h-[3px]' : 'w-[3px] h-[3px] md:w-[5px] md:h-[5px]'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              )}

              {!isBomb && (
                <div
                  className={`bg-pink-300 rounded-[50%] shadow-[inset_0_-2px_4px_rgba(0,0,0,0.2)] flex justify-center items-start pt-[2px] ${
                    compact ? 'w-5 h-3 mt-1' : 'w-6 h-4 md:w-8 md:h-5 mt-1 md:mt-2'
                  } ${whacked ? 'rotate-12 scale-110' : ''}`}
                >
                  <div
                    className={`bg-pink-200 rounded-full opacity-80 ${
                      compact ? 'w-2.5 h-1' : 'w-3 h-1.5 md:w-4 md:h-2'
                    }`}
                  />
                </div>
              )}
            </div>

            <div className="absolute bottom-[-10px] w-[70%] h-[40%] bg-[#ab5d35] rounded-t-[30px] opacity-90 shadow-[inset_0_5px_8px_rgba(0,0,0,0.2)]" />

            <div
              className={`absolute -top-2 w-[110%] rounded-t-[40px] border-b-4 shadow-[0_5px_10px_rgba(0,0,0,0.3)] z-10 ${
                compact ? 'h-[28px]' : 'h-[35px] md:h-[45px]'
              } ${
                isGolden
                  ? 'bg-gradient-to-b from-yellow-300 to-amber-500 border-amber-700'
                  : isBomb
                    ? 'bg-gradient-to-b from-zinc-400 to-zinc-600 border-zinc-800'
                    : 'bg-gradient-to-b from-yellow-400 to-yellow-500 border-yellow-700'
              }`}
            >
              <div
                className={`absolute -top-1 left-1/2 -translate-x-1/2 bg-slate-200 rounded-full border-[3px] border-slate-400 shadow-[inset_0_0_5px_rgba(0,0,0,0.5)] flex items-center justify-center ${
                  compact ? 'w-5 h-5' : 'w-6 h-6 md:w-8 md:h-8'
                }`}
              >
                <div
                  className={`bg-yellow-100 rounded-full blur-[1px] ${
                    compact ? 'w-2 h-2' : 'w-3 h-3 md:w-4 md:h-4'
                  }`}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="absolute w-[125%] h-[50%] bottom-[3%] -ml-[12.5%] border-[10px] md:border-[12px] border-[#4a2411] rounded-[50%] border-t-transparent border-r-[#2d1509] border-l-[#3a1a0c] z-20 pointer-events-none drop-shadow-[0_15px_10px_rgba(0,0,0,0.6)]" />
      <div className="absolute w-full h-[30%] bottom-[-5%] bg-black/60 rounded-[50%] blur-lg -z-10 translate-y-2 scale-125 pointer-events-none" />
    </div>
  );
}
