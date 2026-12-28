import type { SaveData, UpgradeId } from './types';

const STORAGE_KEY = 'neon_abyss_dive_save_v1';

const DEFAULT_UPGRADES: Record<UpgradeId, number> = {
  hull: 0,
  output: 0,
  clock: 0,
  firewall: 0,
  mining: 0,
  phase: 0
};

export function createDefaultSave(): SaveData {
  return {
    bits: 0,
    bestDepth: 0,
    totalRuns: 0,
    totalKills: 0,
    soundEnabled: true,
    upgrades: { ...DEFAULT_UPGRADES }
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bits: typeof parsed.bits === 'number' ? Math.max(0, Math.floor(parsed.bits)) : 0,
      bestDepth: typeof parsed.bestDepth === 'number' ? Math.max(0, Math.floor(parsed.bestDepth)) : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      totalKills: typeof parsed.totalKills === 'number' ? Math.max(0, Math.floor(parsed.totalKills)) : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      upgrades: {
        ...DEFAULT_UPGRADES,
        ...(parsed.upgrades ?? {})
      }
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/storage errors in restricted environments
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}
