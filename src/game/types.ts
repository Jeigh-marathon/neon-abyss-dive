export type GameMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'run_tree'
  | 'levelup'
  | 'boss_reward'
  | 'cutscene'
  | 'route'
  | 'gameover'
  | 'upgrades'
  | 'global_upgrades'
  | 'equipment'
  | 'store';

export type RunTreeLine = 'atk' | 'def' | 'tac';

export type RunTreeNodeId =
  | 'rt_atk_base'
  | 'rt_atk_crit'
  | 'rt_atk_cdmg'
  | 'rt_atk_bolt'
  | 'rt_atk_flame'
  | 'rt_atk_zeus'
  | 'rt_atk_nova'
  | 'rt_atk_fusion'
  | 'rt_def_hp'
  | 'rt_def_cut'
  | 'rt_def_shd'
  | 'rt_def_regen'
  | 'rt_def_barrier'
  | 'rt_def_sanctuary'
  | 'rt_tac_spd'
  | 'rt_tac_skl'
  | 'rt_tac_eco'
  | 'rt_tac_frost'
  | 'rt_tac_gale'
  | 'rt_tac_zero'
  | 'rt_tac_tempest'
  | 'rt_tac_fusion';

export interface RunTreeReq {
  id: RunTreeNodeId;
  lv: number;
}

export interface RunTreeNodeDef {
  id: RunTreeNodeId;
  line: RunTreeLine;
  tier: 1 | 2 | 3 | 4 | 5;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  elementTag?: string;
  name: string;
  requires: RunTreeReq[];
  baseExpCost: number;
  linearCost: number;
  quadCost: number;
  perLvLabel: string;
  formatTotal: (lv: number, aptMult: number) => string;
  formatDelta: (lv: number, aptMult: number) => string;
}

export type TutorialDemoClip = 'auto' | 'emp' | 'overdrive' | 'evade' | 'tree' | 'random';

export interface CutsceneData {
  id: string;
  badge: string;
  title: string;
  bodyLines: string[];
  highlight?: string;
  accent: string;
  buttonLabel: string;
  speaker?: string;
  canSkipTutorial?: boolean;
  demoClip?: TutorialDemoClip;
}

export type CharacterId = 'striker' | 'phantom' | 'architect';

// Right-side Credit Tree: 3 lines (ATK/SKL/DEF) x (T1 Bronze, T2 Silver, T3 Gold + PS1 T4 Epic, PS2 T5 Legendary, PS3 T6 Platinum)
export type CreditNodeId =
  | 'atk_1'
  | 'atk_2'
  | 'atk_3'
  | 'atk_4'
  | 'atk_5'
  | 'atk_6'
  | 'skl_1'
  | 'skl_2'
  | 'skl_3'
  | 'skl_4'
  | 'skl_5'
  | 'skl_6'
  | 'def_1'
  | 'def_2'
  | 'def_3'
  | 'def_4'
  | 'def_5'
  | 'def_6';

export type CreditLineKey = 'atk' | 'skl' | 'def';
export type CreditNodeTier = 'bronze' | 'silver' | 'gold' | 'epic' | 'legendary' | 'platinum';
export type TreeRow = 0 | 1 | 2 | 3; // 0: top (Primary), 1: mid (Skill 1), 2: sup (Skill 2), 3: bot (Skill 3)
export type SlotKey = 'top' | 'mid' | 'sup' | 'bot';

export interface CreditNodeDef {
  id: CreditNodeId;
  line: CreditLineKey;
  row: TreeRow;
  col: 1 | 2 | 3 | 4 | 5 | 6;
  tier: CreditNodeTier;
  reqPrestige: number; // 0 for T1..T3, 1 for T4, 2 for T5, 3 for T6
  name: string;
  shortLabel: string;
  maxLevel: number;
  parentId?: CreditNodeId;
  reqParentLevel?: number;
  baseCost: number;
  costMult: number;
  description: string;
  stepBonusDesc: string;
  statText: (effectiveLv: number) => string;
}

