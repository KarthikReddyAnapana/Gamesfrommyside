import { motion, AnimatePresence } from 'motion/react';
import { Clock, Flame, Target, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { getComboLabel } from '../lib/constants';
import type { Difficulty } from '../types/game';

interface HUDProps {
  score: number;
  combo: number;
  timeLeft: number;
  totalDuration: number;
  bestScore: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  phase: string;
  compact?: boolean;
}

export function HUD({
  score,
  combo,
  timeLeft,
  totalDuration,
  bestScore,
  soundEnabled,
  onToggleSound,
  phase,
  compact = false,
}: HUDProps) {
  const progress = (timeLeft / totalDuration) * 100;
  const comboLabel = getComboLabel(combo);
  const urgent = timeLeft <= 5 && phase === 'playing';

  return (
    <header
      className={`glass-panel glass-noise glass-shine w-full rounded-2xl md:rounded-[2rem] ${
        compact ? 'p-2.5 mt-1 gap-2' : 'p-4 md:p-5 mt-4 md:mt-2 gap-3'
      } flex flex-col`}
    >
      <div
        className={`flex items-center justify-between ${
          compact ? 'flex-row gap-2' : 'flex-col md:flex-row gap-4'
        }`}
      >
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          <div
            className={`rounded-xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shadow-lg text-white shrink-0 ${
              compact ? 'w-9 h-9' : 'w-12 h-12 rounded-2xl'
            }`}
          >
            <Trophy size={compact ? 18 : 24} />
          </div>
          <div>
            <div className="text-emerald-300/60 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.18em]">
              Score
            </div>
            <motion.div
              key={score}
              initial={{ scale: 1.12, color: '#fde68a' }}
              animate={{ scale: 1, color: '#ffffff' }}
              className={`font-black tabular-nums leading-none ${
                compact ? 'text-2xl' : 'text-3xl md:text-4xl'
              }`}
            >
              {score}
            </motion.div>
            {bestScore > 0 && (
              <div className="text-[9px] text-emerald-400/70 font-semibold">Best {bestScore}</div>
            )}
          </div>
        </div>

        {!compact && (
          <div className="hidden md:flex flex-col items-center">
            <h1 className="text-2xl md:text-3xl font-display uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-orange-500">
              Whack-a-Mole
            </h1>
            <span className="text-[10px] uppercase tracking-[0.35em] text-emerald-400/50 font-bold">
              3D Arcade
            </span>
          </div>
        )}

        {compact && (
          <h1 className="font-display text-lg uppercase tracking-wide text-transparent bg-clip-text bg-gradient-to-b from-amber-100 to-orange-400">
            Whack-a-Mole
          </h1>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <AnimatePresence mode="wait">
            {combo >= 2 && phase === 'playing' && (
              <motion.div
                key={combo}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                className="glass-pill flex items-center gap-1.5 px-2 py-1 rounded-full"
              >
                <Flame size={14} className="text-orange-400" />
                <span className="text-xs font-black text-orange-200 tabular-nums">{combo}x</span>
                {comboLabel && !compact && (
                  <span className="text-[9px] font-bold uppercase text-orange-300/80 hidden sm:inline">
                    {comboLabel}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="text-right">
            <div className="text-emerald-300/60 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.18em]">
              Time
            </div>
            <div
              className={`font-black tabular-nums leading-none ${
                compact ? 'text-2xl' : 'text-3xl md:text-4xl'
              } ${urgent ? 'text-red-400 animate-pulse' : 'text-white'}`}
            >
              {timeLeft}s
            </div>
          </div>

          <div
            className={`rounded-xl flex items-center justify-center shadow-lg text-white shrink-0 ${
              compact ? 'w-9 h-9' : 'w-12 h-12 rounded-2xl'
            } ${
              urgent
                ? 'bg-gradient-to-br from-red-500 to-rose-700'
                : 'bg-gradient-to-br from-blue-400 to-indigo-600'
            }`}
          >
            <Clock size={compact ? 18 : 24} />
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            className={`glass-button flex items-center justify-center text-emerald-200 cursor-pointer shrink-0 ${
              compact ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl'
            }`}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
      </div>

      <div className="relative h-1.5 rounded-full glass-track overflow-hidden">
        <motion.div
          className={`absolute inset-y-0 left-0 rounded-full ${
            urgent
              ? 'bg-gradient-to-r from-red-500 to-rose-400 shadow-[0_0_12px_rgba(239,68,68,0.5)]'
              : 'bg-gradient-to-r from-emerald-400 to-amber-400 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
          }`}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      </div>
    </header>
  );
}

interface DifficultyPickerProps {
  selected: Difficulty;
  onSelect: (d: Difficulty) => void;
  disabled?: boolean;
}

export function DifficultyPicker({ selected, onSelect, disabled }: DifficultyPickerProps) {
  const options: Difficulty[] = ['casual', 'classic', 'hardcore'];

  return (
    <div className="grid grid-cols-3 gap-2 w-full">
      {options.map((d) => {
        const active = selected === d;
        return (
          <button
            key={d}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(d)}
            className={`py-2.5 px-2 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              active
                ? 'bg-amber-400/25 border border-amber-400/50 text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.2)] backdrop-blur-sm'
                : 'glass-button text-emerald-300/70'
            }`}
          >
            {d}
          </button>
        );
      })}
    </div>
  );
}

export function StatPill({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Target;
  label: string;
  value: string | number;
}) {
  return (
    <div className="glass-pill flex items-center gap-2 px-3 py-2 rounded-xl">
      <Icon size={14} className="text-emerald-400 shrink-0" />
      <div>
        <div className="text-[9px] uppercase tracking-wider text-emerald-400/60 font-bold">{label}</div>
        <div className="text-sm font-black text-white tabular-nums">{value}</div>
      </div>
    </div>
  );
}

export function ComboBanner({ combo, compact = false }: { combo: number; compact?: boolean }) {
  const label = getComboLabel(combo);
  if (!label || combo < 5) return null;

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`fixed left-1/2 -translate-x-1/2 z-[90] pointer-events-none ${
        compact ? 'top-[22%]' : 'top-1/3'
      }`}
    >
      <div className="glass-panel-strong glass-noise flex items-center gap-2 px-5 py-2.5 rounded-2xl border-orange-400/30 shadow-[0_0_40px_rgba(249,115,22,0.35)]">
        <Zap size={compact ? 20 : 24} className="text-yellow-200 fill-yellow-200" />
        <span
          className={`font-display uppercase text-white tracking-wide ${
            compact ? 'text-xl' : 'text-2xl md:text-3xl'
          }`}
        >
          {label}
        </span>
        <span className="text-base font-black text-yellow-100">{combo}x</span>
      </div>
    </motion.div>
  );
}
