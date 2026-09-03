import type { Difficulty, HighScoreEntry } from '../types/game';

const HIGH_SCORE_KEY = 'whack-a-mole-highscores';

export function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HighScoreEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function saveHighScore(entry: HighScoreEntry): HighScoreEntry[] {
  const scores = loadHighScores();
  const next = [...scores, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(next));
  return next;
}

export function getBestScore(difficulty?: Difficulty): number {
  const scores = loadHighScores();
  const filtered = difficulty ? scores.filter((s) => s.difficulty === difficulty) : scores;
  return filtered[0]?.score ?? 0;
}

export function loadSoundPreference(): boolean {
  try {
    const raw = localStorage.getItem('whack-a-mole-sound');
    return raw !== 'off';
  } catch {
    return true;
  }
}

export function saveSoundPreference(enabled: boolean): void {
  localStorage.setItem('whack-a-mole-sound', enabled ? 'on' : 'off');
}