// Left-side Special Tree (Non-merging independent branches!):
// Each of 3 slots has:
// - Default [0] (always unlocked, can always switch back!)
// - Branch 1 (Peaky/Action): Variant 1 unlock -> Powerup 1A (Lv 0..10) -> Powerup 1B (Lv 0..10)
// - Branch 2 (Stable/Strong): Variant 2 unlock -> Powerup 2A (Lv 0..10) -> Powerup 2B (Lv 0..10)
export type VariantNodeId =
  | 'top_v1'
  | 'top_v2'
  | 'mid_v1'
  | 'mid_v2'
  | 'sup_v1'
  | 'sup_v2'
  | 'bot_v1'
  | 'bot_v2';

export type SpecialUpgradeNodeId =
  | 'top_v1_p1'
  | 'top_v1_p2'
  | 'top_v2_p1'
  | 'top_v2_p2'
  | 'mid_v1_p1'
  | 'mid_v1_p2'
  | 'mid_v2_p1'
  | 'mid_v2_p2'
  | 'sup_v1_p1'
  | 'sup_v1_p2'
  | 'sup_v2_p1'
  | 'sup_v2_p2'
  | 'bot_v1_p1'
  | 'bot_v1_p2'
  | 'bot_v2_p1'
  | 'bot_v2_p2';

export interface VariantSkillDef {
  id: VariantNodeId;
  slot: SlotKey;
  row: TreeRow;
  variantNum: 1 | 2; // 1: Peaky/Action, 2: Stable/Strong
  styleTag: string;
  name: string;
  buttonCode: string;
  buttonSub: string;
  unlockCoreCost: number;
  maxLevel: number; // Direct leveling on the yellow node itself (1..20)
  baseUpgradeCost: number;
  upgradeCostGrowth: number;
  cdOverride?: number;
  description: string;
  levelStatText: (lv: number) => string;
}

export interface SpecialUpgradeNodeDef {
  id: SpecialUpgradeNodeId;
  slot: SlotKey;
  row: TreeRow;
  variantNum: 1 | 2;
  tier: 1 | 2; // 1: inner orange (Lv 0..25), 2: outer orange (Lv 0..25, exclusive CDR!)
  parentVariantId: VariantNodeId;
  reqVariantLevel: number;
  parentUpgradeId?: SpecialUpgradeNodeId;
  reqParentLevel?: number;
  name: string;
  shortLabel: string;
  maxLevel: number;
  baseCoreCost: number;
  coreCostGrowth: number;
  cdrPerLevel?: number; // Dedicated skill cooldown reduction per level!
  description: string;
  vfxNote: string;
  statText: (lv: number) => string;
}

export interface CharacterTreeState {
  prestigeByLine: Record<CreditLineKey, number>; // 0..3 per line (atk / skl / def), unlocked with ★ or ❖!
  creditNodes: Record<CreditNodeId, number>;
  defaultLevels: Record<SlotKey, number>; // 0..30 leveling on Default [初期] nodes!
  unlockedVariants: VariantNodeId[];
  variantLevels: Record<VariantNodeId, number>; // 1..20 leveling on Yellow ①/② nodes!
  equippedVariants: Record<SlotKey, 0 | 1 | 2>; // 0: Default, 1: Variant 1, 2: Variant 2
  specialLevels: Record<SpecialUpgradeNodeId, number>; // 0..25 on Orange nodes
}

export interface CharacterSkillInfo {
  code: string;
  name: string;
  sub: string;
  colorClass: string;
}

