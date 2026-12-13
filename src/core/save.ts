/** Versioned local progression (GD-16). Falls back to in-memory play if storage is unavailable. */
const KEY = 'spirit-courier.save';
const VERSION = 1;

export interface Progress {
  version: number;
  chapter: string;
  spawnX: number;
  spawnY: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  unlocks: string[];
  flags: string[];
  resolved: string[];
  memories: string[];
}

export function newProgress(chapter: string, spawnX: number): Progress {
  return {
    version: VERSION, chapter, spawnX, spawnY: 0,
    hp: 100, maxHp: 100, energy: 6, maxEnergy: 6,
    unlocks: [], flags: [], resolved: [], memories: [],
  };
}

export function loadProgress(): Progress | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Progress;
    return p.version === VERSION ? p : null;
  } catch {
    return null;
  }
}

export function saveProgress(p: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function cloneProgress(p: Progress): Progress {
  return JSON.parse(JSON.stringify(p)) as Progress;
}

export const has = (list: string[], id: string) => list.includes(id);
export const add = (list: string[], id: string) => { if (!list.includes(id)) list.push(id); };
