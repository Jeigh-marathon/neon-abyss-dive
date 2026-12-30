import type {
  CharacterDef,
  CharacterId,
  CharacterSkillInfo,
  CharacterTreeState,
  CreditNodeDef,
  CreditNodeId,
  SlotKey,
  SpecialUpgradeNodeDef,
  SpecialUpgradeNodeId,
  TreeRow,
  VariantNodeId,
  VariantSkillDef
} from './types';

export const DEFAULT_SLOT_MAX_LEVEL = 30;
export const VARIANT_NODE_MAX_LEVEL = 20;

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
    baseCost: 10,
    costMult: 0.75,
    description: '基礎攻撃力を細かく積み上げる第1ティア。Lv.50到達で次の青ノードが解放される。',
    stepBonusDesc: 'Lv.50達成: 青ノード解放＆弾速/チャージ速度 +15%・攻撃エフェクト強化',
    statText: (lv) => `基礎攻撃力 +${(lv * 0.9).toFixed(1)}% (固定+${Math.floor(lv * 0.35)})`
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
    baseCost: 260,
    costMult: 1.55,
    description: '中盤以降の火力を底上げしつつクリティカル性能を強化する第2ティア。',
    stepBonusDesc: '解放: 会心率 +8% / Lv.75達成: 通常攻撃の連撃・ビーム数 +1＆水色ノード解放',
    statText: (lv) => `追加攻撃力 +${(lv * 1.15).toFixed(1)}% / 会心威力 +${(lv * 0.25).toFixed(1)}%`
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
    baseCost: 1600,
    costMult: 3.1,
    description: '深層ボスの重装甲を打ち破る最終火力ティア（初期装備も極限エフェクト＆高火力へ進化！）。',
    stepBonusDesc: '解放: 最終与ダメ x1.2 / Lv.150: 貫通+1 / Lv.250 MASTER: 最終与ダメさらに x1.35',
    statText: (lv) => `極限攻撃力 +${(lv * 1.45).toFixed(1)}%`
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
    baseCost: 10,
    costMult: 0.75,
    description: '基本攻撃の回転速度と全スキルの威力を細かく伸ばす第1ティア。Lv.50で青ノード解放。',
    stepBonusDesc: 'Lv.50達成: 青ノード解放＆攻撃/チャージ速度 +12%',
    statText: (lv) => `スキル威力 +${(lv * 0.85).toFixed(1)}% / 攻撃速度 +${(lv * 0.35).toFixed(1)}%`
  },
  {
    id: 'skl_2',
    row: 1,
    col: 2,
    tier: 'blue',
    name: '戦術増幅回路 II [青]',
    shortLabel: 'SKL II',
    maxLevel: 150,
    parentId: 'skl_1',
    reqParentLevel: 50,
    baseCost: 260,
    costMult: 1.55,
    description: '全アクティブスキルの威力と発動時の防護性能を高める第2ティア（※CT短縮は左ツリーの専用強化のみ）。',
    stepBonusDesc: '解放: スキル会心威力 +20% / Lv.75達成: スキル使用時にシールド付与＆水色ノード解放',
    statText: (lv) => `スキル威力 +${(lv * 1.15).toFixed(1)}% / 発動時バリア強化 +${(lv * 0.4).toFixed(1)}%`
  },
  {
    id: 'skl_3',
    row: 1,
    col: 3,
    tier: 'cyan',
    name: '超限界スキル出力 III [水]',
    shortLabel: 'SKL III',
    maxLevel: 250,
    parentId: 'skl_2',
    reqParentLevel: 75,
    baseCost: 1600,
    costMult: 3.1,
    description: '全スキルの破壊力と通常攻撃速度を高める最終戦術ティア（ライン合計Lv.500）。',
    stepBonusDesc: '解放: 攻撃速度 +16% / Lv.150: スキル直撃ダメージ x1.2 / Lv.250 MASTER: 全スキル威力 x1.4',
    statText: (lv) => `極限スキル出力 +${(lv * 1.35).toFixed(1)}%`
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
    baseCost: 10,
    costMult: 0.75,
    description: '最大HPと獲得クレジット効率を細かく伸ばす第1ティア。Lv.50で青ノード解放。',
    stepBonusDesc: 'Lv.50達成: 青ノード解放＆最大HP +12%',
    statText: (lv) => `最大HP +${lv * 7} (+${(lv * 0.45).toFixed(1)}%) / CREDIT +${(lv * 0.4).toFixed(1)}%`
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
    baseCost: 260,
    costMult: 1.55,
    description: '被ダメージ軽減と持久戦のための再生能力を獲得する第2ティア。',
    stepBonusDesc: '解放: 被ダメージ -7% / Lv.75達成: 毎秒HPオートリジェネ解放＆水色ノード解放',
    statText: (lv) => `最大HP +${lv * 13} / 被ダメ軽減 +${Math.min(16, lv * 0.09).toFixed(1)}%`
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
    baseCost: 1600,
    costMult: 3.1,
    description: '高深度の強敵の猛攻を耐え抜く最終サバイバルティア（ライン合計Lv.500）。',
    stepBonusDesc: '解放: CREDIT獲得 +30%＆対ボス軽減 +14% / Lv.250 MASTER: 1ラン1回致死攻撃をHP1で耐える',
    statText: (lv) => `極限HP +${lv * 20} / CREDITさらに +${(lv * 0.55).toFixed(1)}%`
  }
];

function makeVariantDef(
  id: VariantNodeId,
  slot: SlotKey,
  row: TreeRow,
  variantNum: 1 | 2,
  styleTag: string,
  name: string,
  buttonCode: string,
  buttonSub: string,
  unlockCoreCost: number,
  description: string,
  cdOverride?: number
): VariantSkillDef {
  return {
    id,
    slot,
    row,
    variantNum,
    styleTag,
    name,
    buttonCode,
    buttonSub,
    unlockCoreCost,
    maxLevel: VARIANT_NODE_MAX_LEVEL,
    baseUpgradeCost: 5,
    upgradeCostGrowth: 1.22,
    cdOverride,
    description,
    levelStatText: (lv) =>
      slot === 'top'
        ? `専用武器出力 +${(lv - 1) * 7}% / 攻撃判定・弾速強化 (Lv.5で左隣「強化I」解放)`
        : `専用スキル出力 +${(lv - 1) * 7.5}% / 固有効果強化 (Lv.5で左隣「強化I」解放)`
  };
}

