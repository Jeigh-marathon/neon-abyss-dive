import type {
  CharacterDef,
  CharacterId,
  CharacterSkillInfo,
  CharacterTreeState,
  CreditNodeDef,
  CreditNodeId,
  PowerupNodeDef,
  PowerupNodeId,
  VariantNodeId,
  VariantSkillDef
} from './types';

export const CREDIT_NODES: CreditNodeDef[] = [
  // === TOP ROW: ATTACK / WEAPON LINE (Total 500 Lv) ===
  {
    id: 'atk_1',
    row: 0,
    col: 1,
    tier: 'red',
    name: '出力コア I [赤]',
    shortLabel: 'ATK I',
    maxLevel: 100,
    baseCost: 12,
    costMult: 1.0,
    description: '基礎攻撃力を段階的に引き上げる第1ティア。Lv.50到達で次の青ノードが解放される。',
    stepBonusDesc: 'Lv.50達成: 次の深化ノード[青]解放＆基礎弾速/チャージ速度 +15%',
    statText: (lv) => `基礎攻撃力 +${(lv * 1.6).toFixed(0)}% (固定+${Math.floor(lv * 0.6)})`
  },
  {
    id: 'atk_2',
    row: 0,
    col: 2,
    tier: 'blue',
    name: '会心・連撃深化 II [青]',
    shortLabel: 'ATK II',
    maxLevel: 150,
    parentId: 'atk_1',
    reqParentLevel: 50,
    baseCost: 180,
    costMult: 1.35,
    description: '攻撃出力をさらに高めつつ、クリティカル性能を強化する第2ティア。',
    stepBonusDesc: '解放ボーナス: 会心率 +8% / Lv.75達成: 通常攻撃の連撃・ビーム数 +1＆水色ノード解放',
    statText: (lv) => `追加攻撃力 +${(lv * 1.8).toFixed(0)}% / 会心威力 +${(lv * 0.4).toFixed(0)}%`
  },
  {
    id: 'atk_3',
    row: 0,
    col: 3,
    tier: 'cyan',
    name: '極限殲滅出力 III [水]',
    shortLabel: 'ATK III',
    maxLevel: 250,
    parentId: 'atk_2',
    reqParentLevel: 75,
    baseCost: 750,
    costMult: 1.8,
    description: '深層ボスの重装甲を打ち破るための最終火力ティア（初期武器も終盤まで通用する主力へ成長！）。',
    stepBonusDesc: '解放ボーナス: 最終与ダメ x1.25 / Lv.150: 貫通+1 / Lv.250 MASTER: 最終与ダメさらに x1.35',
    statText: (lv) => `極限攻撃力 +${(lv * 2.2).toFixed(0)}%`
  },

  // === MID ROW: SKILL / SPEED LINE (Total 500 Lv) ===
  {
    id: 'skl_1',
    row: 1,
    col: 1,
    tier: 'red',
    name: '戦術クロック I [赤]',
    shortLabel: 'SKL I',
    maxLevel: 100,
    baseCost: 12,
    costMult: 1.0,
    description: '基本攻撃の回転速度と全スキルの威力を引き上げる第1ティア。Lv.50で青ノード解放。',
    stepBonusDesc: 'Lv.50達成: 次の深化ノード[青]解放＆攻撃/チャージ速度 +14%',
    statText: (lv) => `スキル威力 +${(lv * 1.5).toFixed(0)}% / 攻撃速度 +${(lv * 0.5).toFixed(0)}%`
  },
  {
    id: 'skl_2',
    row: 1,
    col: 2,
    tier: 'blue',
    name: '高速演算回路 II [青]',
    shortLabel: 'SKL II',
    maxLevel: 150,
    parentId: 'skl_1',
    reqParentLevel: 50,
    baseCost: 180,
    costMult: 1.35,
    description: '全アクティブスキル（回避・パリィ・ガード含む）の回転率と効果を高める第2ティア。',
    stepBonusDesc: '解放ボーナス: 全スキルCT -10% / Lv.75達成: スキル使用時に小シールド付与＆水色ノード解放',
    statText: (lv) => `スキル威力 +${(lv * 1.8).toFixed(0)}% / CT軽減 +${Math.min(20, lv * 0.12).toFixed(1)}%`
  },
  {
    id: 'skl_3',
    row: 1,
    col: 3,
    tier: 'cyan',
    name: '超光速ドライブ III [水]',
    shortLabel: 'SKL III',
    maxLevel: 250,
    parentId: 'skl_2',
    reqParentLevel: 75,
    baseCost: 750,
    costMult: 1.8,
    description: 'スキル回転率と攻撃速度を極限まで高める最終戦術ティア（ライン合計Lv.500）。',
    stepBonusDesc: '解放ボーナス: 攻撃速度 +25% / Lv.150: 全スキルCTさらに -14% / Lv.250 MASTER: 全スキル威力 x1.45',
    statText: (lv) => `極限スキル出力 +${(lv * 2.1).toFixed(0)}%`
  },

  // === BOTTOM ROW: SURVIVAL / CREDIT LINE (Total 500 Lv) ===
  {
    id: 'def_1',
    row: 2,
    col: 1,
    tier: 'red',
    name: '装甲＆採掘フレーム I [赤]',
    shortLabel: 'DEF I',
    maxLevel: 100,
    baseCost: 12,
    costMult: 1.0,
    description: '最大HPと獲得クレジット効率を同時に伸ばす第1ティア。Lv.50で青ノード解放。',
    stepBonusDesc: 'Lv.50達成: 次の深化ノード[青]解放＆最大HP +15%',
    statText: (lv) => `最大HP +${lv * 12} (+${(lv * 0.8).toFixed(0)}%) / CREDIT +${(lv * 0.6).toFixed(0)}%`
  },
  {
    id: 'def_2',
    row: 2,
    col: 2,
    tier: 'blue',
    name: 'ナノ再生障壁 II [青]',
    shortLabel: 'DEF II',
    maxLevel: 150,
    parentId: 'def_1',
    reqParentLevel: 50,
    baseCost: 180,
    costMult: 1.35,
    description: '被ダメージ軽減と持久戦のための再生能力を獲得する第2ティア。',
    stepBonusDesc: '解放ボーナス: 被ダメージ -8% / Lv.75達成: 毎秒HPオートリジェネ解放＆水色ノード解放',
    statText: (lv) => `最大HP +${lv * 18} / 被ダメ軽減 +${Math.min(18, lv * 0.1).toFixed(1)}%`
  },
  {
    id: 'def_3',
    row: 2,
    col: 3,
    tier: 'cyan',
    name: '不沈イモータル核 III [水]',
    shortLabel: 'DEF III',
    maxLevel: 250,
    parentId: 'def_2',
    reqParentLevel: 75,
    baseCost: 750,
    costMult: 1.8,
    description: '高深度の強敵の猛攻を耐え抜く最終サバイバルティア（ライン合計Lv.500）。',
    stepBonusDesc: '解放ボーナス: CREDIT獲得 +35%＆対ボス軽減 +15% / Lv.250 MASTER: 1ラン1回致死攻撃をHP1で耐える',
    statText: (lv) => `極限HP +${lv * 26} / CREDITさらに +${(lv * 0.8).toFixed(0)}%`
  }
];

