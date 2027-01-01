import type {
  AccessoryTraitId,
  AccessoryTraitInstance,
  ChestRarity,
  CursedEffectId,
  CursedRollValues,
  EventDropMode,
  GearItem,
  GearRarity,
  GearSlot,
  GearStatKey
} from './types';

export const CHEST_RARITIES: ChestRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const CHEST_META: Record<
  ChestRarity,
  {
    label: string;
    shortLabel: string;
    color: string;
    glow: string;
    cores: number;
    platinum: number;
    dailyCoreBuyLimit: number;
    oddsSummary: string;
  }
> = {
  common: {
    label: 'ブロンズ宝箱',
    shortLabel: '銅箱',
    color: '#a97142',
    glow: 'rgba(169, 113, 66, 0.4)',
    cores: 40,
    platinum: 5,
    dailyCoreBuyLimit: 5,
    oddsSummary: 'C75% / U22% / R3%'
  },
  uncommon: {
    label: 'シルバー宝箱',
    shortLabel: '銀箱',
    color: '#c8d6e5',
    glow: 'rgba(200, 214, 229, 0.45)',
    cores: 120,
    platinum: 15,
    dailyCoreBuyLimit: 3,
    oddsSummary: 'C20% / U62% / R18%'
  },
  rare: {
    label: 'ゴールド宝箱',
    shortLabel: '金箱',
    color: '#ffe047',
    glow: 'rgba(255, 224, 71, 0.52)',
    cores: 360,
    platinum: 45,
    dailyCoreBuyLimit: 2,
    oddsSummary: 'U18% / R68% / E14%'
  },
  epic: {
    label: 'エピック宝箱',
    shortLabel: '紫箱',
    color: '#d46bff',
    glow: 'rgba(212, 107, 255, 0.6)',
    cores: 1100,
    platinum: 130,
    dailyCoreBuyLimit: 1,
    oddsSummary: 'R28% / E58% / L14%'
  },
  legendary: {
    label: 'レジェンダリ宝箱',
    shortLabel: '紅蓮箱',
    color: '#ff4d1a',
    glow: 'rgba(255, 77, 26, 0.72)',
    cores: 3200,
    platinum: 380,
    dailyCoreBuyLimit: 1,
    oddsSummary: 'E25% / L75% (呪40%)'
  }
};

export const NORMAL_GEAR_SLOTS: GearSlot[] = ['head', 'body', 'arms', 'legs', 'accessory'];
export const GEAR_SLOTS: GearSlot[] = ['head', 'body', 'arms', 'legs', 'accessory', 'special'];

export const GEAR_SLOT_LABELS: Record<GearSlot, { ja: string; code: string }> = {
  head: { ja: '頭', code: 'HEAD' },
  body: { ja: '身体', code: 'BODY' },
  arms: { ja: '腕', code: 'ARMS' },
  legs: { ja: '足', code: 'LEGS' },
  accessory: { ja: 'アクセサリー', code: 'ACC' },
  special: { ja: '特別装備枠', code: 'SPECIAL' }
};

export interface GearRarityStyle {
  id: GearRarity;
  label: string;
  jaLabel: string;
  color: string; // Neon border / text color (rising brightness, red-shifted orange for legendary)
  glow: string;
  bg: string;
  order: number;
  salvageBits: number;
}

// Brown -> Silver -> Gold -> Purple -> Reddish-Orange (rising brightness, flat neon aesthetic)
export const GEAR_RARITY_STYLES: Record<GearRarity, GearRarityStyle> = {
  common: {
    id: 'common',
    label: 'COMMON',
    jaLabel: 'コモン',
    color: '#a97142',
    glow: 'rgba(169, 113, 66, 0.32)',
    bg: 'rgba(169, 113, 66, 0.1)',
    order: 1,
    salvageBits: 30
  },
  uncommon: {
    id: 'uncommon',
    label: 'UNCOMMON',
    jaLabel: 'アンコモン',
    color: '#c8d6e5',
    glow: 'rgba(200, 214, 229, 0.42)',
    bg: 'rgba(200, 214, 229, 0.12)',
    order: 2,
    salvageBits: 90
  },
  rare: {
    id: 'rare',
    label: 'RARE',
    jaLabel: 'レア',
    color: '#ffe047',
    glow: 'rgba(255, 224, 71, 0.5)',
    bg: 'rgba(255, 224, 71, 0.14)',
    order: 3,
    salvageBits: 320
  },
  epic: {
    id: 'epic',
    label: 'EPIC',
    jaLabel: 'エピック',
    color: '#d46bff',
    glow: 'rgba(212, 107, 255, 0.58)',
    bg: 'rgba(212, 107, 255, 0.16)',
    order: 4,
    salvageBits: 950
  },
  legendary: {
    id: 'legendary',
    label: 'LEGENDARY',
    jaLabel: 'レジェンダリ',
    color: '#ff4d1a',
    glow: 'rgba(255, 77, 26, 0.68)',
    bg: 'rgba(255, 77, 26, 0.18)',
    order: 5,
    salvageBits: 2600
  },
  cursed: {
    id: 'cursed',
    label: 'CURSED',
    jaLabel: 'カースド',
    color: '#ff1744',
    glow: 'rgba(255, 23, 68, 0.78)',
    bg: 'rgba(42, 4, 16, 0.92)',
    order: 6,
    salvageBits: 4500
  }
};