function makeBranchUpgrades(
  slot: SlotKey,
  row: TreeRow,
  variantNum: 1 | 2,
  name1: string,
  desc1: string,
  vfx1: string,
  stat1: (lv: number) => string,
  name2: string,
  desc2: string,
  vfx2: string,
  stat2: (lv: number) => string
): [SpecialUpgradeNodeDef, SpecialUpgradeNodeDef] {
  const vId = `${slot}_v${variantNum}` as VariantNodeId;
  const p1Id = `${slot}_v${variantNum}_p1` as SpecialUpgradeNodeId;
  const p2Id = `${slot}_v${variantNum}_p2` as SpecialUpgradeNodeId;
  const dedicatedCdr = slot === 'top' ? undefined : 0.012; // Up to -30% exclusive CDR at Lv.25!

  return [
    {
      id: p1Id,
      slot,
      row,
      variantNum,
      tier: 1,
      parentVariantId: vId,
      reqVariantLevel: 5,
      name: name1,
      shortLabel: `①②`[variantNum - 1] + '強化I',
      maxLevel: 25,
      baseCoreCost: 8,
      coreCostGrowth: 1.22,
      description: desc1,
      vfxNote: vfx1,
      statText: stat1
    },
    {
      id: p2Id,
      slot,
      row,
      variantNum,
      tier: 2,
      parentVariantId: vId,
      reqVariantLevel: 5,
      parentUpgradeId: p1Id,
      reqParentLevel: 10,
      name: name2,
      shortLabel: `①②`[variantNum - 1] + '極限II',
      maxLevel: 25,
      baseCoreCost: 26,
      coreCostGrowth: 1.25,
      cdrPerLevel: dedicatedCdr,
      description: desc2,
      vfxNote: vfx2,
      statText: stat2
    }
  ];
}

