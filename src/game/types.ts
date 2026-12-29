export type GameMode = 'title' | 'playing' | 'levelup' | 'route' | 'gameover' | 'upgrades';

export type UpgradeId =
  | 'hull'
  | 'output'
  | 'clock'
  | 'firewall'
  | 'mining'
  | 'phase';

export interface SaveData {
  bits: number;
  bestDepth: number;
  totalRuns: number;
  totalKills: number;
  soundEnabled: boolean;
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

export type ProtocolId =
  | 'multishot'
  | 'pierce'
  | 'chain'
  | 'drone'
  | 'overclock'
  | 'repair'
  | 'crit'
  | 'vampiric'
  | 'emp_boost';

export interface ProtocolDef {
  id: ProtocolId;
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
  hitIds?: Set<number>;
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
  depth: number;
  kills: number;
  bossKills: number;
  bitsEarned: number;
  isNewBest: boolean;
  level: number;
}

export interface HudSnapshot {
  mode: GameMode;
  hp: number;
  maxHp: number;
  exp: number;
  expToNext: number;
  level: number;
  depth: number;
  nextBossDepth: number;
  biomeName: string;
  biomeAccent: string;
  runBits: number;
  totalBits: number;
  dashCd: number;
  dashMaxCd: number;
  empCd: number;
  empMaxCd: number;
  overdriveCd: number;
  overdriveMaxCd: number;
  overdriveActive: number;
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