export type CombatStyle = 'ranged' | 'melee' | 'tank';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  roleLabel: string;
  combatStyle: CombatStyle;
  unlockCost: number;
  accent: string;
  description: string;
  primaryName: string;
  primaryDesc: string;
  skill1: CharacterSkillInfo;
  skill1Desc: string;
  skill2: CharacterSkillInfo;
  skill2Desc: string;
  skill3: CharacterSkillInfo;
  skill3Desc: string;
  baseHp: number;
  baseAtk: number;
  baseFireInterval: number;
  shieldCapRatio?: number; // Default 1.0 (100% of maxHp); future passive/characters can raise this!
  skill1Cd: number;
  skill2Cd: number;
  skill3Cd: number;
  variants: VariantSkillDef[];
  specialUpgrades: SpecialUpgradeNodeDef[];
}

export type UpgradeId =
  | 'hull'
  | 'output'
  | 'clock'
  | 'firewall'
  | 'mining'
  | 'phase';

export type GearSlot = 'head' | 'body' | 'arms' | 'legs' | 'accessory' | 'special';

export type GearRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'cursed';

export type GearStatKey =
  | 'atkPct'
  | 'hpPct'
  | 'spdPct'
  | 'critPct'
  | 'defPct'
  | 'sklPct'
  | 'bitPct';

export type CursedEffectId =
  | 'void_crown'
  | 'blood_pact'
  | 'overload_hex'
  | 'abyss_greed';

export type AccessoryTraitId =
  | 'acc_chain'
  | 'acc_vamp'
  | 'acc_shield_start'
  | 'acc_boss_slayer'
  | 'acc_crit_dmg'
  | 'acc_missile'
  | 'acc_core_luck'
  | 'acc_thorns';

export interface AccessoryTraitInstance {
  id: AccessoryTraitId;
  value: number; // Rolled percentage value
}

export type EventDropMode = 'none' | 'special_event' | 'cursed_event';

export interface CursedRollValues {
  bonusPct: number; // Rolled positive special effect %
  demeritMainPct: number; // Rolled primary demerit %
  demeritSubPct: number; // Rolled secondary demerit %
}

export interface GearItem {
  uid: string;
  slot: GearSlot;
  rarity: GearRarity;
  name: string;
  stats: Partial<Record<GearStatKey, number>>; // Percentage points e.g. 1.2 => +1.2%
  rollQuality?: number; // 0..100 overall roll percentile for hack-and-slash appraisal!
  accessoryTrait?: AccessoryTraitInstance;
  cursedEffectId?: CursedEffectId;
  cursedValues?: CursedRollValues;
}

export interface GearPreset {
  name: string;
  gear: Record<GearSlot, string | null>;
}

export type VfxIntensity = 'full' | 'half' | 'low';
export type GameSpeed = 1 | 1.5 | 2 | 3;
export type ChestRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface UnlockedFeatures {
  seen1000mCutscene: boolean; // First 1,000m boss defeat transmission ("deeper bosses await...")
  seenTutorial: boolean; // Completed or skipped 0-1,000m ARIA tactical tutorial
  seenMetaTutorial: boolean; // Completed or skipped post-first-run meta-upgrade tutorial
  gearSystem: boolean; // Unlocked by obtaining "CIPHER BREAKER" artifact from 2,000m boss!
  speedX15: boolean; // Unlocked free at 1,000m depth!
  speedX20: boolean; // Unlocked free at 3,000m depth or via ★ Special!
  speedX30: boolean; // Unlocked via ❖ Platinum (premium time-saver)!
}

export interface DepthMilestoneDef {
  id: string;
  scope: 'account' | CharacterId;
  reqDepth: number;
  label: string;
  rewardBits: number;
  rewardCores: number;
  featureNote?: string;
}

