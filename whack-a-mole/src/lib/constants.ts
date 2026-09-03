import type { Difficulty, MoleType } from '../types/game';

export const GRID_SIZE = 9;
export const COUNTDOWN_SECONDS = 3;

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string;
    duration: number;
    description: string;
    spawnDelay: [number, number];
    stayTime: [number, number];
    goldenChance: number;
    bombChance: number;
    maxConcurrent: number;
  }
> = {
  casual: {
    label: 'Casual',
    duration: 45,
    description: 'Relaxed pace — great for warming up.',
    spawnDelay: [800, 2800],
    stayTime: [900, 1800],
    goldenChance: 0.12,
    bombChance: 0.06,
    maxConcurrent: 2,
  },
  classic: {
    label: 'Classic',
    duration: 30,
    description: 'Balanced arcade action.',
    spawnDelay: [500, 2400],
    stayTime: [650, 1400],
    goldenChance: 0.1,
    bombChance: 0.08,
    maxConcurrent: 3,
  },
  hardcore: {
    label: 'Hardcore',
    duration: 25,
    description: 'Lightning-fast moles. No mercy.',
    spawnDelay: [300, 1600],
    stayTime: [450, 950],
    goldenChance: 0.08,
    bombChance: 0.12,
    maxConcurrent: 4,
  },
};

export const MOLE_POINTS: Record<MoleType, number> = {
  normal: 10,
  golden: 50,
  bomb: -25,
};

export const COMBO_THRESHOLDS = [
  { combo: 3, label: 'Nice!', multiplier: 1 },
  { combo: 5, label: 'On Fire!', multiplier: 1.5 },
  { combo: 10, label: 'Unstoppable!', multiplier: 2 },
  { combo: 15, label: 'Legendary!', multiplier: 3 },
];

export function getRank(score: number): { title: string; stars: number } {
  if (score >= 500) return { title: 'Mole Master', stars: 5 };
  if (score >= 350) return { title: 'Whack Wizard', stars: 4 };
  if (score >= 220) return { title: 'Arcade Ace', stars: 3 };
  if (score >= 120) return { title: 'Rising Star', stars: 2 };
  if (score >= 50) return { title: 'Rookie', stars: 1 };
  return { title: 'Beginner', stars: 0 };
}

export function pickMoleType(goldenChance: number, bombChance: number): MoleType {
  const roll = Math.random();
  if (roll < bombChance) return 'bomb';
  if (roll < bombChance + goldenChance) return 'golden';
  return 'normal';
}

export function getComboMultiplier(combo: number): number {
  let multiplier = 1;
  for (const tier of COMBO_THRESHOLDS) {
    if (combo >= tier.combo) multiplier = tier.multiplier;
  }
  return multiplier;
}

export function getComboLabel(combo: number): string | null {
  let label: string | null = null;
  for (const tier of COMBO_THRESHOLDS) {
    if (combo >= tier.combo) label = tier.label;
  }
  return label;
}
