export type GameMode =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'boss_reward'
  | 'route'
  | 'gameover'
  | 'upgrades';

export type CharacterId = 'striker' | 'phantom' | 'architect';

export type TreeBranchId = 'weapon' | 'tactical' | 'agility' | 'chassis';

export type EvolutionId =
  | 'striker_singularity'
  | 'striker_twinlaser'
  | 'striker_berserk'
  | 'phantom_reset'
  | 'phantom_crimson'
  | 'phantom_assassin'
  | 'architect_vulcan'
  | 'architect_reflector'
  | 'architect_fortress';

export interface CharacterTreeState {
  branches: Record<TreeBranchId, number>; // 0..500
  unlockedEvolutions: EvolutionId[];
  activeEvolutions: EvolutionId[];
}

export interface MilestoneDef {
  level: number;
  title: string;
  description: string;
}

export interface TreeBranchDef {
  id: TreeBranchId;
  code: string;
  name: string;
  description: string;
  maxLevel: number;
  statSummary: (lv: number) => string;
  milestones: MilestoneDef[];
}

export interface EvolutionDef {
  id: EvolutionId;
  characterId: CharacterId;
  name: string;
  tag: string;
  coreCost: number;
  reqBranch: TreeBranchId;
  reqLevel: number;
  description: string;
  isBuildToggle?: boolean;
}

export interface CharacterSkillInfo {
  code: string;
  sub: string;
  colorClass: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  unlockCost: number;
  accent: string;
  description: string;
  primaryName: string;
  skillA: CharacterSkillInfo;
  skillB: CharacterSkillInfo;
  baseHp: number;
  baseAtk: number;
  baseFireInterval: number;
  baseDashCd: number;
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
  | 'ex_phantom_storm'
  | 'ex_architect_turret'
  | 'ex_architect_aegis'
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
  isElite: boolean;
  isBoss: boolean;
  bossName?: string;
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

export interface AllyTurret {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  fireTimer: number;
  twin?: boolean;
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
  runBits: number;
  runCores: number;
  totalBits: number;
  totalCores: number;
  dashCd: number;
  dashMaxCd: number;
  skillACd: number;
  skillAMaxCd: number;
  skillBCd: number;
  skillBMaxCd: number;
  skillBActive: number;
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
