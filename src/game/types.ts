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
export type TreeRow = 0 | 1 | 2; // 0: top, 1: mid, 2: bot

export interface CreditNodeDef {
  id: CreditNodeId;
  row: TreeRow;
  col: 1 | 2 | 3; // 1: red, 2: blue, 3: cyan
  tier: CreditNodeTier;
  name: string;
  shortLabel: string;
  maxLevel: number;
  parentId?: CreditNodeId;
  reqParentLevel?: number;
  baseCost: number;
  costMult: number;
  description: string;
  stepBonusDesc: string; // Milestone bonus unlocked upon reaching Lv.1 / Lv.Max of this tier
  statText: (lv: number) => string;
}

// Left-side Special Item Tree: 3 lines (top/mid/bot) x 2 tiers (yellow -> orange) = 6 nodes per char
export type SpecialNodeId =
  | 'sp_top_1'
  | 'sp_top_2'
  | 'sp_mid_1'
  | 'sp_mid_2'
  | 'sp_bot_1'
  | 'sp_bot_2';

export type SpecialNodeTier = 'yellow' | 'orange';

export interface SpecialNodeDef {
  id: SpecialNodeId;
  row: TreeRow;
  col: 1 | 2; // 1: inner yellow, 2: outer orange
  tier: SpecialNodeTier;
  name: string;
  shortLabel: string;
  coreCost: number;
  parentId?: SpecialNodeId;
  description: string;
  isToggleableBuild?: boolean;
}

export interface CharacterTreeState {
  creditNodes: Record<CreditNodeId, number>;
  unlockedSpecials: SpecialNodeId[];
  activeSpecials: SpecialNodeId[];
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
  skill1: CharacterSkillInfo;
  skill2: CharacterSkillInfo;
  skill3: CharacterSkillInfo; // Evade (Striker) / Parry (Phantom) / Guard (Titan)
  baseHp: number;
  baseAtk: number;
  baseFireInterval: number;
  skill1Cd: number;
  skill2Cd: number;
  skill3Cd: number;
  specialNodes: SpecialNodeDef[];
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
  isBeam?: boolean;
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
