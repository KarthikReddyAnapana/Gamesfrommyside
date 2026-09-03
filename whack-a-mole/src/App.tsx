import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AmbientBackground, CountdownFlash } from './components/Effects';
import { GameBoard } from './components/GameBoard';
import { GameOverlay } from './components/GameOverlay';
import { HammerCursor } from './components/HammerCursor';
import { ComboBanner, HUD } from './components/HUD';
import { useDisplayMode } from './hooks/useDisplayMode';
import { useGameEngine } from './hooks/useGameEngine';
import { getBestScore, loadSoundPreference, saveSoundPreference } from './lib/storage';
import { soundEngine } from './lib/sounds';
import type { Difficulty } from './types/game';

export default function App() {
  const {
    phase,
    score,
    combo,
    timeLeft,
    countdown,
    moles,
    popups,
    stats,
    highScores,
    isNewRecord,
    shakeBoard,
    startGame,
    whack,
    config,
  } = useGameEngine('classic');

  const { mode, isCoarsePointer, isCompact } = useDisplayMode();
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('classic');
  const [soundEnabled, setSoundEnabled] = useState(loadSoundPreference);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [isHitting, setIsHitting] = useState(false);
  const [bestScore, setBestScore] = useState(() => getBestScore());

  const isPlaying = phase === 'playing';
  const showHammer = isPlaying && !isCoarsePointer;

  useEffect(() => {
    setBestScore(getBestScore(selectedDifficulty));
  }, [selectedDifficulty, highScores]);

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
    saveSoundPreference(soundEnabled);
  }, [soundEnabled]);

  const handlePointer = useCallback(
    (e: PointerEvent) => {
      if (!isPlaying) return;
      setCursorPos({ x: e.clientX, y: e.clientY });
    },
    [isPlaying],
  );

  useEffect(() => {
    if (!isPlaying) return;

    const onDown = () => setIsHitting(true);
    const onUp = () => setIsHitting(false);

    window.addEventListener('pointermove', handlePointer);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);

    return () => {
      window.removeEventListener('pointermove', handlePointer);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isPlaying, handlePointer]);

  const handleStart = (d: Difficulty) => {
    soundEngine.setEnabled(soundEnabled);
    startGame(d);
  };

  return (
    <div
      className={`h-dvh w-full flex flex-col items-center justify-center font-sans tracking-tight overflow-hidden text-neutral-100 select-none ${
        showHammer ? 'cursor-none' : ''
      }`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 15%, #047857 0%, #022c22 42%, #011a14 100%)',
      }}
    >
      <AmbientBackground compact={isCompact} />

      <CountdownFlash countdown={countdown} phase={phase} />

      <AnimatePresence>
        {showHammer && (
          <HammerCursor
            x={cursorPos.x}
            y={cursorPos.y}
            hitting={isHitting}
            compact={isCompact}
          />
        )}
      </AnimatePresence>

      <ComboBanner combo={combo} compact={isCompact} />

      <div
        className={`w-full flex flex-col items-center z-10 ${
          isCompact ? 'max-w-3xl px-3 py-2 gap-1' : 'max-w-4xl px-4 md:px-6 gap-2'
        }`}
      >
        <HUD
          score={score}
          combo={combo}
          timeLeft={timeLeft}
          totalDuration={config.duration}
          bestScore={bestScore}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          phase={phase}
          compact={isCompact}
        />

        <GameBoard
          moles={moles}
          popups={popups}
          isPlaying={isPlaying}
          shake={shakeBoard}
          onWhack={whack}
          isCoarsePointer={isCoarsePointer}
          compact={isCompact}
          mode={mode}
        />

        <GameOverlay
          phase={phase}
          score={score}
          countdown={countdown}
          difficulty={selectedDifficulty}
          stats={stats}
          highScores={highScores}
          isNewRecord={isNewRecord}
          onStart={handleStart}
          onSelectDifficulty={setSelectedDifficulty}
          compact={isCompact}
        />
      </div>
    </div>
  );
}
