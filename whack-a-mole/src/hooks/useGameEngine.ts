import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COUNTDOWN_SECONDS,
  DIFFICULTY_CONFIG,
  GRID_SIZE,
  MOLE_POINTS,
  getComboLabel,
  getComboMultiplier,
  pickMoleType,
} from '../lib/constants';
import { loadHighScores, saveHighScore } from '../lib/storage';
import { soundEngine } from '../lib/sounds';
import type {
  Difficulty,
  GamePhase,
  GameStats,
  HighScoreEntry,
  MoleState,
  MoleType,
  ScorePopup,
} from '../types/game';

const rand = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

function createEmptyMoles(): MoleState[] {
  return Array.from({ length: GRID_SIZE }, (_, index) => ({
    index,
    type: 'normal' as MoleType,
    active: false,
    whacked: false,
  }));
}

export function useGameEngine(initialDifficulty: Difficulty = 'classic') {
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DIFFICULTY_CONFIG.classic.duration);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [moles, setMoles] = useState<MoleState[]>(createEmptyMoles);
  const [popups, setPopups] = useState<ScorePopup[]>([]);
  const [highScores, setHighScores] = useState<HighScoreEntry[]>(() => loadHighScores());
  const [stats, setStats] = useState<GameStats>({
    hits: 0,
    misses: 0,
    bombsHit: 0,
    goldenHits: 0,
    maxCombo: 0,
    accuracy: 0,
  });
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [shakeBoard, setShakeBoard] = useState(false);

  const phaseRef = useRef(phase);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const statsRef = useRef(stats);
  const moleTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const gameTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const popupId = useRef(0);
  const difficultyRef = useRef(difficulty);
  const elapsedRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const clearAllTimers = useCallback(() => {
    Object.values(moleTimers.current).forEach(clearTimeout);
    moleTimers.current = {};
    if (gameTimer.current) clearInterval(gameTimer.current);
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    gameTimer.current = null;
    countdownTimer.current = null;
  }, []);

  const addPopup = useCallback((index: number, value: number, label?: string) => {
    const id = ++popupId.current;
    setPopups((prev) => [...prev, { id, index, value, label }]);
    setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 900);
  }, []);

  const getDifficultyScale = useCallback(() => {
    const config = DIFFICULTY_CONFIG[difficultyRef.current];
    const progress = elapsedRef.current / config.duration;
    return 1 - progress * 0.45;
  }, []);

  const countActiveMoles = useCallback((list: MoleState[]) => {
    return list.filter((m) => m.active && !m.whacked).length;
  }, []);

  const hideMole = useCallback(
    (index: number, missed = false) => {
      if (!phaseRef.current || phaseRef.current !== 'playing') return;

      setMoles((prev) => {
        const mole = prev[index];
        if (!mole?.active || mole.whacked) return prev;

        if (missed && mole.type === 'bomb') {
          return prev.map((m, i) =>
            i === index ? { ...m, active: false, whacked: false } : m,
          );
        }

        if (missed && mole.type !== 'bomb') {
          comboRef.current = 0;
          setCombo(0);
          setStats((s) => ({ ...s, misses: s.misses + 1 }));
          soundEngine.play('miss');
        }

        return prev.map((m, i) =>
          i === index ? { ...m, active: false, whacked: false, type: 'normal' } : m,
        );
      });

      scheduleMoleRef.current(index);
    },
    [],
  );

  const popMoleRef = useRef<(index: number) => void>(() => {});
  const scheduleMoleRef = useRef<(index: number) => void>(() => {});

  popMoleRef.current = (index: number) => {
    if (phaseRef.current !== 'playing') return;

    const config = DIFFICULTY_CONFIG[difficultyRef.current];
    const scale = getDifficultyScale();

    setMoles((prev) => {
      if (countActiveMoles(prev) >= config.maxConcurrent) {
        scheduleMoleRef.current(index);
        return prev;
      }
      if (prev[index]?.active) {
        scheduleMoleRef.current(index);
        return prev;
      }

      const type = pickMoleType(config.goldenChance, config.bombChance);
      soundEngine.play('pop');

      const stayTime = rand(
        config.stayTime[0] * scale,
        config.stayTime[1] * scale,
      );

      if (moleTimers.current[index]) clearTimeout(moleTimers.current[index]);
      moleTimers.current[index] = setTimeout(() => hideMole(index, true), stayTime);

      return prev.map((m, i) =>
        i === index ? { ...m, active: true, whacked: false, type } : m,
      );
    });
  };

  scheduleMoleRef.current = (index: number) => {
    if (phaseRef.current !== 'playing') return;

    const config = DIFFICULTY_CONFIG[difficultyRef.current];
    const scale = getDifficultyScale();
    const delay = rand(config.spawnDelay[0] * scale, config.spawnDelay[1] * scale);

    if (moleTimers.current[index]) clearTimeout(moleTimers.current[index]);
    moleTimers.current[index] = setTimeout(() => popMoleRef.current(index), delay);
  };

  const startMoleLoop = useCallback(() => {
    for (let i = 0; i < GRID_SIZE; i++) {
      scheduleMoleRef.current(i);
    }
  }, []);

  const endGame = useCallback(() => {
    clearAllTimers();
    phaseRef.current = 'gameover';
    setPhase('gameover');
    setMoles(createEmptyMoles());

    const finalStats = statsRef.current;
    const accuracy =
      finalStats.hits + finalStats.misses > 0
        ? Math.round((finalStats.hits / (finalStats.hits + finalStats.misses)) * 100)
        : 0;

    const finalStatsWithAccuracy = { ...finalStats, accuracy };
    setStats(finalStatsWithAccuracy);

    soundEngine.play('gameover');

    const entry: HighScoreEntry = {
      score: scoreRef.current,
      combo: finalStats.maxCombo,
      accuracy,
      difficulty: difficultyRef.current,
      date: new Date().toISOString(),
    };

    const existing = loadHighScores();
    const previousBest =
      existing.find((h) => h.difficulty === difficultyRef.current)?.score ?? 0;
    setIsNewRecord(scoreRef.current > previousBest && scoreRef.current > 0);
    setHighScores(saveHighScore(entry));
  }, [clearAllTimers]);

  const beginPlaying = useCallback(() => {
    const config = DIFFICULTY_CONFIG[difficultyRef.current];
    elapsedRef.current = 0;
    phaseRef.current = 'playing';
    setPhase('playing');
    soundEngine.play('start');
    startMoleLoop();

    gameTimer.current = setInterval(() => {
      elapsedRef.current += 1;
      setTimeLeft((prev) => {
        if (prev <= 1) {
          endGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [endGame, startMoleLoop]);

  const startGame = useCallback(
    (selectedDifficulty?: Difficulty) => {
      clearAllTimers();
      const diff = selectedDifficulty ?? difficultyRef.current;
      const config = DIFFICULTY_CONFIG[diff];

      setDifficulty(diff);
      difficultyRef.current = diff;
      setScore(0);
      scoreRef.current = 0;
      setCombo(0);
      comboRef.current = 0;
      setTimeLeft(config.duration);
      setCountdown(COUNTDOWN_SECONDS);
      setMoles(createEmptyMoles());
      setPopups([]);
      setIsNewRecord(false);
      setStats({
        hits: 0,
        misses: 0,
        bombsHit: 0,
        goldenHits: 0,
        maxCombo: 0,
        accuracy: 0,
      });
      statsRef.current = {
        hits: 0,
        misses: 0,
        bombsHit: 0,
        goldenHits: 0,
        maxCombo: 0,
        accuracy: 0,
      };

      phaseRef.current = 'countdown';
      setPhase('countdown');
      soundEngine.play('countdown');

      let remaining = COUNTDOWN_SECONDS;
      countdownTimer.current = setInterval(() => {
        remaining -= 1;
        setCountdown(remaining);
        if (remaining > 0) {
          soundEngine.play('countdown');
        } else {
          if (countdownTimer.current) clearInterval(countdownTimer.current);
          beginPlaying();
        }
      }, 1000);
    },
    [beginPlaying, clearAllTimers],
  );

  const whack = useCallback(
    (index: number) => {
      if (phaseRef.current !== 'playing') return;

      setMoles((prev) => {
        const mole = prev[index];
        if (!mole?.active || mole.whacked) return prev;

        if (moleTimers.current[index]) clearTimeout(moleTimers.current[index]);

        const basePoints = MOLE_POINTS[mole.type];
        let nextCombo = comboRef.current;

        if (mole.type === 'bomb') {
          nextCombo = 0;
          comboRef.current = 0;
          setCombo(0);
          setScore((s) => Math.max(0, s + basePoints));
          scoreRef.current = Math.max(0, scoreRef.current + basePoints);
          setStats((s) => ({ ...s, bombsHit: s.bombsHit + 1 }));
          addPopup(index, basePoints, 'BOOM!');
          soundEngine.play('bomb');
          setShakeBoard(true);
          setTimeout(() => setShakeBoard(false), 300);
        } else {
          nextCombo += 1;
          comboRef.current = nextCombo;
          setCombo(nextCombo);

          const multiplier = getComboMultiplier(nextCombo);
          const points = Math.round(basePoints * multiplier);
          setScore((s) => s + points);
          scoreRef.current += points;

          setStats((s) => ({
            ...s,
            hits: s.hits + 1,
            goldenHits: mole.type === 'golden' ? s.goldenHits + 1 : s.goldenHits,
            maxCombo: Math.max(s.maxCombo, nextCombo),
          }));

          const label =
            mole.type === 'golden'
              ? `+${points} GOLD!`
              : multiplier > 1
                ? `+${points} x${multiplier}`
                : `+${points}`;

          addPopup(index, points, label);
          soundEngine.play(mole.type === 'golden' ? 'golden' : 'whack');

          const comboLabel = getComboLabel(nextCombo);
          if (comboLabel) soundEngine.play('combo');
        }

        moleTimers.current[index] = setTimeout(() => {
          setMoles((current) =>
            current.map((m, i) =>
              i === index ? { ...m, active: false, whacked: false, type: 'normal' } : m,
            ),
          );
          scheduleMoleRef.current(index);
        }, mole.type === 'bomb' ? 500 : 350);

        return prev.map((m, i) => (i === index ? { ...m, whacked: true } : m));
      });
    },
    [addPopup],
  );

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  return {
    phase,
    difficulty,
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
    config: DIFFICULTY_CONFIG[difficulty],
  };
}