export interface SaveData {
  bits: number; // ◆ CREDIT: normal gameplay currency (high volume)
  cores: number; // ★ SPECIAL: long-term F2P grind currency (very high costs)
  platinum: number; // ❖ PLATINUM: paid real-money currency (Prestige unlock & shortcuts)
  bestDepth: number; // Account-wide overall best depth
  bestDepthByChar: Record<CharacterId, number>; // Per-character best depth records!
  claimedDepthMilestones: string[]; // Claimed milestone IDs from DEPTH_MILESTONES
  totalRuns: number;
  totalKills: number;
  soundEnabled: boolean;
  vfxIntensity: VfxIntensity;
  unlockedFeatures: UnlockedFeatures;
  chests: Record<ChestRarity, number>;
  lastAdChestDate: string | null; // 'YYYY-MM-DD' for 1/day free ad gacha!
  dailySpecialChestBuys: {
    date: string;
    counts: Record<ChestRarity, number>;
  };
  selectedChar: CharacterId;
  unlockedChars: CharacterId[];
  charTrees: Record<CharacterId, CharacterTreeState>;
  upgrades: Record<UpgradeId, number>;
  gearInventory: GearItem[];
  equippedGearByChar: Record<CharacterId, Record<GearSlot, string | null>>;
  gearPresets: GearPreset[];
  maxGearPresets: number;
  activeEventMode: EventDropMode;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  code: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  linearCost: number;
  curveCost: number;
  effectText: (level: number) => string;
}

export type ProtocolRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'exclusive' | 'boss';

export type ProtocolId =
  // Common
  | 'multishot'
  | 'pierce'
  | 'overclock'
  | 'crit'
  | 'repair'
  | 'energy_drink'
  | 'topaz_barrier'
  // Uncommon
  | 'chain'
  | 'drone'
  | 'vampiric'
  | 'emp_boost'
  | 'atg_missile'
  | 'wisp_blast'
  // Rare
  | 'behemoth'
  | 'tesla_coil'
  | 'alien_core'
  | 'dios_backup'
  // Epic (Ultra-Rare Elemental Jackpots!)
  | 'epic_plasma_storm'
  | 'epic_solar_nova'
  | 'epic_cryo_singularity'
  | 'epic_void_collapse'
  // Character Exclusives
  | 'ex_striker_emp'
  | 'ex_striker_drive'
  | 'ex_phantom_slash'
  | 'ex_phantom_parry'
  | 'ex_titan_slam'
  | 'ex_titan_guard'
  // Boss Relics
  | 'boss_guardian_heart'
  | 'boss_shatter_spine'
  | 'boss_overload_core'
  | 'boss_abyss_miner';

export interface ProtocolDef {
  id: ProtocolId;
  rarity: ProtocolRarity;
  characterId?: CharacterId;
  tag: string;
  name: string;
  shortName: string;
  description: string;
  maxStacks: number;
}

export interface BiomeDef {
  id: string;
  name: string;
  minDepth: number;
  bgTop: string;
  bgBottom: string;
  gridColor: string;
  buildingFar: string;
  buildingNear: string;
  accent: string;
  floorColor: string;
}

export type EnemyKind = 'drone' | 'rusher' | 'turret' | 'shielder' | 'boss';

export type EnemyAttackState = 'idle' | 'telegraph' | 'executing' | 'recover';
export type EnemyAttackType =
  | 'normal_shot'
  | 'snipe_laser'
  | 'dash_strike'
  | 'mortar_bomb'
  | 'burst_fan'
  | 'shield_pulse'
  | 'boss_beam'
  | 'boss_charge'
  | 'boss_barrage';

export type ElementType = 'none' | 'fire' | 'ice' | 'wind' | 'lightning';

export type RouteId =
  | 'standard'
  | 'elite_surge'
  | 'high_threat'
  | 'swarm_wave'
  | 'armored_sector';

