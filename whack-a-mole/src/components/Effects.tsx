import { useEffect, useState } from 'react';
import { motion } from 'motion/react';

interface AmbientProps {
  count?: number;
  compact?: boolean;
}

export function AmbientBackground({ count, compact = false }: AmbientProps) {
  const particleCount = count ?? (compact ? 10 : 18);
  const [particles, setParticles] = useState<
    { id: number; x: number; delay: number; duration: number; size: number }[]
  >([]);

  useEffect(() => {
    setParticles(
      Array.from({ length: particleCount }, (_, id) => ({
        id,
        x: Math.random() * 100,
        delay: Math.random() * 5,
        duration: 8 + Math.random() * 12,
        size: 2 + Math.random() * 4,
      })),
    );
  }, [particleCount]);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <div className="absolute top-[10%] left-[15%] w-64 h-64 rounded-full bg-emerald-400/8 blur-[80px]" />
      <div className="absolute top-[20%] right-[10%] w-48 h-48 rounded-full bg-amber-400/6 blur-[60px]" />
      <div className="absolute bottom-[20%] left-[30%] w-56 h-56 rounded-full bg-teal-500/6 blur-[70px]" />

      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-emerald-200/15"
          style={{
            left: `${p.x}%`,
            bottom: '-10px',
            width: p.size,
            height: p.size,
          }}
          animate={{ y: [0, -(window.innerHeight + 50)], opacity: [0, 0.5, 0] }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: 'linear',
          }}
        />
      ))}

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,185,129,0.14),transparent_55%)]" />
      <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent" />
    </div>
  );
}

export function CountdownFlash({ countdown, phase }: { countdown: number; phase: string }) {
  if (phase !== 'countdown') return null;

  return (
    <motion.div
      key={countdown}
      initial={{ opacity: 0.25 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
      className="fixed inset-0 bg-amber-300/8 pointer-events-none z-[150]"
    />
  );
}
