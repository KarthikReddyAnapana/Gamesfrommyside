import { useEffect, useState } from 'react';

export type DisplayMode = 'kiosk' | 'laptop' | 'mobile';

function computeMode(): DisplayMode {
  const h = window.innerHeight;
  const w = window.innerWidth;
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  if (w < 640) return 'mobile';
  if (coarse && h >= 850) return 'kiosk';
  return 'laptop';
}

export function useDisplayMode() {
  const [mode, setMode] = useState<DisplayMode>(computeMode);
  const [isCoarsePointer, setIsCoarsePointer] = useState(() =>
    window.matchMedia('(pointer: coarse)').matches,
  );

  useEffect(() => {
    const update = () => {
      setMode(computeMode());
      setIsCoarsePointer(window.matchMedia('(pointer: coarse)').matches);
    };

    window.addEventListener('resize', update);
    const coarseMq = window.matchMedia('(pointer: coarse)');
    coarseMq.addEventListener('change', update);

    return () => {
      window.removeEventListener('resize', update);
      coarseMq.removeEventListener('change', update);
    };
  }, []);

  const isCompact = mode === 'laptop' || mode === 'mobile';

  return { mode, isCoarsePointer, isCompact, isKiosk: mode === 'kiosk' };
}
