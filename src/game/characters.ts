import type {
  CharacterDef,
  CharacterId,
  CharacterTreeState,
  EvolutionDef,
  MilestoneDef,
  TreeBranchDef,
  TreeBranchId
} from './types';

export const TREE_MAX_LEVEL = 500;

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'striker',
    name: 'STRIKER',
    title: '標準汎用ダイバー // ASSAULT RUNNER',
    unlockCost: 0,
    accent: '#00f0ff',
    description:
      'シンプルで扱いやすい初期機体。高回転パルス射撃と全体EMP、連射倍化OVERDRIVEでどんな局面も安定して突破できる。',
    primaryName: 'パルスライフル',
    skillA: { code: 'EMP', sub: '弾消去+全体', colorClass: 'skill-emp' },
    skillB: { code: 'DRIVE', sub: '連射2倍', colorClass: 'skill-overdrive' },
    baseHp: 105,
    baseAtk: 16,
    baseFireInterval: 0.32,
    baseDashCd: 2.3
  },
  {
    id: 'phantom',
    name: 'PHANTOM',
    title: '高機動近接型 // CYBER ASSASSIN',
    unlockCost: 350,
    accent: '#ff2a85',
    description:
      '貫通プラズマ斬撃波を放つ高機動機体。短い回避CDと前方一閃VOID SLASH、回転刃を展開するBLADE STORMで敵群を切り刻む。',
    primaryName: 'プラズマ斬撃波',
    skillA: { code: 'SLASH', sub: '一閃+弾切り', colorClass: 'skill-emp' },
    skillB: { code: 'STORM', sub: '回転刃+会心', colorClass: 'skill-overdrive' },
    baseHp: 92,
    baseAtk: 21,
    baseFireInterval: 0.36,
    baseDashCd: 1.75
  },
  {
    id: 'architect',
    name: 'ARCHITECT',
    title: '自律砲台・重装型 // TECH ENGINEER',
    unlockCost: 600,
    accent: '#ffd43b',
    description:
      '着弾炸裂プラズマ弾を撃つ重装機体。戦場に自律ガトリング砲台を展開するTURRETと、オーバーシールドを張るAEGISで要塞化する。',
    primaryName: '炸裂プラズマ砲',
    skillA: { code: 'TURRET', sub: '自律砲台設置', colorClass: 'skill-emp' },
    skillB: { code: 'AEGIS', sub: 'バリア+強化', colorClass: 'skill-overdrive' },
    baseHp: 125,
    baseAtk: 19,
    baseFireInterval: 0.42,
    baseDashCd: 2.45
  }
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export const TREE_BRANCHES: TreeBranchDef[] = [
  {
    id: 'weapon',
    code: 'PRIMARY',
    name: 'プライマリ出力系列',
    description: '基本攻撃力とメインウェポン性能を段階強化（最大Lv.500）。節目で弾数・貫通・会心が深化する。',
    maxLevel: TREE_MAX_LEVEL,
    statSummary: (lv) => `ATK +${(lv * 1.4).toFixed(0)}% / 固定+${Math.floor(lv * 0.45)}`,
    milestones: [
      { level: 25, title: 'バレル最適化', description: '弾速 +20%・クリティカル率 +5%' },
      { level: 75, title: 'デュアルチャンバー', description: '通常攻撃の発射弾数 +1' },
      { level: 150, title: 'プラズマ過充填', description: 'クリティカル率 +10%・クリティカル威力 +35%' },
      { level: 300, title: 'ハイパーレール深化', description: '通常攻撃の貫通数 +1・最終ダメージ x1.2' },
      { level: 500, title: 'プライマリ極限覚醒', description: '発射弾数さらに +1・最終ダメージ x1.35' }
    ]
  },
  {
    id: 'tactical',
    code: 'TACTICAL',
    name: 'タクティカルスキル系列',
    description: 'アクティブスキル2種の威力・回転率を段階強化（最大Lv.500）。節目でバリア付与や持続延長が解放。',
    maxLevel: TREE_MAX_LEVEL,
    statSummary: (lv) => `スキル威力 +${(lv * 1.6).toFixed(0)}% / CD軽減 +${Math.min(45, lv * 0.11).toFixed(1)}%`,
    milestones: [
      { level: 25, title: '急速コンデンサ', description: 'アクティブスキルのCD -8%' },
      { level: 75, title: 'タクティカルシールド', description: 'スキル発動時に最大HP10%分のシールド付与' },
      { level: 150, title: '出力増幅回路', description: 'スキル持続時間 +1.5秒・スキル威力 x1.25' },
      { level: 300, title: 'パルス・パージ', description: 'どちらのスキル発動時も周囲の敵弾を消去＆CD -12%' },
      { level: 500, title: 'タクティカル極限覚醒', description: '全スキル威力 x1.5＆発動時にHP 8%回復' }
    ]
  },
  {
    id: 'agility',
    code: 'AGILITY',
    name: 'アクセラレータ機動系列',
    description: '攻撃速度（連射）とPHASE回避性能を段階強化（最大Lv.500）。節目でジャスト回避カウンターが深化。',
    maxLevel: TREE_MAX_LEVEL,
    statSummary: (lv) => `攻撃速度 +${(lv * 0.75).toFixed(0)}% / 回避CD -${Math.min(42, lv * 0.1).toFixed(1)}%`,
    milestones: [
      { level: 25, title: '位相安定化', description: 'PHASE回避の無敵時間 +0.08秒' },
      { level: 75, title: '高速トリガー', description: '連射速度さらに +18%' },
      { level: 150, title: 'オーバークロック延長', description: 'ジャスト回避バフ持続 +2.0秒・火力ボーナス強化' },
      { level: 300, title: 'フラッシュカウンター', description: 'ジャスト回避時に自動で周囲の敵へ電撃反撃を放つ' },
      { level: 500, title: '超光速クロック覚醒', description: '常時連射速度 x1.3＆回避CDさらに -18%' }
    ]
  },
  {
    id: 'chassis',
    code: 'CHASSIS',
    name: 'サバイバル装甲＆採掘系列',
    description: '最大HP・防御・クレジット獲得量を段階強化（最大Lv.500）。節目で自動リジェネや食いしばりが解放。',
    maxLevel: TREE_MAX_LEVEL,
    statSummary: (lv) => `HP +${lv * 9} (+${(lv * 0.9).toFixed(0)}%) / CREDIT +${(lv * 0.7).toFixed(0)}%`,
    milestones: [
      { level: 25, title: '強化ナノ装甲', description: '最大HP +15%・被ダメージ -5%' },
      { level: 75, title: 'ディープマイナー', description: '獲得CREDIT +20%・被ダメージさらに -7%' },
      { level: 150, title: 'オートリジェネレータ', description: '戦闘中、毎秒最大HPの1.0%を自動回復' },
      { level: 300, title: '対エリート障壁', description: 'エリート＆ボスからの被ダメージ -20%・獲得CREDIT +35%' },
      { level: 500, title: '不沈イモータルコア', description: '最大HP x1.35＆1ランに1度だけ致死ダメージをHP1で耐える' }
    ]
  }
];

