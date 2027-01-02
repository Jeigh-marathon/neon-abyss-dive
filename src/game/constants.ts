import { formatNum, formatPct } from './format';
import type {
  BiomeDef,
  CharacterId,
  DepthMilestoneDef,
  ElementType,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteChoiceDef,
  RunTreeLine,
  RunTreeNodeDef,
  RunTreeNodeId,
  SaveData,
  UpgradeDef,
  UpgradeId
} from './types';

// =========================================================
// IN-RUN EXP POINT SKILL TREE (Unlimited Levels, 1 Stat/Node, All Chars Unlockable!)
// =========================================================
export interface CharRunTreeAptitude {
  mult: number; // Soft stat scaling efficiency for this line (all nodes unlockable by all characters)
  tag: string;
}

export const CHAR_RUN_TREE_APTITUDES: Record<CharacterId, Record<RunTreeLine, CharRunTreeAptitude>> = {
  striker: {
    atk: { mult: 1.0, tag: '標準 (100%)' },
    tac: { mult: 1.15, tag: '得意 (115%)' },
    def: { mult: 0.85, tag: '控えめ (85%)' }
  },
  phantom: {
    atk: { mult: 1.2, tag: '得意 (120%)' },
    tac: { mult: 1.0, tag: '標準 (100%)' },
    def: { mult: 0.7, tag: '控えめ (70%)' }
  },
  architect: {
    atk: { mult: 0.7, tag: '控えめ (70%)' },
    tac: { mult: 1.0, tag: '標準 (100%)' },
    def: { mult: 1.25, tag: '得意 (125%)' }
  }
};

// Every 10 levels = ★ Super Boost (×2.0), every 100 levels = ★★ Hyper Boost (×10)!
// Applied strictly to core scaling pillars (ATK, HP, Flat Regen, Kill Barrier) synced with enemy sector inflation!
export function getRunTreeMilestoneMult(lv: number): number {
  if (lv <= 0) return 1;
  const tens = Math.floor(lv / 10);
  const hundreds = Math.floor(lv / 100);
  return Math.pow(2.0, tens) * Math.pow(10.0, hundreds);
}

export function calcRunTreeMilestoneStat(lv: number, perLv: number, aptMult: number): number {
  if (lv <= 0) return 0;
  return lv * perLv * aptMult * getRunTreeMilestoneMult(lv);
}

export function calcRunTreeDamageCut(lv: number, aptMult: number): number {
  if (lv <= 0) return 0;
  // Asymptotic curve approaching 45% max so unlimited levels always give a gain safely
  return 0.45 * (1 - Math.exp(-lv * aptMult * 0.025));
}

