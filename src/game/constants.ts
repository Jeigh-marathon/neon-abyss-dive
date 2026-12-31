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
    description: '攻撃命中時22%の確率で攻撃力250%の追尾ミサイルを発射！',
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
    description: '【レア】すべての通常攻撃が命中時に爆発を起こし、周囲へ+45%の追撃ダメージ！',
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

  // === EPIC (ULTRA-RARE ELEMENTAL JACKPOTS) ===
  {
    id: 'epic_plasma_storm',
    rarity: 'epic',
    tag: '★ EPIC // THUNDER GOD',
    name: 'ゼウス・プラズマストーム',
    shortName: '天雷轟沈',
    description: '【超稀少・雷】攻撃命中時28%で天空から極太プラズマ落雷(320%威力)が降り注ぎ、周囲5体へ高圧電撃連鎖＆スタン！',
    maxStacks: 3
  },
  {
    id: 'epic_solar_nova',
    rarity: 'epic',
    tag: '★ EPIC // SOLAR FLARE',
    name: 'ソーラー・スーパーノヴァ',
    shortName: '超新星炎',
    description: '【超稀少・炎】攻撃命中時24%・撃破時100%で灼熱の超新星大爆発(280%威力)！敵を炎上させ被ダメージ+20%！',
    maxStacks: 3
  },
  {
    id: 'epic_cryo_singularity',
    rarity: 'epic',
    tag: '★ EPIC // ABSOLUTE ZERO',
    name: 'アブソリュート・ゼロ',
    shortName: '絶対零度',
    description: '【超稀少・氷】1.8秒毎に絶対零度ブリザード(240%威力)で敵を凍結減速＆会心被ダメ+45%！凍結撃破で氷塊連鎖爆発！',
    maxStacks: 3
  },
  {
    id: 'epic_void_collapse',
    rarity: 'epic',
    tag: '★ EPIC // SINGULARITY',
    name: 'ヴォイド・コラプス',
    shortName: '虚空崩壊',
    description: '【超稀少・虚空】攻撃命中時20%でブラックホールを生成し敵を吸引＆連続虚空ダメージ後、380%威力の次元崩壊爆発！',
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
  const candidates = PROTOCOL_DEFS.filter((p) => {
    if (p.rarity === 'boss') return false;
    if (p.characterId && p.characterId !== charId) return false;
    return (stacks[p.id] ?? 0) < p.maxStacks;
  });

  const depthBonus = Math.min(0.14, depth / 18000);
  const getWeight = (rarity: ProtocolRarity): number => {
    switch (rarity) {
      case 'common':
        return 58;
      case 'uncommon':
        return 28 + depthBonus * 45;
      case 'exclusive':
        return 14;
      case 'rare':
        return 7 + depthBonus * 55;
      case 'epic':
        // Ultra-rare jackpot roll (~0.8% - 1.8% chance) for hype runs!
        return 0.9 + depthBonus * 8;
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
    description: 'エリート出現率が大幅UP（特殊アイテムも狙える）。EXP＆CREDIT獲得 +45%。',
    accent: '#ff2a85'
  },
  {
    id: 'overclock',
    tag: 'HIGH RISK',
    name: '高密度採掘ルート',
    description: '敵の耐久と数が上昇するが、CREDIT獲得 +70%＆即座にスキル選択権 +1。',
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