export const GEAR_STAT_LABELS: Record<GearStatKey, string> = {
  atkPct: '攻撃力',
  hpPct: '最大HP',
  spdPct: '攻撃速度',
  critPct: '会心率',
  defPct: 'ダメージ軽減',
  sklPct: 'スキル威力',
  bitPct: 'CREDIT獲得'
};

export interface CursedEffectDef {
  id: CursedEffectId;
  title: string;
  bonusRange: [number, number];
  demeritMainRange: [number, number];
  demeritSubRange: [number, number];
  defaultValues: CursedRollValues;
  formatBonus: (v: CursedRollValues) => string;
  formatDemerit: (v: CursedRollValues) => string;
}

export const CURSED_EFFECTS: Record<CursedEffectId, CursedEffectDef> = {
  void_crown: {
    id: 'void_crown',
    title: '【呪印：VOID_OVERRIDE】',
    bonusRange: [20, 38],
    demeritMainRange: [35, 55],
    demeritSubRange: [25, 48],
    defaultValues: { bonusPct: 28, demeritMainPct: 45, demeritSubPct: 35 },
    formatBonus: (v) => `特殊効果: 最終与ダメージ +${v.bonusPct.toFixed(1)}% ＆ 通常攻撃貫通 +1`,
    formatDemerit: (v) =>
      `大デメリット: 最大HP -${v.demeritMainPct.toFixed(1)}% ＆ 被ダメージ +${v.demeritSubPct.toFixed(1)}%`
  },
  blood_pact: {
    id: 'blood_pact',
    title: '【呪印：BLOOD_KERNEL】',
    bonusRange: [45, 88],
    demeritMainRange: [1.6, 3.0],
    demeritSubRange: [38, 65],
    defaultValues: { bonusPct: 65, demeritMainPct: 2.2, demeritSubPct: 50 },
    formatBonus: (v) => `特殊効果: 会心威力 +${v.bonusPct.toFixed(1)}% ＆ 敵撃破時HP 3%回復`,
    formatDemerit: (v) =>
      `大デメリット: 戦闘中 毎秒HP -${v.demeritMainPct.toFixed(1)}%減少 ＆ 回復効果 -${v.demeritSubPct.toFixed(0)}%`
  },
  overload_hex: {
    id: 'overload_hex',
    title: '【呪印：OVERCLOCK_HEX】',
    bonusRange: [32, 62],
    demeritMainRange: [28, 52],
    demeritSubRange: [55, 82],
    defaultValues: { bonusPct: 45, demeritMainPct: 40, demeritSubPct: 70 },
    formatBonus: (v) =>
      `特殊効果: 攻撃速度 +${Math.round(v.bonusPct * 0.65)}% ＆ 全スキル威力 +${v.bonusPct.toFixed(1)}%`,
    formatDemerit: (v) =>
      `大デメリット: 全スキルCT +${v.demeritMainPct.toFixed(0)}%延長 ＆ シールド獲得 -${v.demeritSubPct.toFixed(0)}%`
  },
  abyss_greed: {
    id: 'abyss_greed',
    title: '【呪印：GREED_MALWARE】',
    bonusRange: [85, 165],
    demeritMainRange: [40, 72],
    demeritSubRange: [40, 65],
    defaultValues: { bonusPct: 120, demeritMainPct: 55, demeritSubPct: 50 },
    formatBonus: (v) => `特殊効果: CREDIT獲得 +${v.bonusPct.toFixed(0)}% ＆ エリート★率 2倍`,
    formatDemerit: (v) =>
      `大デメリット: 被ダメージ +${v.demeritMainPct.toFixed(0)}% ＆ 防御軽減率 -${v.demeritSubPct.toFixed(0)}%低下`
  }
};