export const RUN_TREE_NODES: RunTreeNodeDef[] = [
  // =========================================================
  // === ATK LINE (雷 × 炎 → LEGENDARY: プラズマ太陽嵐) ===
  // =========================================================
  {
    id: 'rt_atk_base',
    line: 'atk',
    tier: 1,
    rarity: 'common',
    name: '基礎攻撃力',
    requires: [],
    baseExpCost: 30,
    linearCost: 11,
    quadCost: 1.0,
    perLvLabel: '攻撃力',
    formatTotal: (lv, m) => `基礎攻撃力 +${formatPct(calcRunTreeMilestoneStat(lv, 2.5, m))}`,
    formatDelta: (lv, m) =>
      `+${formatPct(calcRunTreeMilestoneStat(lv + 1, 2.5, m) - calcRunTreeMilestoneStat(lv, 2.5, m))}`
  },
  // Left straight branch: 会心率 → 雷RARE → 雷EPIC (固有特性: 伝播数 & 伝播ダメージ)
  {
    id: 'rt_atk_crit',
    line: 'atk',
    tier: 2,
    rarity: 'common',
    name: 'クリティカル率',
    requires: [{ id: 'rt_atk_base', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: '会心率',
    formatTotal: (lv, m) => `会心率 +${(lv * 0.6 * m).toFixed(2)}%`,
    formatDelta: (_lv, m) => `+${(0.6 * m).toFixed(2)}%`
  },
  {
    id: 'rt_atk_bolt',
    line: 'atk',
    tier: 3,
    rarity: 'rare',
    elementTag: '⚡雷 // 伝播',
    name: '【雷・RARE】電撃連鎖',
    requires: [{ id: 'rt_atk_crit', lv: 30 }],
    baseExpCost: 1200,
    linearCost: 620,
    quadCost: 180,
    perLvLabel: '伝播ダメ',
    formatTotal: (lv) => `雷伝播：連鎖 +${lv}体 / 伝播威力 +${lv * 12}%（複合後も継承）`,
    formatDelta: () => `連鎖+1・伝播+12%`
  },
  {
    id: 'rt_atk_zeus',
    line: 'atk',
    tier: 4,
    rarity: 'epic',
    elementTag: '⚡雷 // 伝播極',
    name: '【雷・EPIC】ゼウス落雷',
    requires: [{ id: 'rt_atk_bolt', lv: 25 }],
    baseExpCost: 8500,
    linearCost: 4800,
    quadCost: 1500,
    perLvLabel: '雷撃伝播',
    formatTotal: (lv) => `ゼウス落雷 Lv.${lv}（複合後の伝播ダメ +${lv * 25}%）`,
    formatDelta: () => `伝播ダメ +25%`
  },
  // Right straight branch: 会心倍率 → 炎RARE → 炎EPIC (固有特性: 爆発範囲 & 燃焼DoT)
  {
    id: 'rt_atk_cdmg',
    line: 'atk',
    tier: 2,
    rarity: 'uncommon',
    name: 'クリティカル倍率',
    requires: [{ id: 'rt_atk_base', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: '会心ダメ',
    formatTotal: (lv, m) => `会心ダメージ +${formatPct(lv * 3.5 * m)}`,
    formatDelta: (_lv, m) => `+${(3.5 * m).toFixed(1)}%`
  },
  {
    id: 'rt_atk_flame',
    line: 'atk',
    tier: 3,
    rarity: 'rare',
    elementTag: '🔥炎 // 爆炎燃焼',
    name: '【炎・RARE】爆裂弾',
    requires: [{ id: 'rt_atk_cdmg', lv: 30 }],
    baseExpCost: 1200,
    linearCost: 620,
    quadCost: 180,
    perLvLabel: '爆発燃焼',
    formatTotal: (lv) => `炎爆裂：範囲+${lv * 6}px / 燃焼DoT +${lv * 14}%（複合後も継承）`,
    formatDelta: () => `範囲+6・燃焼+14%`
  },
  {
    id: 'rt_atk_nova',
    line: 'atk',
    tier: 4,
    rarity: 'epic',
    elementTag: '🔥炎 // 燃焼極',
    name: '【炎・EPIC】超新星',
    requires: [{ id: 'rt_atk_flame', lv: 25 }],
    baseExpCost: 8500,
    linearCost: 4800,
    quadCost: 1500,
    perLvLabel: '超新星炎',
    formatTotal: (lv) => `超新星 Lv.${lv}（複合後の爆発範囲＆燃焼DoT +${lv * 28}%）`,
    formatDelta: () => `燃焼＆範囲 +28%`
  },
  // Convergence: LEGENDARY (雷 × 炎)
  {
    id: 'rt_atk_fusion',
    line: 'atk',
    tier: 5,
    rarity: 'legendary',
    elementTag: '⚡×🔥LEGENDARY',
    name: '【LEGENDARY】プラズマ太陽嵐',
    requires: [
      { id: 'rt_atk_zeus', lv: 20 },
      { id: 'rt_atk_nova', lv: 20 }
    ],
    baseExpCost: 45000,
    linearCost: 26000,
    quadCost: 8500,
    perLvLabel: 'プラズマ嵐',
    formatTotal: (lv) =>
      lv > 0
        ? `雷×炎統合 (Lv.${lv} / 直撃+${lv * 45}%・伝播は雷Lv依存・燃焼範囲は炎Lv依存)`
        : `未合流（ゼウス落雷＋超新星を統合。雷の伝播と炎の燃焼を両方継承）`,
    formatDelta: () => `統合直撃 +45%`
  },

  // =========================================================
  // === DEF LINE (固定リジェネ × 撃破障壁 → LEGENDARY: 不滅の聖域) ===
  // =========================================================
  {
    id: 'rt_def_hp',
    line: 'def',
    tier: 1,
    rarity: 'common',
    name: '最大HP',
    requires: [],
    baseExpCost: 30,
    linearCost: 11,
    quadCost: 1.0,
    perLvLabel: '最大HP',
    formatTotal: (lv, m) => `最大HP +${formatPct(calcRunTreeMilestoneStat(lv, 3.0, m))}`,
    formatDelta: (lv, m) =>
      `+${formatPct(calcRunTreeMilestoneStat(lv + 1, 3.0, m) - calcRunTreeMilestoneStat(lv, 3.0, m))}`
  },
  // Left straight branch: ダメ軽減 → 固定値HPリジェネ
  {
    id: 'rt_def_cut',
    line: 'def',
    tier: 2,
    rarity: 'common',
    name: 'ダメージカット率',
    requires: [{ id: 'rt_def_hp', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: '被ダメ軽減',
    formatTotal: (lv, m) => `被ダメ軽減 +${(calcRunTreeDamageCut(lv, m) * 100).toFixed(2)}%`,
    formatDelta: (lv, m) =>
      `+${((calcRunTreeDamageCut(lv + 1, m) - calcRunTreeDamageCut(lv, m)) * 100).toFixed(2)}%`
  },
  {
    id: 'rt_def_regen',
    line: 'def',
    tier: 3,
    rarity: 'rare',
    elementTag: '💚固定再生',
    name: '【RARE】毎秒HPリジェネ',
    requires: [{ id: 'rt_def_cut', lv: 30 }],
    baseExpCost: 950,
    linearCost: 480,
    quadCost: 140,
    perLvLabel: '毎秒固定回復',
    formatTotal: (lv, m) => `毎秒固定HP回復 +${formatNum(calcRunTreeMilestoneStat(lv, 3.0, m))} HP/s（全キャラ平等）`,
    formatDelta: (lv, m) =>
      `+${formatNum(calcRunTreeMilestoneStat(lv + 1, 3.0, m) - calcRunTreeMilestoneStat(lv, 3.0, m))} HP/s`
  },
  // Right straight branch: シールド効率 → 撃破障壁
  {
    id: 'rt_def_shd',
    line: 'def',
    tier: 2,
    rarity: 'uncommon',
    name: 'シールド効率',
    requires: [{ id: 'rt_def_hp', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: 'シールド効率',
    formatTotal: (lv, m) => `シールド獲得効率 +${formatPct(lv * 2.0 * m)}`,
    formatDelta: (_lv, m) => `+${(2.0 * m).toFixed(1)}%`
  },
  {
    id: 'rt_def_barrier',
    line: 'def',
    tier: 3,
    rarity: 'rare',
    elementTag: '🛡撃破障壁',
    name: '【RARE】撃破障壁',
    requires: [{ id: 'rt_def_shd', lv: 30 }],
    baseExpCost: 950,
    linearCost: 480,
    quadCost: 140,
    perLvLabel: '撃破障壁',
    formatTotal: (lv, m) => `敵撃破時シールド +${formatNum(calcRunTreeMilestoneStat(lv, 4.0, m))}（複合後も継承）`,
    formatDelta: (lv, m) =>
      `+${formatNum(calcRunTreeMilestoneStat(lv + 1, 4.0, m) - calcRunTreeMilestoneStat(lv, 4.0, m))} 障壁`
  },
  // Convergence: LEGENDARY (不滅の聖域 - 余剰再生の障壁変換 & 定期聖域パルス ※自動蘇生はランダム限定)
  {
    id: 'rt_def_sanctuary',
    line: 'def',
    tier: 5,
    rarity: 'legendary',
    elementTag: '🛡×💚LEGENDARY',
    name: '【LEGENDARY】不滅の聖域',
    requires: [
      { id: 'rt_def_regen', lv: 30 },
      { id: 'rt_def_barrier', lv: 30 }
    ],
    baseExpCost: 36000,
    linearCost: 22000,
    quadCost: 7000,
    perLvLabel: '聖域展開',
    formatTotal: (lv) =>
      lv > 0
        ? `余剰リジェネを障壁変換＋3.5秒毎に聖域パルス展開 (Lv.${lv} / 回復＆障壁+${lv * 30}%)`
        : `未合流（余剰リジェネの障壁化＋聖域パルス解放。蘇生はレア枠限定）`,
    formatDelta: () => `聖域効果 +30%`
  },

  // =========================================================
  // === TAC LINE (氷 × 風 → LEGENDARY: 虚空崩壊) ===
  // =========================================================
  {
    id: 'rt_tac_spd',
    line: 'tac',
    tier: 1,
    rarity: 'common',
    name: '攻撃速度',
    requires: [],
    baseExpCost: 30,
    linearCost: 11,
    quadCost: 1.0,
    perLvLabel: '攻撃速度',
    formatTotal: (lv, m) => `攻撃・チャージ速度 +${(lv * 2.0 * m).toFixed(1)}%`,
    formatDelta: (_lv, m) => `+${(2.0 * m).toFixed(1)}%`
  },
  // Left straight branch: スキル威力 → 氷RARE → 氷EPIC (固有特性: 凍結 & 破砕ダメージ)
  {
    id: 'rt_tac_skl',
    line: 'tac',
    tier: 2,
    rarity: 'common',
    name: 'スキル威力',
    requires: [{ id: 'rt_tac_spd', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: 'スキル威力',
    formatTotal: (lv, m) => `全スキル威力 +${formatPct(lv * 3.0 * m)}`,
    formatDelta: (_lv, m) => `+${(3.0 * m).toFixed(1)}%`
  },
  {
    id: 'rt_tac_frost',
    line: 'tac',
    tier: 3,
    rarity: 'rare',
    elementTag: '❄氷 // 凍結破砕',
    name: '【氷・RARE】氷結弾',
    requires: [{ id: 'rt_tac_skl', lv: 30 }],
    baseExpCost: 1100,
    linearCost: 560,
    quadCost: 160,
    perLvLabel: '氷結破砕',
    formatTotal: (lv) => `氷結：命中減速＆氷追撃 +${(lv > 0 ? 6 + (lv - 1) * 3.5 : 0).toFixed(1)}%（複合後も継承）`,
    formatDelta: (lv) => (lv === 0 ? `氷追撃 +6.0%` : `氷追撃 +3.5%`)
  },
  {
    id: 'rt_tac_zero',
    line: 'tac',
    tier: 4,
    rarity: 'epic',
    elementTag: '❄氷 // 破砕極',
    name: '【氷・EPIC】絶対零度',
    requires: [{ id: 'rt_tac_frost', lv: 25 }],
    baseExpCost: 8500,
    linearCost: 4800,
    quadCost: 1500,
    perLvLabel: '零度破砕',
    formatTotal: (lv) => `絶対零度 Lv.${lv}（複合後の凍結破砕ダメ +${lv * 26}%）`,
    formatDelta: () => `破砕ダメ +26%`
  },
  // Right straight branch: EXP効率 → 風RARE → 風EPIC (固有特性: 吸引 & 連続スリップ斬撃)
  {
    id: 'rt_tac_eco',
    line: 'tac',
    tier: 2,
    rarity: 'uncommon',
    name: 'EXP獲得効率',
    requires: [{ id: 'rt_tac_spd', lv: 20 }],
    baseExpCost: 110,
    linearCost: 34,
    quadCost: 3.2,
    perLvLabel: 'EXP効率',
    formatTotal: (lv, m) => `EXP獲得量 +${formatPct(lv * 2.5 * m)}`,
    formatDelta: (_lv, m) => `+${(2.5 * m).toFixed(1)}%`
  },
  {
    id: 'rt_tac_gale',
    line: 'tac',
    tier: 3,
    rarity: 'rare',
    elementTag: '🌪風 // 連撃吸引',
    name: '【風・RARE】追尾風刃',
    requires: [{ id: 'rt_tac_eco', lv: 30 }],
    baseExpCost: 1200,
    linearCost: 620,
    quadCost: 180,
    perLvLabel: '風刃連撃',
    formatTotal: (lv) => `風刃：追尾Lv.${lv} / 吸引スリップ威力 +${lv * 12}%（複合後も継承）`,
    formatDelta: () => `風刃+1・連撃+12%`
  },
  {
    id: 'rt_tac_tempest',
    line: 'tac',
    tier: 4,
    rarity: 'epic',
    elementTag: '🌪風 // 暴風極',
    name: '【風・EPIC】テンペスト',
    requires: [{ id: 'rt_tac_gale', lv: 25 }],
    baseExpCost: 8500,
    linearCost: 4800,
    quadCost: 1500,
    perLvLabel: '暴風吸引',
    formatTotal: (lv) => `テンペスト Lv.${lv}（複合後の吸引スリップダメ +${lv * 26}%）`,
    formatDelta: () => `吸引スリップ +26%`
  },
  // Convergence: LEGENDARY (氷 × 風 → 虚空)
  {
    id: 'rt_tac_fusion',
    line: 'tac',
    tier: 5,
    rarity: 'legendary',
    elementTag: '❄×🌪LEGENDARY',
    name: '【LEGENDARY・虚空】アビス崩壊',
    requires: [
      { id: 'rt_tac_zero', lv: 20 },
      { id: 'rt_tac_tempest', lv: 20 }
    ],
    baseExpCost: 45000,
    linearCost: 26000,
    quadCost: 8500,
    perLvLabel: '虚空崩壊',
    formatTotal: (lv) =>
      lv > 0
        ? `氷×風統合 (Lv.${lv} / 崩壊爆発+${lv * 45}%・破砕は氷Lv依存・吸引連撃は風Lv依存)`
        : `未合流（絶対零度＋テンペストを統合。氷の破砕と風の吸引連撃を両方継承）`,
    formatDelta: () => `崩壊爆発 +45%`
  }
];

export function getRunTreeNodeDef(id: RunTreeNodeId): RunTreeNodeDef {
  const found = RUN_TREE_NODES.find((n) => n.id === id);
  if (!found) throw new Error(`Unknown run tree node: ${id}`);
  return found;
}

export function isRunTreeNodeUnlocked(
  levels: Partial<Record<RunTreeNodeId, number>>,
  def: RunTreeNodeDef
): boolean {
  return def.requires.every((req) => (levels[req.id] ?? 0) >= req.lv);
}

export function getRunTreeLinePoints(
  levels: Partial<Record<RunTreeNodeId, number>>,
  line: RunTreeLine
): number {
  let sum = 0;
  for (const n of RUN_TREE_NODES) {
    if (n.line === line) sum += levels[n.id] ?? 0;
  }
  return sum;
}

export function getRunTreeNodeCost(def: RunTreeNodeDef, currentLv: number): number {
  const base =
    def.baseExpCost + currentLv * def.linearCost + currentLv * currentLv * def.quadCost;
  // Cost steps up cleanly at every 10-level Super Boost and 100-level Hyper Boost!
  const tens = Math.floor(currentLv / 10);
  const hundreds = Math.floor(currentLv / 100);
  const tierStep = Math.pow(1.65, tens) * Math.pow(4.0, hundreds);
  return Math.floor(base * tierStep);
}

export function calcRunTreeNodeBulk(
  def: RunTreeNodeDef,
  currentLv: number,
  availableExp: number,
  maxBuy: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLv;
  let totalCost = 0;
  let bought = 0;
  const cap = Math.max(1, Math.min(maxBuy, 999));
  while (bought < cap) {
    const c = getRunTreeNodeCost(def, lv);
    if (totalCost + c > availableExp) break;
    totalCost += c;
    lv += 1;
    bought += 1;
  }
  return { levelsToBuy: bought, totalCost };
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'hull',
    code: 'HULL',
    name: '共通フレーム (BASE HP)',
    description: '全キャラ共通の最大HPを500段階で少しずつ確実に底上げする。',
    maxLevel: 500,
    baseCost: 12,
    linearCost: 3.8,
    curveCost: 0.34,
    effectText: (lv) => `共通HP: +${Math.floor(lv * 1.2)} (Lv.500で +600)`
  },
  {
    id: 'output',
    code: 'OUTPUT',
    name: '共通出力コア (BASE ATK)',
    description: '全キャラ共通の基本ダメージを500段階で少しずつ底上げする。',
    maxLevel: 500,
    baseCost: 14,
    linearCost: 4.2,
    curveCost: 0.38,
    effectText: (lv) => `共通ATK: +${(lv * 0.24).toFixed(1)} (Lv.500で +120.0)`
  },
  {
    id: 'clock',
    code: 'CLOCK',
    name: '共通クロック (SPEED)',
    description: '全キャラ共通の攻撃速度を500段階で細かく向上させる。',
    maxLevel: 500,
    baseCost: 16,
    linearCost: 4.6,
    curveCost: 0.42,
    effectText: (lv) => `攻撃速度: +${(lv * 0.16).toFixed(2)}% (Lv.500で +80%)`
  },
  {
    id: 'firewall',
    code: 'FIREWALL',
    name: '共通ファイアウォール (DEF)',
    description: '全キャラ共通の被ダメージ軽減率を500段階で細かく引き上げる。',
    maxLevel: 500,
    baseCost: 16,
    linearCost: 4.6,
    curveCost: 0.42,
    effectText: (lv) => `ダメージ軽減: +${Math.min(35, lv * 0.07).toFixed(2)}% (Lv.500で +35%)`
  },
  {
    id: 'mining',
    code: 'MINING',
    name: '共通データ抽出 (CREDIT)',
    description: '獲得クレジット(BIT)の基礎倍率を500段階で着実に増やす。',
    maxLevel: 500,
    baseCost: 18,
    linearCost: 5.0,
    curveCost: 0.45,
    effectText: (lv) => `獲得倍率: x${(1 + lv * 0.006).toFixed(3)} (Lv.500で x4.00)`
  },
  {
    id: 'phase',
    code: 'PHASE',
    name: '共通戦術バリア (SKILL 3)',
    description: '第3スキル（回避/パリィ/ガード）発動時の補助シールドを500段階で強化する。',
    maxLevel: 500,
    baseCost: 18,
    linearCost: 4.8,
    curveCost: 0.44,
    effectText: (lv) => `発動時シールド: +${Math.floor(lv * 0.5)} (Lv.500で +250)`
  }
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.floor(
    def.baseCost + currentLevel * def.linearCost + Math.pow(currentLevel, 1.72) * def.curveCost
  );
}

export function calcUpgradeBulk(
  def: UpgradeDef,
  currentLevel: number,
  availableBits: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;
  while (lv < def.maxLevel && count < requestedLevels) {
    const c = getUpgradeCost(def, lv);
    if (totalCost + c > availableBits) break;
    totalCost += c;
    lv += 1;
    count += 1;
  }
  return { levelsToBuy: count, totalCost };
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  const found = UPGRADE_DEFS.find((u) => u.id === id);
  if (!found) throw new Error(`Unknown upgrade id: ${id}`);
  return found;
}

export const PROTOCOL_DEFS: ProtocolDef[] = [
  // === COMMON ===
  {
    id: 'multishot',
    rarity: 'common',
    tag: 'COMMON // WEAPON',
    name: 'スプリット・モジュール',
    shortName: '連撃+1',
    description: '通常攻撃の同時発射数／斬撃数 +1',
    maxStacks: 5
  },
  {
    id: 'pierce',
    rarity: 'common',
    tag: 'COMMON // WEAPON',
    name: 'レール貫通エッジ',
    shortName: '貫通+1',
    description: '攻撃が敵を貫通する回数 +1、攻撃弾速 +15%',
    maxStacks: 5
  },
  {
    id: 'overclock',
    rarity: 'common',
    tag: 'COMMON // SYRINGE',
    name: 'ソルジャー・シリンジ',
    shortName: '高速注射',
    description: '攻撃速度 +18%・基本攻撃力 +12%',
    maxStacks: 8
  },
  {
    id: 'crit',
    rarity: 'common',
    tag: 'COMMON // OPTICS',
    name: 'レンズメーカー眼鏡',
    shortName: '会心眼鏡',
    description: 'クリティカル率 +5%・クリティカル威力 +15%',
    maxStacks: 6
  },
  {
    id: 'repair',
    rarity: 'common',
    tag: 'COMMON // RECOVERY',
    name: 'ナノリペア＆装甲板',
    shortName: 'HP強化',
    description: 'HPを最大値の35%即時回復し、最大HP +15%',
    maxStacks: 99
  },
  {
    id: 'energy_drink',
    rarity: 'common',
    tag: 'COMMON // TACTICAL',
    name: 'リフレックス・ブースター',
    shortName: '戦術火力',
    description: '第3スキル（回避/パリィ/ガード）発動後3秒間、基本攻撃力 +20%',
    maxStacks: 5
  },
  {
    id: 'topaz_barrier',
    rarity: 'common',
    tag: 'COMMON // BARRIER',
    name: 'トパーズ・ブローチ',
    shortName: '撃破バリア',
    description: '敵撃破時にオーバーシールドを獲得（スタックごとに増加）',
    maxStacks: 6
  },

  // === UNCOMMON ===
  {
    id: 'atg_missile',
    rarity: 'uncommon',
    tag: 'UNCOMMON // MISSILE',
    name: 'AtG プラズマミサイル',
    shortName: '追尾ミサイル',
    description: '攻撃命中時14%の確率で攻撃力150%の追尾ミサイルを発射！（Lvで威力上昇・確率固定）',
    maxStacks: 6
  },
  {
    id: 'chain',
    rarity: 'uncommon',
    tag: 'UNCOMMON // ARC',
    name: 'ウクレレ・アーク回路',
    shortName: '電撃連鎖',
    description: '攻撃命中時、周囲の敵へ最終ダメージの22%の電撃が連鎖する（連鎖数 +1）',
    maxStacks: 5
  },
  {
    id: 'wisp_blast',
    rarity: 'uncommon',
    tag: 'UNCOMMON // BLAST',
    name: 'ウィスプ爆縮コア',
    shortName: '撃破爆発',
    description: '敵を撃破した際、周囲の敵を巻き込む大爆発を起こす！',
    maxStacks: 5
  },
  {
    id: 'drone',
    rarity: 'uncommon',
    tag: 'UNCOMMON // DRONE',
    name: '自律ビット・ドローン',
    shortName: 'ドローン',
    description: '周囲を旋回し自動援護射撃する小型ドローンを +1機 配備',
    maxStacks: 4
  },
  {
    id: 'vampiric',
    rarity: 'uncommon',
    tag: 'UNCOMMON // LEECH',
    name: 'ハーベスター・サイス',
    shortName: '会心吸収',
    description: '会心率 +3%。クリティカル命中時および敵撃破時にHPを回復',
    maxStacks: 5
  },
  {
    id: 'emp_boost',
    rarity: 'uncommon',
    tag: 'UNCOMMON // CELL',
    name: 'ハイパワー・セル',
    shortName: 'スキル増幅',
    description: '全アクティブスキルのダメージ・効果量 +32%',
    maxStacks: 5
  },

  // === RARE (LEGENDARY) ===
  {
    id: 'behemoth',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'ブリリアント・ベヒーモス',
    shortName: '全攻撃爆裂',
    description: '【レア】すべての通常攻撃が命中時に爆発を起こし、周囲へ+26%の追撃ダメージ！',
    maxStacks: 3
  },
  {
    id: 'tesla_coil',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'アンステイブル・テスラコイル',
    shortName: '自動雷撃',
    description: '【レア】0.6秒ごとに周囲の敵へ自動で高圧雷撃を落とし続ける！',
    maxStacks: 3
  },
  {
    id: 'alien_core',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'エイリアン・ヘッドコア',
    shortName: '異星演算核',
    description: '【レア】全ダメージ +25%・全スキルのクールダウン -10%（最大2個）',
    maxStacks: 2
  },
  {
    id: 'dios_backup',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'ディオのバックアップメモリ',
    shortName: '自動蘇生',
    description: '【レア】致死ダメージを受けた際、1度だけ無敵蘇生しHP全快＆敵弾全消去！',
    maxStacks: 2
  },

  // === EPIC (ULTRA-RARE ELEMENTAL JACKPOTS - Rebalanced so they feel hype without breaking the game!) ===
  {
    id: 'epic_plasma_storm',
    rarity: 'epic',
    tag: '★ EPIC // THUNDER GOD',
    name: 'ゼウス・プラズマストーム',
    shortName: '天雷轟沈',
    description: '【超稀少・雷】攻撃命中時10%で天空からプラズマ落雷(185%威力)が降り注ぎ、周囲3体へ高圧電撃連鎖！（スタンなし・確率固定）',
    maxStacks: 3
  },
  {
    id: 'epic_solar_nova',
    rarity: 'epic',
    tag: '★ EPIC // SOLAR FLARE',
    name: 'ソーラー・スーパーノヴァ',
    shortName: '超新星炎',
    description: '【超稀少・炎】攻撃命中時10%・撃破時50%で灼熱の超新星爆発(165%威力)！敵を炎上させ被ダメージ+15%！（確率固定）',
    maxStacks: 3
  },
  {
    id: 'epic_cryo_singularity',
    rarity: 'epic',
    tag: '★ EPIC // ABSOLUTE ZERO',
    name: 'アブソリュート・ゼロ',
    shortName: '絶対零度',
    description: '【超稀少・氷】2.4秒毎に絶対零度ブリザード(145%威力)で敵を凍結減速＆会心被ダメ+25%！凍結撃破で氷塊爆発！',
    maxStacks: 3
  },
  {
    id: 'epic_void_collapse',
    rarity: 'epic',
    tag: '★ EPIC // SINGULARITY',
    name: 'ヴォイド・コラプス',
    shortName: '虚空崩壊',
    description: '【超稀少・虚空】攻撃命中時9%でブラックホールを生成し敵を吸引＆連続虚空ダメージ後、220%威力の次元崩壊爆発！（確率固定）',
    maxStacks: 3
  },

  // === CHARACTER EXCLUSIVES ===
  {
    id: 'ex_striker_emp',
    rarity: 'exclusive',
    characterId: 'striker',
    tag: 'STRIKER EXCLUSIVE',
    name: 'EMP スタンコイル',
    shortName: 'EMP強化',
    description: '【STRIKER専用】EMPの威力 +80%＆敵の予兆攻撃を中断させ1.5秒スタンさせる！',
    maxStacks: 3
  },
  {
    id: 'ex_striker_drive',
    rarity: 'exclusive',
    characterId: 'striker',
    tag: 'STRIKER EXCLUSIVE',
    name: 'ハイパードライブ・バレル',
    shortName: 'DRIVE強化',
    description: '【STRIKER専用】DRIVE持続 +2.5秒＆発動中は弾が貫通しダメージ+35%！',
    maxStacks: 3
  },
  {
    id: 'ex_phantom_slash',
    rarity: 'exclusive',
    characterId: 'phantom',
    tag: 'PHANTOM EXCLUSIVE',
    name: '絶影・斬鉄コード',
    shortName: 'SLASH強化',
    description: '【PHANTOM専用】SLASHが確定クリティカルになり威力 +70%＆範囲拡大！',
    maxStacks: 3
  },
  {
    id: 'ex_phantom_parry',
    rarity: 'exclusive',
    characterId: 'phantom',
    tag: 'PHANTOM EXCLUSIVE',
    name: '心眼パリィ増幅器',
    shortName: 'PARRY強化',
    description: '【PHANTOM専用】パリィ成功時のカウンター威力 +85%＆HPを12%回復！',
    maxStacks: 3
  },
  {
    id: 'ex_titan_slam',
    rarity: 'exclusive',
    characterId: 'architect',
    tag: 'TITAN EXCLUSIVE',
    name: '重震スタンハンマー',
    shortName: 'SLAM強化',
    description: '【TITAN専用】SLAMのダメージ +80%・スタン時間延長＆発動時シールド獲得！',
    maxStacks: 3
  },
  {
    id: 'ex_titan_guard',
    rarity: 'exclusive',
    characterId: 'architect',
    tag: 'TITAN EXCLUSIVE',
    name: 'イージス反射リアクター',
    shortName: 'GUARD強化',
    description: '【TITAN専用】GUARDの持続 +1.5秒＆効果中の攻撃力 +45%・反射威力2倍！',
    maxStacks: 3
  },

  // === BOSS RELICS ===
  {
    id: 'boss_guardian_heart',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'ガーディアン・コアハート',
    shortName: '守護者核',
    description: '【ボス特別報酬】最大HP +35%・HP全回復・毎秒シールド自動生成を獲得！',
    maxStacks: 3
  },
  {
    id: 'boss_shatter_spine',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'シャッター・スプリンター',
    shortName: '巨人殺し',
    description: '【ボス特別報酬】エリート＆ボスへの与ダメージ +45%・クリティカル率 +6%！',
    maxStacks: 3
  },
  {
    id: 'boss_overload_core',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'オーバーロード・リアクター',
    shortName: '超過負荷',
    description: '【ボス特別報酬】通常攻撃数 +1・攻撃速度 +25%・全スキル威力 +35%！',
    maxStacks: 3
  },
  {
    id: 'boss_abyss_miner',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'アビス・ハーベスター',
    shortName: '深淵採掘',
    description: '【ボス特別報酬】このランの獲得CREDIT +55%＆エリートからの特殊アイテムドロップ率2.5倍！',
    maxStacks: 3
  }
];

export function rollProtocolChoices(
  charId: CharacterId,
  stacks: Partial<Record<ProtocolId, number>>,
  depth: number,
  count = 3
): ProtocolDef[] {
  // Two-stage rarity-first roll so maxing out Common/Uncommon NEVER forces Epic to become 100% guaranteed!
  const depthBonus = Math.min(0.14, depth / 18000);
  const rarityWeights: Array<{ rarity: ProtocolRarity; weight: number }> = [
    { rarity: 'common', weight: 56 },
    { rarity: 'uncommon', weight: 27 + depthBonus * 45 },
    { rarity: 'exclusive', weight: 12 },
    { rarity: 'rare', weight: 6 + depthBonus * 45 },
    { rarity: 'epic', weight: 0.9 + depthBonus * 6 } // Always stays ultra-rare (~0.9% - 1.7%)!
  ];

  const pickedIds = new Set<ProtocolId>();
  const picked: ProtocolDef[] = [];

  const getAvailInRarity = (r: ProtocolRarity): ProtocolDef[] =>
    PROTOCOL_DEFS.filter(
      (p) =>
        p.rarity === r &&
        !pickedIds.has(p.id) &&
        (!p.characterId || p.characterId === charId) &&
        (stacks[p.id] ?? 0) < p.maxStacks
    );

  // Fallback ladder never upgrades into Epic!
  const fallbackOrder: ProtocolRarity[] = ['common', 'uncommon', 'exclusive', 'rare'];

  for (let slot = 0; slot < count; slot++) {
    const totalW = rarityWeights.reduce((s, w) => s + w.weight, 0);
    let r = Math.random() * totalW;
    let rolledRarity: ProtocolRarity = 'common';
    for (const rw of rarityWeights) {
      r -= rw.weight;
      if (r <= 0) {
        rolledRarity = rw.rarity;
        break;
      }
    }

    let bucket = getAvailInRarity(rolledRarity);
    if (bucket.length === 0) {
      for (const fb of fallbackOrder) {
        bucket = getAvailInRarity(fb);
        if (bucket.length > 0) break;
      }
    }
    if (bucket.length === 0) break;

    const chosen = bucket[Math.floor(Math.random() * bucket.length)];
    pickedIds.add(chosen.id);
    picked.push(chosen);
  }

  return picked;
}

export function rollBossRelicChoices(
  stacks: Partial<Record<ProtocolId, number>>,
  count = 3
): ProtocolDef[] {
  const pool = PROTOCOL_DEFS.filter(
    (p) => p.rarity === 'boss' && (stacks[p.id] ?? 0) < p.maxStacks
  );
  const copy = [...pool];
  const picked: ProtocolDef[] = [];
  while (picked.length < count && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    picked.push(copy.splice(idx, 1)[0]);
  }
  return picked;
}

// =========================================================
// 4-ELEMENT WEAKNESS CYCLE (🔥炎 → ❄氷 → 🌪風 → ⚡雷 → 🔥炎)
// Composite LEGENDARY attacks pass BOTH elements and automatically take the BEST multiplier!
// =========================================================
export const ELEMENT_META: Record<
  ElementType,
  { icon: string; name: string; color: string; weakTo?: ElementType }
> = {
  none: { icon: '', name: '無属性', color: '#c8d6e5' },
  fire: { icon: '🔥', name: '炎', color: '#ff6b1a', weakTo: 'lightning' },
  ice: { icon: '❄', name: '氷', color: '#5ce1ff', weakTo: 'fire' },
  wind: { icon: '🌪', name: '風', color: '#4dffb8', weakTo: 'ice' },
  lightning: { icon: '⚡', name: '雷', color: '#ffe047', weakTo: 'wind' }
};

export const BASE_ELEMENTS: ElementType[] = ['fire', 'ice', 'wind', 'lightning'];

export function calcElementMultiplier(
  attackElements: ElementType[],
  targetElement?: ElementType
): { mult: number; kind: 'weak' | 'resist' | 'neutral' } {
  if (!targetElement || targetElement === 'none' || attackElements.length === 0) {
    return { mult: 1.0, kind: 'neutral' };
  }
  const weakElement = ELEMENT_META[targetElement].weakTo;
  // Best-of-all: Composite LEGENDARY (e.g. ['lightning', 'fire']) ALWAYS takes the highest multiplier!
  let best = 0;
  let bestKind: 'weak' | 'resist' | 'neutral' = 'neutral';
  for (const atk of attackElements) {
    if (atk === 'none') {
      if (1.0 > best) {
        best = 1.0;
        bestKind = 'neutral';
      }
      continue;
    }
    if (atk === weakElement) {
      return { mult: 1.45, kind: 'weak' };
    }
    // Reverse matchup (target is strong against attacker): mild 0.78x resist (never bricking!)
    if (ELEMENT_META[atk].weakTo === targetElement) {
      if (0.78 > best) {
        best = 0.78;
        bestKind = 'resist';
      }
    } else if (1.0 > best) {
      best = 1.0;
      bestKind = 'neutral';
    }
  }
  return { mult: best || 1.0, kind: bestKind };
}

export const STANDARD_ROUTE: RouteChoiceDef = {
  id: 'standard',
  tag: 'STANDARD // FIXED',
  name: '通常進行ルート',
  description: '標準難易度・無属性中心。HPを35%即時回復し、安全に次の1000mを進む。',
  accent: '#00f0ff',
  dominantElement: 'none',
  hpMult: 1.0,
  dmgMult: 1.0,
  bitMult: 1.0,
  expMult: 1.0,
  eliteBonus: 0,
  extraWaveCount: 0,
  breakMult: 1.0
};

const RANDOM_ROUTE_TEMPLATES: Omit<RouteChoiceDef, 'dominantElement'>[] = [
  {
    id: 'elite_surge',
    tag: 'RISK ★☆ // ELITE SURGE',
    name: 'エリート多発エリア',
    description: 'エリート出現率が大幅UP！強敵が多い分、CREDIT +55% ＆ 宝箱・特殊報酬の好機。',
    accent: '#ff2a85',
    hpMult: 1.08,
    dmgMult: 1.05,
    bitMult: 1.55,
    expMult: 1.25,
    eliteBonus: 0.24,
    extraWaveCount: 0,
    breakMult: 1.0
  },
  {
    id: 'high_threat',
    tag: 'RISK ★★ // OVERLEVEL',
    name: '高脅威・敵Lv急上昇',
    description: '敵HP +35%・敵攻撃力 +25%の激戦区！乗り越えれば CREDIT +80% / EXP +45%！',
    accent: '#ff4d1a',
    hpMult: 1.35,
    dmgMult: 1.25,
    bitMult: 1.8,
    expMult: 1.45,
    eliteBonus: 0.08,
    extraWaveCount: 0,
    breakMult: 1.1
  },
  {
    id: 'swarm_wave',
    tag: 'RISK ★☆ // SWARM',
    name: '大群ウェーブ地帯',
    description: '敵の同時出現数が +1〜2体 増加！範囲・伝播ビルドが輝く EXP +75% / CREDIT +30%！',
    accent: '#39ff14',
    hpMult: 0.92,
    dmgMult: 1.0,
    bitMult: 1.3,
    expMult: 1.75,
    eliteBonus: 0.04,
    extraWaveCount: 2,
    breakMult: 1.0
  },
  {
    id: 'armored_sector',
    tag: 'RISK ★★ // HEAVY ARMOR',
    name: '重装甲ブレイク区画',
    description: 'エリート＆ボスのブレイクゲージ +35%・HP +20%。ブレイク戦術で CREDIT +65% / EXP +35%！',
    accent: '#ffe047',
    hpMult: 1.2,
    dmgMult: 1.08,
    bitMult: 1.65,
    expMult: 1.35,
    eliteBonus: 0.14,
    extraWaveCount: 0,
    breakMult: 1.35
  }
];

export const ROUTE_CHOICES: RouteChoiceDef[] = [STANDARD_ROUTE];

export function rollRouteChoices(): RouteChoiceDef[] {
  const pool = [...RANDOM_ROUTE_TEMPLATES];
  const elemPool = [...BASE_ELEMENTS];
  const picked: RouteChoiceDef[] = [STANDARD_ROUTE];
  for (let i = 0; i < 2 && pool.length > 0; i++) {
    const rIdx = Math.floor(Math.random() * pool.length);
    const tpl = pool.splice(rIdx, 1)[0];
    const eIdx = Math.floor(Math.random() * elemPool.length);
    const elem = elemPool.splice(eIdx, 1)[0] ?? 'fire';
    picked.push({
      ...tpl,
      dominantElement: elem
    });
  }
  return picked;
}

export const BIOMES: BiomeDef[] = [
  {
    id: 'surface',
    name: 'LAYER 01 // SURFACE GATE',
    minDepth: 0,
    bgTop: '#060a1c',
    bgBottom: '#101d3b',
    gridColor: 'rgba(0, 240, 255, 0.22)',
    buildingFar: '#0b142d',
    buildingNear: '#122247',
    accent: '#00f0ff',
    floorColor: '#00f0ff'
  },
  {
    id: 'corridor',
    name: 'LAYER 02 // NEON CORRIDOR',
    minDepth: 1000,
    bgTop: '#160724',
    bgBottom: '#2d0c3d',
    gridColor: 'rgba(255, 42, 133, 0.24)',
    buildingFar: '#1f0b33',
    buildingNear: '#33114f',
    accent: '#ff2a85',
    floorColor: '#ff2a85'
  },
  {
    id: 'vault',
    name: 'LAYER 03 // ENCRYPTED VAULT',
    minDepth: 2000,
    bgTop: '#051610',
    bgBottom: '#0b2d22',
    gridColor: 'rgba(57, 255, 20, 0.22)',
    buildingFar: '#092118',
    buildingNear: '#113a2a',
    accent: '#39ff14',
    floorColor: '#39ff14'
  },
  {
    id: 'abyss',
    name: 'LAYER 04 // CORE ABYSS',
    minDepth: 3000,
    bgTop: '#1d050c',
    bgBottom: '#3a0b16',
    gridColor: 'rgba(255, 212, 59, 0.24)',
    buildingFar: '#260811',
    buildingNear: '#420e1c',
    accent: '#ffd43b',
    floorColor: '#ff3b5c'
  }
];

export function getBiomeForDepth(depth: number): BiomeDef {
  let current = BIOMES[0];
  for (const biome of BIOMES) {
    if (depth >= biome.minDepth) {
      current = biome;
    }
  }
  return current;
}

export const DEPTH_MILESTONES: DepthMilestoneDef[] = [
  // Account-wide milestones
  {
    id: 'acc_500',
    scope: 'account',
    reqDepth: 500,
    label: 'アカウント総合 500m 到達',
    rewardBits: 150,
    rewardCores: 0
  },
  {
    id: 'acc_1000',
    scope: 'account',
    reqDepth: 1000,
    label: 'アカウント総合 1,000m 到達',
    rewardBits: 300,
    rewardCores: 5,
    featureNote: '⚡ 1.5x倍速モード解放'
  },
  {
    id: 'acc_2000',
    scope: 'account',
    reqDepth: 2000,
    label: 'アカウント総合 2,000m 到達',
    rewardBits: 800,
    rewardCores: 12,
    featureNote: '📦 装備＆宝箱システム解放'
  },
  {
    id: 'acc_3000',
    scope: 'account',
    reqDepth: 3000,
    label: 'アカウント総合 3,000m 到達',
    rewardBits: 1800,
    rewardCores: 20,
    featureNote: '⚡ 2.0x倍速モード無料解放'
  },
  {
    id: 'acc_5000',
    scope: 'account',
    reqDepth: 5000,
    label: 'アカウント総合 5,000m 到達',
    rewardBits: 5000,
    rewardCores: 35
  },
  {
    id: 'acc_10000',
    scope: 'account',
    reqDepth: 10000,
    label: 'アカウント総合 10,000m 到達',
    rewardBits: 20000,
    rewardCores: 60
  },
  // Striker milestones
  {
    id: 'striker_500',
    scope: 'striker',
    reqDepth: 500,
    label: 'STRIKER 500m 到達',
    rewardBits: 120,
    rewardCores: 0
  },
  {
    id: 'striker_1000',
    scope: 'striker',
    reqDepth: 1000,
    label: 'STRIKER 1,000m 到達',
    rewardBits: 250,
    rewardCores: 4
  },
  {
    id: 'striker_2000',
    scope: 'striker',
    reqDepth: 2000,
    label: 'STRIKER 2,000m 到達',
    rewardBits: 600,
    rewardCores: 10
  },
  {
    id: 'striker_3000',
    scope: 'striker',
    reqDepth: 3000,
    label: 'STRIKER 3,000m 到達',
    rewardBits: 1500,
    rewardCores: 18
  },
  // Phantom milestones
  {
    id: 'phantom_500',
    scope: 'phantom',
    reqDepth: 500,
    label: 'PHANTOM 500m 到達',
    rewardBits: 120,
    rewardCores: 0
  },
  {
    id: 'phantom_1000',
    scope: 'phantom',
    reqDepth: 1000,
    label: 'PHANTOM 1,000m 到達',
    rewardBits: 250,
    rewardCores: 4
  },
  {
    id: 'phantom_2000',
    scope: 'phantom',
    reqDepth: 2000,
    label: 'PHANTOM 2,000m 到達',
    rewardBits: 600,
    rewardCores: 10
  },
  {
    id: 'phantom_3000',
    scope: 'phantom',
    reqDepth: 3000,
    label: 'PHANTOM 3,000m 到達',
    rewardBits: 1500,
    rewardCores: 18
  },
  // Titan (architect) milestones
  {
    id: 'architect_500',
    scope: 'architect',
    reqDepth: 500,
    label: 'TITAN 500m 到達',
    rewardBits: 120,
    rewardCores: 0
  },
  {
    id: 'architect_1000',
    scope: 'architect',
    reqDepth: 1000,
    label: 'TITAN 1,000m 到達',
    rewardBits: 250,
    rewardCores: 4
  },
  {
    id: 'architect_2000',
    scope: 'architect',
    reqDepth: 2000,
    label: 'TITAN 2,000m 到達',
    rewardBits: 600,
    rewardCores: 10
  },
  {
    id: 'architect_3000',
    scope: 'architect',
    reqDepth: 3000,
    label: 'TITAN 3,000m 到達',
    rewardBits: 1500,
    rewardCores: 18
  }
];

export function isDepthMilestoneReached(m: DepthMilestoneDef, save: SaveData): boolean {
  const cur = m.scope === 'account' ? save.bestDepth : (save.bestDepthByChar[m.scope] ?? 0);
  return cur >= m.reqDepth;
}