export const CHARACTERS: CharacterDef[] = [
  // =========================================================
  // 1. STRIKER
  // =========================================================
  {
    id: 'striker',
    name: 'STRIKER',
    roleLabel: '初期機体 // 遠距離射撃 ＆ 回避スキル',
    combatStyle: 'ranged',
    unlockCost: 0,
    accent: '#00f0ff',
    description:
      '扱いやすい遠距離シューター。初期の連射パルスから「①チャージ極太レーザー」「②追尾マルチレーザー」へ換装し、専用ツリーを伸ばすほどビームや弾幕が圧倒的にド派手になる！',
    primaryName: '連射パルスライフル（初期）',
    primaryDesc:
      'クセのない標準パルス連射。特徴はシンプルだが、[初期]ノードを極限強化すると専用連射速度が最大+60%まで伸び、DRIVEと合わさって圧倒的弾幕になる！',
    skill1: { code: 'EMP', name: 'EMP ブラスト（初期）', sub: '全体雷撃+弾消去', colorClass: 'skill-emp' },
    skill1Desc:
      '画面内の敵弾をすべて消去し全体へ電撃を与える標準技。[初期]ノードを極めると威力+210%＆専用CT最大-42%短縮へ成長する！',
    skill2: { code: 'DRIVE', name: 'オーバードライブ（初期）', sub: '連射＆火力強化', colorClass: 'skill-overdrive' },
    skill2Desc:
      '一定時間、連射速度と攻撃力を引き上げる標準補助スキル。[初期]ノードを極めると効果延長＆専用CT最大-42%短縮で高稼働ループを目指せる！',
    skill3: { code: 'EVADE', name: 'フェイズ回避（初期）', sub: '無敵回避スキル', colorClass: 'dash' },
    skill3Desc:
      '無敵ステップで攻撃をかわす標準回避。他スキルよりCT短縮の伸び代が高く、[初期]ノードをLv.30まで極めれば専用CT-45%で超高速連続回避ビルドに到達可能！',
    baseHp: 115,
    baseAtk: 11,
    baseFireInterval: 0.35,
    skill1Cd: 13.5,
    skill2Cd: 18.0,
    skill3Cd: 6.5,
    variants: [
      makeVariantDef(
        'top_v1',
        'top',
        0,
        1,
        '① ピーキー超火力 // 基本攻撃',
        'チャージ・バスターレーザー',
        'CHARGE',
        '貫通極太レーザー',
        10,
        '開放時点で通常射撃が「溜め貫通極太レーザー」へ激変！専用ラインを強化するほどビームが超極太化＆サブレーザー・落雷炸裂が追加され画面を焼き尽くす！'
      ),
      makeVariantDef(
        'top_v2',
        'top',
        0,
        2,
        '② 安定高制圧 // 基本攻撃',
        'ホーミング・マルチレーザー',
        'HOMING',
        '追尾貫通レーザー',
        10,
        '開放時点で全弾が「自動追尾＆貫通レーザー」へ激変！専用ラインを強化するほど同時発射本数が増え、極限強化では虹色の誘導レーザー弾幕が画面中を乱舞する！'
      ),
      makeVariantDef(
        'mid_v1',
        'mid',
        1,
        1,
        '① ピーキー必殺砲 // スキル1',
        'レールキャノン・スナイプ',
        'RAIL',
        '確定会心+スタン',
        10,
        '弾消去を捨てる代わり、確定会心＆2秒強制スタンの超電磁レール砲へ激変！強化するほど多重ソニック衝撃波と天罰落雷が連鎖炸裂！',
        12.5
      ),
      makeVariantDef(
        'mid_v2',
        'mid',
        1,
        2,
        '② 安定空間制圧 // スキル1',
        'シンギュラリティ・ドーム',
        'DOME',
        '弾消去+重力吸引',
        10,
        '敵弾を全消去しつつ敵群を一点へ吸い寄せる重力特異点ドームへ激変！強化するほどブラックホール放電＆超新星フィニッシュ大爆発へ進化！',
        15.0
      ),
      makeVariantDef(
        'sup_v1',
        'sup',
        2,
        1,
        '① 特化型・極限バースト // スキル2(補助)',
        'バーサーク・オーバークロック',
        'BERSERK',
        'HP消費+超火力暴走',
        10,
        '開放時点でHPを消費して攻撃力+85%・会心率+45%・超連射の狂戦士モードへ激変！極限強化するほど射撃に連動して追尾プラズマ弾が乱れ飛ぶ！',
        17.5
      ),
      makeVariantDef(
        'sup_v2',
        'sup',
        2,
        2,
        '② 安定型・戦術フィールド // スキル2(補助)',
        'タクティカル・サポートフィールド',
        'TACTICAL',
        '連射+盾+援護砲',
        10,
        '開放時点で連射強化と同時に厚いシールド付与＆HP微回復＆自動援護レーザーを展開する万能サポートへ激変！極限強化で全敵へ定期レーザー掃射！',
        19.0
      ),
      makeVariantDef(
        'bot_v1',
        'bot',
        3,
        1,
        '① アクション特化 // 回避技',
        '刹那フラッシュ・カウンター',
        'FLASH',
        'ジャスト落雷反撃',
        10,
        '極短無敵で直前ジャスト回避を決めると全敵へ落雷カウンター＋小CT還元！極限強化するほどサンダーストーム＆CT還元効率が上昇する！',
        6.2
      ),
      makeVariantDef(
        'bot_v2',
        'bot',
        3,
        2,
        '② 絶対安定バリア // 回避技',
        'イージス・ブリンク',
        'BLINK',
        '無敵+バリア付与',
        10,
        '無敵回避と同時にバリア獲得＆近距離の敵弾を消去！強化するほどバリア量が増え、ブリンク時に自動追尾プラズマ羽根を展開する！',
        8.5
      )
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        'バスター出力増幅 I',
        'チャージレーザーの威力とチャージ速度を段階強化。Lv.10で極限ノード解放。',
        '演出進化: レーザー径が太くなり、マゼンタ放電アークと着弾爆発リングが発生！',
        (lv) => `レーザー威力 +${(lv * 9.5).toFixed(1)}% / チャージ短縮 +${(lv * 1.4).toFixed(1)}%`,
        'ジェノサイド・コア II',
        '超極太主砲＋上下サブレーザーを同時照射する最終形態へ進化させる！',
        '演出極限: 画面を覆う3連超極太ハイパーレーザー＆全敵へプラズマ誘爆スパーク！',
        (lv) => `レーザー最終威力 x${(1 + lv * 0.08).toFixed(2)} / チャージ速度さらに +${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        'マルチロック回路 I',
        '追尾レーザーの威力と同時発射密度を段階強化。Lv.10で極限ノード解放。',
        '演出進化: 同時誘導レーザー本数が増加し、鮮やかなシアン＆ライム光跡を描く！',
        (lv) => `追尾レーザー威力 +${lv * 8}% / Lv10で発射数+1`,
        'プリズム弾幕覚醒 II',
        '無数の多色ホーミングレーザーが画面中を駆け巡る制圧弾幕形態！',
        '演出極限: 最大+3本追加のネオン多色誘導サーカス弾幕＆着弾チェーンスパーク！',
        (lv) => `追尾最終威力 x${(1 + lv * 0.07).toFixed(2)} / 追加誘導弾 +${1 + Math.floor(lv / 10)}`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '超電磁コイル加速 I',
        'レールキャノンの確定会心ダメージとスタン衝撃波を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 極太黄金レール光線に沿って多重ソニックブーム衝撃波リングが炸裂！',
        (lv) => `RAIL威力 +${lv * 10}%`,
        '神罰トールハンマー II 【専用CT減】',
        '専用CT短縮を解放しつつ、レール砲命中と同時に天から高圧落雷を連続投下！',
        '演出極限: 全画面閃光＋全敵頭上へ連続ゴールデンサンダー追撃！',
        (lv) => `RAIL最終威力 x${(1 + lv * 0.08).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '重力レンズ拡大 I',
        'シンギュラリティの吸引範囲・継続ダメージ・持続時間を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 二重回転ネオン重力リングが出現し、中心から稲妻が放射される！',
        (lv) => `DOME威力 +${(lv * 8.5).toFixed(1)}% / 持続 +${(lv * 0.08).toFixed(2)}s`,
        'スーパーノヴァ崩壊 II 【専用CT減】',
        '専用CT短縮を解放しつつ、重力ドーム消滅時に画面全体を吹き飛ばす超新星爆発を起こす！',
        '演出極限: 巨大ブラックホール化＋消滅時に3重ネオンショックウェーブ大爆発！',
        (lv) => `DOME最終威力 x${(1 + lv * 0.075).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        1,
        '狂戦士リミッター解除 I',
        'バーサーク中の攻撃力倍率・持続時間を段階強化し、HP消費リスクも緩和。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: 自機から真紅＆黄金のオーバークロック放電オーラが噴き上がる！',
        (lv) => `暴走攻撃力さらに +${lv * 4}% / 持続 +${(lv * 0.08).toFixed(2)}s`,
        'カオス・リミットブレイク II 【専用CT減】',
        '専用CT短縮を解放しつつ、バーサーク中の攻撃に連動して追尾プラズマ弾を自動追加発射！',
        '演出極限: 発動時に真紅の閃光衝撃波＋攻撃ごとに黄金＆紅蓮の追尾プラズマ弾が乱舞！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 連動追尾弾発生率 ${25 + lv * 2}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        2,
        '戦術サポート炉 I',
        'タクティカルフィールドの獲得シールド量・HP回復・持続時間を強化。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: シアン＆ライムの二重戦術サポートリングが自機周囲に展開！',
        (lv) => `獲得シールド +${(lv * 1.2).toFixed(1)}%HP / 持続 +${(lv * 0.1).toFixed(2)}s`,
        'オービタル援護衛星 II 【専用CT減】',
        '専用CT短縮を解放しつつ、展開中は定期的に全敵へ自動援護レーザーを照射！',
        '演出極限: 上空の衛星軌道からシアン＆ゴールドの援護ビームが連続投下される！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 衛星援護レーザー威力 +${lv * 10}%`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        1,
        '刹那サンダー増幅 I',
        'ジャスト回避時の落雷カウンター威力と会心バフ時間を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: ジャスト回避時に黄金の衝撃波と太い多連サンダーボルトが走る！',
        (lv) => `カウンター落雷威力 +${lv * 11}% / 会心バフ +${(lv * 0.08).toFixed(2)}s`,
        '神速ライトニング分身 II 【専用CT減】',
        '専用CT短縮＆CT還元率を大幅強化し、ジャスト回避で全画面サンダー＋追尾光弾を一斉掃射！',
        '演出極限: 画面全体を稲妻網が覆い尽くし、大量の金色誘導光弾が敵を殲滅！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / ジャスト時全CT還元率UP＆追尾光弾 +${3 + Math.floor(lv / 3)}発`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        2,
        'イージス光子翼 I',
        'ブリンク時の獲得バリア量を段階強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: ブリンク時に美しい二重シアン翼リングが広がり追尾ビットを放つ！',
        (lv) => `獲得バリア量 +${(lv * 1.4).toFixed(1)}%HP`,
        'セラフィム・ブリンク II 【専用CT減】',
        '専用CT短縮を解放しつつ、発動でHP回復＋極厚バリア＋ホーミング光子羽根を展開！',
        '演出極限: 華麗なネオン光の翼エフェクトと共に最大11発の誘導レーザー羽根が飛翔！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / HP回復 +${(lv * 0.5).toFixed(1)}%＆光子羽根`
      )
    ]
  },

  // =========================================================
  // 2. PHANTOM (Melee + Parry)
  // =========================================================
  {
    id: 'phantom',
    name: 'PHANTOM',
    roleLabel: '近接アタッカー // 踏み込み斬撃 ＆ パリィ反撃',
    combatStyle: 'melee',
    unlockCost: 350,
    accent: '#ff2a85',
    description:
      '敵の懐へ自動で踏み込み斬り刻む近接機体。「①溜め居合抜刀」「②吸血双剣乱舞」や「①心眼一閃パリィ」の専用ツリーを伸ばすほど、画面を切り裂く次元斬エフェクトが極限までド派手になる！',
    primaryName: 'プラズマ連斬（初期）',
    primaryDesc:
      '素早く斬りつける標準プラズマ刀。シンプルだが、[初期]ノードを極限強化すると連斬速度が最大+60%まで加速し超高速の斬撃嵐へ到達する！',
    skill1: { code: 'SLASH', name: 'ヴォイドスラッシュ（初期）', sub: '前方強斬+弾切り', colorClass: 'skill-emp' },
    skill1Desc:
      '前方の敵弾を切り払いつつ斬る標準技。[初期]ノードを極めると威力+210%＆専用CT最大-42%短縮へ成長する！',
    skill2: { code: 'STORM', name: 'ブレードストーム（初期）', sub: '回転刃+速度UP', colorClass: 'skill-overdrive' },
    skill2Desc:
      '周囲に回転刃を纏い攻撃速度と会心率を高める標準補助スキル。[初期]ノードを極めると回転刃威力＆専用CT最大-42%短縮！',
    skill3: { code: 'PARRY', name: 'サイバーパリィ（初期）', sub: '受け流し反撃', colorClass: 'dash' },
    skill3Desc:
      '敵の攻撃を0ダメージで受け流す標準パリィ。[初期]ノードをLv.30まで極めると専用CTが最大-45%短縮され、ほぼ切れ目なくパリィを張れる達人仕様へ化ける！',
    baseHp: 135,
    baseAtk: 15,
    baseFireInterval: 0.34,
    skill1Cd: 10.5,
    skill2Cd: 17.0,
    skill3Cd: 6.8,
    variants: [
      makeVariantDef(
        'top_v1',
        'top',
        0,
        1,
        '① ピーキー超抜刀 // 基本攻撃',
        '居合・溜め抜刀一閃',
        'IAI',
        '溜め極大抜刀',
        10,
        '開放時点で通常連斬から「一撃必殺の溜め居合抜刀」へビルドが激変！専用ラインを鍛えるほど巨大X字クロス次元斬へ進化し画面を切り裂く！'
      ),
      makeVariantDef(
        'top_v2',
        'top',
        0,
        2,
        '② 安定吸血インファイト // 基本攻撃',
        '双剣・紅蓮乱舞',
        'TWINBLADE',
        '高速連斬+HP吸収',
        10,
        '開放時点で「HP吸収付きの超高速二刀流乱舞」へビルドが激変！強化するほど多色の乱舞斬撃と遠距離まで飛ぶ剣気衝撃波の嵐になる！'
      ),
      makeVariantDef(
        'mid_v1',
        'mid',
        1,
        1,
        '① 捨身ハイリスク絶刀 // スキル1',
        '捨身・修羅次元斬',
        'SHURA',
        'HP消費+全画面絶刀',
        10,
        'HPを消費して画面全体の全敵を確定会心＆強制スタンで斬り裂く大技へ激変！強化するほど無数の真紅・黄金の太刀筋が縦横無尽に走る！',
        10.5
      ),
      makeVariantDef(
        'mid_v2',
        'mid',
        1,
        2,
        '② 攻防一体・守護剣陣 // スキル1',
        '円月・守護剣陣',
        'WARD',
        '広範囲斬+バリア',
        10,
        '敵弾を全消去しつつ広範囲を斬り、バリア獲得＆敵攻撃力ダウン！強化するほど巨大な多重円月リングと追撃剣気が敵群を包み込む！',
        12.0
      ),
      makeVariantDef(
        'sup_v1',
        'sup',
        2,
        1,
        '① 特化型・極限影分身 // スキル2(補助)',
        '影分身・千刃乱舞',
        'SHADOW-X',
        '超速度+会心倍率UP',
        10,
        '開放時点で影分身を展開し攻撃速度・会心倍率を爆上げ＆超高速の全方位斬撃嵐を放つ火力特化バフへ激変！極限強化で貫通クロス剣気が定期炸裂！',
        16.5
      ),
      makeVariantDef(
        'sup_v2',
        'sup',
        2,
        2,
        '② 安定型・吸血剣域 // スキル2(補助)',
        '紅蓮吸血オーラ',
        'VAMP-AURA',
        '広範囲吸収+盾+減速',
        10,
        '開放時点で回転刃が広範囲化し、ヒットごとにHP吸収＋発動時バリア＋敵スロウ＆弱体化を与える鉄壁インファイト補助へ激変！',
        18.0
      ),
      makeVariantDef(
        'bot_v1',
        'bot',
        3,
        1,
        '① 極限アクション見切り // パリィ技',
        '心眼・無明一閃返し',
        'ISSEN',
        '短受付+全CT還元',
        10,
        'シビアな受付で見切ると会心100%＋超絶反撃＋全スキルCT還元！極限IIまで極めればパリィ成功ごとに全スキルCTを最大45%短縮する達人技へ到達！',
        6.5
      ),
      makeVariantDef(
        'bot_v2',
        'bot',
        3,
        2,
        '② 長時間・不発保証 // パリィ技',
        '剛剣・金剛受け流し',
        'AEGIS-P',
        '長受付+不発バリア',
        10,
        '長い受付で確実にパリィ成功＆不発でも小バリア還元！強化するほど成功時に厚いシールド＋広範囲カウンター衝撃波を放つ！',
        8.2
      )
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        '抜刀神速・大太刀 I',
        '居合抜刀の威力・範囲・溜め速度を段階強化。Lv.10で極限II解放。',
        '演出進化: 抜刀時に真紅＆黄金の二重巨大三日月波と横一文字の閃光線が走る！',
        (lv) => `抜刀威力 +${(lv * 9.5).toFixed(1)}% / 溜め短縮 +${(lv * 1.4).toFixed(1)}%`,
        '絶刀・空間断絶 II',
        '一太刀ごとに空間ごと十字に断ち斬る究極の居合へ昇華させる！',
        '演出極限: 敵群をX字に切り裂くクロス次元閃光＆大量の紅蓮スパーク吹雪！',
        (lv) => `抜刀最終威力 x${(1 + lv * 0.08).toFixed(2)} / 会心倍率さらに +${lv * 5}%`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        '紅蓮吸血双刃 I',
        '双剣乱舞の連撃ダメージとHP吸収量を段階強化。Lv.10で極限II解放。',
        '演出進化: マゼンタとシアンの交差二刀斬撃エフェクトが高速連続炸裂！',
        (lv) => `双剣威力 +${lv * 8}% / 命中HP吸収アップ`,
        '千本桜・無限剣気 II',
        '双剣を振るうたびに後衛まで貫く無数の飛ぶ斬撃波を同時発射！',
        '演出極限: 近接乱舞と同時に色鮮やかな貫通剣気ウェーブが画面右端まで乱れ飛ぶ！',
        (lv) => `双剣最終威力 x${(1 + lv * 0.07).toFixed(2)} / 追加飛翔剣気 +${1 + Math.floor(lv / 8)}波`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '修羅の血刃 I',
        '修羅次元斬の威力を強化し発動時のHP消費リスクを軽減。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 全画面に走る真紅の次元太刀筋が6本→10本へと増加！',
        (lv) => `SHURA威力 +${(lv * 10.5).toFixed(1)}% / HP消費軽減`,
        '阿修羅・千裂空間 II 【専用CT減】',
        '専用CT短縮を解放しつつ、全画面を閃光網で刻みHP吸収回復へ転換する！',
        '演出極限: 全画面14連閃光スラッシュ＋巨大紅蓮ショックウェーブ＋HP吸収回復！',
        (lv) => `SHURA最終威力 x${(1 + lv * 0.085).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '円月障壁増幅 I',
        '守護剣陣の威力・獲得バリア量・弱体化効果を段階強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 拡大する二重のシアン円月剣陣リングが戦場を薙ぎ払う！',
        (lv) => `WARD威力 +${(lv * 8.5).toFixed(1)}% / バリア +${(lv * 1.2).toFixed(1)}%HP`,
        '月華・絶対剣域 II 【専用CT減】',
        '専用CT短縮を解放しつつ、周囲へ追尾する月光刃を多数展開！',
        '演出極限: 三重ネオン円月波動＋自動追尾する月光クレセント刃が一斉飛翔！',
        (lv) => `WARD最終威力 x${(1 + lv * 0.075).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        1,
        '影分身・加速剣舞 I',
        '影分身中の千刃乱舞ダメージ・会心倍率・持続時間を段階強化。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: 真紅と紫の多重シャドウ残像と高速閃光ラインが敵陣を切り刻む！',
        (lv) => `千刃威力 +${lv * 10}% / 会心倍率さらに +${lv * 4}%`,
        '無限影刃・次元嵐 II 【専用CT減】',
        '専用CT短縮を解放しつつ、効果中は一定間隔で画面端まで貫くクロス剣気を自動射出！',
        '演出極限: 黄金＆真紅の貫通クロス剣気ウェーブが戦場全体を縦断し続ける！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 貫通クロス剣気威力 +${lv * 10}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        2,
        '紅蓮吸血陣 I',
        '吸血オーラのダメージ・HP吸収量・初期バリア・持続時間を強化。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: 二重の紅蓮＆シアン回転刃リングが広がり周囲の敵を弱体化！',
        (lv) => `オーラ威力 +${lv * 8}% / 獲得バリア +${(lv * 1.1).toFixed(1)}%HP`,
        '不滅の斬弾剣域 II 【専用CT減】',
        '専用CT短縮を解放しつつ、展開中は周囲の敵弾を定期的に切り消す絶対防御剣域へ進化！',
        '演出極限: 回転刃が周囲の敵弾を自動で斬り払いながらHPを吸収し続ける！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 自動弾消し＆吸収量大幅UP`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        1,
        '心眼・極限反撃 I',
        '無明一閃返しのカウンター威力を引き上げる。Lv.10で専用CT短縮＆全CT還元強化の極限II解放。',
        '演出進化: パリィ成功時、画面を貫く極太の黄金一閃レーザーと稲妻が炸裂！',
        (lv) => `一閃反撃威力 +${lv * 11}% / 会心バフ延長`,
        '無想の一太刀 II 【専用CT減】',
        '専用CT短縮に加え、パリィ成功時の全スキルCT還元率を最大45%まで極限強化！',
        '演出極限: 画面全体へ黄金クロス絶刀＋多重衝撃波＋HP15%即時回復！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 成功時全CT還元 ${15 + Math.round(lv * 1.2)}%`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        2,
        '金剛受け流し強化 I',
        '剛剣パリィの反撃ダメージと獲得シールドを強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 重厚なシアン＆ゴールド二重パリィ陣が展開し反撃波動が拡大！',
        (lv) => `反撃威力 +${lv * 9}% / バリア強化`,
        '不動明王・返し刃 II 【専用CT減】',
        '専用CT短縮を解放しつつ、成功時に特大バリア＋全方位レーザー刃カウンターを放つ！',
        '演出極限: パリィ成功で巨大守護光輪が弾け、全敵へ貫通光刃を撃ち込む！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 反撃最終威力 x${(1 + lv * 0.08).toFixed(2)}`
      )
    ]
  },

  // =========================================================
  // 3. TITAN (Tank - No Evade, Damage Cut + Heal)
  // =========================================================
  {
    id: 'architect',
    name: 'TITAN',
    roleLabel: '重装タンク // 回避なし・ダメージカット ＆ 回復',
    combatStyle: 'tank',
    unlockCost: 500,
    accent: '#ffd43b',
    description:
      '回避を持たない重戦車。「①溜めシージ巨砲」「②高速バルカン連砲」や「①90%軽減リベンジ砲」の専用ツリーを伸ばすほど、爆炎と反撃レーザーが戦場を埋め尽くす！',
    primaryName: '重装バスター砲（初期）',
    primaryDesc:
      '着弾爆発を起こす標準重キャノン。[初期]ノードを極限強化すると重砲ながら専用連射速度が最大+60%まで向上し、爆風弾幕を切れ目なく叩き込める！',
    skill1: { code: 'SLAM', name: 'ショックスラム（初期）', sub: '重砲撃+スタン', colorClass: 'skill-emp' },
    skill1Desc:
      '敵群をスタンさせる標準重砲撃。[初期]ノードを極めると威力+210%＆専用CT最大-42%短縮へ成長する！',
    skill2: { code: 'REPAIR', name: 'ナノリペア（初期）', sub: 'HP回復+再生', colorClass: 'skill-overdrive' },
    skill2Desc:
      'HPを即時大回復しさらに継続再生する標準回復スキル。[初期]ノードを極めると回復量大幅UP＆専用CT最大-42%短縮の不沈耐久へ！',
    skill3: { code: 'GUARD', name: 'アイアンガード（初期）', sub: '75%軽減+反射', colorClass: 'dash' },
    skill3Desc:
      '75%ダメージカット＆反射の標準防御陣。[初期]ノードをLv.30まで極めれば専用CTが-45%短縮され、ほぼ常時ダメージカットを維持する不沈要塞へ到達可能！',
    baseHp: 190,
    baseAtk: 14,
    baseFireInterval: 0.46,
    skill1Cd: 12.0,
    skill2Cd: 16.5,
    skill3Cd: 11.5,
    variants: [
      makeVariantDef(
        'top_v1',
        'top',
        0,
        1,
        '① ピーキー超巨砲 // 基本攻撃',
        'チャージ・シージ巨砲',
        'SIEGE',
        '溜め特大榴弾',
        10,
        '開放時点で通常砲から「超特大チャージ榴弾」へビルドが激変！専用ラインを強化するほど核融合メテオ砲へ進化し3重の巨大爆炎リングと誘爆を起こす！'
      ),
      makeVariantDef(
        'top_v2',
        'top',
        0,
        2,
        '② 安定高速弾幕 // 基本攻撃',
        'バルカン・グレネード連砲',
        'VULCAN',
        '高速連射炸裂砲',
        10,
        '開放時点で「高速連射ガトリング榴弾」へビルドが激変！強化するほど多銃身化し、無数の曳光弾とマイクロミサイルで敵群を常時包み込む！'
      ),
      makeVariantDef(
        'mid_v1',
        'mid',
        1,
        1,
        '① ピーキー超突撃杭 // スキル1',
        'パイルバンカー・クラッシュ',
        'BUNKER',
        '装甲消費+極大杭',
        10,
        'シールド（またはHP）を炸薬に変えてボスすら2.2秒止める超絶パイル杭へ激変！強化するほど巨大な灼熱ドリル衝撃波とマグマ爆発が炸裂！',
        11.5
      ),
      makeVariantDef(
        'mid_v2',
        'mid',
        1,
        2,
        '② 鉄壁バリア制圧 // スキル1',
        'フォートレス・キャノン',
        'BASTION',
        '広範囲スタン+盾',
        10,
        '広範囲スタン砲撃と同時に分厚いオーバーシールドを展開！強化するほどシールド量が増え、追撃の誘導ミサイルポッドも一斉発射される！',
        13.5
      ),
      makeVariantDef(
        'sup_v1',
        'sup',
        2,
        1,
        '① 特化型・炉心暴走 // スキル2(補助)',
        '炉心暴走・メルトダウン',
        'OVERHEAT',
        '超火力+灼熱ノヴァ',
        10,
        '開放時点で回復を抑える代わり、攻撃力+75%＆毎秒周囲へ灼熱ノヴァ波動を放つ超攻撃型へ激変！極限強化で終了時に全敵へメルトダウン大爆発！',
        16.0
      ),
      makeVariantDef(
        'sup_v2',
        'sup',
        2,
        2,
        '② 安定型・ナノ要塞 // スキル2(補助)',
        'ナノ要塞・サンクチュアリ',
        'SANCTUARY',
        '回復+極厚盾+敵弱体',
        10,
        '開放時点で即時HP回復＋極厚オーバーシールド＋6秒継続再生＋敵攻撃力ダウン波動を展開する究極の安定要塞サポートへ激変！',
        18.0
      ),
      makeVariantDef(
        'bot_v1',
        'bot',
        3,
        1,
        '① ジャストガード特化 // 防御技',
        'リベンジ・カウンター装甲',
        'REVENGE',
        '短時間90%減+極砲',
        10,
        '短時間90%ダメージカットし、被弾した瞬間に全敵へ極太リベンジレーザーを撃ち返す！強化するほど反撃ビームが超極太化＆落雷追撃が発生！',
        10.5
      ),
      makeVariantDef(
        'bot_v2',
        'bot',
        3,
        2,
        '② 長時間・再生要塞 // 防御技',
        'イモータル・フォートレス',
        'AEGIS',
        '長80%軽減+HP再生',
        10,
        '80%ダメージカット＋毎秒HP自動回復の移動要塞モードへ激変！強化するほど黄金の多重イージス陣が展開しガード中の全攻撃力も大幅ブースト！',
        13.5
      )
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        '超重榴弾コア I',
        'シージ巨砲の直撃＆爆風ダメージとチャージ速度を段階強化。Lv.10で極限II解放。',
        '演出進化: 砲弾が巨大化し、着弾時にオレンジ＆ゴールドの二重爆炎リングが発生！',
        (lv) => `巨砲威力 +${(lv * 9.5).toFixed(1)}% / 爆発半径 +${(lv * 1.8).toFixed(1)}%`,
        'ノヴァ・クラスター巨砲 II',
        '着弾時に周囲へ複数のクラスター爆弾を撒き散らし連続大誘爆を起こす！',
        '演出極限: 画面を揺らす3重メガ爆炎＋周囲一帯へ連鎖クラスター爆発嵐！',
        (lv) => `巨砲最終威力 x${(1 + lv * 0.085).toFixed(2)} / クラスター誘爆強化`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        '多銃身ロータリー I',
        'バルカン連砲の単発威力と連射密度を段階強化。Lv.10で極限II解放。',
        '演出進化: 連射弾がライム＆ゴールドの高速曳光弾ストリームへ進化！',
        (lv) => `バルカン威力 +${lv * 8}% / Lv10で同時発射+1`,
        'ヘルファイア弾幕砲 II',
        '重機関砲から絶え間なく炸裂徹甲弾と誘導マイクロミサイルを同時掃射！',
        '演出極限: 多連装ガトリング弾幕＋確率で自動追尾ミサイルが混ざり戦場を制圧！',
        (lv) => `バルカン最終威力 x${(1 + lv * 0.07).toFixed(2)} / 誘導弾追撃発生`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '灼熱炸薬シリンダー I',
        'パイルバンカーの超絶ダメージと射程を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 撃ち抜き時に極太の紅蓮マグマ柱と多重衝撃波が走る！',
        (lv) => `BUNKER威力 +${lv * 11}% / 射程拡大`,
        'ゴッドブレイカー巨杭 II 【専用CT減】',
        '専用CT短縮を解放しつつ、全敵を貫くプラズマ杭を叩き込みシールドも再生成！',
        '演出極限: 画面端まで貫く超極太灼熱ドリルビーム＋大地震シェイク＆シールド還元！',
        (lv) => `BUNKER最終威力 x${(1 + lv * 0.085).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '要塞シールド炉 I',
        'フォートレス砲のダメージと獲得オーバーシールド量を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 発射時にエメラルド色の重厚な防壁ドームと広範囲衝撃波が展開！',
        (lv) => `BASTION威力 +${(lv * 8.5).toFixed(1)}% / シールド +${(lv * 1.4).toFixed(1)}%HP`,
        'イージス・ミサイル斉射 II 【専用CT減】',
        '専用CT短縮を解放しつつ、バリア展開と同時に上空から全敵へ迎撃ミサイルを斉射！',
        '演出極限: 要塞バリア展開と同時に最大11発の誘導ミサイルが弧を描いて全敵を爆撃！',
        (lv) => `BASTION最終威力 x${(1 + lv * 0.075).toFixed(2)} / 専用CT短縮 -${(lv * 1.2).toFixed(1)}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        1,
        '炉心臨界ブースター I',
        'メルトダウン中の攻撃力上昇・灼熱ノヴァダメージ・持続時間を段階強化。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: 毎秒放たれる灼熱ノヴァ衝撃波がオレンジ＆紅蓮の二重爆炎へ進化！',
        (lv) => `暴走火力さらに +${lv * 4}% / ノヴァ威力 +${lv * 10}%`,
        'スーパーメルト・フィニッシュ II 【専用CT減】',
        '専用CT短縮を解放しつつ、発動時にシールド付与＆暴走終了時に全敵へ超巨大メルトダウン爆発！',
        '演出極限: 終了時に画面を揺らす3重メガ爆炎＆全敵へ特大フィニッシュダメージ！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 終了大爆発威力 +${lv * 12}%`
      ),
      ...makeBranchUpgrades(
        'sup',
        2,
        2,
        'サンクチュアリ再生炉 I',
        'サンクチュアリの即時回復・獲得シールド量・継続回復を段階強化。Lv.10で専用CT減付きの極限II解放。',
        '演出進化: エメラルド＆ゴールドの二重ナノ要塞ドームが展開し敵を弱体化！',
        (lv) => `回復＆シールド +${(lv * 1.5).toFixed(1)}%HP / 持続 +${(lv * 0.1).toFixed(2)}s`,
        '不落要塞・絶対領域 II 【専用CT減】',
        '専用CT短縮を解放しつつ、展開中は追加25%ダメージカット＆過剰回復をシールドへ転換！',
        '演出極限: 黄金の絶対領域フィールドを展開し、無敵級の安定要塞モードへ昇華！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 展開中さらに被ダメ軽減＆過剰回復シールド化`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        1,
        'リベンジ増幅鏡 I',
        'リベンジ装甲のカウンターレーザー威力を強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 被弾反撃レーザーがより太く鮮烈なクリムゾン＆ゴールド光線へ進化！',
        (lv) => `反撃レーザー威力 +${lv * 11}%`,
        'ジャッジメント反射砲 II 【専用CT減】',
        '専用CT短縮を解放しつつ、被弾ごとに超極太の審判レーザーと全画面落雷で倍返しする！',
        '演出極限: 被弾の瞬間に超極太3層カウンターレーザー＋全敵へ黄金サンダー炸裂！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / 反撃最終威力 x${(1 + lv * 0.09).toFixed(2)}`
      ),
      ...makeBranchUpgrades(
        'bot',
        3,
        2,
        'ナノ再生要塞装甲 I',
        'イモータルガード中のHP再生量・持続時間を段階強化。Lv.10で専用CT短縮付きの極限II解放。',
        '演出進化: 自機を包む黄金の要塞オーラが二重回転リングへ豪華に進化！',
        (lv) => `ガード中HP再生アップ / 持続 +${(lv * 0.08).toFixed(2)}s`,
        '不沈艦オーバーロード II 【専用CT減】',
        '専用CT短縮を解放しつつ、ガード中攻撃力UP＆過剰回復をオーバーシールドへ転換！',
        '演出極限: 黄金＆エメラルドの覇王オーラを展開し、ガード中の全砲撃が強化発光！',
        (lv) => `専用CT短縮 -${(lv * 1.2).toFixed(1)}% / ガード中攻撃力 +${15 + lv * 3}%`
      )
    ]
  }
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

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
      currentLevel * 5.5 * def.costMult +
      Math.pow(currentLevel, 1.62) * 1.15 * def.costMult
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

