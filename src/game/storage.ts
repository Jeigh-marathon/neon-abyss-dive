import { GEAR_SLOTS } from './accessories';
import { CREDIT_NODES, DEFAULT_SLOT_MAX_LEVEL, VARIANT_NODE_MAX_LEVEL, createDefaultCharTree } from './characters';
import type {
  CharacterId,
  CharacterTreeState,
  CreditNodeId,
  EventDropMode,
  GearItem,
  GearSlot,
  SaveData,
  SlotKey,
  SpecialUpgradeNodeId,
  UpgradeId,
  VariantNodeId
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
const SLOTS: SlotKey[] = ['top', 'mid', 'sup', 'bot'];
const VARIANT_IDS: VariantNodeId[] = [
  'top_v1',
  'top_v2',
  'mid_v1',
  'mid_v2',
  'sup_v1',
  'sup_v2',
  'bot_v1',
  'bot_v2'
];
const SPECIAL_UPGRADE_IDS: SpecialUpgradeNodeId[] = [
  'top_v1_p1',
  'top_v1_p2',
  'top_v2_p1',
  'top_v2_p2',
  'mid_v1_p1',
  'mid_v1_p2',
  'mid_v2_p1',
  'mid_v2_p2',
  'sup_v1_p1',
  'sup_v1_p2',
  'sup_v2_p1',
  'sup_v2_p2',
  'bot_v1_p1',
  'bot_v1_p2',
  'bot_v2_p1',
  'bot_v2_p2'
];

interface RawTreeData {
  creditNodes?: Partial<Record<CreditNodeId, number>>;
  defaultLevels?: Partial<Record<SlotKey, number>>;
  unlockedVariants?: VariantNodeId[];
  variantLevels?: Partial<Record<VariantNodeId, number>>;
  equippedVariants?: Partial<Record<SlotKey, 0 | 1 | 2>>;
  specialLevels?: Partial<Record<SpecialUpgradeNodeId, number>>;
}

function sanitizeCharTree(raw?: RawTreeData): CharacterTreeState {
  const base = createDefaultCharTree();
  if (!raw) return base;

  if (raw.creditNodes && typeof raw.creditNodes === 'object') {
    for (const def of CREDIT_NODES) {
      const val = raw.creditNodes[def.id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        base.creditNodes[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
      }
    }
  }

  if (raw.defaultLevels && typeof raw.defaultLevels === 'object') {
    for (const slot of SLOTS) {
      const val = raw.defaultLevels[slot];
      if (typeof val === 'number' && Number.isFinite(val)) {
        base.defaultLevels[slot] = Math.max(0, Math.min(DEFAULT_SLOT_MAX_LEVEL, Math.floor(val)));
      }
    }
  }

  if (Array.isArray(raw.unlockedVariants)) {
    base.unlockedVariants = raw.unlockedVariants.filter((v) => VARIANT_IDS.includes(v));
  }

  for (const vid of VARIANT_IDS) {
    const isUnl = base.unlockedVariants.includes(vid);
    const rawLv = raw.variantLevels?.[vid];
    if (isUnl) {
      base.variantLevels[vid] =
        typeof rawLv === 'number' && Number.isFinite(rawLv)
          ? Math.max(1, Math.min(VARIANT_NODE_MAX_LEVEL, Math.floor(rawLv)))
          : 1;
    } else {
      base.variantLevels[vid] = 0;
    }
  }

  if (raw.equippedVariants && typeof raw.equippedVariants === 'object') {
    for (const slot of SLOTS) {
      const eq = raw.equippedVariants[slot];
      if (eq === 1 && base.unlockedVariants.includes(`${slot}_v1` as VariantNodeId)) {
        base.equippedVariants[slot] = 1;
      } else if (eq === 2 && base.unlockedVariants.includes(`${slot}_v2` as VariantNodeId)) {
        base.equippedVariants[slot] = 2;
      } else {
        base.equippedVariants[slot] = 0;
      }
    }
  }

  if (raw.specialLevels && typeof raw.specialLevels === 'object') {
    for (const id of SPECIAL_UPGRADE_IDS) {
      const val = raw.specialLevels[id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        base.specialLevels[id] = Math.max(0, Math.min(25, Math.floor(val)));
      }
    }
  }

  return base;
}

const DEFAULT_EQUIPPED_GEAR: Record<GearSlot, string | null> = {
  head: null,
  body: null,
  arms: null,
  legs: null,
  accessory: null,
  special: null
};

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
    upgrades: { ...DEFAULT_UPGRADES },
    gearInventory: [],
    equippedGear: { ...DEFAULT_EQUIPPED_GEAR },
    activeEventMode: 'none'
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

    const rawTrees = (parsed.charTrees ?? {}) as Partial<Record<CharacterId, RawTreeData>>;

    const gearInventory: GearItem[] = Array.isArray(parsed.gearInventory)
      ? parsed.gearInventory
          .map((g) => {
            if (!g || typeof g.uid !== 'string' || !g.stats) return null;
            // Migrate any legacy 'cursed' slot items to 'accessory' (Cursed Accessory)
            const rawSlot = g.slot as string;
            const slot: GearSlot =
              rawSlot === 'cursed'
                ? 'accessory'
                : GEAR_SLOTS.includes(g.slot)
                  ? g.slot
                  : 'accessory';
            return { ...g, slot };
          })
          .filter((g): g is GearItem => Boolean(g))
      : [];

    const equippedGear: Record<GearSlot, string | null> = { ...DEFAULT_EQUIPPED_GEAR };
    if (parsed.equippedGear && typeof parsed.equippedGear === 'object') {
      for (const slot of GEAR_SLOTS) {
        const uid = parsed.equippedGear[slot];
        if (typeof uid === 'string' && gearInventory.some((g) => g.uid === uid && g.slot === slot)) {
          equippedGear[slot] = uid;
        }
      }
    }

    const activeEventMode: EventDropMode =
      parsed.activeEventMode === 'special_event' || parsed.activeEventMode === 'cursed_event'
        ? parsed.activeEventMode
        : 'none';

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
      },
      gearInventory,
      equippedGear,
      activeEventMode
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