export const EVOLUTIONS: EvolutionDef[] = [
  // STRIKER
  {
    id: 'striker_singularity',
    characterId: 'striker',
    name: 'SINGULARITY EMP',
    tag: 'SKILL EVOLUTION',
    coreCost: 2,
    reqBranch: 'tactical',
    reqLevel: 15,
    description:
      'EMP BLASTが大幅進化！画面前方に重力特異点を生成し、敵を引き寄せながら継続電撃ダメージ＋最後に大爆発を起こす。',
    isBuildToggle: true
  },
  {
    id: 'striker_twinlaser',
    characterId: 'striker',
    name: 'TWIN-LINK LASER',
    tag: 'WEAPON EVOLUTION',
    coreCost: 3,
    reqBranch: 'weapon',
    reqLevel: 30,
    description:
      '通常パルス銃が2連貫通レーザーに進化！弾速が大幅上昇し、標準で貫通+1＆距離減衰なしの鋭い連射を行う。',
    isBuildToggle: true
  },
  {
    id: 'striker_berserk',
    characterId: 'striker',
    name: 'BERSERK OVERDRIVE',
    tag: 'SPECIAL BUILD',
    coreCost: 5,
    reqBranch: 'agility',
    reqLevel: 50,
    description:
      '【特殊ビルド】OVERDRIVE発動時に現在HPの12%を消費する代わり、発動中は会心率+45%＆ホーミングミサイルを自動連射する暴走形態へ変貌！（ON/OFF切替可）',
    isBuildToggle: true
  },

  // PHANTOM
  {
    id: 'phantom_reset',
    characterId: 'phantom',
    name: 'SHADOW STEP RESET',
    tag: 'SKILL EVOLUTION',
    coreCost: 2,
    reqBranch: 'tactical',
    reqLevel: 15,
    description:
      'VOID SLASHで敵を撃破またはボス/エリートに命中させると、PHASE回避とVOID SLASHの残りCDが40%即時短縮される。',
    isBuildToggle: true
  },
  {
    id: 'phantom_crimson',
    characterId: 'phantom',
    name: 'CRIMSON CRESCENT',
    tag: 'WEAPON EVOLUTION',
    coreCost: 3,
    reqBranch: 'weapon',
    reqLevel: 30,
    description:
      '通常プラズマ斬撃波が巨大化しダメージ+30%。さらにクリティカル命中時に自身のHPを微量吸収する。',
    isBuildToggle: true
  },
  {
    id: 'phantom_assassin',
    characterId: 'phantom',
    name: 'GLASS ASSASSIN',
    tag: 'SPECIAL BUILD',
    coreCost: 5,
    reqBranch: 'agility',
    reqLevel: 50,
    description:
      '【特殊ビルド】最大HPが-25%される代わり、全クリティカル威力が1.85倍に跳ね上がり、ジャスト回避時に画面全体を斬り裂く次元斬が発生！（ON/OFF切替可）',
    isBuildToggle: true
  },

  // ARCHITECT
  {
    id: 'architect_vulcan',
    characterId: 'architect',
    name: 'TWIN VULCAN TURRET',
    tag: 'SKILL EVOLUTION',
    coreCost: 2,
    reqBranch: 'tactical',
    reqLevel: 15,
    description:
      'DEPLOY TURRETが大幅進化！上下2基のツイン・バルカン砲台を同時設置し、貫通弾幕で敵群を制圧する。',
    isBuildToggle: true
  },
  {
    id: 'architect_reflector',
    characterId: 'architect',
    name: 'REFLECTOR AEGIS',
    tag: 'SKILL EVOLUTION',
    coreCost: 3,
    reqBranch: 'chassis',
    reqLevel: 30,
    description:
      'AEGIS発動時、消去した敵弾をすべて高威力のホーミング反射レーザーに変換して敵へ撃ち返す！',
    isBuildToggle: true
  },
  {
    id: 'architect_fortress',
    characterId: 'architect',
    name: 'SIEGE FORTRESS',
    tag: 'SPECIAL BUILD',
    coreCost: 5,
    reqBranch: 'chassis',
    reqLevel: 50,
    description:
      '【特殊ビルド】進行速度が-15%される代わり、HOLD（滞留）またはボス戦中に連射速度+45%・被ダメージ-25%・設置タレット寿命が延長される重要塞ビルド！（ON/OFF切替可）',
    isBuildToggle: true
  }
];