export function getVariantDef(charDef: CharacterDef, id: VariantNodeId): VariantSkillDef {
  const found = charDef.variants.find((v) => v.id === id);
  if (!found) throw new Error(`Unknown variant ${id}`);
  return found;
}

export function getSpecialUpgradeDef(
  charDef: CharacterDef,
  id: SpecialUpgradeNodeId
): SpecialUpgradeNodeDef {
  const found = charDef.specialUpgrades.find((u) => u.id === id);
  if (!found) throw new Error(`Unknown special upgrade ${id}`);
  return found;
}

export function getDefaultSlotCost(currentLevel: number): number {
  return Math.floor(3 * Math.pow(1.21, currentLevel));
}

export function calcDefaultSlotBulk(
  currentLevel: number,
  availableCores: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;
  while (lv < DEFAULT_SLOT_MAX_LEVEL && count < requestedLevels) {
    const c = getDefaultSlotCost(lv);
    if (totalCost + c > availableCores) break;
    totalCost += c;
    lv += 1;
    count += 1;
  }
  return { levelsToBuy: count, totalCost };
}

export function getDefaultSlotStatText(slot: SlotKey, lv: number): string {
  if (slot === 'top') {
    return `初期武器威力 +${lv * 6}% / 専用連射速度 +${lv * 2}% (最大+60%)`;
  }
  if (slot === 'mid') {
    return `初期スキル1威力 +${lv * 7}% / 【初期特権】専用CT短縮 -${(lv * 1.4).toFixed(1)}% (最大-42%)`;
  }
  if (slot === 'sup') {
    return `初期スキル2効果 +${lv * 5}%・持続延長 / 【初期特権】専用CT短縮 -${(lv * 1.4).toFixed(1)}% (最大-42%)`;
  }
  return `初期防御技効果 +${lv * 4}% / 【初期特権】専用CT短縮 -${(lv * 1.5).toFixed(1)}% (最大-45%)`;
}