export interface AccessoryTraitDef {
  id: AccessoryTraitId;
  name: string;
  minBase: number;
  maxBase: number;
  formatText: (val: number) => string;
}

export const ACCESSORY_TRAITS: Record<AccessoryTraitId, AccessoryTraitDef> = {
  acc_chain: {
    id: 'acc_chain',
    name: '放電回路',
    minBase: 4,
    maxBase: 8,
    formatText: (v) => `通常攻撃命中時 ${v.toFixed(1)}% の確率で電撃連鎖が発生`
  },
  acc_vamp: {
    id: 'acc_vamp',
    name: '生体吸収',
    minBase: 0.6,
    maxBase: 1.4,
    formatText: (v) => `敵撃破時、最大HPの ${v.toFixed(1)}% を回復`
  },
  acc_shield_start: {
    id: 'acc_shield_start',
    name: '開幕障壁',
    minBase: 3.0,
    maxBase: 6.5,
    formatText: (v) => `ウェーブ開始時に最大HPの ${v.toFixed(1)}% のシールド獲得`
  },
  acc_boss_slayer: {
    id: 'acc_boss_slayer',
    name: '強敵特攻',
    minBase: 3.5,
    maxBase: 7.5,
    formatText: (v) => `エリート・ボスへの与ダメージ +${v.toFixed(1)}%`
  },
  acc_crit_dmg: {
    id: 'acc_crit_dmg',
    name: '急所解析',
    minBase: 5.0,
    maxBase: 11.0,
    formatText: (v) => `クリティカル時のダメージ倍率 +${v.toFixed(1)}%`
  },
  acc_missile: {
    id: 'acc_missile',
    name: '自動迎撃弾',
    minBase: 3.0,
    maxBase: 6.5,
    formatText: (v) => `通常攻撃時 ${v.toFixed(1)}% の確率で追尾プラズマ弾を発射`
  },
  acc_core_luck: {
    id: 'acc_core_luck',
    name: '希少採掘',
    minBase: 6.0,
    maxBase: 14.0,
    formatText: (v) => `エリートからの特殊アイテム(★)ドロップ率 +${v.toFixed(1)}%`
  },
  acc_thorns: {
    id: 'acc_thorns',
    name: '反撃電流',
    minBase: 25,
    maxBase: 55,
    formatText: (v) => `被弾時、攻撃者へ攻撃力 ${v.toFixed(0)}% の電撃反撃`
  }
};

const ACCESSORY_TRAIT_SCALE: Record<GearRarity, number> = {
  common: 0.7,
  uncommon: 1.0,
  rare: 1.35,
  epic: 1.8,
  legendary: 2.35,
  cursed: 2.6
};

const SLOT_BASE_NAMES: Record<GearSlot, string[]> = {
  head: [
    'オプティックバイザー',
    'ニューロヘルム',
    'サイバーインプラント',
    'ARスカウター',
    'リンククラウン'
  ],
  body: [
    'ナノカーボンシェル',
    'リアクターベスト',
    'サイバーコート',
    'エクソフレーム',
    'A.I.アーマー'
  ],
  arms: [
    'プラズマブレース',
    'サーボガントレット',
    'パルスアクチュエータ',
    'レールスタビライザー',
    'サイバーアーム'
  ],
  legs: [
    'ホバーブーツ',
    'ベクタースラスター',
    'キネティックグリーヴ',
    'ブーストランナー',
    'マグネティックレッグ'
  ],
  accessory: [
    '量子データチップ',
    'ニューロリンク・リング',
    'オーバークロック素子',
    'サイバーコア・モジュール',
    'ホログラム・チャーム'
  ],
  special: [
    '禁断プロトコル核',
    'シンギュラリティ・キー',
    '深淵オーバーライド',
    'ゼロ・アーティファクト',
    'アビス・ブラックボックス'
  ]
};

