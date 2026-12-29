import { CREDIT_NODES, createDefaultCharTree } from './characters';
import type {
  CharacterId,
  CharacterTreeState,
  CreditNodeId,
  SaveData,
  SpecialNodeId,
  UpgradeId
} from './types';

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
const SPECIAL_IDS: SpecialNodeId[] = [
  'sp_top_1',
  'sp_top_2',
  'sp_mid_1',
  'sp_mid_2',
  'sp_bot_1',
  'sp_bot_2'
];

interface LegacyCharTree {
  branches?: { weapon?: number; tactical?: number; agility?: number; chassis?: number };
  creditNodes?: Partial<Record<CreditNodeId, number>>;
  unlockedSpecials?: SpecialNodeId[];
  activeSpecials?: SpecialNodeId[];
}

function distributeLegacyLevel(
  total: number,
  n1: CreditNodeId,
  n2: CreditNodeId,
  n3: CreditNodeId,
  out: Record<CreditNodeId, number>
): void {
  if (total <= 0) return;
  const v1 = Math.min(100, total);
  const rem1 = Math.max(0, total - 100);
  const v2 = Math.min(150, rem1);
  const rem2 = Math.max(0, rem1 - 150);
  const v3 = Math.min(250, rem2);
  out[n1] = Math.max(out[n1], v1);
  out[n2] = Math.max(out[n2], v2);
  out[n3] = Math.max(out[n3], v3);
}

function sanitizeCharTree(raw?: LegacyCharTree): CharacterTreeState {
  const base = createDefaultCharTree();
  if (!raw) return base;

  if (raw.creditNodes && typeof raw.creditNodes === 'object') {
    for (const def of CREDIT_NODES) {
      const val = raw.creditNodes[def.id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        base.creditNodes[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
      }
    }
  } else if (raw.branches && typeof raw.branches === 'object') {
    // Migrate from previous 4-branch structure smoothly
    distributeLegacyLevel(raw.branches.weapon ?? 0, 'atk_1', 'atk_2', 'atk_3', base.creditNodes);
    distributeLegacyLevel(
      Math.max(raw.branches.tactical ?? 0, raw.branches.agility ?? 0),
      'skl_1',
      'skl_2',
      'skl_3',
      base.creditNodes
    );
    distributeLegacyLevel(raw.branches.chassis ?? 0, 'def_1', 'def_2', 'def_3', base.creditNodes);
  }

  if (Array.isArray(raw.unlockedSpecials)) {
    base.unlockedSpecials = raw.unlockedSpecials.filter((s) => SPECIAL_IDS.includes(s));
  }
  if (Array.isArray(raw.activeSpecials)) {
    base.activeSpecials = raw.activeSpecials.filter((s) => base.unlockedSpecials.includes(s));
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

    const rawTrees = (parsed.charTrees ?? {}) as Partial<Record<CharacterId, LegacyCharTree>>;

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
    // Ignore quota/storage errors
  }
}

export function resetSaveData(): SaveData {
  const fresh = createDefaultSave();
  persistSaveData(fresh);
  return fresh;
}
