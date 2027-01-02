import { GEAR_SLOTS } from './accessories';
import {
  CREDIT_LINES,
  CREDIT_NODES,
  DEFAULT_SLOT_MAX_LEVEL,
  MAX_PRESTIGE_LEVEL,
  VARIANT_NODE_MAX_LEVEL,
  createDefaultCharTree
} from './characters';
import type {
  CharacterId,
  CharacterTreeState,
  CreditLineKey,
  CreditNodeId,
  EventDropMode,
  GearItem,
  GearPreset,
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
  prestige?: number;
  prestigeByLine?: Partial<Record<CreditLineKey, number>>;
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

  const legacyPs =
    typeof raw.prestige === 'number' && Number.isFinite(raw.prestige)
      ? Math.max(0, Math.min(MAX_PRESTIGE_LEVEL, Math.floor(raw.prestige)))
      : 0;
  for (const line of CREDIT_LINES) {
    const val = raw.prestigeByLine?.[line];
    base.prestigeByLine[line] =
      typeof val === 'number' && Number.isFinite(val)
        ? Math.max(0, Math.min(MAX_PRESTIGE_LEVEL, Math.floor(val)))
        : legacyPs;
  }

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

export const INITIAL_GEAR_PRESETS = 2;
export const MAX_GEAR_PRESETS_LIMIT = 10;

export function getPresetExpandCoreCost(currentMax: number): number {
  const extraCount = Math.max(0, currentMax - INITIAL_GEAR_PRESETS);
  return Math.floor(320 * Math.pow(1.5, extraCount));
}

export function getPresetExpandPlatinumCost(currentMax: number): number {
  const extraCount = Math.max(0, currentMax - INITIAL_GEAR_PRESETS);
  return Math.floor(45 * Math.pow(1.45, extraCount));
}

function createEmptyPresets(count: number): GearPreset[] {
  return Array.from({ length: count }, (_, idx) => ({
    name: `MY SET ${idx + 1}`,
    gear: { ...DEFAULT_EQUIPPED_GEAR }
  }));
}

function sanitizeEquippedGearMap(
  raw: Partial<Record<GearSlot, string | null>> | undefined,
  inventory: GearItem[]
): Record<GearSlot, string | null> {
  const map: Record<GearSlot, string | null> = { ...DEFAULT_EQUIPPED_GEAR };
  if (!raw || typeof raw !== 'object') return map;
  for (const slot of GEAR_SLOTS) {
    const uid = raw[slot];
    if (typeof uid === 'string' && inventory.some((g) => g.uid === uid && g.slot === slot)) {
      map[slot] = uid;
    }
  }
  return map;
}

export function createDefaultSave(): SaveData {
  return {
    bits: 0,
    cores: 0,
    platinum: 0,
    bestDepth: 0,
    bestDepthByChar: {
      striker: 0,
      phantom: 0,
      architect: 0
    },
    claimedDepthMilestones: [],
    totalRuns: 0,
    totalKills: 0,
    soundEnabled: true,
    vfxIntensity: 'full',
    unlockedFeatures: {
      seen1000mCutscene: false,
      seenTutorial: false,
      seenMetaTutorial: false,
      gearSystem: false,
      speedX15: false,
      speedX20: false,
      speedX30: false
    },
    chests: {
      common: 0,
      uncommon: 0,
      rare: 0,
      epic: 0,
      legendary: 0
    },
    lastAdChestDate: null,
    dailySpecialChestBuys: {
      date: '',
      counts: {
        common: 0,
        uncommon: 0,
        rare: 0,
        epic: 0,
        legendary: 0
      }
    },
    selectedChar: 'striker',
    unlockedChars: ['striker'],
    charTrees: {
      striker: createDefaultCharTree(),
      phantom: createDefaultCharTree(),
      architect: createDefaultCharTree()
    },
    upgrades: { ...DEFAULT_UPGRADES },
    gearInventory: [],
    equippedGearByChar: {
      striker: { ...DEFAULT_EQUIPPED_GEAR },
      phantom: { ...DEFAULT_EQUIPPED_GEAR },
      architect: { ...DEFAULT_EQUIPPED_GEAR }
    },
    gearPresets: createEmptyPresets(INITIAL_GEAR_PRESETS),
    maxGearPresets: INITIAL_GEAR_PRESETS,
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

    const legacyEquipped = (parsed as { equippedGear?: Partial<Record<GearSlot, string | null>> })
      .equippedGear;
    const rawByChar = parsed.equippedGearByChar;
    const equippedGearByChar: Record<CharacterId, Record<GearSlot, string | null>> = {
      striker: sanitizeEquippedGearMap(rawByChar?.striker ?? legacyEquipped, gearInventory),
      phantom: sanitizeEquippedGearMap(rawByChar?.phantom, gearInventory),
      architect: sanitizeEquippedGearMap(rawByChar?.architect, gearInventory)
    };

    const maxGearPresets =
      typeof parsed.maxGearPresets === 'number' && Number.isFinite(parsed.maxGearPresets)
        ? Math.max(INITIAL_GEAR_PRESETS, Math.min(MAX_GEAR_PRESETS_LIMIT, Math.floor(parsed.maxGearPresets)))
        : INITIAL_GEAR_PRESETS;

    const gearPresets: GearPreset[] = Array.from({ length: maxGearPresets }, (_, idx) => {
      const rawP = Array.isArray(parsed.gearPresets) ? parsed.gearPresets[idx] : undefined;
      return {
        name: typeof rawP?.name === 'string' && rawP.name.trim() ? rawP.name : `MY SET ${idx + 1}`,
        gear: sanitizeEquippedGearMap(rawP?.gear, gearInventory)
      };
    });

    const activeEventMode: EventDropMode =
      parsed.activeEventMode === 'special_event' || parsed.activeEventMode === 'cursed_event'
        ? parsed.activeEventMode
        : 'none';

    const bestDepthVal =
      typeof parsed.bestDepth === 'number' ? Math.max(0, Math.floor(parsed.bestDepth)) : 0;
    const rawBestByChar = parsed.bestDepthByChar;
    const hasRawBestByChar = rawBestByChar && typeof rawBestByChar === 'object';
    const bestDepthByChar: Record<CharacterId, number> = {
      striker: hasRawBestByChar
        ? Math.max(0, Math.floor(rawBestByChar.striker ?? 0))
        : selected === 'striker'
          ? bestDepthVal
          : 0,
      phantom: hasRawBestByChar
        ? Math.max(0, Math.floor(rawBestByChar.phantom ?? 0))
        : selected === 'phantom'
          ? bestDepthVal
          : 0,
      architect: hasRawBestByChar
        ? Math.max(0, Math.floor(rawBestByChar.architect ?? 0))
        : selected === 'architect'
          ? bestDepthVal
          : 0
    };
    const mergedOverallBest = Math.max(
      bestDepthVal,
      bestDepthByChar.striker,
      bestDepthByChar.phantom,
      bestDepthByChar.architect
    );
    const claimedDepthMilestones: string[] = Array.isArray(parsed.claimedDepthMilestones)
      ? parsed.claimedDepthMilestones.filter((x): x is string => typeof x === 'string')
      : [];
    const seen1000m =
      typeof parsed.unlockedFeatures?.seen1000mCutscene === 'boolean'
        ? parsed.unlockedFeatures.seen1000mCutscene
        : bestDepthVal >= 1000;
    const seenTutorial =
      typeof parsed.unlockedFeatures?.seenTutorial === 'boolean'
        ? parsed.unlockedFeatures.seenTutorial
        : bestDepthVal >= 1000;
    const totalGlobalLv = Object.values(parsed.upgrades ?? {}).reduce(
      (s, v) => s + (typeof v === 'number' ? v : 0),
      0
    );
    const seenMetaTutorial =
      typeof parsed.unlockedFeatures?.seenMetaTutorial === 'boolean'
        ? parsed.unlockedFeatures.seenMetaTutorial
        : totalGlobalLv > 0;
    const gearUnlocked =
      typeof parsed.unlockedFeatures?.gearSystem === 'boolean'
        ? parsed.unlockedFeatures.gearSystem
        : bestDepthVal >= 2000 || gearInventory.length > 0;
    const speedX15 =
      typeof parsed.unlockedFeatures?.speedX15 === 'boolean'
        ? parsed.unlockedFeatures.speedX15
        : bestDepthVal >= 1000;
    const speedX20 =
      typeof parsed.unlockedFeatures?.speedX20 === 'boolean'
        ? parsed.unlockedFeatures.speedX20
        : bestDepthVal >= 3000;
    const speedX30 =
      typeof parsed.unlockedFeatures?.speedX30 === 'boolean'
        ? parsed.unlockedFeatures.speedX30
        : false;
    const rawChests = parsed.chests as
      | (Partial<Record<'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', number>> & {
          standard?: number;
          elite?: number;
        })
      | undefined;
    const safeInt = (v: unknown): number =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
    const chests = {
      common: safeInt(rawChests?.common) + safeInt(rawChests?.standard),
      uncommon: safeInt(rawChests?.uncommon),
      rare: safeInt(rawChests?.rare) + safeInt(rawChests?.elite),
      epic: safeInt(rawChests?.epic),
      legendary: safeInt(rawChests?.legendary)
    };
    const lastAdChestDate =
      typeof parsed.lastAdChestDate === 'string' ? parsed.lastAdChestDate : null;
    const rawDailyBuys = parsed.dailySpecialChestBuys;
    const dailySpecialChestBuys = {
      date: typeof rawDailyBuys?.date === 'string' ? rawDailyBuys.date : '',
      counts: {
        common: safeInt(rawDailyBuys?.counts?.common),
        uncommon: safeInt(rawDailyBuys?.counts?.uncommon),
        rare: safeInt(rawDailyBuys?.counts?.rare),
        epic: safeInt(rawDailyBuys?.counts?.epic),
        legendary: safeInt(rawDailyBuys?.counts?.legendary)
      }
    };

    return {
      bits: typeof parsed.bits === 'number' ? Math.max(0, Math.floor(parsed.bits)) : 0,
      cores: typeof parsed.cores === 'number' ? Math.max(0, Math.floor(parsed.cores)) : 0,
      platinum: typeof parsed.platinum === 'number' ? Math.max(0, Math.floor(parsed.platinum)) : 0,
      bestDepth: mergedOverallBest,
      bestDepthByChar,
      claimedDepthMilestones,
      totalRuns: typeof parsed.totalRuns === 'number' ? Math.max(0, Math.floor(parsed.totalRuns)) : 0,
      totalKills: typeof parsed.totalKills === 'number' ? Math.max(0, Math.floor(parsed.totalKills)) : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      vfxIntensity:
        parsed.vfxIntensity === 'half' || parsed.vfxIntensity === 'low'
          ? parsed.vfxIntensity
          : 'full',
      unlockedFeatures: {
        seen1000mCutscene: seen1000m,
        seenTutorial,
        seenMetaTutorial,
        gearSystem: gearUnlocked,
        speedX15,
        speedX20,
        speedX30
      },
      chests,
      lastAdChestDate,
      dailySpecialChestBuys,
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
      equippedGearByChar,
      gearPresets,
      maxGearPresets,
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