const RARITY_PREFIXES: Record<GearRarity, string[]> = {
  common: ['MK-I ', '量産型 ', '旧式 ', 'プロト '],
  uncommon: ['銀電 ', 'クローム ', '戦術 ', '高密度 '],
  rare: ['金閃 ', '量子 ', 'ハイパー ', 'オーバードライブ '],
  epic: ['深淵紫 ', 'ファントム ', 'ネビュラ ', 'ゼロデイ '],
  legendary: ['紅蓮核 ', 'シンギュラリティ ', 'ソーラーフレア ', 'アポカリプス '],
  cursed: ['呪刻 ', 'グリッチ ', 'ERR_404 ', 'ブラッドコード ']
};

const STAT_KEYS: GearStatKey[] = [
  'atkPct',
  'hpPct',
  'spdPct',
  'critPct',
  'defPct',
  'sklPct',
  'bitPct'
];

// Overlapping hack-and-slash ranges (rebalanced ~2x impact so every drop feels rewarding!):
// Common max (3.0%) slightly beats Uncommon min (2.2%); Uncommon max (5.2%) > Rare min (4.2%);
// Rare max (8.5%) > Epic min (7.2%); Epic max (13.5%) > Legendary min (11.5%)!
export const RARITY_STAT_CONFIG: Record<
  GearRarity,
  { minLines: number; maxLines: number; minVal: number; maxVal: number }
> = {
  common: { minLines: 1, maxLines: 1, minVal: 1.0, maxVal: 3.0 },
  uncommon: { minLines: 1, maxLines: 2, minVal: 2.2, maxVal: 5.2 },
  rare: { minLines: 2, maxLines: 2, minVal: 4.2, maxVal: 8.5 },
  epic: { minLines: 2, maxLines: 3, minVal: 7.2, maxVal: 13.5 },
  legendary: { minLines: 3, maxLines: 3, minVal: 11.5, maxVal: 20.0 },
  cursed: { minLines: 3, maxLines: 3, minVal: 16.0, maxVal: 32.0 }
};

// Skewed hack-and-slash distribution (t^2.6): most drops roll low-to-mid, while top 10% "god rolls" are genuinely rare!
function rollSkewedT(): number {
  return Math.pow(Math.random(), 2.6);
}

function rollSkewedRange(min: number, max: number): { val: number; t: number } {
  const t = rollSkewedT();
  const val = Math.round((min + t * (max - min)) * 10) / 10;
  return { val, t };
}

