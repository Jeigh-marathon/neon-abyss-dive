import type {
  BiomeDef,
  CharacterId,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteChoiceDef,
  UpgradeDef,
  UpgradeId
} from './types';

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'hull',
    code: 'HULL',
    name: '共通フレーム (BASE HP)',
    description: '全ダイバー共通の最大HPを底上げする。',
    maxLevel: 20,
    baseCost: 20,
    costGrowth: 1.45,
    effectText: (lv) => `共通HP: +${lv * 28}`
  },
  {
    id: 'output',
    code: 'OUTPUT',
    name: '共通パルス出力 (BASE ATK)',
    description: '全ダイバー共通の基本ダメージを強化する。',
    maxLevel: 20,
    baseCost: 25,
    costGrowth: 1.48,
    effectText: (lv) => `共通ATK: +${lv * 5}`
  },
  {
    id: 'clock',
    code: 'CLOCK',
    name: '共通クロック (FIRE RATE)',
    description: '全ダイバー共通の連射速度を向上させる。',
    maxLevel: 15,
    baseCost: 30,
    costGrowth: 1.55,
    effectText: (lv) => `連射速度: +${lv * 9}%`
  },
  {
    id: 'firewall',
    code: 'FIREWALL',
    name: '共通ファイアウォール (DEF)',
    description: '全ダイバー共通の被ダメージ軽減率を上げる。',
    maxLevel: 15,
    baseCost: 30,
    costGrowth: 1.52,
    effectText: (lv) => `ダメージ軽減: +${Math.min(45, lv * 3)}%`
  },
  {
    id: 'mining',
    code: 'MINING',
    name: '共通データ抽出 (CREDIT)',
    description: '獲得クレジット(BIT)の基礎倍率を増やす。',
    maxLevel: 15,
    baseCost: 35,
    costGrowth: 1.55,
    effectText: (lv) => `獲得倍率: x${(1 + lv * 0.22).toFixed(2)}`
  },
  {
    id: 'phase',
    code: 'PHASE',
    name: '共通位相コア (DASH)',
    description: '全ダイバー共通で回避CD短縮と無敵時間を延長。',
    maxLevel: 10,
    baseCost: 40,
    costGrowth: 1.6,
    effectText: (lv) => `回避CD: -${(lv * 0.1).toFixed(2)}s`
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
  // === COMMON ===
  {
    id: 'multishot',
    rarity: 'common',
    tag: 'COMMON // WEAPON',
    name: 'スプリット・パルス',
    shortName: 'マルチ弾',
    description: '通常攻撃の発射弾数 +1（拡散発射）',
    maxStacks: 5
  },
  {
    id: 'pierce',
    rarity: 'common',
    tag: 'COMMON // WEAPON',
    name: 'レール貫通弾',
    shortName: '貫通弾',
    description: '弾丸が敵を貫通する回数 +1、弾速 +15%',
    maxStacks: 5
  },
  {
    id: 'overclock',
    rarity: 'common',
    tag: 'COMMON // SYRINGE',
    name: 'ソルジャー・シリンジ',
    shortName: '連射注射',
    description: '連射速度 +20%・基本攻撃力 +12%',
    maxStacks: 8
  },
  {
    id: 'crit',
    rarity: 'common',
    tag: 'COMMON // OPTICS',
    name: 'レンズメーカー眼鏡',
    shortName: '会心眼鏡',
    description: 'クリティカル率 +12%・クリティカル威力 +20%',
    maxStacks: 8
  },
  {
    id: 'repair',
    rarity: 'common',
    tag: 'COMMON // RECOVERY',
    name: 'ナノリペア＆フレーム',
    shortName: 'リペア',
    description: 'HPを最大値の35%即時回復し、最大HP +14%',
    maxStacks: 99
  },
  {
    id: 'energy_drink',
    rarity: 'common',
    tag: 'COMMON // MOBILITY',
    name: 'エナジー・ブースター',
    shortName: '機動加速',
    description: 'PHASE回避のCD -14%・ダッシュ進行速度アップ',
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
    description: '攻撃命中時22%の確率で攻撃力260%の追尾ミサイルを発射！（重複で威力増）',
    maxStacks: 6
  },
  {
    id: 'chain',
    rarity: 'uncommon',
    tag: 'UNCOMMON // ARC',
    name: 'ウクレレ・アーク回路',
    shortName: '電撃連鎖',
    description: '攻撃命中時、周囲の敵へ80%威力の電撃が連鎖する（連鎖数 +1）',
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
    description: '周囲を旋回し自動迎撃する小型ドローンを +1機 配備',
    maxStacks: 4
  },
  {
    id: 'vampiric',
    rarity: 'uncommon',
    tag: 'UNCOMMON // LEECH',
    name: 'ハーベスター・サイス',
    shortName: '会心吸収',
    description: '会心率 +6%。クリティカル命中時および敵撃破時にHPを回復',
    maxStacks: 5
  },
  {
    id: 'emp_boost',
    rarity: 'uncommon',
    tag: 'UNCOMMON // CELL',
    name: 'フューエル・セル',
    shortName: 'スキル電池',
    description: '全アクティブスキルのCD -16%・スキル威力 +28%',
    maxStacks: 5
  },

  // === RARE (LEGENDARY) ===
  {
    id: 'behemoth',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'ブリリアント・ベヒーモス',
    shortName: '全弾爆裂',
    description: '【レア】すべての攻撃が着弾時に爆発を起こし、周囲へ+45%の追撃範囲ダメージを与える！',
    maxStacks: 3
  },
  {
    id: 'tesla_coil',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'アンステイブル・テスラコイル',
    shortName: '自動雷撃',
    description: '【レア】0.6秒ごとに自機周囲の敵へ自動で高圧雷撃を落とし続ける！',
    maxStacks: 3
  },
  {
    id: 'alien_core',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'エイリアン・ヘッドコア',
    shortName: 'CD大幅短縮',
    description: '【レア】全スキル＆PHASE回避のクールダウン -28%・全ダメージ +25%！',
    maxStacks: 2
  },
  {
    id: 'dios_backup',
    rarity: 'rare',
    tag: 'RARE // LEGENDARY',
    name: 'ディオのバックアップメモリ',
    shortName: '自動蘇生',
    description: '【レア】致死ダメージを受けた際、1度だけ無敵蘇生しHP全快＆敵弾全消去！（消費型）',
    maxStacks: 2
  },

  // === CHARACTER EXCLUSIVES ===
  {
    id: 'ex_striker_emp',
    rarity: 'exclusive',
    characterId: 'striker',
    tag: 'STRIKER EXCLUSIVE',
    name: 'EMP オーバーロードコイル',
    shortName: 'EMP強化',
    description: '【STRIKER専用】EMPの威力 +75%＆命中した全敵を3秒間スロー状態にする！',
    maxStacks: 3
  },
  {
    id: 'ex_striker_drive',
    rarity: 'exclusive',
    characterId: 'striker',
    tag: 'STRIKER EXCLUSIVE',
    name: 'ハイパードライブ・バレル',
    shortName: 'DRIVE強化',
    description: '【STRIKER専用】OVERDRIVE持続 +2.5秒＆発動中は通常弾の貫通+2・ダメージ+30%！',
    maxStacks: 3
  },
  {
    id: 'ex_phantom_slash',
    rarity: 'exclusive',
    characterId: 'phantom',
    tag: 'PHANTOM EXCLUSIVE',
    name: '次元断ちの妖刀コード',
    shortName: 'SLASH強化',
    description: '【PHANTOM専用】VOID SLASHの射程と衝撃波が拡大し、確定クリティカル＆威力+65%！',
    maxStacks: 3
  },
  {
    id: 'ex_phantom_storm',
    rarity: 'exclusive',
    characterId: 'phantom',
    tag: 'PHANTOM EXCLUSIVE',
    name: '無限残影ブレード',
    shortName: 'STORM強化',
    description: '【PHANTOM専用】BLADE STORMの回転刃が敵弾を切り払い、持続+2.5秒＆接触威力2倍！',
    maxStacks: 3
  },
  {
    id: 'ex_architect_turret',
    rarity: 'exclusive',
    characterId: 'architect',
    tag: 'ARCHITECT EXCLUSIVE',
    name: 'オーバードライブ砲台回路',
    shortName: '砲台強化',
    description: '【ARCHITECT専用】設置TURRETの連射速度+55%・持続時間+3.5秒・誘導ミサイル追加！',
    maxStacks: 3
  },
  {
    id: 'ex_architect_aegis',
    rarity: 'exclusive',
    characterId: 'architect',
    tag: 'ARCHITECT EXCLUSIVE',
    name: 'イージス共振リアクター',
    shortName: 'AEGIS強化',
    description: '【ARCHITECT専用】AEGISのシールド量1.6倍＆シールド維持中は全攻撃力+45%！',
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
    description: '【ボス特別報酬】エリート＆ボスへの与ダメージ +45%・クリティカル率 +15%！',
    maxStacks: 3
  },
  {
    id: 'boss_overload_core',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'オーバーロード・リアクター',
    shortName: '超過負荷',
    description: '【ボス特別報酬】通常攻撃の発射数 +1・連射速度 +25%・全スキル威力 +35%！',
    maxStacks: 3
  },
  {
    id: 'boss_abyss_miner',
    rarity: 'boss',
    tag: 'BOSS RELIC',
    name: 'アビス・ハーベスター',
    shortName: '深淵採掘',
    description: '【ボス特別報酬】このランの獲得CREDIT +55%＆エリートからのABYSS COREドロップ率2.5倍！',
    maxStacks: 3
  }
];