export function getVariantUpgradeCost(def: VariantSkillDef, currentLevel: number): number {
  // currentLevel starts at 1 when unlocked
  const steps = Math.max(0, currentLevel - 1);
  return Math.floor(def.baseUpgradeCost * Math.pow(def.upgradeCostGrowth, steps));
}

export function calcVariantUpgradeBulk(
  def: VariantSkillDef,
  currentLevel: number,
  availableCores: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;
  while (lv < def.maxLevel && count < requestedLevels) {
    const c = getVariantUpgradeCost(def, lv);
    if (totalCost + c > availableCores) break;
    totalCost += c;
    lv += 1;
    count += 1;
  }
  return { levelsToBuy: count, totalCost };
}

export function isSpecialUpgradeAvailable(
  tree: CharacterTreeState,
  def: SpecialUpgradeNodeDef
): boolean {
  if (!tree.unlockedVariants.includes(def.parentVariantId)) return false;
  if ((tree.variantLevels[def.parentVariantId] ?? 0) < def.reqVariantLevel) return false;
  if (def.parentUpgradeId && def.reqParentLevel) {
    return (tree.specialLevels[def.parentUpgradeId] ?? 0) >= def.reqParentLevel;
  }
  return true;
}

export function getSpecialUpgradeCost(def: SpecialUpgradeNodeDef, currentLevel: number): number {
  return Math.floor(def.baseCoreCost * Math.pow(def.coreCostGrowth, currentLevel));
}

