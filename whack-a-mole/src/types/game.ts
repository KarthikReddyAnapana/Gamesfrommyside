export type MoleType = 'normal' | 'golden' | 'bomb';

export type GamePhase = 'idle' | 'countdown' | 'playing' | 'paused' | 'gameover';

export type Difficulty = 'casual' | 'classic' | 'hardcore';

export interface MoleState {
  index: number;
  type: MoleType;
  active: boolean;
  whacked: boolean;
}

export interface ScorePopup {
  id: number;
  index: number;
  value: number;
  label?: string;
}

export interface GameStats {
  hits: number;
  misses: number;
  bombsHit: number;
  goldenHits: number;
  maxCombo: number;
  accuracy: number;
}

export interface HighScoreEntry {
  score: number;
  combo: number;
  accuracy: number;
  difficulty: Difficulty;
  date: string;
}
