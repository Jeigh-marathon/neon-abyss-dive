export type GameMode =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'boss_reward'
  | 'route'
  | 'gameover'
  | 'upgrades';

export type CharacterId = 'striker' | 'phantom' | 'architect';

// Right-side Credit Tree: 3 lines (top/mid/bot) x 3 tiers (red -> blue -> cyan) = 9 nodes
export type CreditNodeId =
  | 'atk_1'
  | 'atk_2'
  | 'atk_3'
  | 'skl_1'
  | 'skl_2'
  | 'skl_3'
  | 'def_1'
  | 'def_2'
  | 'def_3';

export type CreditNodeTier = 'red' | 'blue' | 'cyan';
export type TreeRow = 0 | 1 | 2; // 0: top (Primary), 1: mid (Main Skill), 2: bot (Defense/Mobility Skill)
export type SlotKey = 'top' | 'mid' | 'bot';

export interface CreditNodeDef {
  id: CreditNodeId;
  row: TreeRow;
  col: 1 | 2 | 3;
  tier: CreditNodeTier;
  name: string;
  shortLabel: string;
  maxLevel: number;
  parentId?: CreditNodeId;
  reqParentLevel?: number;
  baseCost: number;
  costMult: number;
  description: string;
  stepBonusDesc: string;
  statText: (lv: number) => string;
}

// Left-side Special Tree (Matching 2nd diagram):
// Each of 3 rows splits into Variant 1 (Peaky/Action) and Variant 2 (Stable/Strong),
// then merges into Power-up Tier 1 -> Power-up Tier 2 (Orange nodes).
export type VariantNodeId =
  | 'top_v1'
  | 'top_v2'
  | 'mid_v1'
  | 'mid_v2'
  | 'bot_v1'
  | 'bot_v2';

export type PowerupNodeId =
  | 'top_p1'
  | 'top_p2'
  | 'mid_p1'
  | 'mid_p2'
  | 'bot_p1'
  | 'bot_p2';

export interface VariantSkillDef {
  id: VariantNodeId;
  slot: SlotKey;
  row: TreeRow;
  variantNum: 1 | 2; // 1: Peaky/Action, 2: Stable/Strong
  styleTag: string;
  name: string;
  buttonCode: string; // Shown on HUD button when equipped (for mid/bot slots)
  buttonSub: string;
  coreCost: number;
  cdOverride?: number;
  description: string;
}

export interface PowerupNodeDef {
  id: PowerupNodeId;
  slot: SlotKey;
  row: TreeRow;
  tier: 1 | 2; // 1: inner orange, 2: outer orange
  name: string;
  shortLabel: string;
  coreCost: number;
  parentId?: PowerupNodeId;
  description: string;
}

export interface CharacterTreeState {
  creditNodes: Record<CreditNodeId, number>;
  unlockedVariants: VariantNodeId[];
  equippedVariants: Record<SlotKey, 0 | 1 | 2>; // 0: Default, 1: Variant 1 (Peaky), 2: Variant 2 (Stable)
  unlockedPowerups: PowerupNodeId[];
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
  skill1: CharacterSkillInfo; // Main offensive skill (Mid row swappable)
  skill2: CharacterSkillInfo; // Secondary tactical skill
  skill3: CharacterSkillInfo; // Evade / Parry / Guard (Bot row swappable)
  baseHp: number;
  baseAtk: number;
  baseFireInterval: number;
  skill1Cd: number;
  skill2Cd: number;
  skill3Cd: number;
  variants: VariantSkillDef[];
  powerups: PowerupNodeDef[];
}

export type UpgradeId =
  | 'hull'
  | 'output'
  | 'clock'
  | 'firewall'
  | 'mining'
  | 'phase';

export interface SaveData {
  bits: number;
  cores: number;
  bestDepth: number;
  totalRuns: number;
  totalKills: number;
  soundEnabled: boolean;
  selectedChar: CharacterId;
  unlockedChars: CharacterId[];
  charTrees: Record<CharacterId, CharacterTreeState>;
  upgrades: Record<UpgradeId, number>;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  code: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
  effectText: (level: number) => string;
}

export type ProtocolRarity = 'common' | 'uncommon' | 'rare' | 'exclusive' | 'boss';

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

export type RouteId = 'safe' | 'elite' | 'overclock';

export interface RouteChoiceDef {
  id: RouteId;
  tag: string;
  name: string;
  description: string;
  accent: string;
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
  bossName?: string;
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
  life?: number;
  hitIds?: Set<number>;
}

export interface GravityWell {
  x: number;
  y: number;
  life: number;
  tickTimer: number;
  damage: number;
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
  coresEarned: number;
  isNewBest: boolean;
  level: number;
}

export interface HudSnapshot {
  mode: GameMode;
  characterId: CharacterId;
  hp: number;
  maxHp: number;
  shield: number;
  exp: number;
  expToNext: number;
  level: number;
  depth: number;
  nextBossDepth: number;
  biomeName: string;
  biomeAccent: string;
  inEncounter: boolean;
  waveEnemiesLeft: number;
  primaryChargeRatio: number; // 0..1 visual charge bar when using charge weapon/slash/cannon!
  runBits: number;
  runCores: number;
  totalBits: number;
  totalCores: number;
  skill1Cd: number;
  skill1MaxCd: number;
  skill2Cd: number;
  skill2MaxCd: number;
  skill3Cd: number;
  skill3MaxCd: number;
  skill2Active: number;
  skill3Active: number;
  overclockBuff: number;
  holdMode: boolean;
  threatLevel: number;
  pendingLevelUps: number;
  activeRouteName: string;
  activeBoss: { name: string; hp: number; maxHp: number } | null;
  protocolStacks: Partial<Record<ProtocolId, number>>;
  pendingChoices: ProtocolDef[];
  pendingRoutes: RouteChoiceDef[];
  lastRun: RunStats | null;
}