export interface RouteChoiceDef {
  id: RouteId;
  tag: string;
  name: string;
  description: string;
  accent: string;
  dominantElement: ElementType;
  hpMult: number;
  dmgMult: number;
  bitMult: number;
  expMult: number;
  eliteBonus: number;
  extraWaveCount: number;
  breakMult: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  homeX: number;
  baseY: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  expValue: number;
  bitValue: number;
  fireCooldown: number;
  phase: number;
  hitFlash: number;
  slowTimer: number;
  stunTimer: number;
  weakenTimer: number;
  burnTimer?: number;
  burnDps?: number;
  freezeTimer?: number;
  enrageTimer: number;
  attackState: EnemyAttackState;
  attackType: EnemyAttackType;
  stateTimer: number;
  stateMaxTimer: number;
  targetX: number;
  targetY: number;
  patternIndex: number;
  isElite: boolean;
  isBoss: boolean;
  isMajorBoss?: boolean;
  bossName?: string;
  maxBreak?: number;
  breakGauge?: number;
  breakTimer?: number;
  heavyAttack?: boolean;
  element?: ElementType;
}

export interface MortarBomb {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  radius: number;
  damage: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  pierceLeft: number;
  chainCount: number;
  isCrit?: boolean;
  homing?: boolean;
  splashRadius?: number;
  isSlash?: boolean;
  heavy?: boolean;
  vfxTier?: number; // 0..3 flashy visual tier!
  life?: number;
  hitIds?: Set<number>;
}

export interface GravityWell {
  x: number;
  y: number;
  life: number;
  tickTimer: number;
  damage: number;
  vfxTier: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface RunStats {
  characterId: CharacterId;
  depth: number;
  kills: number;
  bossKills: number;
  bitsEarned: number;
  retreatBonusBits?: number;
  coresEarned: number;
  isNewBest: boolean;
  isNewCharBest?: boolean;
  level: number;
  retreated?: boolean;
}

export interface LiveCombatStats {
  attackDamage: number;
  fireInterval: number;
  critChance: number;
  critMult: number;
  skillPowerMult: number;
  damageReduction: number;
  miningMult: number;
  kills: number;
  bossKills: number;
}

export interface HudSnapshot {
  mode: GameMode;
  characterId: CharacterId;
  hp: number;
  maxHp: number;
  shield: number;
  poise: number;
  maxPoise: number;
  staggerTimer: number;
  exp: number;
  expToNext: number;
  level: number;
  depth: number;
  nextBossDepth: number;
  biomeName: string;
  biomeAccent: string;
  inEncounter: boolean;
  waveEnemiesLeft: number;
  primaryChargeRatio: number;
  runBits: number;
  runCores: number;
  runGearDrops: number;
  totalBits: number;
  totalCores: number;
  skill1Cd: number;
  skill1MaxCd: number;
  skill2Cd: number;
  skill2MaxCd: number;
  skill3Cd: number;
  skill3MaxCd: number;
  skill3Charges?: number;
  skill3MaxCharges?: number;
  skill2Active: number;
  skill3Active: number;
  overclockBuff: number;
  holdMode: boolean;
  gameSpeed: GameSpeed;
  threatLevel: number;
  pendingLevelUps: number;
  pendingBossRewards: number;
  randomExp: number;
  randomExpToNext: number;
  runTreeLevels: Partial<Record<RunTreeNodeId, number>>;
  runTreeTotalLv: number;
  nextRandomSkillAtLv: number;
  routeTransitionTimer: number;
  routeSelectTimer: number;
  selectedRouteDraft: RouteId;
  tutorialHighlight:
    | 'none'
    | 'skill1'
    | 'skill2'
    | 'skill3'
    | 'tree'
    | 'tree_atk_buy'
    | 'random'
    | 'meta_nav_upgrade'
    | 'meta_buy_upgrade';
  activeRouteName: string;
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
    breakGauge?: number;
    maxBreak?: number;
    broken?: boolean;
  } | null;
  protocolStacks: Partial<Record<ProtocolId, number>>;
  pendingChoices: ProtocolDef[];
  pendingRouteAfterProtocol?: boolean;
  pendingRoutes: RouteChoiceDef[];
  activeCutscene?: CutsceneData | null;
  lastRun: RunStats | null;
  liveStats?: LiveCombatStats;
}