export function rollProtocolChoices(
  charId: CharacterId,
  stacks: Partial<Record<ProtocolId, number>>,
  depth: number,
  count = 3
): ProtocolDef[] {
  const candidates = PROTOCOL_DEFS.filter((p) => {
    if (p.rarity === 'boss') return false;
    if (p.characterId && p.characterId !== charId) return false;
    return (stacks[p.id] ?? 0) < p.maxStacks;
  });

  // Rarity weights (deeper depth boosts rare/uncommon chance like RoR2 chests)
  const depthBonus = Math.min(0.14, depth / 18000);
  const getWeight = (rarity: ProtocolRarity): number => {
    switch (rarity) {
      case 'common':
        return 56;
      case 'uncommon':
        return 27 + depthBonus * 50;
      case 'exclusive':
        return 14;
      case 'rare':
        return 7 + depthBonus * 65;
      case 'boss':
        return 0;
    }
  };

  const pool = [...candidates];
  const picked: ProtocolDef[] = [];

  while (picked.length < count && pool.length > 0) {
    const totalWeight = pool.reduce((sum, item) => sum + getWeight(item.rarity), 0);
    let r = Math.random() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= getWeight(pool[i].rarity);
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool.splice(chosenIdx, 1)[0]);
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
    description: 'エリート出現率が大幅UP（レア素材COREも狙える）。EXP＆CREDIT獲得 +45%。',
    accent: '#ff2a85'
  },
  {
    id: 'overclock',
    tag: 'HIGH RISK',
    name: '高密度採掘ルート',
    description: '敵の出現頻度とHPが上昇するが、CREDIT獲得 +70%＆即座にスキル選択権 +1。',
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
