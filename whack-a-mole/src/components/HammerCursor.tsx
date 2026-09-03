import { motion } from 'motion/react';

interface HammerCursorProps {
  x: number;
  y: number;
  hitting: boolean;
  compact?: boolean;
}

export function HammerCursor({ x, y, hitting, compact = false }: HammerCursorProps) {
  const scale = compact ? 0.72 : 1;
  const width = 88 * scale;
  const height = 108 * scale;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="fixed pointer-events-none z-[100]"
      style={{ left: x, top: y }}
    >
      <div
        className="relative origin-bottom-right transition-transform duration-[60ms] ease-out"
        style={{
          transform: hitting
            ? `rotate(-65deg) translate(${-12 * scale}px, ${24 * scale}px)`
            : `rotate(-12deg)`,
          width: `${width}px`,
          height: `${height}px`,
          left: `${12 * scale}px`,
          top: `${-44 * scale}px`,
        }}
      >
        <div
          className="absolute bottom-0 right-2 bg-[#643216] rounded-sm border-l-[3px] border-[#8b4513] shadow-[inset_-2px_0_5px_rgba(0,0,0,0.5),3px_3px_5px_rgba(0,0,0,0.3)]"
          style={{ width: 20 * scale, height: 88 * scale }}
        />
        <div
          className="absolute top-0 right-0 bg-gradient-to-b from-slate-300 to-slate-500 rounded-xl border-b-[5px] border-slate-700 shadow-[0_10px_15px_rgba(0,0,0,0.5),inset_0_2px_5px_rgba(255,255,255,0.7)]"
          style={{ width: 96 * scale, height: 48 * scale }}
        >
          <div
            className="absolute bg-slate-300 rounded-sm border-b-4 border-slate-500 shadow-sm z-10"
            style={{ left: -8 * scale, width: 16 * scale, height: 40 * scale }}
          />
          <div
            className="absolute bg-slate-500 rounded-sm border-b-4 border-slate-700 shadow-sm z-10"
            style={{ right: -8 * scale, width: 16 * scale, height: 40 * scale }}
          />
        </div>
        {hitting && (
          <motion.div
            initial={{ scale: 0, opacity: 0.8 }}
            animate={{ scale: 2.5, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute rounded-full border-2 border-amber-300/60"
            style={{
              top: 8 * scale,
              right: 32 * scale,
              width: 32 * scale,
              height: 32 * scale,
            }}
          />
        )}
      </div>
    </motion.div>
  );
}
