import type { BiomeDef, ProtocolDef, RouteChoiceDef, UpgradeDef, UpgradeId } from './types';

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'hull',
    code: 'HULL',
    name: '装甲フレーム (MAX HP)',
    description: 'ダイバーの最大HPを恒久的に増加させる。',
    maxLevel: 20,
    baseCost: 20,
    costGrowth: 1.45,
    effectText: (lv) => `最大HP: ${100 + lv * 28}`
  },
  {
    id: 'output',
    code: 'OUTPUT',
    name: 'パルス出力 (ATK)',
    description: '通常攻撃およびスキルの基本ダメージを強化する。',
    maxLevel: 20,
    baseCost: 25,
    costGrowth: 1.48,
    effectText: (lv) => `基本攻撃力: ${16 + lv * 5}`
  },
  {
    id: 'clock',
    code: 'CLOCK',
    name: 'クロック周波数 (連射)',
    description: 'オート攻撃の連射速度を向上させる。',
    maxLevel: 15,
    baseCost: 30,
    costGrowth: 1.55,
    effectText: (lv) => `連射速度: +${lv * 9}%`
  },
  {
    id: 'firewall',
    code: 'FIREWALL',
    name: 'ファイアウォール (防御)',
    description: '受けるダメージを割合で軽減する。',
    maxLevel: 15,
    baseCost: 30,
    costGrowth: 1.52,
    effectText: (lv) => `ダメージ軽減: ${Math.min(60, lv * 4)}%`
  },
  {
    id: 'mining',
    code: 'MINING',
    name: 'データ抽出率 (BIT獲得)',
    description: 'ラン終了時および敵撃破時のBIT獲得量を増やす。',
    maxLevel: 15,
    baseCost: 35,
    costGrowth: 1.55,
    effectText: (lv) => `BIT獲得倍率: x${(1 + lv * 0.22).toFixed(2)}`
  },
  {
    id: 'phase',
    code: 'PHASE',
    name: '位相回避コア (DASH)',
    description: '回避のクールダウン短縮と無敵時間を延長する。',
    maxLevel: 10,
    baseCost: 40,
    costGrowth: 1.6,
    effectText: (lv) => `回避CD: ${(2.4 - lv * 0.14).toFixed(2)}s`
  }
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  const found = UPGRADE_DEFS.find((u) => u.id === id);
  if (!found) throw new Error(`Unknown upgrade id: ${id}`);
  return found;
}

export const PROTOCOL_DEFS: ProtocolDef[] = [
  {
    id: 'multishot',
    tag: 'WEAPON',
    name: 'スプリット・パルス',
    shortName: 'マルチ弾',
    description: '通常ショットの発射弾数 +1（拡散発射）',
    maxStacks: 4
  },
  {
    id: 'pierce',
    tag: 'WEAPON',
    name: 'レール貫通弾',
    shortName: '貫通弾',
    description: '弾丸が敵を貫通する回数 +1、弾速アップ',
    maxStacks: 4
  },
  {
    id: 'chain',
    tag: 'ARC',
    name: 'チェーンライトニング',
    shortName: '電撃連鎖',
    description: '命中時に近くの敵へ電撃が連鎖する（連鎖数 +1）',
    maxStacks: 4
  },
  {
    id: 'drone',
    tag: 'SUPPORT',
    name: 'ビット・ドローン展開',
    shortName: 'ドローン',
    description: '自動迎撃する小型ネオンドローンを +1機 配備',
    maxStacks: 3
  },
  {
    id: 'overclock',
    tag: 'SYSTEM',
    name: 'クロック・ブースト',
    shortName: 'クロック',
    description: 'このラン中の連射速度 +22%・攻撃力 +15%',
    maxStacks: 5
  },
  {
    id: 'crit',
    tag: 'WEAPON',
    name: 'クリティカル解析',
    shortName: '会心強化',
    description: 'クリティカル率 +15%、クリティカル倍率アップ',
    maxStacks: 4
  },
  {
    id: 'repair',
    tag: 'RECOVERY',
    name: 'ナノリペア実行',
    shortName: 'リペア',
    description: 'HPを最大値の40%即時回復し、最大HP +15%',
    maxStacks: 99
  },
  {
    id: 'vampiric',
    tag: 'RECOVERY',
    name: 'データ吸収',
    shortName: 'HP吸収',
    description: '敵を撃破するたびにHPを微量回復（効果重複）',
    maxStacks: 3
  },
  {
    id: 'emp_boost',
    tag: 'SKILL',
    name: 'EMPキャパシタ',
    shortName: 'スキル強化',
    description: 'スキル(EMP/OVERDRIVE)のクールダウン -18%、威力+30%',
    maxStacks: 4
  }
];

export const ROUTE_CHOICES: RouteChoiceDef[] = [
  {
    id: 'safe',
    tag: 'SAFE SECTOR',
    name: '安定回廊ルート',
    description: 'HPを50%即時回復。次の1000m区間の敵攻撃力 -12%。堅実に深層を目指す。',
    accent: '#00f0ff'
  },
  {
    id: 'elite',
    tag: 'ELITE HUNT',
    name: 'エリート強襲ルート',
    description: 'エリート敵の出現率が大幅UP。次の区間のEXP＆BIT獲得量 +45%。',
    accent: '#ff2a85'
  },
  {
    id: 'overclock',
    tag: 'HIGH RISK',
    name: '高密度採掘ルート',
    description: '敵の出現頻度とHPが上昇するが、BIT獲得量 +70%＆即座にプロトコル選択権 +1。',
    accent: '#ffd43b'
  }
];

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