export function getCharacterEvolutions(charId: CharacterId): EvolutionDef[] {
  return EVOLUTIONS.filter((e) => e.characterId === charId);
}

export function getTreeBranchCost(level: number): number {
  return Math.floor(10 + level * 5 + Math.pow(level, 1.5) * 1.1);
}

export function calcBulkUpgrade(
  currentLevel: number,
  maxLevel: number,
  availableBits: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;

  while (lv < maxLevel && count < requestedLevels) {
    const nextCost = getTreeBranchCost(lv);
    if (totalCost + nextCost > availableBits) break;
    totalCost += nextCost;
    lv += 1;
    count += 1;
  }

  return { levelsToBuy: count, totalCost };
}

export function getNextMilestone(branch: TreeBranchDef, currentLevel: number): MilestoneDef | null {
  for (const m of branch.milestones) {
    if (currentLevel < m.level) return m;
  }
  return null;
}

export function createDefaultCharTree(): CharacterTreeState {
  return {
    branches: {
      weapon: 0,
      tactical: 0,
      agility: 0,
      chassis: 0
    },
    unlockedEvolutions: [],
    activeEvolutions: []
  };
}

export function hasActiveEvo(tree: CharacterTreeState, id: EvolutionDef['id']): boolean {
  return tree.activeEvolutions.includes(id);
}

export function getBranchLevel(tree: CharacterTreeState, id: TreeBranchId): number {
  return tree.branches[id] ?? 0;
}