export function calcSpecialUpgradeBulk(
  def: SpecialUpgradeNodeDef,
  currentLevel: number,
  availableCores: number,
  requestedLevels: number
): { levelsToBuy: number; totalCost: number } {
  let lv = currentLevel;
  let totalCost = 0;
  let count = 0;
  while (lv < def.maxLevel && count < requestedLevels) {
    const c = getSpecialUpgradeCost(def, lv);
    if (totalCost + c > availableCores) break;
    totalCost += c;
    lv += 1;
    count += 1;
  }
  return { levelsToBuy: count, totalCost };
}

export function getVariantUpgradeLevels(
  tree: CharacterTreeState,
  slot: SlotKey,
  variantNum: 1 | 2
): { vLv: number; p1: number; p2: number; total: number; vfxTier: number } {
  const vId = `${slot}_v${variantNum}` as VariantNodeId;
  const vLv = tree.variantLevels[vId] ?? (tree.unlockedVariants.includes(vId) ? 1 : 0);
  const p1 = tree.specialLevels[`${slot}_v${variantNum}_p1` as SpecialUpgradeNodeId] ?? 0;
  const p2 = tree.specialLevels[`${slot}_v${variantNum}_p2` as SpecialUpgradeNodeId] ?? 0;
  const total = Math.max(0, vLv - 1) + p1 + p2;
  const vfxTier = total >= 45 ? 3 : total >= 20 ? 2 : total >= 5 ? 1 : 0;
  return { vLv, p1, p2, total, vfxTier };
}