export function getCreditNodeDef(id: CreditNodeId): CreditNodeDef {
  const found = CREDIT_NODES.find((n) => n.id === id);
  if (!found) throw new Error(`Unknown credit node: ${id}`);
  return found;
}

export function isCreditNodeUnlocked(tree: CharacterTreeState, def: CreditNodeDef): boolean {
  if (!def.parentId || !def.reqParentLevel) return true;
  return (tree.creditNodes[def.parentId] ?? 0) >= def.reqParentLevel;
}

export function getCreditNodeCost(def: CreditNodeDef, currentLevel: number): number {
  return Math.floor(
    def.baseCost +
      currentLevel * 7 * def.costMult +
      Math.pow(currentLevel, 1.52) * 1.35 * def.costMult
  );
}

export function calcCreditNodeBulk(
  def: CreditNodeDef,
  currentLevel: number,
  availableBits: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;
  while (lv < def.maxLevel && count < requestedLevels) {
    const c = getCreditNodeCost(def, lv);
    if (totalCost + c > availableBits) break;
    totalCost += c;
    lv += 1;
    count += 1;
  }
  return { levelsToBuy: count, totalCost };
}

export const CHARACTERS: CharacterDef[] = [
  // =========================================================
  // 1. STRIKER (Ranged Shooter + Evade Skill)
  // =========================================================
  {
    id: 'striker',
    name: 'STRIKER',
    roleLabel: '初期機体 // 遠距離射撃 ＆ 回避スキル',
    combatStyle: 'ranged',
    unlockCost: 0,
    accent: '#00f0ff',
    description:
      '扱いやすい遠距離シューター。初期の連射パルス銃から、特殊解放で「チャージ極太レーザー(①)」や「自動追尾ツインレーザー(②)」へ換装可能！',
    primaryName: '連射パルスライフル（初期）',
    primaryDesc: 'クセのない高速オート連射。右ツリーと左パワーアップを伸ばせば終盤まで安定した高DPSを発揮する。',
    skill1: { code: 'EMP', name: 'EMP ブラスト（初期）', sub: '全体雷撃+弾消去', colorClass: 'skill-emp' },
    skill2: { code: 'DRIVE', name: 'オーバードライブ', sub: '連射＆火力強化', colorClass: 'skill-overdrive' },
    skill3: { code: 'EVADE', name: 'フェイズ回避（初期）', sub: '無敵回避スキル', colorClass: 'dash' },
    baseHp: 115,
    baseAtk: 11,
    baseFireInterval: 0.35,
    skill1Cd: 11.0,
    skill2Cd: 13.5,
    skill3Cd: 2.6,
    variants: [
      // Top row: Primary Attack Swaps
      {
        id: 'top_v1',
        slot: 'top',
        row: 0,
        variantNum: 1,
        styleTag: '① ピーキー超火力 // 基本攻撃換装',
        name: 'チャージ・バスターレーザー',
        buttonCode: 'CHARGE',
        buttonSub: '貫通極太レーザー',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ①】連射を捨ててエネルギーを充填し、直線上の全敵を一気に焼き貫く極太高倍率レーザーを照射！（圧倒的単発火力＆会心爆発力）'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定高制圧 // 基本攻撃換装',
        name: 'ホーミング・ツインレーザー',
        buttonCode: 'HOMING',
        buttonSub: '追尾2連レーザー',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ②】常時2連発＋自動で敵を追尾し1体貫通する高性能レーザーへ換装！狙い外れゼロで初期銃を上回る安定殲滅力を誇る。'
      },
      // Mid row: Skill 1 Swaps
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① ピーキー必殺砲 // スキル1換装',
        name: 'レールキャノン・スナイプ',
        buttonCode: 'RAIL',
        buttonSub: '確定会心+スタン',
        coreCost: 3,
        cdOverride: 9.5,
        description:
          '【スキル1つけかえ①】弾消去を失う代わり、前方の敵群を貫く確定クリティカル超電磁砲を発射！敵のチャージを強制中断＆2秒スタン＋特大ダメージ！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 安定空間制圧 // スキル1換装',
        name: 'シンギュラリティ・ドーム',
        buttonCode: 'DOME',
        buttonSub: '弾消去+重力吸引',
        coreCost: 3,
        cdOverride: 11.5,
        description:
          '【スキル1つけかえ②】敵弾を全消去したうえ、3.5秒間敵を引き寄せて継続雷撃＆スローを与え最後に大爆発する重力ドームを展開！'
      },
      // Bot row: Skill 3 (Evade) Swaps
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① アクション特化 // 回避スキル換装',
        name: '刹那フラッシュ・カウンター',
        buttonCode: 'FLASH',
        buttonSub: 'ジャスト落雷反撃',
        coreCost: 3,
        cdOverride: 2.3,
        description:
          '【回避つけかえ①】無敵時間が少し短くシビアになる代わり、ジャスト回避成功で全敵へ特大落雷カウンター＋全スキルCT 50%短縮＋4秒間会心率+45%！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 絶対安定バリア // 回避スキル換装',
        name: 'イージス・ブリンク',
        buttonCode: 'BLINK',
        buttonSub: '長無敵+バリア付与',
        coreCost: 3,
        cdOverride: 2.8,
        description:
          '【回避つけかえ②】タイミング不要で安定！無敵時間が大幅に伸び、発動するたびに最大HP 20%分のバリア獲得＆周囲の敵弾を自動消去する。'
      }
    ],
    powerups: [
      {
        id: 'top_p1',
        slot: 'top',
        row: 0,
        tier: 1,
        name: '基本攻撃パワーアップ I',
        shortLabel: 'ATK+ I',
        coreCost: 2,
        description: '現在装備中の基本攻撃（初期/①/②すべて対応）の威力 +45%・発射/チャージ速度 +20%！'
      },
      {
        id: 'top_p2',
        slot: 'top',
        row: 0,
        tier: 2,
        parentId: 'top_p1',
        name: '基本攻撃パワーアップ II',
        shortLabel: 'ATK+ II',
        coreCost: 4,
        description: '基本攻撃の威力さらに +65%＆命中時に周囲へ追加プラズマ電撃スパークが発生！'
      },
      {
        id: 'mid_p1',
        slot: 'mid',
        row: 1,
        tier: 1,
        name: '攻撃スキル強化 I',
        shortLabel: 'SKL+ I',
        coreCost: 2,
        description: '攻撃スキル(EMP/RAIL/DOME)とDRIVEの効果威力 +45%・クールダウン -14%！'
      },
      {
        id: 'mid_p2',
        slot: 'mid',
        row: 1,
        tier: 2,
        parentId: 'mid_p1',
        name: '攻撃スキル強化 II',
        shortLabel: 'SKL+ II',
        coreCost: 4,
        description: '攻撃スキル威力さらに +65%＆DRIVE発動中は自動で追尾マイクロミサイルを連射！'
      },
      {
        id: 'bot_p1',
        slot: 'bot',
        row: 2,
        tier: 1,
        name: '回避スキル強化 I',
        shortLabel: 'EVD+ I',
        coreCost: 2,
        description: '回避スキル(EVADE/FLASH/BLINK)のクールダウン -22%・ジャスト回避火力バフ強化！'
      },
      {
        id: 'bot_p2',
        slot: 'bot',
        row: 2,
        tier: 2,
        parentId: 'bot_p1',
        name: '回避スキル強化 II',
        shortLabel: 'EVD+ II',
        coreCost: 4,
        description: '回避スキルCTさらに -22%＆回避発動時に高威力ホーミング残像弾を3発自動発射！'
      }
    ]
  },

  // =========================================================
  // 2. PHANTOM (Melee Attacker + Parry Skill)
  // =========================================================
  {
    id: 'phantom',
    name: 'PHANTOM',
    roleLabel: '近接アタッカー // 踏み込み斬撃 ＆ パリィ反撃',
    combatStyle: 'melee',
    unlockCost: 350,
    accent: '#ff2a85',
    description:
      '敵の目の前へ自動で踏み込んで斬り結ぶ近接機体。基本攻撃を「溜め居合抜刀(①)」や「吸血双剣乱舞(②)」に付け替え、パリィで敵の大技を一閃する！',
    primaryName: 'プラズマ連斬（初期）',
    primaryDesc: '敵の懐で素早く斬りつける標準近接刀。強化を重ねれば手数と会心で安定した近接DPSを出す。',
    skill1: { code: 'SLASH', name: 'ヴォイドスラッシュ（初期）', sub: '前方強斬+弾切り', colorClass: 'skill-emp' },
    skill2: { code: 'STORM', name: 'ブレードストーム', sub: '回転刃+速度UP', colorClass: 'skill-overdrive' },
    skill3: { code: 'PARRY', name: 'サイバーパリィ（初期）', sub: '受け流し反撃', colorClass: 'dash' },
    baseHp: 135,
    baseAtk: 15,
    baseFireInterval: 0.34,
    skill1Cd: 8.0,
    skill2Cd: 12.5,
    skill3Cd: 3.0,
    variants: [
      {
        id: 'top_v1',
        slot: 'top',
        row: 0,
        variantNum: 1,
        styleTag: '① ピーキー超一撃 // 基本攻撃換装',
        name: '居合・溜め抜刀一閃',
        buttonCode: 'IAI',
        buttonSub: '溜め極大抜刀',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ①】鞘にエネルギーを溜めてから前方の敵群を一刀両断する重抜刀！（攻撃間隔は長いが一撃3.4倍ダメージ＋高クリティカル率！）'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定吸血インファイト // 基本攻撃換装',
        name: '双剣・紅蓮乱舞',
        buttonCode: 'TWINBLADE',
        buttonSub: '高速2連+HP吸収',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ②】超高速の二刀流2連斬撃を絶え間なく繰り出し、命中するたびに自身のHPを吸収回復する安定近接モード！'
      },
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① 捨身ハイリスク超火力 // スキル1換装',
        name: '捨身・修羅次元斬',
        buttonCode: 'SHURA',
        buttonSub: 'HP消費+全画面絶刀',
        coreCost: 3,
        cdOverride: 7.5,
        description:
          '【スキル1つけかえ①】現在HPの15%を消費する代わり、画面全体の全敵を確定クリティカルで斬り裂き1.8秒強制スタンさせる必殺次元斬！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 攻防一体・安定剣技 // スキル1換装',
        name: '円月・守護剣陣',
        buttonCode: 'WARD',
        buttonSub: '広範囲斬+バリア',
        coreCost: 3,
        cdOverride: 8.5,
        description:
          '【スキル1つけかえ②】前方広範囲を薙ぎ払って敵弾を消去しつつ、最大HP 25%分のバリアを獲得＆敵の攻撃力を4秒間低下させる安定剣技！'
      },
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① 極限アクション見切り // パリィ換装',
        name: '心眼・無明一閃返し',
        buttonCode: 'ISSEN',
        buttonSub: '短受付+全CT即回復',
        coreCost: 3,
        cdOverride: 2.8,
        description:
          '【パリィつけかえ①】受付が0.36秒とシビアな代わり、パリィ成功で反撃威力2.3倍＋全スキルCT完全0秒リセット＋3秒間クリティカル100%！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 長時間・不発保証 // パリィ換装',
        name: '剛剣・金剛受け流し',
        buttonCode: 'AEGIS-P',
        buttonSub: '長受付+不発バリア',
        coreCost: 3,
        cdOverride: 3.2,
        description:
          '【パリィつけかえ②】受付時間が0.95秒と非常に長く簡単にパリィ成功！万一攻撃が来なくてもバリア獲得＆CT半分還元される安心設計。'
      }
    ],
    powerups: [
      {
        id: 'top_p1',
        slot: 'top',
        row: 0,
        tier: 1,
        name: '近接刀パワーアップ I',
        shortLabel: 'BLD+ I',
        coreCost: 2,
        description: '現在装備中の近接基本攻撃（初期/①/②すべて）の威力 +45%・斬撃リーチ拡大！'
      },
      {
        id: 'top_p2',
        slot: 'top',
        row: 0,
        tier: 2,
        parentId: 'top_p1',
        name: '近接刀パワーアップ II',
        shortLabel: 'BLD+ II',
        coreCost: 4,
        description: '近接基本攻撃の威力さらに +65%＆通常斬撃ごとに後衛まで届く貫通剣気波を追加発射！'
      },
      {
        id: 'mid_p1',
        slot: 'mid',
        row: 1,
        tier: 1,
        name: '剣技スキル強化 I',
        shortLabel: 'SKL+ I',
        coreCost: 2,
        description: '剣技スキル(SLASH/SHURA/WARD)とSTORMの威力 +45%・クールダウン -14%！'
      },
      {
        id: 'mid_p2',
        slot: 'mid',
        row: 1,
        tier: 2,
        parentId: 'mid_p1',
        name: '剣技スキル強化 II',
        shortLabel: 'SKL+ II',
        coreCost: 4,
        description: '剣技スキル威力さらに +65%＆STORM発動中は周囲の敵弾を自動で斬り落とす！'
      },
      {
        id: 'bot_p1',
        slot: 'bot',
        row: 2,
        tier: 1,
        name: 'パリィ極意強化 I',
        shortLabel: 'PRY+ I',
        coreCost: 2,
        description: 'パリィカウンターの反撃ダメージ +50%・パリィCT -18%！'
      },
      {
        id: 'bot_p2',
        slot: 'bot',
        row: 2,
        tier: 2,
        parentId: 'bot_p1',
        name: 'パリィ極意強化 II',
        shortLabel: 'PRY+ II',
        coreCost: 4,
        description: 'パリィ反撃ダメージさらに +75%＆パリィ成功時に最大HPの12%を即時回復！'
      }
    ]
  },

  // =========================================================
  // 3. TITAN (Heavy Tank - No Evade, Damage Cut + Heal)
  // =========================================================
  {
    id: 'architect',
    name: 'TITAN',
    roleLabel: '重装タンク // 回避なし・ダメージカット ＆ 回復',
    combatStyle: 'tank',
    unlockCost: 500,
    accent: '#ffd43b',
    description:
      '回避を持たない重戦車。基本砲撃を「溜め巨砲シージキャノン(①)」や「制圧ガトリング砲(②)」に換装し、ダメカと回復で正面突破する！',
    primaryName: '重装バスター砲（初期）',
    primaryDesc: '着弾爆発を起こす標準重キャノン。強化すれば単体にも群れにも安定した火力を発揮する。',
    skill1: { code: 'SLAM', name: 'ショックスラム（初期）', sub: '重砲撃+スタン', colorClass: 'skill-emp' },
    skill2: { code: 'REPAIR', name: 'ナノリペア', sub: 'HP回復+再生', colorClass: 'skill-overdrive' },
    skill3: { code: 'GUARD', name: 'アイアンガード（初期）', sub: '75%軽減+反射', colorClass: 'dash' },
    baseHp: 190,
    baseAtk: 14,
    baseFireInterval: 0.46,
    skill1Cd: 9.5,
    skill2Cd: 12.0,
    skill3Cd: 5.5,
    variants: [
      {
        id: 'top_v1',
        slot: 'top',
        row: 0,
        variantNum: 1,
        styleTag: '① ピーキー超重砲 // 基本攻撃換装',
        name: 'チャージ・シージ巨砲',
        buttonCode: 'SIEGE',
        buttonSub: '溜め特大榴弾',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ①】重砲身にエネルギーを溜め、画面を揺らす超特大範囲榴弾を発射！（3.6倍ダメージ＋広範囲爆風で後衛まで一掃！）'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定高速弾幕 // 基本攻撃換装',
        name: 'バルカン・グレネード連砲',
        buttonCode: 'VULCAN',
        buttonSub: '高速連射炸裂砲',
        coreCost: 3,
        description:
          '【基本攻撃つけかえ②】通常の2.4倍の高速連射で小型炸裂グレネードを絶え間なく撃ち込み続ける高DPS安定重機関砲！'
      },
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① ピーキー超突撃杭 // スキル1換装',
        name: 'パイルバンカー・クラッシュ',
        buttonCode: 'BUNKER',
        buttonSub: '装甲消費+極大杭',
        coreCost: 3,
        cdOverride: 8.5,
        description:
          '【スキル1つけかえ①】現在シールド（なければHP12%）を炸薬に変換して炸裂杭を撃ち込み、ボスすら2.2秒スタンさせる超絶ダメージの一撃！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 鉄壁バリア制圧 // スキル1換装',
        name: 'フォートレス・キャノン',
        buttonCode: 'BASTION',
        buttonSub: '広範囲スタン+盾',
        coreCost: 3,
        cdOverride: 10.0,
        description:
          '【スキル1つけかえ②】前方広範囲を砲撃してスタンさせると同時に、最大HP 28%分の分厚いオーバーシールドを即座に展開する安定スキル！'
      },
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① ジャストガード特化 // 防御換装',
        name: 'リベンジ・カウンター装甲',
        buttonCode: 'REVENGE',
        buttonSub: '短時間90%減+極砲',
        coreCost: 3,
        cdOverride: 4.5,
        description:
          '【防御つけかえ①】持続が1.9秒と短い代わり、被ダメージ90%カット＋敵の攻撃を受けた瞬間に全敵へ極太リベンジレーザーを撃ち返す！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 長時間・再生要塞 // 防御換装',
        name: 'イモータル・フォートレス',
        buttonCode: 'AEGIS',
        buttonSub: '長80%軽減+HP再生',
        coreCost: 3,
        cdOverride: 6.0,
        description:
          '【防御つけかえ②】5.5秒間の長時間にわたり被ダメージを80%カットし、さらに効果中は毎秒HPが自動回復し続ける絶対不沈ガード！'
      }
    ],
    powerups: [
      {
        id: 'top_p1',
        slot: 'top',
        row: 0,
        tier: 1,
        name: '重砲パワーアップ I',
        shortLabel: 'CAN+ I',
        coreCost: 2,
        description: '現在装備中の基本砲撃（初期/①/②すべて）の威力 +45%・爆発範囲 +25%！'
      },
      {
        id: 'top_p2',
        slot: 'top',
        row: 0,
        tier: 2,
        parentId: 'top_p1',
        name: '重砲パワーアップ II',
        shortLabel: 'CAN+ II',
        coreCost: 4,
        description: '基本砲撃の威力さらに +65%＆着弾地点に追撃ナパーム爆炎を発生させる！'
      },
      {
        id: 'mid_p1',
        slot: 'mid',
        row: 1,
        tier: 1,
        name: '重装スキル＆回復強化 I',
        shortLabel: 'SKL+ I',
        coreCost: 2,
        description: 'スキル1威力とREPAIRの回復量 +40%・両スキルのクールダウン -14%！'
      },
      {
        id: 'mid_p2',
        slot: 'mid',
        row: 1,
        tier: 2,
        parentId: 'mid_p1',
        name: '重装スキル＆回復強化 II',
        shortLabel: 'SKL+ II',
        coreCost: 4,
        description: 'スキル1威力さらに +60%＆REPAIRで最大HPを超えた回復分がすべてオーバーシールドになる！'
      },
      {
        id: 'bot_p1',
        slot: 'bot',
        row: 2,
        tier: 1,
        name: 'ガード装甲強化 I',
        shortLabel: 'GRD+ I',
        coreCost: 2,
        description: '常時被ダメージ -12%・ガードスキル(GUARD/REVENGE/AEGIS)のCT -18%！'
      },
      {
        id: 'bot_p2',
        slot: 'bot',
        row: 2,
        tier: 2,
        parentId: 'bot_p1',
        name: 'ガード装甲強化 II',
        shortLabel: 'GRD+ II',
        coreCost: 4,
        description: 'ガード中の反射カウンター威力 2.2倍＆ガード展開中は全攻撃力が +45% 上昇！'
      }
    ]
  }
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function getVariantDef(charDef: CharacterDef, id: VariantNodeId): VariantSkillDef {
  const found = charDef.variants.find((v) => v.id === id);
  if (!found) throw new Error(`Unknown variant ${id}`);
  return found;
}

