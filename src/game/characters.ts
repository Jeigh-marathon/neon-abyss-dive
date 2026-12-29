import type {
  CharacterDef,
  CharacterId,
  CharacterTreeState,
  CreditNodeDef,
  CreditNodeId,
  SpecialNodeDef,
  SpecialNodeId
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
    stepBonusDesc: 'Lv.50達成: 次の深化ノード[青]解放＆基礎弾速/斬撃速度 +15%',
    statText: (lv) => `基礎攻撃力 +${(lv * 1.6).toFixed(0)}% (固定+${Math.floor(lv * 0.6)})`
  },
  {
    id: 'atk_2',
    row: 0,
    col: 2,
    tier: 'blue',
    name: '会心・貫通深化 II [青]',
    shortLabel: 'ATK II',
    maxLevel: 150,
    parentId: 'atk_1',
    reqParentLevel: 50,
    baseCost: 180,
    costMult: 1.35,
    description: '攻撃出力をさらに高めつつ、クリティカル性能を強化する第2ティア。',
    stepBonusDesc: '解放ボーナス: 会心率 +8% / Lv.75達成: 通常攻撃の連撃・発射数 +1＆水色ノード解放',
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
    description: '深層ボスの重装甲を打ち破るための最終火力ティア（ライン合計Lv.500）。',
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
    description: '通常攻撃の速度と全スキルの威力を引き上げる第1ティア。Lv.50で青ノード解放。',
    stepBonusDesc: 'Lv.50達成: 次の深化ノード[青]解放＆攻撃速度 +12%',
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
    description: 'スキル回転率と連射速度を極限まで高める最終戦術ティア（ライン合計Lv.500）。',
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
    (def.baseCost + currentLevel * 7 * def.costMult + Math.pow(currentLevel, 1.52) * 1.35 * def.costMult)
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
  {
    id: 'striker',
    name: 'STRIKER',
    roleLabel: '初期機体 // 遠距離射撃 ＆ 回避スキル',
    combatStyle: 'ranged',
    unlockCost: 0,
    accent: '#00f0ff',
    description:
      '扱いやすい標準シューター。安全な間合いからパルス射撃を行い、敵の予兆攻撃を回避スキル「EVADE」でかわして反撃する。',
    primaryName: 'パルスライフル（遠距離射撃）',
    skill1: { code: 'EMP', name: 'EMP ブラスト', sub: '全体雷撃+弾消去', colorClass: 'skill-emp' },
    skill2: { code: 'DRIVE', name: 'オーバードライブ', sub: '連射＆火力強化', colorClass: 'skill-overdrive' },
    skill3: { code: 'EVADE', name: 'フェイズ回避', sub: '無敵回避スキル', colorClass: 'dash' },
    baseHp: 115,
    baseAtk: 11,
    baseFireInterval: 0.36,
    skill1Cd: 11.0,
    skill2Cd: 13.5,
    skill3Cd: 2.6,
    specialNodes: [
      {
        id: 'sp_top_1',
        row: 0,
        col: 1,
        tier: 'yellow',
        name: 'ツインレーザー機構',
        shortLabel: 'TWIN',
        coreCost: 2,
        description: '通常パルス弾が高速2連レーザーに進化し、標準で敵を1体貫通するようになる。',
        isToggleableBuild: true
      },
      {
        id: 'sp_top_2',
        row: 0,
        col: 2,
        tier: 'orange',
        parentId: 'sp_top_1',
        name: '特異点ブラックホールEMP',
        shortLabel: 'SINGULAR',
        coreCost: 4,
        description: '【上位進化】EMP発動時、敵群を引き寄せて継続雷撃＆大爆発を起こす重力特異点を生成！',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_1',
        row: 1,
        col: 1,
        tier: 'yellow',
        name: 'ジャスト回避サンダー',
        shortLabel: 'J-BOLT',
        coreCost: 2,
        description: '敵の予兆や弾をEVADEでジャスト回避した際、全敵へ自動カウンター落雷を放つ。',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_2',
        row: 1,
        col: 2,
        tier: 'orange',
        parentId: 'sp_mid_1',
        name: '暴走バーサークドライブ',
        shortLabel: 'BERSERK',
        coreCost: 4,
        description: '【特殊ビルド】DRIVE発動時HP10%を消費する代わり、会心率+45%＆追尾ミサイルを自動連射！',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_1',
        row: 2,
        col: 1,
        tier: 'yellow',
        name: 'フェイズ残影バリア',
        shortLabel: 'BARRIER',
        coreCost: 2,
        description: 'EVADEで回避するたびに最大HP12%分のシールドを獲得する。',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_2',
        row: 2,
        col: 2,
        tier: 'orange',
        parentId: 'sp_bot_1',
        name: 'ラピッドフェイズ覚醒',
        shortLabel: 'RAPID',
        coreCost: 4,
        description: '【上位進化】EVADEのクールダウンが35%短縮され、無敵時間が大幅に延長される。',
        isToggleableBuild: true
      }
    ]
  },
  {
    id: 'phantom',
    name: 'PHANTOM',
    roleLabel: '近接アタッカー // 踏み込み連斬 ＆ パリィ反撃',
    combatStyle: 'melee',
    unlockCost: 350,
    accent: '#ff2a85',
    description:
      '敵の懐へ自動で踏み込み、プラズマ刀で斬り刻む近接特化機体。回避の代わりに敵の攻撃を受け流して一閃する「PARRY」を持つ！',
    primaryName: 'プラズマ連斬（自動踏み込み近接）',
    skill1: { code: 'SLASH', name: 'ヴォイドスラッシュ', sub: '強斬撃+中断', colorClass: 'skill-emp' },
    skill2: { code: 'STORM', name: 'ブレードストーム', sub: '回転刃+会心UP', colorClass: 'skill-overdrive' },
    skill3: { code: 'PARRY', name: 'サイバーパリィ', sub: '受け流し極大反撃', colorClass: 'dash' },
    baseHp: 130,
    baseAtk: 15,
    baseFireInterval: 0.34,
    skill1Cd: 8.0,
    skill2Cd: 12.5,
    skill3Cd: 3.0,
    specialNodes: [
      {
        id: 'sp_top_1',
        row: 0,
        col: 1,
        tier: 'yellow',
        name: '紅蓮大太刀コード',
        shortLabel: 'CRIMSON',
        coreCost: 2,
        description: '近接斬撃の間合いと範囲が拡大し、クリティカル命中時にHPを吸収する。',
        isToggleableBuild: true
      },
      {
        id: 'sp_top_2',
        row: 0,
        col: 2,
        tier: 'orange',
        parentId: 'sp_top_1',
        name: '次元断ち・絶刀',
        shortLabel: 'DIMENSION',
        coreCost: 4,
        description: '【上位進化】SLASHが画面全体の敵を斬り裂く次元斬に進化し、敵のチャージ攻撃を強制スタンさせる！',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_1',
        row: 1,
        col: 1,
        tier: 'yellow',
        name: '見切りの極意',
        shortLabel: 'PARRY+',
        coreCost: 2,
        description: 'PARRYの受付時間が延長され、パリィカウンターの反撃ダメージが1.7倍に強化される。',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_2',
        row: 1,
        col: 2,
        tier: 'orange',
        parentId: 'sp_mid_1',
        name: '無明・連環パリィ',
        shortLabel: 'INFINITY',
        coreCost: 4,
        description: '【上位進化】パリィ成功時、PARRYとSLASHのCTが即時リセットされ、3秒間クリティカル率100%！',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_1',
        row: 2,
        col: 1,
        tier: 'yellow',
        name: '影纏いの装束',
        shortLabel: 'CLOAK',
        coreCost: 2,
        description: '近接交戦中、常時被ダメージを20%軽減し、STORM中に敵弾を切り払う。',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_2',
        row: 2,
        col: 2,
        tier: 'orange',
        parentId: 'sp_bot_1',
        name: '修羅のアサシンビルド',
        shortLabel: 'SHURA',
        coreCost: 4,
        description: '【特殊ビルド】最大HPが-20%される代わり、すべての近接＆パリィ反撃ダメージが1.75倍に跳ね上がる！',
        isToggleableBuild: true
      }
    ]
  },
  {
    id: 'architect',
    name: 'TITAN',
    roleLabel: '重装タンク // 回避なし・ダメージカット ＆ 自己回復',
    combatStyle: 'tank',
    unlockCost: 500,
    accent: '#ffd43b',
    description:
      '回避を持たない重装甲タンク。敵の大技を「GUARD（75%ダメージカット＋反射）」で正面から受け止め、「REPAIR」の回復で不沈の壁となる。',
    primaryName: '重装バスター砲（範囲炸裂）',
    skill1: { code: 'SLAM', name: 'ショックスラム', sub: '重砲撃+スタン', colorClass: 'skill-emp' },
    skill2: { code: 'REPAIR', name: 'ナノリペア', sub: 'HP回復+再生', colorClass: 'skill-overdrive' },
    skill3: { code: 'GUARD', name: 'アイアンガード', sub: '75%軽減+反射', colorClass: 'dash' },
    baseHp: 185,
    baseAtk: 14,
    baseFireInterval: 0.46,
    skill1Cd: 9.5,
    skill2Cd: 12.0,
    skill3Cd: 5.5,
    specialNodes: [
      {
        id: 'sp_top_1',
        row: 0,
        col: 1,
        tier: 'yellow',
        name: '重爆ナパーム弾頭',
        shortLabel: 'NAPALM',
        coreCost: 2,
        description: '通常砲撃の爆発範囲が1.5倍になり、範囲内の敵に大ダメージを与える。',
        isToggleableBuild: true
      },
      {
        id: 'sp_top_2',
        row: 0,
        col: 2,
        tier: 'orange',
        parentId: 'sp_top_1',
        name: '超電磁アースシェイカー',
        shortLabel: 'QUAKE',
        coreCost: 4,
        description: '【上位進化】SLAMが全画面衝撃波に進化し、ボスのチャージすら中断させ2.2秒スタンさせる！',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_1',
        row: 1,
        col: 1,
        tier: 'yellow',
        name: '高効率メディカル炉',
        shortLabel: 'MEDIC',
        coreCost: 2,
        description: 'REPAIRの即時回復量が35%→50%に上昇し、クールダウンが20%短縮される。',
        isToggleableBuild: true
      },
      {
        id: 'sp_mid_2',
        row: 1,
        col: 2,
        tier: 'orange',
        parentId: 'sp_mid_1',
        name: 'オーバーヒール・イージス',
        shortLabel: 'OVERHEAL',
        coreCost: 4,
        description: '【上位進化】REPAIRや吸収で最大HPを超えた回復分がすべてオーバーシールドに変換され、シールド中火力+40%！',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_1',
        row: 2,
        col: 1,
        tier: 'yellow',
        name: '荊棘カウンター装甲',
        shortLabel: 'THORN',
        coreCost: 2,
        description: 'GUARD中に攻撃を受けるたび、攻撃してきた敵と周囲へ強力な電撃カウンターを撃ち返す！',
        isToggleableBuild: true
      },
      {
        id: 'sp_bot_2',
        row: 2,
        col: 2,
        tier: 'orange',
        parentId: 'sp_bot_1',
        name: '不落の重要塞モード',
        shortLabel: 'FORTRESS',
        coreCost: 4,
        description: '【特殊ビルド】常時被ダメージ-22%＆GUARDのダメージカットが85%に到達。さらに高HPほど砲撃威力が上昇！',
        isToggleableBuild: true
      }
    ]
  }
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function isSpecialNodeUnlocked(tree: CharacterTreeState, def: SpecialNodeDef): boolean {
  if (!def.parentId) return true;
  return tree.unlockedSpecials.includes(def.parentId);
}

export function hasActiveSpecial(tree: CharacterTreeState, id: SpecialNodeId): boolean {
  return tree.activeSpecials.includes(id);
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
    unlockedSpecials: [],
    activeSpecials: []
  };
}