export interface StatGraphMetric {
  label: string;
  value: number; // 0..100 approximate visual score
  color: string;
}

function clampScore(v: number): number {
  return Math.max(8, Math.min(100, Math.round(v)));
}

// Approximate visual stat graph for Weapons (top) and Skills (mid/sup/bot), dynamically reflecting upgrade levels!
export function getSlotStatGraph(
  charId: CharacterId,
  slot: SlotKey,
  variantNum: 0 | 1 | 2,
  tree: CharacterTreeState
): StatGraphMetric[] {
  const defLv = tree.defaultLevels[slot] ?? 0;
  const br =
    variantNum === 0
      ? { vLv: 0, p1: 0, p2: 0, total: 0, vfxTier: 0 }
      : getVariantUpgradeLevels(tree, slot, variantNum);

  const pwrBonus = variantNum === 0 ? defLv * 0.75 : Math.max(0, br.vLv - 1) * 0.7 + br.p1 * 0.55 + br.p2 * 0.55;
  const cdrBonus = variantNum === 0 ? defLv * 1.15 : br.p2 * 0.9;

  if (slot === 'top') {
    // Primary Weapon: Single-Hit Power / Fire Speed / Area & Reach / Stability
    let basePower = 48;
    let baseSpeed = 62;
    let baseArea = 42;
    let baseEase = 82;

    if (charId === 'striker') {
      if (variantNum === 1) {
        // Charge Buster Laser: huge power & pierce area, slow charge, peaky
        basePower = 82;
        baseSpeed = 24;
        baseArea = 76;
        baseEase = 44;
      } else if (variantNum === 2) {
        // Homing Multi-Laser: lower per-shot, high speed & homing coverage & ease
        basePower = 38;
        baseSpeed = 74;
        baseArea = 80;
        baseEase = 90;
      } else {
        // Default Rapid Pulse
        basePower = 46;
        baseSpeed = 64;
        baseArea = 44;
        baseEase = 85;
      }
    } else if (charId === 'phantom') {
      if (variantNum === 1) {
        // Charge Iai Slash
        basePower = 84;
        baseSpeed = 28;
        baseArea = 72;
        baseEase = 42;
      } else if (variantNum === 2) {
        // Twinblade Lifesteal
        basePower = 40;
        baseSpeed = 84;
        baseArea = 62;
        baseEase = 88;
      } else {
        // Default Plasma Slash
        basePower = 52;
        baseSpeed = 66;
        baseArea = 48;
        baseEase = 80;
      }
    } else {
      // TITAN
      if (variantNum === 1) {
        // Charge Siege Cannon
        basePower = 86;
        baseSpeed = 20;
        baseArea = 84;
        baseEase = 46;
      } else if (variantNum === 2) {
        // Vulcan Grenade Gatling
        basePower = 36;
        baseSpeed = 82;
        baseArea = 74;
        baseEase = 88;
      } else {
        // Default Heavy Buster
        basePower = 58;
        baseSpeed = 48;
        baseArea = 66;
        baseEase = 82;
      }
    }

    const spdBoost =
      variantNum === 0
        ? defLv * 1.15
        : variantNum === 1
          ? br.p1 * 0.7 + br.p2 * 0.65
          : br.p1 * 0.45 + br.p2 * 0.45;
    const areaBoost = variantNum === 0 ? defLv * 0.45 : br.vfxTier * 6 + br.p2 * 0.35;

    return [
      { label: '単発威力', value: clampScore(basePower + pwrBonus * 0.65), color: '#ff4d4d' },
      { label: '攻撃速度', value: clampScore(baseSpeed + spdBoost), color: '#00f0ff' },
      { label: '範囲/制圧', value: clampScore(baseArea + areaBoost), color: '#ffe047' },
      { label: '安定性', value: clampScore(baseEase + (variantNum === 2 ? br.p1 * 0.25 : 0)), color: '#39ff14' }
    ];
  }

  if (slot === 'mid') {
    // Skill 1 (Attack): Burst Power / Rotation (CT) / Area / Utility
    const basePwr = variantNum === 1 ? 82 : variantNum === 2 ? 56 : 54;
    const baseRot = variantNum === 1 ? 48 : variantNum === 2 ? 40 : 52;
    const baseArea = variantNum === 1 ? 74 : variantNum === 2 ? 84 : 70;
    const baseUtil = variantNum === 1 ? 38 : variantNum === 2 ? 88 : 68;

    return [
      { label: 'スキル威力', value: clampScore(basePwr + pwrBonus * 0.65), color: '#ff4d4d' },
      { label: '回転率(CT)', value: clampScore(baseRot + cdrBonus), color: '#00f0ff' },
      { label: '攻撃範囲', value: clampScore(baseArea + br.vfxTier * 5), color: '#ffe047' },
      { label: '制圧/補助', value: clampScore(baseUtil + (variantNum === 2 ? br.p1 * 0.35 : 0)), color: '#39ff14' }
    ];
  }

  if (slot === 'sup') {
    // Skill 2 (Support): Firepower Buff / Rotation (CT) / Sustain & Shield / Stability
    const baseAtk = variantNum === 1 ? 86 : variantNum === 2 ? 52 : charId === 'architect' ? 28 : 58;
    const baseRot = variantNum === 1 ? 46 : variantNum === 2 ? 42 : 52;
    const baseSus = variantNum === 1 ? 24 : variantNum === 2 ? 84 : charId === 'architect' ? 80 : 36;
    const baseEase = variantNum === 1 ? 38 : variantNum === 2 ? 90 : 80;

    return [
      { label: '火力強化', value: clampScore(baseAtk + pwrBonus * 0.55), color: '#ff4d4d' },
      { label: '回転率(CT)', value: clampScore(baseRot + cdrBonus), color: '#00f0ff' },
      { label: '回復/耐久', value: clampScore(baseSus + (variantNum === 2 ? pwrBonus * 0.45 : defLv * 0.45)), color: '#39ff14' },
      { label: '安定性', value: clampScore(baseEase), color: '#ffe047' }
    ];
  }

  // Skill 3 (Evade / Parry / Guard): Counter Power / Rotation (CT) / Defense / Ease
  const baseCnt = variantNum === 1 ? 84 : variantNum === 2 ? 44 : 48;
  const baseRot = variantNum === 1 ? 50 : variantNum === 2 ? 38 : 54;
  const baseDef = variantNum === 1 ? 46 : variantNum === 2 ? 88 : 68;
  const baseEase = variantNum === 1 ? 34 : variantNum === 2 ? 92 : 76;

  return [
    { label: '反撃火力', value: clampScore(baseCnt + pwrBonus * 0.6), color: '#ff4d4d' },
    { label: '回転率(CT)', value: clampScore(baseRot + cdrBonus), color: '#00f0ff' },
    { label: '防御/生存', value: clampScore(baseDef + (variantNum === 2 ? br.p1 * 0.35 : defLv * 0.4)), color: '#39ff14' },
    { label: '扱いやすさ', value: clampScore(baseEase), color: '#ffe047' }
  ];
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

export function getActiveSkill2Info(
  charDef: CharacterDef,
  tree: CharacterTreeState
): CharacterSkillInfo {
  const eq = tree.equippedVariants.sup;
  if (eq === 1 || eq === 2) {
    const v = getVariantDef(charDef, eq === 1 ? 'sup_v1' : 'sup_v2');
    return {
      code: v.buttonCode,
      name: v.name,
      sub: v.buttonSub,
      colorClass: charDef.skill2.colorClass
    };
  }
  return charDef.skill2;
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

export function getTotalSpecialLevel(tree: CharacterTreeState): number {
  const defSum = Object.values(tree.defaultLevels).reduce((acc, v) => acc + (v || 0), 0);
  const varSum = Object.values(tree.variantLevels).reduce(
    (acc, v) => acc + Math.max(0, (v || 0) - 1),
    0
  );
  const spSum = Object.values(tree.specialLevels).reduce((acc, v) => acc + (v || 0), 0);
  return defSum + varSum + spSum;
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
    defaultLevels: {
      top: 0,
      mid: 0,
      sup: 0,
      bot: 0
    },
    unlockedVariants: [],
    variantLevels: {
      top_v1: 0,
      top_v2: 0,
      mid_v1: 0,
      mid_v2: 0,
      sup_v1: 0,
      sup_v2: 0,
      bot_v1: 0,
      bot_v2: 0
    },
    equippedVariants: {
      top: 0,
      mid: 0,
      sup: 0,
      bot: 0
    },
    specialLevels: {
      top_v1_p1: 0,
      top_v1_p2: 0,
      top_v2_p1: 0,
      top_v2_p2: 0,
      mid_v1_p1: 0,
      mid_v1_p2: 0,
      mid_v2_p1: 0,
      mid_v2_p2: 0,
      sup_v1_p1: 0,
      sup_v1_p2: 0,
      sup_v2_p1: 0,
      sup_v2_p2: 0,
      bot_v1_p1: 0,
      bot_v1_p2: 0,
      bot_v2_p1: 0,
      bot_v2_p2: 0
    }
  };
}
