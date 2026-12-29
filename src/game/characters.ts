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
    name: '高速演算回路 II [青]',
    shortLabel: 'SKL II',
    maxLevel: 150,
    parentId: 'skl_1',
    reqParentLevel: 50,
    baseCost: 260,
    costMult: 1.55,
    description: '全アクティブスキル（回避・パリィ・ガード含む）の回転率と効果を高める第2ティア。',
    stepBonusDesc: '解放: 全スキルCT -8% / Lv.75達成: スキル使用時に小シールド付与＆水色ノード解放',
    statText: (lv) => `スキル威力 +${(lv * 1.1).toFixed(1)}% / CT軽減 +${Math.min(18, lv * 0.1).toFixed(1)}%`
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
    baseCost: 1600,
    costMult: 3.1,
    description: 'スキル回転率と攻撃速度を極限まで高める最終戦術ティア（ライン合計Lv.500）。',
    stepBonusDesc: '解放: 攻撃速度 +20% / Lv.150: 全スキルCTさらに -12% / Lv.250 MASTER: 全スキル威力 x1.4',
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

  return [
    {
      id: p1Id,
      slot,
      row,
      variantNum,
      tier: 1,
      parentVariantId: vId,
      name: name1,
      shortLabel: `①②`[variantNum - 1] + '強化I',
      maxLevel: 25,
      baseCoreCost: 6,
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
      parentUpgradeId: p1Id,
      reqParentLevel: 10,
      name: name2,
      shortLabel: `①②`[variantNum - 1] + '極限II',
      maxLevel: 25,
      baseCoreCost: 24,
      coreCostGrowth: 1.25,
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
    primaryDesc: 'クセのない標準パルス連射。右クレジット強化を伸ばせば弾サイズ・連射・威力が進化し深層まで戦える。',
    skill1: { code: 'EMP', name: 'EMP ブラスト（初期）', sub: '全体雷撃+弾消去', colorClass: 'skill-emp' },
    skill1Desc: '画面内の敵弾をすべて消去し、敵全体へ電撃ダメージを与える標準スキル。',
    skill2: { code: 'DRIVE', name: 'オーバードライブ', sub: '連射＆火力強化', colorClass: 'skill-overdrive' },
    skill3: { code: 'EVADE', name: 'フェイズ回避（初期）', sub: '無敵回避スキル', colorClass: 'dash' },
    skill3Desc: '無敵ステップで敵の攻撃をかわす。ジャスト回避成功でCT短縮＆一時火力ブースト。',
    baseHp: 115,
    baseAtk: 11,
    baseFireInterval: 0.35,
    skill1Cd: 11.0,
    skill2Cd: 13.5,
    skill3Cd: 2.6,
    variants: [
      {
        id: 'top_v1',
        slot: 'top',
        row: 0,
        variantNum: 1,
        styleTag: '① ピーキー超火力 // 基本攻撃',
        name: 'チャージ・バスターレーザー',
        buttonCode: 'CHARGE',
        buttonSub: '貫通極太レーザー',
        unlockCoreCost: 10,
        description:
          'エネルギーを溜めて直線上の全敵を貫く極太レーザーを照射！専用ラインを強化するほどビームが超極太化＆サブレーザー・落雷炸裂が追加され画面を焼き尽くす！'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定高制圧 // 基本攻撃',
        name: 'ホーミング・マルチレーザー',
        buttonCode: 'HOMING',
        buttonSub: '追尾貫通レーザー',
        unlockCoreCost: 10,
        description:
          '自動で敵を追尾し貫通する誘導レーザーを連射！専用ラインを強化するほど同時発射本数が増え、極限強化では虹色の誘導レーザー弾幕が画面中を乱舞する！'
      },
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① ピーキー必殺砲 // スキル1',
        name: 'レールキャノン・スナイプ',
        buttonCode: 'RAIL',
        buttonSub: '確定会心+スタン',
        unlockCoreCost: 10,
        cdOverride: 9.5,
        description:
          '弾消去を捨てる代わり、確定クリティカル＆2秒強制スタンの超電磁レール砲を撃ち抜く！強化するほど多重ソニック衝撃波と天罰落雷が連鎖炸裂！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 安定空間制圧 // スキル1',
        name: 'シンギュラリティ・ドーム',
        buttonCode: 'DOME',
        buttonSub: '弾消去+重力吸引',
        unlockCoreCost: 10,
        cdOverride: 11.5,
        description:
          '敵弾を全消去しつつ敵群を吸い寄せる重力特異点を展開！強化するほどドームが巨大化し、ブラックホール放電＆超新星フィニッシュ大爆発へ進化！'
      },
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① アクション特化 // 回避技',
        name: '刹那フラッシュ・カウンター',
        buttonCode: 'FLASH',
        buttonSub: 'ジャスト落雷反撃',
        unlockCoreCost: 10,
        cdOverride: 2.3,
        description:
          '短い無敵でジャスト回避を決めると全敵へ落雷カウンター＋全CT半減！強化するほどカウンターが全画面サンダーストーム＆金色分身斉射へド派手に進化！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 絶対安定バリア // 回避技',
        name: 'イージス・ブリンク',
        buttonCode: 'BLINK',
        buttonSub: '長無敵+バリア付与',
        unlockCoreCost: 10,
        cdOverride: 2.8,
        description:
          '長時間の無敵に加え、発動するだけでバリア獲得＆周囲弾消去！強化するほどバリア量が増え、ブリンク時に大量の自動追尾プラズマ羽根を一斉展開する！'
      }
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        'バスター出力増幅 I',
        'チャージレーザーの威力とチャージ速度を大幅強化。Lv.5で極限ノード解放。',
        '演出進化: レーザー径が太くなり、マゼンタ放電アークと着弾爆発リングが発生！',
        (lv) => `レーザー威力 +${lv * 22}% / チャージ短縮 +${lv * 4}%`,
        'ジェノサイド・コア II',
        '超極太主砲＋上下サブレーザーを同時照射する最終形態へ進化させる！',
        '演出極限: 画面を覆う3連超極太ハイパーレーザー＆全敵へプラズマ誘爆スパーク！',
        (lv) => `レーザー最終威力 x${(1 + lv * 0.18).toFixed(2)} / サブビーム＆誘爆強化`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        'マルチロック回路 I',
        '追尾レーザーの威力と同時発射密度を段階強化。Lv.5で極限ノード解放。',
        '演出進化: 同時誘導レーザー本数が増加し、鮮やかなシアン＆ライム光跡を描く！',
        (lv) => `追尾レーザー威力 +${lv * 18}% / Lv5で発射数+1`,
        'プリズム弾幕覚醒 II',
        '無数の多色ホーミングレーザーが画面中を駆け巡る制圧弾幕形態！',
        '演出極限: 最大+3本追加のネオン多色誘導サーカス弾幕＆着弾チェーンスパーク！',
        (lv) => `追尾最終威力 x${(1 + lv * 0.16).toFixed(2)} / 追加誘導弾 +${1 + Math.floor(lv / 5)}`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '超電磁コイル加速 I',
        'レールキャノンの確定会心ダメージとCT回転率を強化。',
        '演出進化: 極太黄金レール光線に沿って多重ソニックブーム衝撃波リングが炸裂！',
        (lv) => `RAIL威力 +${lv * 24}% / CT -${lv * 2.5}%`,
        '神罰トールハンマー II',
        'レール砲命中と同時に天から無数の高圧落雷を連続投下する極限兵器！',
        '演出極限: 全画面閃光＋全敵頭上へ連続ゴールデンサンダー追撃！',
        (lv) => `RAIL最終威力 x${(1 + lv * 0.2).toFixed(2)} / 追撃落雷ダメージ激増`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '重力レンズ拡大 I',
        'シンギュラリティの吸引範囲・継続ダメージ・持続時間を強化。',
        '演出進化: 二重回転ネオン重力リングが出現し、中心から稲妻が放射される！',
        (lv) => `DOME威力 +${lv * 20}% / 持続 +${(lv * 0.18).toFixed(1)}s`,
        'スーパーノヴァ崩壊 II',
        '重力ドーム消滅時に画面全体を吹き飛ばす超新星大爆発を引き起こす！',
        '演出極限: 巨大ブラックホール化＋消滅時に3重ネオンショックウェーブ大爆発！',
        (lv) => `DOME最終威力 x${(1 + lv * 0.18).toFixed(2)} / 超新星爆発威力 2.5倍`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        1,
        '刹那サンダー増幅 I',
        'ジャスト回避時の落雷カウンター威力と会心バフ時間を大幅強化。',
        '演出進化: ジャスト回避時に黄金の衝撃波と太い多連サンダーボルトが走る！',
        (lv) => `カウンター落雷威力 +${lv * 25}% / CT -${lv * 2}%`,
        '神速ライトニング分身 II',
        'ジャスト回避成功時、全画面サンダーストーム＋追尾プラズマ弾を一斉掃射！',
        '演出極限: 画面全体を稲妻網が覆い尽くし、大量の金色誘導光弾が敵を殲滅！',
        (lv) => `カウンター最終威力 x${(1 + lv * 0.2).toFixed(2)} / 追尾光弾 +${3 + Math.floor(lv / 2)}発`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        2,
        'イージス光子翼 I',
        'ブリンク時の獲得バリア量とCT短縮を段階強化。',
        '演出進化: ブリンク時に美しい二重シアン翼リングが広がり追尾ビットを放つ！',
        (lv) => `獲得バリア量 +${lv * 3}%HP / CT -${lv * 2.5}%`,
        'セラフィム・ブリンク II',
        '発動するだけでHP回復＋極厚バリア＋大量のホーミング光子羽根を展開！',
        '演出極限: 華麗なネオン光の翼エフェクトと共に最大8発の誘導レーザー羽根が飛翔！',
        (lv) => `HP即時回復 +${lv * 1.2}% / 誘導光子羽根 ${3 + Math.floor(lv / 2)}発`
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
    primaryDesc: '敵の目の前で素早く斬りつける標準プラズマ刀。右クレジット強化だけでも安定した高会心近接火力を出す。',
    skill1: { code: 'SLASH', name: 'ヴォイドスラッシュ（初期）', sub: '前方強斬+弾切り', colorClass: 'skill-emp' },
    skill1Desc: '前方を強く薙ぎ払い、射線上の敵弾を切り払いつつ大ダメージを与える。',
    skill2: { code: 'STORM', name: 'ブレードストーム', sub: '回転刃+速度UP', colorClass: 'skill-overdrive' },
    skill3: { code: 'PARRY', name: 'サイバーパリィ（初期）', sub: '受け流し反撃', colorClass: 'dash' },
    skill3Desc: '構え中に敵の攻撃を受けるとダメージ0で受け流し、強力なカウンター斬撃を叩き込む。',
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
        styleTag: '① ピーキー超抜刀 // 基本攻撃',
        name: '居合・溜め抜刀一閃',
        buttonCode: 'IAI',
        buttonSub: '溜め極大抜刀',
        unlockCoreCost: 10,
        description:
          '刀身に気を溜めて前方を一刀両断する重抜刀！専用ラインを鍛えるほど斬撃が巨大X字クロス次元斬へ進化し、桜紅の閃光が画面を切り裂く！'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定吸血インファイト // 基本攻撃',
        name: '双剣・紅蓮乱舞',
        buttonCode: 'TWINBLADE',
        buttonSub: '高速連斬+HP吸収',
        unlockCoreCost: 10,
        description:
          '超高速の二刀流斬撃でHPを吸収しながら戦う安定近接！強化するほど多色の乱舞斬撃エフェクトと遠距離まで飛ぶ剣気衝撃波の嵐になる！'
      },
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① 捨身ハイリスク絶刀 // スキル1',
        name: '捨身・修羅次元斬',
        buttonCode: 'SHURA',
        buttonSub: 'HP消費+全画面絶刀',
        unlockCoreCost: 10,
        cdOverride: 7.5,
        description:
          'HPを15%消費して画面全体の全敵を確定会心＆強制スタンで斬り裂く！強化するほど画面中を無数の真紅・黄金の太刀筋が縦横無尽に走り抜ける！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 攻防一体・守護剣陣 // スキル1',
        name: '円月・守護剣陣',
        buttonCode: 'WARD',
        buttonSub: '広範囲斬+バリア',
        unlockCoreCost: 10,
        cdOverride: 8.5,
        description:
          '敵弾を全消去しつつ広範囲を斬り、バリア獲得＆敵攻撃力ダウン！強化するほど巨大な多重円月リングと追撃剣気が敵群を包み込む！'
      },
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① 極限アクション見切り // パリィ技',
        name: '心眼・無明一閃返し',
        buttonCode: 'ISSEN',
        buttonSub: '短受付+全CT即回復',
        unlockCoreCost: 10,
        cdOverride: 2.8,
        description:
          'シビアな受付で見切ると全スキルCTが即0秒リセット＋会心100%＋超絶反撃！強化するほど反撃時に全画面黄金十文字スラッシュが炸裂する！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 長時間・不発保証 // パリィ技',
        name: '剛剣・金剛受け流し',
        buttonCode: 'AEGIS-P',
        buttonSub: '長受付+不発バリア',
        unlockCoreCost: 10,
        cdOverride: 3.2,
        description:
          '約1秒の長い受付で誰でも確実にパリィ成功＆不発でもバリア還元！強化するほど成功時に極厚シールド＋広範囲カウンター衝撃波を放つ！'
      }
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        '抜刀神速・大太刀 I',
        '居合抜刀の威力・範囲・溜め速度を段階強化。',
        '演出進化: 抜刀時に真紅＆黄金の二重巨大三日月波と横一文字の閃光線が走る！',
        (lv) => `抜刀威力 +${lv * 22}% / 溜め短縮 +${lv * 4}%`,
        '絶刀・空間断絶 II',
        '一太刀ごとに空間ごと十字に断ち斬る究極の居合へ昇華させる！',
        '演出極限: 敵群をX字に切り裂くクロス次元閃光＆大量の紅蓮スパーク吹雪！',
        (lv) => `抜刀最終威力 x${(1 + lv * 0.19).toFixed(2)} / 会心倍率さらに +${lv * 12}%`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        '紅蓮吸血双刃 I',
        '双剣乱舞の連撃ダメージとHP吸収量を段階強化。',
        '演出進化: マゼンタとシアンの交差二刀斬撃エフェクトが高速連続炸裂！',
        (lv) => `双剣威力 +${lv * 18}% / 命中HP吸収アップ`,
        '千本桜・無限剣気 II',
        '双剣を振るうたびに後衛まで貫く無数の飛ぶ斬撃波を同時発射！',
        '演出極限: 近接乱舞と同時に色鮮やかな貫通剣気ウェーブが画面右端まで乱れ飛ぶ！',
        (lv) => `双剣最終威力 x${(1 + lv * 0.16).toFixed(2)} / 追加飛翔剣気 +${1 + Math.floor(lv / 4)}波`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '修羅の血刃 I',
        '修羅次元斬の威力とCT短縮を強化し、発動時のHP消費リスクを軽減。',
        '演出進化: 全画面に走る真紅の次元太刀筋が6本→10本へと増加！',
        (lv) => `SHURA威力 +${lv * 25}% / CT -${lv * 2.5}%`,
        '阿修羅・千裂空間 II',
        '画面全体を真紅と黄金の閃光網で微塵に刻み、与ダメの一部でHPも奪還する！',
        '演出極限: 全画面14連閃光スラッシュ＋巨大紅蓮ショックウェーブ＋HP吸収回復！',
        (lv) => `SHURA最終威力 x${(1 + lv * 0.2).toFixed(2)} / 発動時HP回復転換`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '円月障壁増幅 I',
        '守護剣陣の威力・獲得バリア量・弱体化効果を段階強化。',
        '演出進化: 拡大する二重のシアン円月剣陣リングが戦場を薙ぎ払う！',
        (lv) => `WARD威力 +${lv * 20}% / バリア +${lv * 2.5}%HP`,
        '月華・絶対剣域 II',
        '剣陣発動時に周囲へ追尾する月光刃を多数展開し、鉄壁の守りと火力を両立！',
        '演出極限: 三重ネオン円月波動＋自動追尾する月光クレセント刃が一斉飛翔！',
        (lv) => `WARD最終威力 x${(1 + lv * 0.17).toFixed(2)} / 追尾月光刃 ${3 + Math.floor(lv / 3)}発`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        1,
        '心眼・極限反撃 I',
        '無明一閃返しのカウンター威力を劇的に引き上げる。',
        '演出進化: パリィ成功時、画面を貫く極太の黄金一閃レーザーと稲妻が炸裂！',
        (lv) => `一閃反撃威力 +${lv * 28}% / 会心バフ延長`,
        '無想の一太刀 II',
        'パリィ一発でボスすら大きく削り取る神速全画面カウンターへ極限進化！',
        '演出極限: 画面全体へ黄金クロス絶刀＋多重衝撃波＋HP15%即時回復！',
        (lv) => `一閃最終威力 x${(1 + lv * 0.22).toFixed(2)} / パリィ成功HP回復`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        2,
        '金剛受け流し強化 I',
        '剛剣パリィの反撃ダメージと受付安定性・獲得シールドを強化。',
        '演出進化: 重厚なシアン＆ゴールド二重パリィ陣が展開し反撃波動が拡大！',
        (lv) => `反撃威力 +${lv * 22}% / CT -${lv * 2}%`,
        '不動明王・返し刃 II',
        'パリィ成功時にHP回復＋特大バリア＋全方位レーザー刃カウンターを放つ！',
        '演出極限: パリィ成功で巨大守護光輪が弾け、全敵へ貫通光刃を撃ち込む！',
        (lv) => `反撃最終威力 x${(1 + lv * 0.18).toFixed(2)} / 成功時バリア +25%HP`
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
    primaryDesc: '着弾爆発を起こす標準重キャノン。右クレジット強化だけでも高い耐久と範囲火力で進軍できる。',
    skill1: { code: 'SLAM', name: 'ショックスラム（初期）', sub: '重砲撃+スタン', colorClass: 'skill-emp' },
    skill1Desc: '前方の地面を重砲撃で叩き割り、敵群をノックバック＆スタンさせる。',
    skill2: { code: 'REPAIR', name: 'ナノリペア', sub: 'HP回復+再生', colorClass: 'skill-overdrive' },
    skill3: { code: 'GUARD', name: 'アイアンガード（初期）', sub: '75%軽減+反射', colorClass: 'dash' },
    skill3Desc: '重装甲フィールドを展開し、被ダメージを75%カットしつつ攻撃者に電撃反射を与える。',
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
        styleTag: '① ピーキー超巨砲 // 基本攻撃',
        name: 'チャージ・シージ巨砲',
        buttonCode: 'SIEGE',
        buttonSub: '溜め特大榴弾',
        unlockCoreCost: 10,
        description:
          'エネルギーを溜めて超特大榴弾を発射！専用ラインを強化するほど核融合メテオ砲へ進化し、3重の巨大爆炎リングとクラスター連続誘爆を起こす！'
      },
      {
        id: 'top_v2',
        slot: 'top',
        row: 0,
        variantNum: 2,
        styleTag: '② 安定高速弾幕 // 基本攻撃',
        name: 'バルカン・グレネード連砲',
        buttonCode: 'VULCAN',
        buttonSub: '高速連射炸裂砲',
        unlockCoreCost: 10,
        description:
          '圧倒的な連射速度で炸裂グレネードを掃射！強化するほど多銃身ガトリング化し、無数の曳光弾と爆炎で敵群を常時包み込む！'
      },
      {
        id: 'mid_v1',
        slot: 'mid',
        row: 1,
        variantNum: 1,
        styleTag: '① ピーキー超突撃杭 // スキル1',
        name: 'パイルバンカー・クラッシュ',
        buttonCode: 'BUNKER',
        buttonSub: '装甲消費+極大杭',
        unlockCoreCost: 10,
        cdOverride: 8.5,
        description:
          'シールド（またはHP）を炸薬に変えてボスすら2.2秒止める超絶パイル杭を撃ち抜く！強化するほど巨大な灼熱ドリル衝撃波とマグマ爆発が炸裂！'
      },
      {
        id: 'mid_v2',
        slot: 'mid',
        row: 1,
        variantNum: 2,
        styleTag: '② 鉄壁バリア制圧 // スキル1',
        name: 'フォートレス・キャノン',
        buttonCode: 'BASTION',
        buttonSub: '広範囲スタン+盾',
        unlockCoreCost: 10,
        cdOverride: 10.0,
        description:
          '広範囲スタン砲撃と同時に分厚いオーバーシールドを展開！強化するほどシールド量が増え、追撃の誘導ミサイルポッドも一斉発射される！'
      },
      {
        id: 'bot_v1',
        slot: 'bot',
        row: 2,
        variantNum: 1,
        styleTag: '① ジャストガード特化 // 防御技',
        name: 'リベンジ・カウンター装甲',
        buttonCode: 'REVENGE',
        buttonSub: '短時間90%減+極砲',
        unlockCoreCost: 10,
        cdOverride: 4.5,
        description:
          '短時間90%ダメージカットし、被弾した瞬間に全敵へ極太リベンジレーザーを撃ち返す！強化するほど反撃ビームが超極太化＆複数回照射される！'
      },
      {
        id: 'bot_v2',
        slot: 'bot',
        row: 2,
        variantNum: 2,
        styleTag: '② 長時間・再生要塞 // 防御技',
        name: 'イモータル・フォートレス',
        buttonCode: 'AEGIS',
        buttonSub: '長80%軽減+HP再生',
        unlockCoreCost: 10,
        cdOverride: 6.0,
        description:
          '5.5秒間80%ダメージカット＋毎秒HP自動回復！強化するほど黄金の多重イージス陣が展開し、ガード中は自身の全攻撃力も大幅ブーストされる！'
      }
    ],
    specialUpgrades: [
      ...makeBranchUpgrades(
        'top',
        0,
        1,
        '超重榴弾コア I',
        'シージ巨砲の直撃＆爆風ダメージとチャージ速度を段階強化。',
        '演出進化: 砲弾が巨大化し、着弾時にオレンジ＆ゴールドの二重爆炎リングが発生！',
        (lv) => `巨砲威力 +${lv * 22}% / 爆発半径 +${lv * 4}%`,
        'ノヴァ・クラスター巨砲 II',
        '着弾時に周囲へ複数のクラスター爆弾を撒き散らし連続大誘爆を起こす！',
        '演出極限: 画面を揺らす3重メガ爆炎＋周囲一帯へ連鎖クラスター爆発嵐！',
        (lv) => `巨砲最終威力 x${(1 + lv * 0.19).toFixed(2)} / クラスター誘爆強化`
      ),
      ...makeBranchUpgrades(
        'top',
        0,
        2,
        '多銃身ロータリー I',
        'バルカン連砲の単発威力と連射密度を段階強化。',
        '演出進化: 連射弾がライム＆ゴールドの高速曳光弾ストリームへ進化！',
        (lv) => `バルカン威力 +${lv * 18}% / Lv5で同時発射+1`,
        'ヘルファイア弾幕砲 II',
        '重機関砲から絶え間なく炸裂徹甲弾と誘導マイクロミサイルを同時掃射！',
        '演出極限: 多連装ガトリング弾幕＋確率で自動追尾ミサイルが混ざり戦場を制圧！',
        (lv) => `バルカン最終威力 x${(1 + lv * 0.16).toFixed(2)} / 誘導弾追撃発生`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        1,
        '灼熱炸薬シリンダー I',
        'パイルバンカーの超絶ダメージとスタン拘束力・CTを強化。',
        '演出進化: 撃ち抜き時に極太の紅蓮マグマ柱と多重衝撃波が走る！',
        (lv) => `BUNKER威力 +${lv * 26}% / CT -${lv * 2.5}%`,
        'ゴッドブレイカー巨杭 II',
        '全敵を貫く超巨大プラズマ杭を叩き込み、与ダメに応じてシールドも再生成！',
        '演出極限: 画面端まで貫く超極太灼熱ドリルビーム＋大地震シェイク＆シールド還元！',
        (lv) => `BUNKER最終威力 x${(1 + lv * 0.21).toFixed(2)} / 発動後シールド20%付与`
      ),
      ...makeBranchUpgrades(
        'mid',
        1,
        2,
        '要塞シールド炉 I',
        'フォートレス砲のダメージと獲得オーバーシールド量を段階強化。',
        '演出進化: 発射時にエメラルド色の重厚な防壁ドームと広範囲衝撃波が展開！',
        (lv) => `BASTION威力 +${lv * 20}% / シールド +${lv * 3}%HP`,
        'イージス・ミサイル斉射 II',
        '砲撃＆バリア展開と同時に、上空から全敵へ迎撃ミサイルを一斉投下！',
        '演出極限: 要塞バリア展開と同時に最大8発の誘導ミサイルが弧を描いて全敵を爆撃！',
        (lv) => `BASTION最終威力 x${(1 + lv * 0.17).toFixed(2)} / 斉射ミサイル ${3 + Math.floor(lv / 2)}発`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        1,
        'リベンジ増幅鏡 I',
        'リベンジ装甲のカウンターレーザー威力とCT回転率を強化。',
        '演出進化: 被弾反撃レーザーがより太く鮮烈なクリムゾン＆ゴールド光線へ進化！',
        (lv) => `反撃レーザー威力 +${lv * 26}% / CT -${lv * 2}%`,
        'ジャッジメント反射砲 II',
        'ガード中の被弾ごとに超極太の審判レーザーと全画面落雷で倍返しする！',
        '演出極限: 被弾の瞬間に超極太3層カウンターレーザー＋全敵へ黄金サンダー炸裂！',
        (lv) => `反撃最終威力 x${(1 + lv * 0.22).toFixed(2)} / 被弾時シールド小回復`
      ),
      ...makeBranchUpgrades(
        'bot',
        2,
        2,
        'ナノ再生要塞装甲 I',
        'イモータルガード中のHP再生量・持続時間・反射雷撃を強化。',
        '演出進化: 自機を包む黄金の要塞オーラが二重回転リングへ豪華に進化！',
        (lv) => `ガード中HP再生アップ / 持続 +${(lv * 0.2).toFixed(1)}s`,
        '不沈艦オーバーロード II',
        'ガード展開中は全攻撃力が大幅上昇し、過剰回復分がオーバーシールドへ蓄積！',
        '演出極限: 黄金＆エメラルドの覇王オーラを展開し、ガード中の全砲撃が強化発光！',
        (lv) => `ガード中攻撃力 +${25 + lv * 6}% / 過剰回復シールド転換`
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

export function isSpecialUpgradeAvailable(
  tree: CharacterTreeState,
  def: SpecialUpgradeNodeDef
): boolean {
  if (!tree.unlockedVariants.includes(def.parentVariantId)) return false;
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
): { p1: number; p2: number; total: number; vfxTier: number } {
  const p1 = tree.specialLevels[`${slot}_v${variantNum}_p1` as SpecialUpgradeNodeId] ?? 0;
  const p2 = tree.specialLevels[`${slot}_v${variantNum}_p2` as SpecialUpgradeNodeId] ?? 0;
  const total = p1 + p2;
  const vfxTier = total >= 35 ? 3 : total >= 16 ? 2 : total >= 4 ? 1 : 0;
  return { p1, p2, total, vfxTier };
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

export function getTotalSpecialLevel(tree: CharacterTreeState): number {
  return Object.values(tree.specialLevels).reduce((acc, v) => acc + (v || 0), 0);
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
    specialLevels: {
      top_v1_p1: 0,
      top_v1_p2: 0,
      top_v2_p1: 0,
      top_v2_p2: 0,
      mid_v1_p1: 0,
      mid_v1_p2: 0,
      mid_v2_p1: 0,
      mid_v2_p2: 0,
      bot_v1_p1: 0,
      bot_v1_p2: 0,
      bot_v2_p1: 0,
      bot_v2_p2: 0
    }
  };
}
