import type {
  AccessoryTraitId,
  AccessoryTraitInstance,
  CursedEffectId,
  EventDropMode,
  GearItem,
  GearRarity,
  GearSlot,
  GearStatKey
} from './types';

export const NORMAL_GEAR_SLOTS: GearSlot[] = ['head', 'body', 'arms', 'legs', 'accessory'];
export const GEAR_SLOTS: GearSlot[] = ['head', 'body', 'arms', 'legs', 'accessory', 'cursed'];

export const GEAR_SLOT_LABELS: Record<GearSlot, { ja: string; code: string }> = {
  head: { ja: '頭', code: 'HEAD' },
  body: { ja: '身体', code: 'BODY' },
  arms: { ja: '腕', code: 'ARMS' },
  legs: { ja: '足', code: 'LEGS' },
  accessory: { ja: 'アクセサリー', code: 'ACC' },
  cursed: { ja: 'カースド専用枠', code: 'CURSED' }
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
  bonusDesc: string;
  demeritDesc: string;
}

export const CURSED_EFFECTS: Record<CursedEffectId, CursedEffectDef> = {
  void_crown: {
    id: 'void_crown',
    title: '【呪印：虚無の代償】',
    bonusDesc: '特殊効果: 最終与ダメージ +28% ＆ 通常攻撃の貫通数 +1',
    demeritDesc: '大デメリット: 最大HP -45% ＆ 被ダメージ +35%'
  },
  blood_pact: {
    id: 'blood_pact',
    title: '【呪印：血盟の契約】',
    bonusDesc: '特殊効果: クリティカル威力 +65% ＆ 敵撃破時HP 3%回復',
    demeritDesc: '大デメリット: 戦闘中 毎秒HPが最大値の2.2%減少 ＆ 回復スキル効果 -50%'
  },
  overload_hex: {
    id: 'overload_hex',
    title: '【呪印：暴走の呪核】',
    bonusDesc: '特殊効果: 攻撃速度 +30% ＆ 全スキル威力 +45%',
    demeritDesc: '大デメリット: 全スキルCT +40%延長 ＆ シールド獲得量 -70%'
  },
  abyss_greed: {
    id: 'abyss_greed',
    title: '【呪印：深淵の強欲】',
    bonusDesc: '特殊効果: CREDIT獲得 +120% ＆ エリートの★ドロップ率 2倍',
    demeritDesc: '大デメリット: 被ダメージ +55% ＆ 防御軽減率 半減'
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
  head: ['バイザー', 'ヘルム', 'クラウン', 'スキャナー', 'マスク'],
  body: ['ジャケット', 'コアアーマー', 'コート', 'フレーム', 'シェル'],
  arms: ['ガントレット', 'アームユニット', 'ブレース', 'スタビライザー', 'グラブ'],
  legs: ['ブーツ', 'スラスター', 'グリーヴ', 'ランナー', 'アクチュエータ'],
  accessory: ['リング', 'ペンダント', 'チップ', 'コアチャーム', 'モジュール'],
  cursed: ['呪印核', '禁断の聖遺物', '深淵の楔', '禁忌のオーブ', '虚無の刻印']
};

const RARITY_PREFIXES: Record<GearRarity, string[]> = {
  common: ['古びた', '量産型', '標準', '簡易'],
  uncommon: ['強化', '銀装', 'カスタム', '戦術'],
  rare: ['黄金', '精鋭', '高出力', '皇輝'],
  epic: ['深淵紫', '幻影', '超越', '星雲'],
  legendary: ['紅蓮', '神話', '極光', '太陽核'],
  cursed: ['呪われし', '禁断の', '虚無の', '血染めの']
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

// Fine-grained percentage ranges per rarity (subtle boosts that stack meaningfully without breaking balance)
const RARITY_STAT_CONFIG: Record<
  GearRarity,
  { minLines: number; maxLines: number; minVal: number; maxVal: number }
> = {
  common: { minLines: 1, maxLines: 1, minVal: 0.4, maxVal: 1.2 },
  uncommon: { minLines: 1, maxLines: 2, minVal: 0.9, maxVal: 2.2 },
  rare: { minLines: 2, maxLines: 2, minVal: 1.8, maxVal: 3.6 },
  epic: { minLines: 2, maxLines: 3, minVal: 3.0, maxVal: 5.5 },
  legendary: { minLines: 3, maxLines: 3, minVal: 4.8, maxVal: 8.5 },
  cursed: { minLines: 3, maxLines: 3, minVal: 7.5, maxVal: 14.0 }
};

function randRange(min: number, max: number): number {
  return Math.round((min + Math.random() * (max - min)) * 10) / 10;
}

export function generateGearItem(forcedRarity?: GearRarity, forcedSlot?: GearSlot): GearItem {
  const rarity = forcedRarity ?? 'common';
  // Cursed items always belong to the dedicated separate 'cursed' slot!
  const slot: GearSlot =
    rarity === 'cursed'
      ? 'cursed'
      : forcedSlot && forcedSlot !== 'cursed'
        ? forcedSlot
        : NORMAL_GEAR_SLOTS[Math.floor(Math.random() * NORMAL_GEAR_SLOTS.length)];
  const cfg = RARITY_STAT_CONFIG[rarity];
  const lineCount =
    cfg.minLines + Math.floor(Math.random() * (cfg.maxLines - cfg.minLines + 1));

  const pool = [...STAT_KEYS];
  const stats: Partial<Record<GearStatKey, number>> = {};
  for (let i = 0; i < lineCount && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const key = pool.splice(idx, 1)[0];
    // Crit and Def scale slightly tighter than Atk/Hp/Bit
    const scale = key === 'critPct' || key === 'defPct' ? 0.65 : 1.0;
    stats[key] = Math.max(0.2, Math.round(randRange(cfg.minVal, cfg.maxVal) * scale * 10) / 10);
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
    const rolledVal = randRange(tDef.minBase * mult, tDef.maxBase * mult);
    accessoryTrait = { id: chosenId, value: rolledVal };
  }

  let cursedEffectId: CursedEffectId | undefined;
  if (rarity === 'cursed') {
    const ids = Object.keys(CURSED_EFFECTS) as CursedEffectId[];
    cursedEffectId = ids[Math.floor(Math.random() * ids.length)];
  }

  return {
    uid: `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    slot,
    rarity,
    name,
    stats,
    accessoryTrait,
    cursedEffectId
  };
}

// 100,000m milestone drop roll (Epic/Legendary ONLY during special_event; Cursed ONLY during cursed_event!)
export function rollMilestoneGearDrop(eventMode: EventDropMode): GearItem {
  const r = Math.random();
  if (eventMode === 'cursed_event') {
    if (r < 0.25) return generateGearItem('cursed');
    if (r < 0.45) return generateGearItem('legendary');
    if (r < 0.72) return generateGearItem('epic');
    if (r < 0.9) return generateGearItem('rare');
    return generateGearItem('uncommon');
  }
  if (eventMode === 'special_event') {
    if (r < 0.14) return generateGearItem('legendary');
    if (r < 0.42) return generateGearItem('epic');
    if (r < 0.72) return generateGearItem('rare');
    if (r < 0.9) return generateGearItem('uncommon');
    return generateGearItem('common');
  }
  // Normal mode: Common / Uncommon / Rare only (Epic+ never drops outside special events!)
  if (r < 0.08) return generateGearItem('rare');
  if (r < 0.36) return generateGearItem('uncommon');
  return generateGearItem('common');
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
  cursedEffects: Set<CursedEffectId>;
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
    cursedEffects: new Set<CursedEffectId>()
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
      res.cursedEffects.add(item.cursedEffectId);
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