export function generateGearItem(forcedRarity?: GearRarity, forcedSlot?: GearSlot): GearItem {
  const rarity = forcedRarity ?? 'common';
  // Cursed is a rarity applicable to all 5 normal parts (head/body/arms/legs/accessory)!
  // The 6th 'special' slot is reserved strictly for future special/unique event items.
  const slot: GearSlot =
    forcedSlot ?? NORMAL_GEAR_SLOTS[Math.floor(Math.random() * NORMAL_GEAR_SLOTS.length)];
  const cfg = RARITY_STAT_CONFIG[rarity];
  const lineCount =
    cfg.minLines + Math.floor(Math.random() * (cfg.maxLines - cfg.minLines + 1));

  const pool = [...STAT_KEYS];
  const stats: Partial<Record<GearStatKey, number>> = {};
  let qualitySum = 0;
  let qualityCount = 0;

  for (let i = 0; i < lineCount && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const key = pool.splice(idx, 1)[0];
    // Crit and Def scale slightly tighter than Atk/Hp/Bit
    const scale = key === 'critPct' || key === 'defPct' ? 0.65 : 1.0;
    const rolled = rollSkewedRange(cfg.minVal * scale, cfg.maxVal * scale);
    stats[key] = Math.max(0.2, rolled.val);
    qualitySum += rolled.t;
    qualityCount += 1;
  }

  const prefixes = RARITY_PREFIXES[rarity];
  const bases = SLOT_BASE_NAMES[slot];
  const name =
    prefixes[Math.floor(Math.random() * prefixes.length)] +
    bases[Math.floor(Math.random() * bases.length)];

  let accessoryTrait: AccessoryTraitInstance | undefined;
  if (slot === 'accessory') {
    const traitIds = Object.keys(ACCESSORY_TRAITS) as AccessoryTraitId[];
    const chosenId = traitIds[Math.floor(Math.random() * traitIds.length)];
    const tDef = ACCESSORY_TRAITS[chosenId];
    const mult = ACCESSORY_TRAIT_SCALE[rarity];
    const rolled = rollSkewedRange(tDef.minBase * mult, tDef.maxBase * mult);
    accessoryTrait = { id: chosenId, value: rolled.val };
    qualitySum += rolled.t;
    qualityCount += 1;
  }

  let cursedEffectId: CursedEffectId | undefined;
  let cursedValues: CursedRollValues | undefined;
  if (rarity === 'cursed') {
    const ids = Object.keys(CURSED_EFFECTS) as CursedEffectId[];
    cursedEffectId = ids[Math.floor(Math.random() * ids.length)];
    const cDef = CURSED_EFFECTS[cursedEffectId];
    const bonusRoll = rollSkewedRange(cDef.bonusRange[0], cDef.bonusRange[1]);
    // Demerit rolls inversely: lower demerit is rarer (good roll!), higher demerit is common!
    const demMainRoll = rollSkewedRange(cDef.demeritMainRange[0], cDef.demeritMainRange[1]);
    const demSubRoll = rollSkewedRange(cDef.demeritSubRange[0], cDef.demeritSubRange[1]);
    const invMain =
      Math.round((cDef.demeritMainRange[1] - (demMainRoll.val - cDef.demeritMainRange[0])) * 10) /
      10;
    const invSub =
      Math.round((cDef.demeritSubRange[1] - (demSubRoll.val - cDef.demeritSubRange[0])) * 10) / 10;

    cursedValues = {
      bonusPct: bonusRoll.val,
      demeritMainPct: invMain,
      demeritSubPct: invSub
    };
    qualitySum += (bonusRoll.t + demMainRoll.t + demSubRoll.t) / 3;
    qualityCount += 1;
  }

  const rollQuality =
    qualityCount > 0 ? Math.min(100, Math.round((qualitySum / qualityCount) * 100)) : 50;

  return {
    uid: `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    slot,
    rarity,
    name,
    stats,
    rollQuality,
    accessoryTrait,
    cursedEffectId,
    cursedValues
  };
}

export type ChestDropSource = 'normal_kill' | 'milestone' | 'mid_boss' | 'major_boss' | 'daily_ad';

// STAGE 1 PROBABILITY: Roll WHICH rarity of Chest drops based on source & active event!
export function rollDroppedChestRarity(
  source: ChestDropSource,
  eventMode: EventDropMode
): ChestRarity {
  const r = Math.random();
  const isEvt = eventMode !== 'none';

  if (source === 'major_boss') {
    if (r < (isEvt ? 0.16 : 0.07)) return 'legendary';
    if (r < (isEvt ? 0.52 : 0.35)) return 'epic';
    return 'rare';
  }

  if (source === 'daily_ad') {
    if (r < 0.02) return 'legendary';
    if (r < 0.12) return 'epic';
    if (r < 0.5) return 'rare';
    return 'uncommon';
  }

  if (source === 'mid_boss' || source === 'milestone') {
    if (isEvt && r < 0.015) return 'legendary';
    if (r < (isEvt ? 0.07 : 0.02)) return 'epic';
    if (r < 0.18) return 'rare';
    if (r < 0.54) return 'uncommon';
    return 'common';
  }

  // normal_kill
  if (isEvt && r < 0.005) return 'legendary';
  if (isEvt && r < 0.025) return 'epic';
  if (r < 0.06) return 'rare';
  if (r < 0.28) return 'uncommon';
  return 'common';
}

// STAGE 2 PROBABILITY: Roll WHICH rarity of Gear comes OUT of a specific Chest rarity!
export function rollGearFromChest(chestRarity: ChestRarity, eventMode: EventDropMode): GearItem {
  const r = Math.random();
  const isCursed = eventMode === 'cursed_event';
  const isSpecial = eventMode === 'special_event';

  if (chestRarity === 'legendary') {
    if (isCursed && r < 0.4) return generateGearItem('cursed');
    if (r < 0.75) return generateGearItem('legendary');
    return generateGearItem('epic');
  }

  if (chestRarity === 'epic') {
    if (isCursed && r < 0.22) return generateGearItem('cursed');
    if (r < 0.14) return generateGearItem('legendary');
    if (r < 0.72) return generateGearItem('epic');
    return generateGearItem('rare');
  }

  if (chestRarity === 'rare') {
    if (isCursed && r < 0.08) return generateGearItem('cursed');
    if (isSpecial && r < 0.04) return generateGearItem('legendary');
    if (r < (isSpecial || isCursed ? 0.22 : 0.14)) return generateGearItem('epic');
    if (r < 0.82) return generateGearItem('rare');
    return generateGearItem('uncommon');
  }

  if (chestRarity === 'uncommon') {
    if ((isSpecial || isCursed) && r < 0.04) return generateGearItem('epic');
    if (r < 0.18) return generateGearItem('rare');
    if (r < 0.8) return generateGearItem('uncommon');
    return generateGearItem('common');
  }

  // common (Bronze chest)
  if (r < 0.03) return generateGearItem('rare');
  if (r < 0.25) return generateGearItem('uncommon');
  return generateGearItem('common');
}

// Milestone drop roll (kept for compatibility; routes through Gold chest logic)
export function rollMilestoneGearDrop(eventMode: EventDropMode): GearItem {
  return rollGearFromChest('rare', eventMode);
}

// Enemy kill normal drop roll:
// Rare has 0.01% (0.0001) normal drop rate!
// Epic / Legendary / Cursed NEVER drop in normal mode — only when corresponding event is active.
export function rollNormalKillGearDrop(eventMode: EventDropMode): GearItem | null {
  const r = Math.random();
  if (eventMode === 'cursed_event' && r < 0.0008) {
    return generateGearItem('cursed');
  }
  if (eventMode === 'special_event') {
    if (r < 0.0004) return generateGearItem('legendary');
    if (r < 0.0018) return generateGearItem('epic');
  }
  // 0.01% normal Rare drop!
  if (r < 0.0001) {
    return generateGearItem('rare');
  }
  return null;
}

export interface AggregatedGearBonuses {
  atkPct: number;
  hpPct: number;
  spdPct: number;
  critPct: number;
  defPct: number;
  sklPct: number;
  bitPct: number;
  accessoryTraits: Partial<Record<AccessoryTraitId, number>>;
  cursedEffects: Map<CursedEffectId, CursedRollValues>;
}

export function getCursedItemValues(item: GearItem): CursedRollValues | null {
  if (!item.cursedEffectId) return null;
  return item.cursedValues ?? CURSED_EFFECTS[item.cursedEffectId].defaultValues;
}

export function aggregateEquippedGear(
  inventory: GearItem[],
  equipped: Record<GearSlot, string | null>
): AggregatedGearBonuses {
  const res: AggregatedGearBonuses = {
    atkPct: 0,
    hpPct: 0,
    spdPct: 0,
    critPct: 0,
    defPct: 0,
    sklPct: 0,
    bitPct: 0,
    accessoryTraits: {},
    cursedEffects: new Map<CursedEffectId, CursedRollValues>()
  };

  for (const slot of GEAR_SLOTS) {
    const uid = equipped[slot];
    if (!uid) continue;
    const item = inventory.find((g) => g.uid === uid && g.slot === slot);
    if (!item) continue;
    res.atkPct += item.stats.atkPct ?? 0;
    res.hpPct += item.stats.hpPct ?? 0;
    res.spdPct += item.stats.spdPct ?? 0;
    res.critPct += item.stats.critPct ?? 0;
    res.defPct += item.stats.defPct ?? 0;
    res.sklPct += item.stats.sklPct ?? 0;
    res.bitPct += item.stats.bitPct ?? 0;
    if (item.accessoryTrait) {
      res.accessoryTraits[item.accessoryTrait.id] =
        (res.accessoryTraits[item.accessoryTrait.id] ?? 0) + item.accessoryTrait.value;
    }
    if (item.cursedEffectId) {
      res.cursedEffects.set(
        item.cursedEffectId,
        item.cursedValues ?? CURSED_EFFECTS[item.cursedEffectId].defaultValues
      );
    }
  }
  return res;
}

export function formatAccessoryTrait(trait: AccessoryTraitInstance): string {
  const def = ACCESSORY_TRAITS[trait.id];
  return def ? `[${def.name}] ${def.formatText(trait.value)}` : '';
}

export function formatGearStatsSummary(item: GearItem): string[] {
  const lines: string[] = [];
  for (const key of STAT_KEYS) {
    const val = item.stats[key];
    if (typeof val === 'number' && val > 0) {
      lines.push(`${GEAR_STAT_LABELS[key]} +${val.toFixed(1)}%`);
    }
  }
  return lines;
}