export function getPowerupDef(charDef: CharacterDef, id: PowerupNodeId): PowerupNodeDef {
  const found = charDef.powerups.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown powerup ${id}`);
  return found;
}

export function isPowerupNodeAvailable(tree: CharacterTreeState, def: PowerupNodeDef): boolean {
  if (!def.parentId) return true;
  return tree.unlockedPowerups.includes(def.parentId);
}

export function hasPowerup(tree: CharacterTreeState, id: PowerupNodeId): boolean {
  return tree.unlockedPowerups.includes(id);
}

export function getEquippedPrimaryName(charDef: CharacterDef, tree: CharacterTreeState): string {
  const eq = tree.equippedVariants.top;
  if (eq === 1) return getVariantDef(charDef, 'top_v1').name;
  if (eq === 2) return getVariantDef(charDef, 'top_v2').name;
  return charDef.primaryName;
}

export function getActiveSkill1Info(
  charDef: CharacterDef,
  tree: CharacterTreeState
): CharacterSkillInfo {
  const eq = tree.equippedVariants.mid;
  if (eq === 1 || eq === 2) {
    const v = getVariantDef(charDef, eq === 1 ? 'mid_v1' : 'mid_v2');
    return {
      code: v.buttonCode,
      name: v.name,
      sub: v.buttonSub,
      colorClass: charDef.skill1.colorClass
    };
  }
  return charDef.skill1;
}

export function getActiveSkill3Info(
  charDef: CharacterDef,
  tree: CharacterTreeState
): CharacterSkillInfo {
  const eq = tree.equippedVariants.bot;
  if (eq === 1 || eq === 2) {
    const v = getVariantDef(charDef, eq === 1 ? 'bot_v1' : 'bot_v2');
    return {
      code: v.buttonCode,
      name: v.name,
      sub: v.buttonSub,
      colorClass: charDef.skill3.colorClass
    };
  }
  return charDef.skill3;
}

export function getTotalTreeLevel(tree: CharacterTreeState): number {
  return Object.values(tree.creditNodes).reduce((acc, v) => acc + (v || 0), 0);
}

export function createDefaultCharTree(): CharacterTreeState {
  return {
    creditNodes: {
      atk_1: 0,
      atk_2: 0,
      atk_3: 0,
      skl_1: 0,
      skl_2: 0,
      skl_3: 0,
      def_1: 0,
      def_2: 0,
      def_3: 0
    },
    unlockedVariants: [],
    equippedVariants: {
      top: 0,
      mid: 0,
      bot: 0
    },
    unlockedPowerups: []
  };
}
