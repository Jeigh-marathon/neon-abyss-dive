import { TREE_MAX_LEVEL, createDefaultCharTree } from './characters';
import type { CharacterId, CharacterTreeState, SaveData, TreeBranchId, UpgradeId } from './types';

const STORAGE_KEY = 'neon_abyss_dive_save_v1';

const DEFAULT_UPGRADES: Record<UpgradeId, number> = {
  hull: 0,
  output: 0,
  clock: 0,
  firewall: 0,
  mining: 0,
  phase: 0
};

const CHAR_IDS: CharacterId[] = ['striker', 'phantom', 'architect'];
const BRANCH_IDS: TreeBranchId[] = ['weapon', 'tactical', 'agility', 'chassis'];

function sanitizeCharTree(raw?: Partial<CharacterTreeState>): CharacterTreeState {
  const base = createDefaultCharTree();
  if (!raw) return base;

  if (raw.branches && typeof raw.branches === 'object') {
    for (const b of BRANCH_IDS) {
      const val = raw.branches[b];
      if (typeof val === 'number' && Number.isFinite(val)) {
        base.branches[b] = Math.max(0, Math.min(TREE_MAX_LEVEL, Math.floor(val)));
      }
    }
  }
  if (Array.isArray(raw.unlockedEvolutions)) {
    base.unlockedEvolutions = [...raw.unlockedEvolutions];
  }
  if (Array.isArray(raw.activeEvolutions)) {
    base.activeEvolutions = raw.activeEvolutions.filter((id) =>
      base.unlockedEvolutions.includes(id)
    );
  }
  return base;
}

export function createDefaultSave(): SaveData {
  return {
    bits: 0,
    cores: 0,
    bestDepth: 0,
    totalRuns: 0,
    totalKills: 0,
    soundEnabled: true,
    selectedChar: 'striker',
    unlockedChars: ['striker'],
    charTrees: {
      striker: createDefaultCharTree(),
      phantom: createDefaultCharTree(),
      architect: createDefaultCharTree()
    },
    upgrades: { ...DEFAULT_UPGRADES }
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const unlocked: CharacterId[] = ['striker'];
    if (Array.isArray(parsed.unlockedChars)) {
      for (const id of parsed.unlockedChars) {
        if (CHAR_IDS.includes(id) && !unlocked.includes(id)) {
          unlocked.push(id);
        }
      }
    }

    const selected: CharacterId =
      parsed.selectedChar && unlocked.includes(parsed.selectedChar)
        ? parsed.selectedChar
        : 'striker';

    const rawTrees = (parsed.charTrees ?? {}) as Partial<Record<CharacterId, Partial<CharacterTreeState>>>;

    return {
      bits: typeof parsed.bits === 'number' ? Math.max(0, Math.floor(parsed.bits)) : 0,
      cores: typeof parsed.cores === 'number' ? Math.max(0, Math.floor(parsed.cores)) : 0,
      bestDepth: typeof parsed.bestDepth === 'number' ? Math.max(0, Math.floor(parsed.bestDepth)) : 0,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      totalKills: typeof parsed.totalKills === 'number' ? Math.max(0, Math.floor(parsed.totalKills)) : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      selectedChar: selected,
      unlockedChars: unlocked,
      charTrees: {
        striker: sanitizeCharTree(rawTrees.striker),
        phantom: sanitizeCharTree(rawTrees.phantom),
        architect: sanitizeCharTree(rawTrees.architect)
      },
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
