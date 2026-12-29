import { audio } from './audio';
import {
  calcCreditNodeBulk,
  getCharacterDef,
  getCreditNodeDef,
  hasActiveSpecial,
  isCreditNodeUnlocked,
  isSpecialNodeUnlocked
} from './characters';
import {
  BIOMES,
  ROUTE_CHOICES,
  getBiomeForDepth,
  getUpgradeCost,
  getUpgradeDef,
  rollBossRelicChoices,
  rollProtocolChoices
} from './constants';
import { drawSprite, getCharacterSprites } from './sprites';
import { loadSaveData, persistSaveData, resetSaveData } from './storage';
import type {
  CharacterId,
  CharacterTreeState,
  CreditNodeId,
  Enemy,
  EnemyAttackType,
  EnemyKind,
  FloatingText,
  GameMode,
  GravityWell,
  HudSnapshot,
  MortarBomb,
  Particle,
  Projectile,
  ProtocolDef,
  ProtocolId,
  RouteId,
  RunStats,
  SaveData,
  SpecialNodeId,
  UpgradeId
} from './types';

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
}

interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  life: number;
}

interface Afterimage {
  x: number;
  y: number;
  life: number;
}

interface Building {
  x: number;
  w: number;
  h: number;
  seed: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 450;
  private groundY = 340;

  private save: SaveData;
  private mode: GameMode = 'title';
  private onHudUpdate: (snapshot: HudSnapshot, save: SaveData) => void;

  private rafId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private elapsed = 0;

  // Player state
  private activeChar: CharacterId = 'striker';
  private homePlayerX = 110;
  private playerX = 110;
  private playerY = 310;
  private hp = 100;
  private maxHp = 100;
  private shield = 0;
  private exp = 0;
  private expToNext = 30;
  private level = 1;
  private depth = 0;
  private nextWaveDepth = 25;
  private nextBossDepth = 1000;
  private bossCount = 0;
  private holdMode = false;
  private threatLevel = 0;
  private pendingLevelUps = 0;
  private activeRoute: RouteId | null = null;
  private immortalCoreUsed = false;

  // Run counters
  private runKills = 0;
  private runBossKills = 0;
  private runBits = 0;
  private runCores = 0;
  private lastRun: RunStats | null = null;

  // Cooldowns & active skill timers
  private fireTimer = 0;
  private droneFireTimer = 0;
  private teslaTimer = 0;
  private berserkMissileTimer = 0;
  private bladeStormTickTimer = 0;
  private repairHoTTimer = 0;
  private regenAccum = 0;

  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;

  private skill2Active = 0; // Drive / Storm / Repair HoT
  private evadeTimer = 0; // Striker Skill 3
  private parryTimer = 0; // Phantom Skill 3
  private parryCritBuff = 0;
  private guardTimer = 0; // Titan Skill 3

  private overclockBuff = 0;
  private hitInvuln = 0;
  private screenShake = 0;
  private slowMoTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;

  // Entities
  private enemySeq = 1;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private mortarBombs: MortarBomb[] = [];
  private beamEffects: BeamEffect[] = [];
  private gravityWells: GravityWell[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private arcs: LightningArc[] = [];
  private shockwaves: Shockwave[] = [];
  private afterimages: Afterimage[] = [];
  private holdWaveCooldown = 0;

  // Run protocols
  private protocolStacks: Partial<Record<ProtocolId, number>> = {};
  private pendingChoices: ProtocolDef[] = [];

  // Parallax background
  private scrollFar = 0;
  private scrollNear = 0;
  private scrollFloor = 0;
  private farBuildings: Building[] = [];
  private nearBuildings: Building[] = [];
  private lastBiomeId = BIOMES[0].id;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot, save: SaveData) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not available');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.save = loadSaveData();
    this.activeChar = this.save.selectedChar;
    audio.setEnabled(this.save.soundEnabled);

    this.initBuildings();
    this.resize();
    this.emitHud();
  }

  private initBuildings(): void {
    this.farBuildings = [];
    this.nearBuildings = [];
    let x = 0;
    for (let i = 0; i < 24; i++) {
      const w = 44 + ((i * 37) % 58);
      const h = 70 + ((i * 53) % 130);
      this.farBuildings.push({ x, w, h, seed: i * 17 + 3 });
      x += w + 8;
    }
    x = 0;
    for (let i = 0; i < 20; i++) {
      const w = 52 + ((i * 41) % 66);
      const h = 45 + ((i * 61) % 95);
      this.nearBuildings.push({ x, w, h, seed: i * 29 + 7 });
      x += w + 18;
    }
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(320, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.groundY = Math.floor(this.height * 0.74);
    this.homePlayerX = Math.max(58, Math.min(145, Math.floor(this.width * 0.17)));
    if (this.mode !== 'playing') {
      this.playerX = this.homePlayerX;
    }
    this.playerY = this.groundY - 22;
  }

  public startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  public getSave(): SaveData {
    return this.save;
  }

  public getMode(): GameMode {
    return this.mode;
  }

  private getTree(charId: CharacterId = this.activeChar): CharacterTreeState {
    return this.save.charTrees[charId];
  }

  private getNodeLv(id: CreditNodeId, charId: CharacterId = this.activeChar): number {
    return this.getTree(charId).creditNodes[id] ?? 0;
  }

  private hasSp(id: SpecialNodeId, charId: CharacterId = this.activeChar): boolean {
    return hasActiveSpecial(this.getTree(charId), id);
  }

  public toggleSound(): void {
    this.save.soundEnabled = !this.save.soundEnabled;
    audio.setEnabled(this.save.soundEnabled);
    persistSaveData(this.save);
    this.emitHud();
  }

  public openTitle(): void {
    this.mode = 'title';
    this.emitHud();
  }

  public openUpgrades(): void {
    this.mode = 'upgrades';
    this.emitHud();
  }

  // Test helper for quick balancing & tree inspection
  public grantTestResources(): void {
    this.save.bits += 5000;
    this.save.cores += 5;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
  }

  // === Character & Left/Right Visual Tree Operations ===
  public selectCharacter(id: CharacterId): boolean {
    if (!this.save.unlockedChars.includes(id)) return false;
    this.save.selectedChar = id;
    this.activeChar = id;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public unlockCharacter(id: CharacterId): boolean {
    if (this.save.unlockedChars.includes(id)) return true;
    const def = getCharacterDef(id);
    if (this.save.bits < def.unlockCost) return false;

    this.save.bits -= def.unlockCost;
    this.save.unlockedChars.push(id);
    this.save.selectedChar = id;
    this.activeChar = id;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public upgradeCreditNode(
    charId: CharacterId,
    nodeId: CreditNodeId,
    requestedLevels: number
  ): boolean {
    const tree = this.save.charTrees[charId];
    const def = getCreditNodeDef(nodeId);
    if (!isCreditNodeUnlocked(tree, def)) return false;

    const currentLv = tree.creditNodes[nodeId] ?? 0;
    const { levelsToBuy, totalCost } = calcCreditNodeBulk(
      def,
      currentLv,
      this.save.bits,
      requestedLevels
    );
    if (levelsToBuy <= 0 || this.save.bits < totalCost) return false;

    this.save.bits -= totalCost;
    tree.creditNodes[nodeId] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public unlockSpecialNode(charId: CharacterId, nodeId: SpecialNodeId): boolean {
    const charDef = getCharacterDef(charId);
    const nodeDef = charDef.specialNodes.find((n) => n.id === nodeId);
    if (!nodeDef) return false;

    const tree = this.save.charTrees[charId];
    if (tree.unlockedSpecials.includes(nodeId)) return false;
    if (!isSpecialNodeUnlocked(tree, nodeDef)) return false;
    if (this.save.cores < nodeDef.coreCost) return false;

    this.save.cores -= nodeDef.coreCost;
    tree.unlockedSpecials.push(nodeId);
    if (!tree.activeSpecials.includes(nodeId)) {
      tree.activeSpecials.push(nodeId);
    }
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public toggleSpecialNode(charId: CharacterId, nodeId: SpecialNodeId): boolean {
    const tree = this.save.charTrees[charId];
    if (!tree.unlockedSpecials.includes(nodeId)) return false;
    const idx = tree.activeSpecials.indexOf(nodeId);
    if (idx >= 0) {
      tree.activeSpecials.splice(idx, 1);
    } else {
      tree.activeSpecials.push(nodeId);
    }
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const def = getUpgradeDef(id);
    const lv = this.save.upgrades[id];
    if (lv >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, lv);
    if (this.save.bits < cost) return false;

    this.save.bits -= cost;
    this.save.upgrades[id] = lv + 1;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public resetAllProgress(): void {
    this.save = resetSaveData();
    this.activeChar = this.save.selectedChar;
    audio.setEnabled(this.save.soundEnabled);
    this.mode = 'title';
    this.emitHud();
  }

  // === Gameplay Lifecycle ===
  public startRun(): void {
    this.activeChar = this.save.selectedChar;
    this.mode = 'playing';
    this.playerX = this.homePlayerX;
    this.depth = 0;
    this.nextWaveDepth = 22;
    this.nextBossDepth = 1000;
    this.bossCount = 0;
    this.holdMode = false;
    this.threatLevel = 0;
    this.pendingLevelUps = 0;
    this.activeRoute = null;
    this.immortalCoreUsed = false;

    this.runKills = 0;
    this.runBossKills = 0;
    this.runBits = 0;
    this.runCores = 0;
    this.lastRun = null;

    this.protocolStacks = {};
    this.pendingChoices = [];

    this.maxHp = this.calcMaxHp();
    this.hp = this.maxHp;
    this.shield = 0;
    this.exp = 0;
    this.expToNext = 28;
    this.level = 1;

    this.fireTimer = 0.2;
    this.droneFireTimer = 0;
    this.teslaTimer = 0.5;
    this.berserkMissileTimer = 0.35;
    this.bladeStormTickTimer = 0.15;
    this.repairHoTTimer = 0;
    this.regenAccum = 0;
    this.holdWaveCooldown = 0.5;

    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.skill2Active = 0;
    this.evadeTimer = 0;
    this.parryTimer = 0;
    this.parryCritBuff = 0;
    this.guardTimer = 0;

    this.overclockBuff = 0;
    this.hitInvuln = 0;
    this.screenShake = 0;
    this.slowMoTimer = 0;

    this.enemies = [];
    this.projectiles = [];
    this.mortarBombs = [];
    this.beamEffects = [];
    this.gravityWells = [];
    this.particles = [];
    this.floatingTexts = [];
    this.arcs = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.lastBiomeId = BIOMES[0].id;

    const charDef = getCharacterDef(this.activeChar);
    this.showBanner(`${charDef.name} DIVE // LAYER 01`);
    this.emitHud();
  }

  // === 3 Character-Specific Skills ===

  // Skill 1: EMP (Striker) / VOID SLASH (Phantom) / SHOCK SLAM (Titan)
  public triggerSkill1(): void {
    if (this.mode !== 'playing' || this.skill1Cd > 0) return;

    this.skill1Cd = this.getSkill1MaxCd();
    this.applySkillCastBonuses();
    const skillMult = this.calcSkillPowerMultiplier();

    if (this.activeChar === 'striker') {
      audio.emp();
      this.screenShake = 10;

      for (const p of this.projectiles) {
        if (!p.fromPlayer) this.spawnBurst(p.x, p.y, '#ff2a85', 4);
      }
      this.projectiles = this.projectiles.filter((p) => p.fromPlayer);

      const exStacks = this.getStack('ex_striker_emp');
      const empDamage = Math.round(
        this.calcAttackDamage() * 3.1 * skillMult * (1 + exStacks * 0.8)
      );

      for (const enemy of [...this.enemies]) {
        if (exStacks > 0) {
          this.interruptAndStunEnemy(enemy, 1.5);
        }
        this.damageEnemy(enemy, empDamage, true, '#ff2a85');
      }

      if (this.hasSp('sp_top_2')) {
        this.gravityWells.push({
          x: Math.min(this.width * 0.68, this.homePlayerX + 230),
          y: this.groundY - 52,
          life: 3.2,
          tickTimer: 0.1,
          damage: Math.max(6, Math.round(empDamage * 0.34))
        });
        this.addFloatingText(this.playerX, this.playerY - 42, 'SINGULARITY EMP!', '#ff2a85', 1.2);
      } else {
        this.addFloatingText(this.playerX, this.playerY - 40, 'EMP BLAST!', '#ff2a85', 1.2);
      }

      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 16,
        maxRadius: Math.max(this.width, this.height) * 0.9,
        color: '#ff2a85',
        life: 0.42
      });
    } else if (this.activeChar === 'phantom') {
      audio.emp();
      this.screenShake = 9;
      const exSlash = this.getStack('ex_phantom_slash');
      const isDimension = this.hasSp('sp_top_2');
      const range = isDimension ? this.width + 100 : 250 + exSlash * 80;

      // Clear enemy bullets in slash arc
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (p.x <= this.playerX + range) {
          this.spawnBurst(p.x, p.y, '#ff2a85', 4);
          return false;
        }
        return true;
      });

      const { mult: critMult } = this.calcCritStats();
      const forceCrit = exSlash > 0 || isDimension || this.parryCritBuff > 0;
      const slashDmg = Math.round(
        this.calcAttackDamage() *
          3.8 *
          skillMult *
          (1 + exSlash * 0.7) *
          (forceCrit ? critMult * 0.75 : 1)
      );

      for (const e of [...this.enemies]) {
        if (e.x <= this.playerX + range) {
          if (isDimension) {
            this.interruptAndStunEnemy(e, 1.4);
          }
          this.arcs.push({
            x1: this.playerX + 10,
            y1: this.playerY - 10,
            x2: e.x,
            y2: e.y,
            color: '#ff2a85',
            life: 0.24
          });
          this.damageEnemy(e, slashDmg, true, '#ff2a85');
        }
      }

      this.shockwaves.push({
        x: this.playerX + 60,
        y: this.playerY - 8,
        radius: 18,
        maxRadius: isDimension ? this.width * 0.85 : 195,
        color: '#ff2a85',
        life: 0.32
      });
      this.addFloatingText(
        this.playerX + 12,
        this.playerY - 42,
        isDimension ? 'DIMENSION SLASH!!' : 'VOID SLASH!',
        '#ff2a85',
        1.2
      );
    } else if (this.activeChar === 'architect') {
      // TITAN: SHOCK SLAM
      audio.emp();
      this.screenShake = 12;
      const exSlam = this.getStack('ex_titan_slam');
      const isQuake = this.hasSp('sp_top_2');
      const range = isQuake ? this.width + 100 : 290;
      const stunDur = (isQuake ? 2.2 : 1.35) + exSlam * 0.4;

      if (exSlam > 0) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.1 * exSlam), true);
      }

      const slamDmg = Math.round(
        this.calcAttackDamage() * 3.4 * skillMult * (1 + exSlam * 0.8)
      );

      for (const e of [...this.enemies]) {
        if (e.x <= this.playerX + range) {
          if (!e.isBoss || isQuake) {
            this.interruptAndStunEnemy(e, stunDur);
          }
          if (!e.isBoss) {
            e.x = Math.min(this.width - 45, e.x + 36);
          }
          this.damageEnemy(e, slamDmg, true, '#ffd43b');
        }
      }

      this.shockwaves.push({
        x: this.playerX + 36,
        y: this.groundY - 12,
        radius: 16,
        maxRadius: isQuake ? this.width * 0.9 : 260,
        color: '#ffd43b',
        life: 0.38
      });
      this.addFloatingText(
        this.playerX + 16,
        this.playerY - 42,
        isQuake ? 'EARTHSHAKER SLAM!!' : 'SHOCK SLAM!',
        '#ffd43b',
        1.2
      );
    }

    this.emitHud();
  }

  // Skill 2: OVERDRIVE (Striker) / BLADE STORM (Phantom) / NANO REPAIR (Titan)
  public triggerSkill2(): void {
    if (this.mode !== 'playing' || this.skill2Cd > 0) return;

    this.skill2Cd = this.getSkill2MaxCd();
    this.applySkillCastBonuses();

    if (this.activeChar === 'striker') {
      const exDrive = this.getStack('ex_striker_drive');
      this.skill2Active = 5.2 + exDrive * 2.5;
      if (this.hasSp('sp_mid_2')) {
        const cost = Math.floor(this.hp * 0.1);
        this.hp = Math.max(1, this.hp - cost);
        this.berserkMissileTimer = 0.1;
        this.addFloatingText(this.playerX, this.playerY - 42, 'BERSERK DRIVE!!', '#ff3b5c', 1.25);
      } else {
        this.addFloatingText(this.playerX, this.playerY - 40, 'OVERDRIVE!!', '#39ff14', 1.2);
      }
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 115,
        color: '#39ff14',
        life: 0.3
      });
    } else if (this.activeChar === 'phantom') {
      this.skill2Active = 5.8;
      this.bladeStormTickTimer = 0.05;
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 14,
        maxRadius: 120,
        color: '#ff2a85',
        life: 0.3
      });
      this.addFloatingText(this.playerX, this.playerY - 40, 'BLADE STORM!!', '#ff2a85', 1.2);
    } else if (this.activeChar === 'architect') {
      // TITAN: NANO REPAIR (Instant heal + 4s HoT)
      const isMedic = this.hasSp('sp_mid_1');
      const pct = isMedic ? 0.5 : 0.35;
      const healAmount = Math.round(this.maxHp * pct * (1 + (this.calcSkillPowerMultiplier() - 1) * 0.25));
      this.grantHealingOrShield(healAmount, false);
      this.skill2Active = 4.0;
      this.repairHoTTimer = 0.5;
      audio.levelUp();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 110,
        color: '#39ff14',
        life: 0.32
      });
      this.addFloatingText(this.playerX, this.playerY - 42, `REPAIR +${healAmount}!`, '#39ff14', 1.25);
    }

    this.emitHud();
  }

  // Skill 3: EVADE (Striker) / PARRY (Phantom) / IRON GUARD (Titan)
  public triggerSkill3(): void {
    if (this.mode !== 'playing' || this.skill3Cd > 0) return;

    this.skill3Cd = this.getSkill3MaxCd();
    this.applySkillCastBonuses();

    if (this.activeChar === 'striker') {
      // EVADE SKILL
      this.evadeTimer = this.hasSp('sp_bot_2') ? 0.68 : 0.46;

      if (this.hasSp('sp_bot_1')) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.12), true);
      }

      const nearThreat = this.isThreatImminent();
      if (nearThreat) {
        this.overclockBuff = 3.8;
        this.skill3Cd = Math.max(0.4, this.skill3Cd * 0.52);
        this.slowMoTimer = 0.14;
        audio.justDodge();
        this.addFloatingText(this.playerX + 10, this.playerY - 38, 'JUST EVADE!!', '#ffd43b', 1.25);
        this.shockwaves.push({
          x: this.playerX,
          y: this.playerY,
          radius: 12,
          maxRadius: 110,
          color: '#ffd43b',
          life: 0.3
        });

        if (this.hasSp('sp_mid_1')) {
          const boltDmg = Math.round(this.calcAttackDamage() * 2.4);
          for (const e of [...this.enemies]) {
            this.arcs.push({
              x1: this.playerX,
              y1: this.playerY - 12,
              x2: e.x,
              y2: e.y,
              color: '#ffd43b',
              life: 0.2
            });
            this.damageEnemy(e, boltDmg, true, '#ffd43b');
          }
        }
      } else {
        audio.dash();
        this.addFloatingText(this.playerX, this.playerY - 28, 'EVADE!', '#00f0ff', 1.0);
      }
      this.spawnBurst(this.playerX - 8, this.playerY, '#00f0ff', 10);
    } else if (this.activeChar === 'phantom') {
      // PARRY STANCE SKILL
      this.parryTimer = this.hasSp('sp_mid_1') ? 0.72 : 0.54;
      audio.dash();
      this.addFloatingText(this.playerX, this.playerY - 32, 'PARRY STANCE!', '#00f0ff', 1.05);
    } else if (this.activeChar === 'architect') {
      // TITAN: IRON GUARD (Damage Cut + Reflect, No Dodge)
      const exGuard = this.getStack('ex_titan_guard');
      this.guardTimer = 3.8 + exGuard * 1.5;
      this.grantHealingOrShield(Math.round(this.maxHp * 0.15), true);
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 14,
        maxRadius: 95,
        color: '#ffd43b',
        life: 0.28
      });
      this.addFloatingText(this.playerX, this.playerY - 38, 'IRON GUARD 75%!', '#ffd43b', 1.15);
    }

    this.emitHud();
  }

  private isThreatImminent(): boolean {
    for (const p of this.projectiles) {
      if (!p.fromPlayer && Math.hypot(p.x - this.playerX, p.y - this.playerY) < 82) {
        return true;
      }
    }
    for (const b of this.mortarBombs) {
      if (b.progress > 0.65 && Math.abs(b.targetX - this.playerX) < b.radius + 28) {
        return true;
      }
    }
    for (const e of this.enemies) {
      if (
        (e.attackState === 'telegraph' && e.stateTimer < 0.35) ||
        e.attackState === 'executing'
      ) {
        return true;
      }
    }
    return false;
  }

  private executeParryCounter(): void {
    this.parryTimer = 0;
    this.hitInvuln = 0.65;
    this.slowMoTimer = 0.18;
    this.screenShake = 11;
    audio.justDodge();

    const exParry = this.getStack('ex_phantom_parry');
    if (exParry > 0) {
      this.grantHealingOrShield(Math.round(this.maxHp * 0.12 * exParry), false);
    }

    if (this.hasSp('sp_mid_2')) {
      this.skill3Cd = 0;
      this.skill1Cd = 0;
      this.parryCritBuff = 3.2;
    } else {
      this.skill3Cd = Math.max(0.35, this.skill3Cd * 0.22);
    }

    // Clear nearby enemy projectiles
    this.projectiles = this.projectiles.filter((p) => {
      if (p.fromPlayer) return true;
      if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 210) {
        this.spawnBurst(p.x, p.y, '#ffd43b', 4);
        return false;
      }
      return true;
    });

    let mult = 5.2 * this.calcSkillPowerMultiplier() * (1 + exParry * 0.85);
    if (this.hasSp('sp_mid_1')) mult *= 1.7;
    const counterDmg = Math.round(this.calcAttackDamage() * mult);

    for (const e of [...this.enemies]) {
      if (e.x <= this.playerX + 280) {
        if (!e.isBoss) {
          this.interruptAndStunEnemy(e, 1.2);
        }
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 8,
          x2: e.x,
          y2: e.y,
          color: '#ffd43b',
          life: 0.25
        });
        this.damageEnemy(e, counterDmg, true, '#ffd43b');
      }
    }

    this.shockwaves.push({
      x: this.playerX + 20,
      y: this.playerY - 6,
      radius: 14,
      maxRadius: 210,
      color: '#ffd43b',
      life: 0.34
    });
    this.addFloatingText(this.playerX + 18, this.playerY - 48, 'PARRY COUNTER!!', '#ffd43b', 1.35);
    this.emitHud();
  }

  private interruptAndStunEnemy(e: Enemy, duration: number): void {
    e.stunTimer = Math.max(e.stunTimer, duration);
    if (e.attackState === 'telegraph' || e.attackState === 'executing') {
      e.attackState = 'recover';
      e.stateTimer = 0.8;
    }
  }

  private grantHealingOrShield(amount: number, asDirectShield: boolean): void {
    if (amount <= 0) return;
    if (asDirectShield) {
      this.shield = Math.min(this.maxHp * 1.5, this.shield + amount);
      return;
    }
    const missing = this.maxHp - this.hp;
    if (amount <= missing) {
      this.hp += amount;
    } else {
      this.hp = this.maxHp;
      const overflow = amount - missing;
      if (this.activeChar === 'architect' && this.hasSp('sp_mid_2') && overflow > 0) {
        this.shield = Math.min(this.maxHp * 1.5, this.shield + overflow);
      }
    }
  }

  private applySkillCastBonuses(): void {
    if (this.getNodeLv('skl_2') >= 75) {
      this.grantHealingOrShield(Math.round(this.maxHp * 0.08), true);
    }
  }

  public toggleHoldMode(): void {
    if (this.mode !== 'playing') return;
    this.holdMode = !this.holdMode;
    this.addFloatingText(
      this.playerX,
      this.playerY - 34,
      this.holdMode ? 'HOLD: FARMING' : 'ADVANCE!',
      this.holdMode ? '#ff7b00' : '#00f0ff',
      1.05
    );
    this.emitHud();
  }

  public openPendingProtocol(): void {
    if (this.mode !== 'playing' || this.pendingLevelUps <= 0) return;

    const picked = rollProtocolChoices(this.activeChar, this.protocolStacks, this.depth, 3);
    if (picked.length > 0) {
      this.pendingChoices = picked;
      this.mode = 'levelup';
      audio.levelUp();
      this.emitHud();
    } else {
      this.pendingLevelUps = 0;
      this.emitHud();
    }
  }

  public selectProtocol(id: ProtocolId): void {
    if (this.mode !== 'levelup' && this.mode !== 'boss_reward') return;
    const wasBossReward = this.mode === 'boss_reward';

    const current = this.getStack(id);
    this.protocolStacks[id] = current + 1;

    if (!wasBossReward) {
      this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);
    }

    if (id === 'repair') {
      const prevMax = this.maxHp;
      this.maxHp = this.calcMaxHp();
      const diff = Math.max(0, this.maxHp - prevMax);
      this.grantHealingOrShield(diff + Math.floor(this.maxHp * 0.35), false);
      this.addFloatingText(this.playerX, this.playerY - 34, 'REPAIRED!', '#39ff14', 1.2);
    } else if (id === 'boss_guardian_heart') {
      this.maxHp = this.calcMaxHp();
      this.hp = this.maxHp;
      this.grantHealingOrShield(Math.round(this.maxHp * 0.3), true);
      this.addFloatingText(this.playerX, this.playerY - 36, 'GUARDIAN HEART!', '#ffd43b', 1.25);
    }

    this.pendingChoices = [];
    audio.upgradeBuy();

    if (wasBossReward) {
      this.mode = 'route';
    } else {
      this.mode = 'playing';
    }
    this.emitHud();
  }

  public selectRoute(id: RouteId): void {
    if (this.mode !== 'route') return;
    this.activeRoute = id;
    this.threatLevel = Math.max(0, this.threatLevel - 1.5);

    if (id === 'safe') {
      const heal = Math.floor(this.maxHp * 0.5);
      this.grantHealingOrShield(heal, false);
      this.addFloatingText(this.playerX, this.playerY - 36, `+${heal} HP`, '#39ff14', 1.2);
      this.showBanner('ROUTE // SAFE SECTOR');
    } else if (id === 'elite') {
      this.showBanner('ROUTE // ELITE HUNT (+45% REWARD)');
    } else if (id === 'overclock') {
      this.pendingLevelUps += 1;
      this.showBanner('ROUTE // HIGH RISK (+70% CREDIT)');
    }

    this.mode = 'playing';
    audio.upgradeBuy();
    this.emitHud();
  }

  // === STAT CALCULATIONS (Right Credit Tree + Left Special Tree + Protocols) ===
  private getStack(id: ProtocolId): number {
    return this.protocolStacks[id] ?? 0;
  }

  private calcMaxHp(): number {
    const charDef = getCharacterDef(this.activeChar);
    const d1 = this.getNodeLv('def_1');
    const d2 = this.getNodeLv('def_2');
    const d3 = this.getNodeLv('def_3');

    const flatBase =
      charDef.baseHp + this.save.upgrades.hull * 28 + d1 * 12 + d2 * 18 + d3 * 26;
    let mult = 1 + d1 * 0.008;
    if (d1 >= 50) mult *= 1.15;
    mult *= 1 + this.getStack('repair') * 0.15;
    mult *= 1 + this.getStack('boss_guardian_heart') * 0.35;

    if (this.activeChar === 'phantom' && this.hasSp('sp_bot_2')) {
      mult *= 0.8;
    }
    return Math.max(30, Math.round(flatBase * mult));
  }

  private calcAttackDamage(): number {
    const charDef = getCharacterDef(this.activeChar);
    const a1 = this.getNodeLv('atk_1');
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    const flat = charDef.baseAtk + this.save.upgrades.output * 4 + Math.floor(a1 * 0.6);
    let mult = 1 + a1 * 0.016 + a2 * 0.018 + a3 * 0.022;
    if (a3 >= 1) mult *= 1.25;
    if (a3 >= 250) mult *= 1.35;

    mult *= 1 + this.getStack('overclock') * 0.12;
    mult *= 1 + this.getStack('alien_core') * 0.25;

    if (this.overclockBuff > 0) mult *= 1.55;

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      mult *= 1.25 + this.getStack('ex_striker_drive') * 0.35;
    }
    if (this.activeChar === 'phantom' && this.hasSp('sp_bot_2')) {
      mult *= 1.75;
    }
    if (this.activeChar === 'architect') {
      if (this.guardTimer > 0 && this.getStack('ex_titan_guard') > 0) {
        mult *= 1 + this.getStack('ex_titan_guard') * 0.45;
      }
      if (this.shield > 0 && this.hasSp('sp_mid_2')) {
        mult *= 1.4;
      }
      if (this.hasSp('sp_bot_2') && this.hp > this.maxHp * 0.6) {
        mult *= 1.35;
      }
    }

    return flat * mult;
  }

  private calcCritStats(): { chance: number; mult: number } {
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    let chance = this.activeChar === 'phantom' ? 0.15 : 0.07;
    let mult = 1.7;

    if (a2 >= 1) chance += 0.08;
    mult += a2 * 0.004;
    if (a3 >= 150) mult += 0.45;

    chance += this.getStack('crit') * 0.12;
    mult += this.getStack('crit') * 0.2;
    chance += this.getStack('vampiric') * 0.06;
    chance += this.getStack('boss_shatter_spine') * 0.15;

    if (this.activeChar === 'striker' && this.skill2Active > 0 && this.hasSp('sp_mid_2')) {
      chance += 0.45;
    }
    if (this.activeChar === 'phantom') {
      if (this.skill2Active > 0) chance += 0.3;
      if (this.parryCritBuff > 0) chance = 1.0;
    }

    return { chance: Math.min(1.0, chance), mult };
  }

  private calcSkillPowerMultiplier(): number {
    const s1 = this.getNodeLv('skl_1');
    const s2 = this.getNodeLv('skl_2');
    const s3 = this.getNodeLv('skl_3');

    let mult = 1 + s1 * 0.015 + s2 * 0.018 + s3 * 0.021;
    if (s3 >= 250) mult *= 1.45;
    mult *= 1 + this.getStack('emp_boost') * 0.28;
    mult *= 1 + this.getStack('boss_overload_core') * 0.35;
    return mult;
  }

  private calcSkillCooldownFactor(): number {
    const s2 = this.getNodeLv('skl_2');
    const s3 = this.getNodeLv('skl_3');

    let factor = 1 - Math.min(0.2, s2 * 0.0012);
    if (s2 >= 1) factor *= 0.9;
    if (s3 >= 150) factor *= 0.86;
    factor *= Math.pow(0.85, this.getStack('emp_boost'));
    factor *= Math.pow(0.72, this.getStack('alien_core'));
    return Math.max(0.24, factor);
  }

  private calcFireInterval(): number {
    const charDef = getCharacterDef(this.activeChar);
    const s1 = this.getNodeLv('skl_1');
    const s3 = this.getNodeLv('skl_3');

    let speedMult =
      1 +
      this.save.upgrades.clock * 0.08 +
      s1 * 0.005 +
      this.getStack('overclock') * 0.18 +
      this.getStack('boss_overload_core') * 0.25;

    if (s1 >= 50) speedMult += 0.12;
    if (s3 >= 1) speedMult += 0.25;

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      speedMult *= 1.85;
    }
    if (this.activeChar === 'phantom' && this.skill2Active > 0) {
      speedMult *= 1.4;
    }
    if (this.overclockBuff > 0) {
      speedMult *= 1.3;
    }

    return Math.max(0.07, charDef.baseFireInterval / speedMult);
  }

  private calcDamageReduction(fromEliteOrBoss = false): number {
    const d2 = this.getNodeLv('def_2');
    const d3 = this.getNodeLv('def_3');

    let red = Math.min(0.45, this.save.upgrades.firewall * 0.03) + Math.min(0.18, d2 * 0.001);
    if (d2 >= 1) red += 0.08;
    if (fromEliteOrBoss && d3 >= 1) red += 0.15;

    if (this.activeChar === 'phantom' && this.hasSp('sp_bot_1')) {
      red += 0.2;
    }
    if (this.activeChar === 'architect' && this.hasSp('sp_bot_2')) {
      red += 0.22;
    }

    let remain = Math.max(0.2, 1 - red);

    // Titan Active Guard Skill (75% or 85% multiplicative damage cut!)
    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const guardCut = this.hasSp('sp_bot_2') ? 0.85 : 0.75;
      remain *= 1 - guardCut;
    }

    return 1 - remain;
  }

  private calcMiningMultiplier(): number {
    const d1 = this.getNodeLv('def_1');
    const d3 = this.getNodeLv('def_3');

    let mult = 1 + this.save.upgrades.mining * 0.22 + d1 * 0.006 + d3 * 0.008;
    if (d3 >= 1) mult += 0.35;
    mult *= 1 + this.getStack('boss_abyss_miner') * 0.55;
    return mult;
  }

  private getSkill1MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    return Math.max(2.2, def.skill1Cd * this.calcSkillCooldownFactor());
  }

  private getSkill2MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    let cd = def.skill2Cd * this.calcSkillCooldownFactor();
    if (this.activeChar === 'architect' && this.hasSp('sp_mid_1')) {
      cd *= 0.8;
    }
    return Math.max(2.8, cd);
  }

  private getSkill3MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    let cd = def.skill3Cd * (1 - this.save.upgrades.phase * 0.03);
    cd *= Math.pow(0.85, this.getStack('energy_drink'));
    cd *= this.calcSkillCooldownFactor();
    if (this.activeChar === 'striker' && this.hasSp('sp_bot_2')) {
      cd *= 0.65;
    }
    return Math.max(0.65, cd);
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  // === MAIN UPDATE LOOP ===
  private update(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.mode !== 'playing') {
      const idleSpeed = this.mode === 'levelup' || this.mode === 'boss_reward' ? 14 : 36;
      this.scrollFar += idleSpeed * 0.3 * rawDt;
      this.scrollNear += idleSpeed * 0.7 * rawDt;
      this.scrollFloor += idleSpeed * 1.4 * rawDt;
      return;
    }

    const timeScale = this.slowMoTimer > 0 ? 0.32 : 1.0;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = rawDt * timeScale;

    // Timers
    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - rawDt);
    if (this.skill2Cd > 0) this.skill2Cd = Math.max(0, this.skill2Cd - rawDt);
    if (this.skill3Cd > 0) this.skill3Cd = Math.max(0, this.skill3Cd - rawDt);
    if (this.skill2Active > 0) this.skill2Active = Math.max(0, this.skill2Active - rawDt);
    if (this.evadeTimer > 0) this.evadeTimer = Math.max(0, this.evadeTimer - dt);
    if (this.parryTimer > 0) this.parryTimer = Math.max(0, this.parryTimer - rawDt);
    if (this.parryCritBuff > 0) this.parryCritBuff = Math.max(0, this.parryCritBuff - rawDt);
    if (this.guardTimer > 0) this.guardTimer = Math.max(0, this.guardTimer - rawDt);
    if (this.overclockBuff > 0) this.overclockBuff = Math.max(0, this.overclockBuff - rawDt);
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 28);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);

    // Passive Regen & Titan Repair HoT
    const def2Lv = this.getNodeLv('def_2');
    const guardianStacks = this.getStack('boss_guardian_heart');
    if (def2Lv >= 75 || guardianStacks > 0) {
      this.regenAccum += dt;
      if (this.regenAccum >= 0.5) {
        this.regenAccum = 0;
        if (def2Lv >= 75 && this.hp < this.maxHp) {
          this.grantHealingOrShield(Math.max(1, Math.round(this.maxHp * 0.006)), false);
        }
        if (guardianStacks > 0 && this.shield < this.maxHp * 0.5) {
          this.grantHealingOrShield(
            Math.max(1, Math.round(this.maxHp * 0.015 * guardianStacks)),
            true
          );
        }
      }
    }
    if (this.activeChar === 'architect' && this.skill2Active > 0) {
      this.repairHoTTimer -= dt;
      if (this.repairHoTTimer <= 0) {
        this.repairHoTTimer = 0.5;
        this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * 0.03)), false);
      }
    }

    const inEncounter = this.enemies.length > 0;
    const activeBoss = this.enemies.find((e) => e.isBoss);

    // Threat builds up during HOLD farming
    if (this.holdMode && !activeBoss) {
      this.threatLevel = Math.min(5, this.threatLevel + dt * 0.12);
    } else if (!inEncounter) {
      this.threatLevel = Math.max(0, this.threatLevel - dt * 0.2);
    }

    // === ENCOUNTER STOP-AND-FIGHT PROGRESSION ===
    // Do NOT advance depth until all current enemies are defeated!
    if (!inEncounter) {
      // Smoothly return melee character to home stance when marching
      this.playerX += (this.homePlayerX - this.playerX) * Math.min(1, dt * 10);

      if (!this.holdMode) {
        const marchScroll = 185 * (this.evadeTimer > 0 ? 1.6 : 1.0);
        this.scrollFar += marchScroll * 0.18 * dt;
        this.scrollNear += marchScroll * 0.45 * dt;
        this.scrollFloor += marchScroll * 1.1 * dt;

        const depthRate = 24.0;
        this.depth += depthRate * dt;

        const biome = getBiomeForDepth(this.depth);
        if (biome.id !== this.lastBiomeId) {
          this.lastBiomeId = biome.id;
          this.showBanner(`ENTERING ${biome.name}`);
        }

        if (this.depth >= this.nextBossDepth) {
          this.depth = this.nextBossDepth;
          this.spawnBoss();
        } else if (this.depth >= this.nextWaveDepth) {
          this.spawnEncounterWave();
          this.nextWaveDepth = this.depth + 55 + Math.random() * 25;
        }
      } else {
        // In HOLD mode, spawn waves continuously in place
        this.holdWaveCooldown -= dt;
        if (this.holdWaveCooldown <= 0) {
          this.spawnEncounterWave();
          this.holdWaveCooldown = 0.8;
        }
      }
    } else {
      // Engaged in combat: halt forward scrolling & position melee character!
      this.updatePlayerCombatPosition(dt);
    }

    if (this.evadeTimer > 0 && Math.random() < 0.6) {
      this.afterimages.push({ x: this.playerX, y: this.playerY, life: 0.2 });
    }

    // Auto-fire primary attack
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && inEncounter) {
      this.firePlayerWeapon();
      this.fireTimer = this.calcFireInterval();
    }

    // Striker Berserk Overdrive auto-missiles
    if (
      this.activeChar === 'striker' &&
      this.skill2Active > 0 &&
      this.hasSp('sp_mid_2') &&
      inEncounter
    ) {
      this.berserkMissileTimer -= dt;
      if (this.berserkMissileTimer <= 0) {
        this.berserkMissileTimer = 0.38;
        this.spawnHomingMissile(
          this.playerX + 10,
          this.playerY - 18,
          Math.round(this.calcAttackDamage() * 1.65),
          '#ff3b5c'
        );
      }
    }

    // Phantom Blade Storm
    if (this.activeChar === 'phantom' && this.skill2Active > 0) {
      this.updateBladeStorm(dt);
    }

    // Rare Protocol: Unstable Tesla Coil
    const teslaStacks = this.getStack('tesla_coil');
    if (teslaStacks > 0 && inEncounter) {
      this.teslaTimer -= dt;
      if (this.teslaTimer <= 0) {
        this.teslaTimer = 0.6;
        const targets = this.enemies.slice(0, 1 + teslaStacks);
        const dmg = Math.round(this.calcAttackDamage() * (1.05 + teslaStacks * 0.55));
        for (const t of targets) {
          this.arcs.push({
            x1: this.playerX,
            y1: this.playerY - 12,
            x2: t.x,
            y2: t.y,
            color: '#00f0ff',
            life: 0.18
          });
          this.damageEnemy(t, dmg, false, '#00f0ff');
        }
      }
    }

    // Ally bit drones
    const droneCount = this.getStack('drone');
    if (droneCount > 0 && inEncounter) {
      this.droneFireTimer -= dt;
      if (this.droneFireTimer <= 0) {
        this.fireAllyDrones(droneCount);
        this.droneFireTimer = 0.55;
      }
    }

    this.updateGravityWells(dt);
    this.updateEnemies(dt);
    this.updateMortarBombs(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlayerCombatPosition(dt: number): void {
    if (this.activeChar !== 'phantom') {
      this.playerX += (this.homePlayerX - this.playerX) * Math.min(1, dt * 10);
      return;
    }

    // Melee character automatically closes into melee duel range of frontmost enemy!
    let frontEnemy: Enemy | null = null;
    let minX = Infinity;
    for (const e of this.enemies) {
      const refX = e.attackState === 'executing' ? e.homeX : e.x;
      if (refX < minX) {
        minX = refX;
        frontEnemy = e;
      }
    }
    if (!frontEnemy) return;

    const meleeReach = this.hasSp('sp_top_1') ? 66 : 50;
    const desiredX = Math.max(
      this.homePlayerX,
      Math.min(this.width * 0.62, frontEnemy.homeX - meleeReach)
    );
    const diff = desiredX - this.playerX;
    if (Math.abs(diff) > 3) {
      this.playerX += diff * Math.min(1, dt * 9);
    }
  }

  // === WAVE SPAWNING & POWER-GATE SCALING ===
  private spawnEncounterWave(): void {
    const d = this.depth;
    const waveSize = d < 180 ? 2 : d < 650 ? 3 : 3 + (Math.random() < 0.45 ? 1 : 0);

    // Frontline & Backline slots so enemies arrange cleanly on screen
    const minFront = Math.max(this.homePlayerX + 135, this.width * 0.44);
    const maxBack = Math.max(minFront + 120, this.width - 58);

    for (let i = 0; i < waveSize; i++) {
      const ratio = waveSize === 1 ? 0.5 : i / (waveSize - 1);
      const slotX = minFront + ratio * (maxBack - minFront) + (Math.random() - 0.5) * 20;
      const isFrontSlot = i === 0;
      this.spawnWaveEnemy(slotX, isFrontSlot, i * 0.45);
    }
  }

  private spawnWaveEnemy(homeX: number, isFrontSlot: boolean, initialDelay: number): void {
    const d = this.depth;
    const threatMult = 1 + this.threatLevel * 0.16;
    const routeHpMult = this.activeRoute === 'overclock' ? 1.25 : 1.0;
    const routeDmgMult = this.activeRoute === 'safe' ? 0.88 : 1.0;

    // Power-gate scaling: requires steady skill tree upgrades to break deeper layers!
    const hpScale =
      (1 + d / 210 + Math.pow(d / 620, 1.55)) * threatMult * routeHpMult;
    const dmgScale =
      (1 + d / 340 + Math.pow(d / 900, 1.35)) * threatMult * routeDmgMult;

    const eliteChance = Math.min(
      0.65,
      (d > 100 ? 0.11 : 0.04) +
        this.threatLevel * 0.09 +
        (this.activeRoute === 'elite' ? 0.18 : 0)
    );
    const isElite = Math.random() < eliteChance;

    let kind: EnemyKind = 'drone';
    const roll = Math.random();
    if (isFrontSlot) {
      kind = d > 160 && roll < 0.45 ? 'shielder' : 'rusher';
    } else {
      kind = d > 80 && roll < 0.52 ? 'turret' : 'drone';
    }

    let y = this.groundY - 20;
    let width = 34;
    let height = 30;
    let hp = 48 * hpScale;
    let damage = 13 * dmgScale;
    let expValue = 12;
    let bitValue = 4;

    if (kind === 'rusher') {
      y = this.groundY - 19;
      hp = 46 * hpScale;
      damage = 16 * dmgScale;
      expValue = 13;
      bitValue = 4;
    } else if (kind === 'shielder') {
      y = this.groundY - 24;
      width = 42;
      height = 38;
      hp = 82 * hpScale;
      damage = 15 * dmgScale;
      expValue = 20;
      bitValue = 7;
    } else if (kind === 'drone') {
      y = this.groundY - 68 - Math.random() * Math.min(85, this.height * 0.22);
      hp = 42 * hpScale;
      damage = 14 * dmgScale;
      expValue = 13;
      bitValue = 4;
    } else if (kind === 'turret') {
      y = this.groundY - 22;
      width = 38;
      height = 34;
      hp = 56 * hpScale;
      damage = 16 * dmgScale;
      expValue = 16;
      bitValue = 6;
    }

    if (isElite) {
      width = Math.round(width * 1.25);
      height = Math.round(height * 1.25);
      hp *= 2.3;
      damage *= 1.35;
      expValue = Math.round(expValue * 3.0);
      bitValue = Math.round(bitValue * 3.6);
    }

    const rewardThreatMult = 1 + this.threatLevel * 0.16;
    const routeExpMult = this.activeRoute === 'elite' ? 1.45 : 1.0;
    const routeBitMult =
      this.activeRoute === 'overclock' ? 1.7 : this.activeRoute === 'elite' ? 1.45 : 1.0;

    this.enemies.push({
      id: this.enemySeq++,
      kind,
      x: this.width + 45 + initialDelay * 90,
      y,
      homeX,
      baseY: y,
      width,
      height,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      speed: 220,
      damage: Math.round(damage),
      expValue: Math.round(expValue * rewardThreatMult * routeExpMult),
      bitValue: Math.max(1, Math.round(bitValue * rewardThreatMult * routeBitMult)),
      fireCooldown: 1.1 + initialDelay,
      phase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      enrageTimer: 0,
      attackState: 'idle',
      attackType: 'normal_shot',
      stateTimer: 0,
      stateMaxTimer: 1,
      targetX: this.playerX,
      targetY: this.playerY,
      patternIndex: 0,
      isElite,
      isBoss: false
    });
  }

  private spawnBoss(): void {
    this.bossCount += 1;
    this.nextBossDepth += 1000;
    this.holdMode = false;

    const hpScale = 1 + this.depth / 220 + Math.pow(this.bossCount, 1.55) * 1.1;
    const dmgScale = 1 + this.depth / 380 + (this.bossCount - 1) * 0.45;
    const hp = Math.round(580 * hpScale);
    const bossName = `GUARDIAN MK-${this.bossCount}`;
    const bossHomeX = Math.max(this.homePlayerX + 210, this.width * 0.74);

    this.enemies.push({
      id: this.enemySeq++,
      kind: 'boss',
      x: this.width + 80,
      y: this.groundY - 72,
      homeX: bossHomeX,
      baseY: this.groundY - 72,
      width: 80,
      height: 62,
      hp,
      maxHp: hp,
      speed: 170,
      damage: Math.round(24 * dmgScale),
      expValue: 130,
      bitValue: 85 + this.bossCount * 55,
      fireCooldown: 1.6,
      phase: 0,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      enrageTimer: 0,
      attackState: 'idle',
      attackType: 'boss_barrage',
      stateTimer: 0,
      stateMaxTimer: 1,
      targetX: this.playerX,
      targetY: this.playerY,
      patternIndex: 0,
      isElite: false,
      isBoss: true,
      bossName
    });

    audio.bossAlert();
    this.showBanner(`WARNING // ${bossName} ENGAGED`);
    this.emitHud();
  }

  // === DIVERSE TELEGRAPHED ENEMY AI ===
  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      e.enrageTimer += dt;
      const enrageMult = e.enrageTimer > 18 ? 1.45 : 1.0;

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      const speedMult = (e.slowTimer > 0 ? 0.55 : 1.0) * enrageMult;
      e.phase += dt * 2.8 * speedMult;

      // Move into battle formation first
      if (e.attackState !== 'executing' && e.x > e.homeX + 4) {
        e.x -= 260 * dt;
        continue;
      }

      // Hover motion when not charging/lunging
      if (e.attackState === 'idle' || e.attackState === 'recover') {
        e.x += (e.homeX - e.x) * Math.min(1, dt * 7);
        if (e.kind === 'drone') {
          e.y = e.baseY + Math.sin(e.phase) * 18;
        } else if (e.isBoss) {
          e.y = e.baseY + Math.sin(e.phase * 0.8) * 26;
        }
      }

      if (e.attackState === 'idle') {
        e.fireCooldown -= dt * speedMult;
        if (e.fireCooldown <= 0) {
          this.beginEnemyAttack(e);
        }
      } else if (e.attackState === 'telegraph') {
        // Track player slightly during early telegraph, lock in last 0.25s so dodge works cleanly
        if (e.stateTimer > 0.25) {
          e.targetX = this.playerX;
          e.targetY = this.playerY;
        }
        e.stateTimer -= dt * speedMult;
        if (e.stateTimer <= 0) {
          this.executeEnemyAttack(e, enrageMult);
        }
      } else if (e.attackState === 'executing') {
        this.updateExecutingEnemyAttack(e, dt, enrageMult);
      } else if (e.attackState === 'recover') {
        e.stateTimer -= dt * speedMult;
        if (e.stateTimer <= 0) {
          e.attackState = 'idle';
        }
      }
    }
  }

  private beginEnemyAttack(e: Enemy): void {
    e.patternIndex = (e.patternIndex + 1) % 6;
    e.targetX = this.playerX;
    e.targetY = this.playerY;

    let type: EnemyAttackType = 'normal_shot';
    let telegraphDur = 0.6;

    if (e.isBoss) {
      const mod = e.patternIndex % 3;
      if (mod === 0) {
        type = 'boss_beam';
        telegraphDur = 0.95;
      } else if (mod === 1) {
        type = 'boss_barrage';
        telegraphDur = 0.65;
      } else {
        type = 'boss_charge';
        telegraphDur = 0.8;
      }
    } else if (e.kind === 'rusher') {
      type = 'dash_strike';
      telegraphDur = 0.68;
    } else if (e.kind === 'drone') {
      if (e.patternIndex % 2 === 0) {
        type = 'snipe_laser';
        telegraphDur = 0.78;
      } else {
        type = 'normal_shot';
        telegraphDur = 0.35;
      }
    } else if (e.kind === 'turret') {
      if (e.patternIndex % 2 === 0) {
        type = 'mortar_bomb';
        telegraphDur = 0.45;
      } else {
        type = 'burst_fan';
        telegraphDur = 0.55;
      }
    } else if (e.kind === 'shielder') {
      type = 'shield_pulse';
      telegraphDur = 0.75;
    }

    e.attackState = 'telegraph';
    e.attackType = type;
    e.stateTimer = telegraphDur;
    e.stateMaxTimer = telegraphDur;
  }

  private executeEnemyAttack(e: Enemy, enrageMult: number): void {
    const dmg = Math.round(e.damage * enrageMult);

    if (e.attackType === 'dash_strike' || e.attackType === 'boss_charge') {
      e.attackState = 'executing';
      e.stateTimer = 0.32;
      e.stateMaxTimer = 0.32;
      return;
    }

    if (e.attackType === 'snipe_laser') {
      const angle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
      const endX = e.x + Math.cos(angle) * 900;
      const endY = e.y + Math.sin(angle) * 900;
      this.beamEffects.push({
        x1: e.x - 10,
        y1: e.y,
        x2: endX,
        y2: endY,
        width: 5,
        color: '#ff2a85',
        life: 0.22
      });
      // Line-to-point hit check against player
      if (this.pointToSegmentDist(this.playerX, this.playerY, e.x, e.y, endX, endY) < 22) {
        this.damagePlayer(Math.round(dmg * 1.35), e);
      }
      e.attackState = 'recover';
      e.stateTimer = 0.6;
      e.fireCooldown = 1.6;
      return;
    }

    if (e.attackType === 'boss_beam') {
      const beamY = e.targetY;
      this.beamEffects.push({
        x1: e.x - 24,
        y1: beamY,
        x2: -20,
        y2: beamY,
        width: 28,
        color: '#ff3b5c',
        life: 0.35
      });
      this.screenShake = 8;
      if (Math.abs(this.playerY - beamY) < 34) {
        this.damagePlayer(Math.round(dmg * 1.65), e);
      }
      e.attackState = 'recover';
      e.stateTimer = 0.75;
      e.fireCooldown = 1.5;
      return;
    }

    if (e.attackType === 'mortar_bomb') {
      this.mortarBombs.push({
        startX: e.x - 8,
        startY: e.y - 12,
        targetX: e.targetX,
        targetY: this.groundY - 12,
        progress: 0,
        duration: 0.85,
        radius: 48,
        damage: Math.round(dmg * 1.3)
      });
      e.attackState = 'recover';
      e.stateTimer = 0.5;
      e.fireCooldown = 1.7;
      return;
    }

    if (e.attackType === 'burst_fan') {
      const base = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      for (let k = -1; k <= 1; k++) {
        const a = base + k * 0.22;
        this.projectiles.push({
          x: e.x - 14,
          y: e.y,
          vx: Math.cos(a) * 265,
          vy: Math.sin(a) * 265,
          radius: 5,
          damage: dmg,
          fromPlayer: false,
          color: '#ff7b00',
          pierceLeft: 0,
          chainCount: 0
        });
      }
      e.attackState = 'recover';
      e.stateTimer = 0.5;
      e.fireCooldown = 1.65;
      return;
    }

    if (e.attackType === 'shield_pulse') {
      this.shockwaves.push({
        x: e.x - 10,
        y: e.y,
        radius: 10,
        maxRadius: 155,
        color: '#00f0ff',
        life: 0.3
      });
      if (Math.hypot(this.playerX - e.x, this.playerY - e.y) < 155) {
        this.damagePlayer(Math.round(dmg * 1.2), e);
      }
      const angle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      this.projectiles.push({
        x: e.x - 16,
        y: e.y,
        vx: Math.cos(angle) * 220,
        vy: Math.sin(angle) * 220,
        radius: 7,
        damage: dmg,
        fromPlayer: false,
        color: '#00f0ff',
        pierceLeft: 0,
        chainCount: 0
      });
      e.attackState = 'recover';
      e.stateTimer = 0.6;
      e.fireCooldown = 1.9;
      return;
    }

    if (e.attackType === 'boss_barrage') {
      // 2 mortar bombs + 4-way fan shot
      for (let m = 0; m < 2; m++) {
        this.mortarBombs.push({
          startX: e.x - 20,
          startY: e.y - 16,
          targetX: this.playerX + (m === 0 ? 0 : 48),
          targetY: this.groundY - 12,
          progress: 0,
          duration: 0.9 + m * 0.2,
          radius: 46,
          damage: dmg
        });
      }
      const base = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      for (let i = 0; i < 4; i++) {
        const a = base + (i - 1.5) * 0.22;
        this.projectiles.push({
          x: e.x - 28,
          y: e.y,
          vx: Math.cos(a) * 255,
          vy: Math.sin(a) * 255,
          radius: 6,
          damage: dmg,
          fromPlayer: false,
          color: '#ff3b5c',
          pierceLeft: 0,
          chainCount: 0
        });
      }
      e.attackState = 'recover';
      e.stateTimer = 0.65;
      e.fireCooldown = 1.45;
      return;
    }

    // Default normal_shot (2-shot quick pulse)
    const angle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
    for (let s = 0; s < 2; s++) {
      const spd = 235 + s * 45;
      this.projectiles.push({
        x: e.x - 12,
        y: e.y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 4.5,
        damage: Math.round(dmg * 0.85),
        fromPlayer: false,
        color: '#ff2a85',
        pierceLeft: 0,
        chainCount: 0
      });
    }
    e.attackState = 'recover';
    e.stateTimer = 0.45;
    e.fireCooldown = 1.5;
  }

  private updateExecutingEnemyAttack(e: Enemy, dt: number, enrageMult: number): void {
    // Lunge toward player then retreat to homeX
    e.stateTimer -= dt;
    const progress = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.stateMaxTimer));

    if (progress < 0.55) {
      const t = progress / 0.55;
      e.x = e.homeX + (e.targetX + 16 - e.homeX) * t;
      if (
        progress > 0.35 &&
        Math.hypot(e.x - this.playerX, e.y - this.playerY) < e.width * 0.6 + 26
      ) {
        const dmg = Math.round(e.damage * (e.isBoss ? 1.5 : 1.25) * enrageMult);
        this.damagePlayer(dmg, e);
        // Immediately transition to backstep after striking
        e.attackState = 'recover';
        e.stateTimer = 0.55;
        e.fireCooldown = e.isBoss ? 1.4 : 1.65;
        return;
      }
    } else {
      const t = (progress - 0.55) / 0.45;
      e.x = e.targetX + 16 + (e.homeX - (e.targetX + 16)) * t;
    }

    if (e.stateTimer <= 0) {
      e.attackState = 'recover';
      e.stateTimer = 0.45;
      e.fireCooldown = e.isBoss ? 1.4 : 1.65;
    }
  }

  private updateMortarBombs(dt: number): void {
    for (let i = this.mortarBombs.length - 1; i >= 0; i--) {
      const b = this.mortarBombs[i];
      b.progress += dt / b.duration;
      if (b.progress >= 1) {
        this.shockwaves.push({
          x: b.targetX,
          y: b.targetY,
          radius: 8,
          maxRadius: b.radius,
          color: '#ff7b00',
          life: 0.25
        });
        this.spawnBurst(b.targetX, b.targetY, '#ff7b00', 10);
        if (Math.hypot(this.playerX - b.targetX, this.playerY - b.targetY) <= b.radius + 12) {
          this.damagePlayer(b.damage);
        }
        this.mortarBombs.splice(i, 1);
      }
    }
  }

  private pointToSegmentDist(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  // === PLAYER WEAPONS & EFFECTS ===
  private updateBladeStorm(dt: number): void {
    const radius = 68;
    if (this.hasSp('sp_bot_1')) {
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < radius + 12) {
          this.spawnBurst(p.x, p.y, '#ff2a85', 3);
          return false;
        }
        return true;
      });
    }

    this.bladeStormTickTimer -= dt;
    if (this.bladeStormTickTimer <= 0) {
      this.bladeStormTickTimer = 0.24;
      const dmg = Math.round(this.calcAttackDamage() * 0.72 * this.calcSkillPowerMultiplier());
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) < radius + e.width * 0.5) {
          this.damageEnemy(e, dmg, true, '#ff2a85');
        }
      }
    }
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const gw = this.gravityWells[i];
      gw.life -= dt;

      for (const e of this.enemies) {
        const dx = gw.x - e.x;
        const dy = gw.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 12 && dist < 240 && !e.isBoss) {
          e.x += (dx / dist) * 115 * dt;
          e.y += (dy / dist) * 65 * dt;
        }
      }

      gw.tickTimer -= dt;
      if (gw.tickTimer <= 0) {
        gw.tickTimer = 0.35;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 150) {
            this.damageEnemy(e, gw.damage, false, '#ff2a85');
          }
        }
      }

      if (gw.life <= 0) {
        this.shockwaves.push({
          x: gw.x,
          y: gw.y,
          radius: 10,
          maxRadius: 170,
          color: '#00f0ff',
          life: 0.35
        });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 175) {
            this.damageEnemy(e, gw.damage * 3, true, '#00f0ff');
          }
        }
        this.gravityWells.splice(i, 1);
      }
    }
  }

  private findClosestEnemy(fromX: number, fromY: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - fromX, e.y - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private firePlayerWeapon(): void {
    const target = this.findClosestEnemy(this.playerX, this.playerY);
    if (!target) return;

    const a1 = this.getNodeLv('atk_1');
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    let count =
      1 +
      this.getStack('multishot') +
      this.getStack('boss_overload_core') +
      (a2 >= 75 ? 1 : 0);

    const twinLaser = this.activeChar === 'striker' && this.hasSp('sp_top_1');
    if (twinLaser) count += 1;

    const { chance: critChance, mult: critMult } = this.calcCritStats();
    const isCrit = Math.random() < critChance;
    const damage = Math.round(this.calcAttackDamage() * (isCrit ? critMult : 1));

    // === MELEE CHARACTER (PHANTOM): Close-range blade slashes ===
    if (this.activeChar === 'phantom') {
      const crimson = this.hasSp('sp_top_1');
      const meleeRange = crimson ? 135 : 98;
      if (Math.abs(target.x - this.playerX) > meleeRange + 25) return;

      for (let i = 0; i < count; i++) {
        this.projectiles.push({
          x: this.playerX + 26 + i * 10,
          y: target.y + (i - (count - 1) / 2) * 12,
          vx: 260,
          vy: 0,
          radius: crimson ? 20 : 15,
          damage,
          fromPlayer: true,
          color: isCrit ? '#ffd43b' : '#ff2a85',
          pierceLeft: 2 + this.getStack('pierce'),
          chainCount: this.getStack('chain'),
          isCrit,
          isSlash: true,
          life: 0.2,
          hitIds: new Set<number>()
        });
      }
      audio.shoot();
      return;
    }

    // === RANGED (STRIKER) & TANK (TITAN) ===
    const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
    const speedBonus = (a1 >= 50 ? 1.15 : 1.0) * (1 + this.getStack('pierce') * 0.15);
    const speed = (twinLaser ? 680 : this.activeChar === 'architect' ? 430 : 520) * speedBonus;

    let basePierce = this.getStack('pierce') + (a3 >= 150 ? 1 : 0);
    if (twinLaser) basePierce += 1;
    if (
      this.activeChar === 'striker' &&
      this.skill2Active > 0 &&
      this.getStack('ex_striker_drive') > 0
    ) {
      basePierce += 1;
    }

    const spread = twinLaser ? 0.06 : 0.12;
    const napalm = this.activeChar === 'architect' && this.hasSp('sp_top_1');

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spread;
      const angle = baseAngle + offset;

      let radius = isCrit ? 6 : 4.5;
      let color = isCrit ? '#ffd43b' : '#00f0ff';
      let splashRadius: number | undefined;

      if (this.activeChar === 'architect') {
        radius = napalm ? 9.5 : 7;
        splashRadius = napalm ? 92 : 60;
        color = isCrit ? '#ffd43b' : napalm ? '#ff7b00' : '#39ff14';
      } else if (this.skill2Active > 0) {
        color = isCrit ? '#ffd43b' : '#39ff14';
      }

      this.projectiles.push({
        x: this.playerX + 18,
        y: this.playerY - 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
        damage,
        fromPlayer: true,
        color,
        pierceLeft: basePierce,
        chainCount: this.getStack('chain'),
        isCrit,
        splashRadius,
        hitIds: new Set<number>()
      });
    }
    audio.shoot();
  }

  private spawnHomingMissile(x: number, y: number, damage: number, color: string): void {
    const angle = -0.45 + (Math.random() - 0.5) * 0.5;
    this.projectiles.push({
      x,
      y,
      vx: Math.cos(angle) * 420,
      vy: Math.sin(angle) * 420,
      radius: 5.5,
      damage,
      fromPlayer: true,
      color,
      pierceLeft: 0,
      chainCount: 0,
      homing: true,
      splashRadius: 42,
      hitIds: new Set<number>()
    });
  }

  private fireAllyDrones(count: number): void {
    const target = this.findClosestEnemy(this.playerX, this.playerY);
    if (!target) return;
    const dmg = Math.max(6, Math.round(this.calcAttackDamage() * 0.6));

    for (let i = 0; i < count; i++) {
      const orbitAngle = this.elapsed * 3.2 + (i * Math.PI * 2) / count;
      const dx = this.playerX + Math.cos(orbitAngle) * 38;
      const dy = this.playerY - 26 + Math.sin(orbitAngle) * 18;
      const angle = Math.atan2(target.y - dy, target.x - dx);
      this.projectiles.push({
        x: dx,
        y: dy,
        vx: Math.cos(angle) * 480,
        vy: Math.sin(angle) * 480,
        radius: 3.5,
        damage: dmg,
        fromPlayer: true,
        color: '#9af9ff',
        pierceLeft: 0,
        chainCount: 0,
        hitIds: new Set<number>()
      });
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      if (p.life !== undefined) {
        p.life -= dt;
        if (p.life <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.homing && p.fromPlayer && this.enemies.length > 0) {
        const target = this.findClosestEnemy(p.x - 40, p.y);
        if (target) {
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const spd = Math.hypot(p.vx, p.vy) || 440;
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAngle = cur + Math.max(-9 * dt, Math.min(9 * dt, diff));
          p.vx = Math.cos(nextAngle) * spd;
          p.vy = Math.sin(nextAngle) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -60 || p.x > this.width + 80 || p.y < -80 || p.y > this.height + 60) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let remove = false;
        for (const e of [...this.enemies]) {
          if (p.hitIds?.has(e.id)) continue;
          const dx = Math.abs(p.x - e.x);
          const dy = Math.abs(p.y - e.y);
          if (dx < e.width * 0.55 + p.radius && dy < e.height * 0.55 + p.radius) {
            p.hitIds?.add(e.id);
            this.onPlayerProjectileHit(p, e);

            if (p.pierceLeft > 0) {
              p.pierceLeft -= 1;
            } else {
              remove = true;
              break;
            }
          }
        }
        if (remove) {
          this.projectiles.splice(i, 1);
        }
      } else {
        const dist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
        if (dist < 17 + p.radius) {
          this.damagePlayer(p.damage);
          this.spawnBurst(p.x, p.y, p.color, 5);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onPlayerProjectileHit(p: Projectile, target: Enemy): void {
    // Shielder reduces frontal ranged shots by 35% while idle (melee slashes bypass!)
    let dmg = p.damage;
    if (
      target.kind === 'shielder' &&
      !p.isSlash &&
      target.stunTimer <= 0 &&
      target.attackState === 'idle'
    ) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
    }

    this.damageEnemy(target, dmg, Boolean(p.isCrit));

    if (p.isCrit) {
      const vamp = this.getStack('vampiric');
      const crimson = this.activeChar === 'phantom' && this.hasSp('sp_top_1');
      if (vamp > 0 || crimson) {
        this.grantHealingOrShield(vamp * 2 + (crimson ? 3 : 0), false);
      }
    }

    if (p.splashRadius) {
      const splashDmg = Math.max(4, Math.round(dmg * 0.6));
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: p.splashRadius,
        color: p.color,
        life: 0.16
      });
      for (const other of [...this.enemies]) {
        if (other.id === target.id) continue;
        if (Math.hypot(other.x - p.x, other.y - p.y) <= p.splashRadius) {
          this.damageEnemy(other, splashDmg, false, p.color);
        }
      }
    }

    const behemoth = this.getStack('behemoth');
    if (behemoth > 0) {
      const blastDmg = Math.max(4, Math.round(dmg * (0.3 + behemoth * 0.15)));
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: 62,
        color: '#ff7b00',
        life: 0.16
      });
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - target.x, other.y - target.y) <= 64) {
          this.damageEnemy(other, blastDmg, false, '#ff7b00');
        }
      }
    }

    if (p.chainCount > 0) {
      this.triggerChainLightning(target, Math.round(dmg * 0.78), p.chainCount);
    }

    const atg = this.getStack('atg_missile');
    if (atg > 0 && !p.homing && Math.random() < 0.22) {
      const mDmg = Math.round(this.calcAttackDamage() * (1.8 + atg * 0.75));
      this.spawnHomingMissile(this.playerX + 10, this.playerY - 18, mDmg, '#39ff14');
    }
  }

  private triggerChainLightning(source: Enemy, damage: number, maxChains: number): void {
    let current = source;
    const visited = new Set<number>([source.id]);

    for (let c = 0; c < maxChains; c++) {
      let next: Enemy | null = null;
      let bestDist = 195;
      for (const candidate of this.enemies) {
        if (visited.has(candidate.id) || candidate.hp <= 0) continue;
        const d = Math.hypot(candidate.x - current.x, candidate.y - current.y);
        if (d < bestDist) {
          bestDist = d;
          next = candidate;
        }
      }
      if (!next) break;
      visited.add(next.id);
      this.arcs.push({
        x1: current.x,
        y1: current.y,
        x2: next.x,
        y2: next.y,
        color: '#00f0ff',
        life: 0.16
      });
      this.damageEnemy(next, damage, false, '#00f0ff');
      current = next;
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    isCrit: boolean,
    customColor?: string,
    isSecondaryBlast = false
  ): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;

    let damage = rawDamage;
    if (enemy.isBoss || enemy.isElite) {
      damage = Math.round(damage * (1 + this.getStack('boss_shatter_spine') * 0.45));
    }

    enemy.hp -= damage;
    enemy.hitFlash = 0.08;
    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 16,
      enemy.y - enemy.height * 0.45,
      `${damage}`,
      customColor ?? (isCrit ? '#ffd43b' : '#ffffff'),
      isCrit ? 1.2 : 0.95
    );
    this.spawnBurst(enemy.x, enemy.y, customColor ?? '#00f0ff', 4);

    if (enemy.hp <= 0) {
      this.enemies.splice(idx, 1);
      this.runKills += 1;
      this.runBits += enemy.bitValue;
      this.exp += enemy.expValue;
      audio.enemyDown();
      this.spawnBurst(enemy.x, enemy.y, enemy.isBoss ? '#ffd43b' : '#ff2a85', enemy.isBoss ? 28 : 12);

      const topaz = this.getStack('topaz_barrier');
      if (topaz > 0) {
        this.grantHealingOrShield(topaz * 6, true);
      }

      const vamp = this.getStack('vampiric');
      if (vamp > 0) {
        this.grantHealingOrShield(vamp * 3, false);
      }

      const wisp = this.getStack('wisp_blast');
      if (wisp > 0 && !isSecondaryBlast) {
        const wispDmg = Math.round(this.calcAttackDamage() * (1.5 + wisp * 0.85));
        this.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 10,
          maxRadius: 110 + wisp * 14,
          color: '#ff7b00',
          life: 0.25
        });
        for (const near of [...this.enemies]) {
          if (Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 115 + wisp * 14) {
            this.damageEnemy(near, wispDmg, false, '#ff7b00', true);
          }
        }
      }

      if (enemy.isElite) {
        const heal = Math.max(8, Math.round(this.maxHp * 0.08));
        this.grantHealingOrShield(heal, false);
        const coreChance = 0.07 * (1 + this.getStack('boss_abyss_miner') * 1.5);
        if (Math.random() < coreChance) {
          this.awardAbyssCores(1);
          this.addFloatingText(enemy.x, enemy.y - 34, '★ +1 SPECIAL CORE!!', '#ffd43b', 1.3);
        } else {
          this.addFloatingText(enemy.x, enemy.y - 26, `ELITE! +${heal}HP`, '#ffd43b', 1.15);
        }
      }

      while (this.exp >= this.expToNext) {
        this.exp -= this.expToNext;
        this.grantLevelUp();
      }

      if (enemy.isBoss) {
        this.runBossKills += 1;
        this.screenShake = 12;
        this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
        this.mortarBombs = [];

        const coreDrop = 1 + Math.floor((this.bossCount - 1) / 2);
        this.awardAbyssCores(coreDrop);
        this.grantLevelUp();

        this.addFloatingText(
          enemy.x,
          enemy.y - 24,
          `GUARDIAN DOWN! +${coreDrop} CORE`,
          '#ffd43b',
          1.3
        );

        const bossRelics = rollBossRelicChoices(this.protocolStacks, 3);
        if (bossRelics.length > 0) {
          this.pendingChoices = bossRelics;
          this.mode = 'boss_reward';
        } else {
          this.mode = 'route';
        }
        this.emitHud();
      }
    } else {
      audio.hit();
    }
  }

  private awardAbyssCores(amount: number): void {
    this.runCores += amount;
    this.save.cores += amount;
    persistSaveData(this.save);
  }

  private grantLevelUp(): void {
    this.level += 1;
    this.expToNext = Math.floor(28 * Math.pow(1.23, this.level - 1));
    this.pendingLevelUps += 1;
    audio.levelUp();
    this.addFloatingText(this.playerX, this.playerY - 40, `LV ${this.level}! SKILL READY`, '#39ff14', 1.15);
    this.emitHud();
  }

  private damagePlayer(rawDamage: number, attacker?: Enemy): void {
    if (this.evadeTimer > 0 || this.hitInvuln > 0) return;

    // PHANTOM PARRY COUNTER!
    if (this.parryTimer > 0) {
      this.executeParryCounter();
      return;
    }

    const fromEliteOrBoss = Boolean(attacker && (attacker.isBoss || attacker.isElite));
    let finalDmg = Math.max(
      1,
      Math.round(rawDamage * (1 - this.calcDamageReduction(fromEliteOrBoss)))
    );

    // TITAN IRON GUARD REFLECT!
    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const exGuard = this.getStack('ex_titan_guard');
      const thornMult = (this.hasSp('sp_bot_1') ? 2.8 : 1.3) * (exGuard > 0 ? 2 : 1);
      const reflectDmg = Math.round(this.calcAttackDamage() * thornMult);
      const targets = attacker ? [attacker] : this.enemies.slice(0, 2);
      for (const t of targets) {
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 8,
          x2: t.x,
          y2: t.y,
          color: '#ffd43b',
          life: 0.2
        });
        this.damageEnemy(t, reflectDmg, false, '#ffd43b');
      }
    }

    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, finalDmg);
      this.shield -= absorbed;
      finalDmg -= absorbed;
      if (finalDmg <= 0) {
        this.hitInvuln = 0.28;
        audio.hit();
        this.addFloatingText(this.playerX, this.playerY - 28, `GUARD -${absorbed}`, '#00f0ff', 1.0);
        this.emitHud();
        return;
      }
    }

    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitInvuln = 0.42;
    this.screenShake = this.guardTimer > 0 ? 4 : 9;
    audio.playerHit();
    this.addFloatingText(
      this.playerX,
      this.playerY - 28,
      `-${finalDmg}`,
      this.guardTimer > 0 ? '#ffd43b' : '#ff3b5c',
      1.15
    );
    this.spawnBurst(this.playerX, this.playerY, '#ff3b5c', 8);

    if (this.hp <= 0) {
      const dios = this.getStack('dios_backup');
      if (dios > 0) {
        this.protocolStacks.dios_backup = dios - 1;
        this.hp = this.maxHp;
        this.hitInvuln = 2.2;
        this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
        this.mortarBombs = [];
        this.shockwaves.push({
          x: this.playerX,
          y: this.playerY,
          radius: 15,
          maxRadius: 320,
          color: '#ffd43b',
          life: 0.5
        });
        audio.levelUp();
        this.addFloatingText(this.playerX + 12, this.playerY - 46, 'DIO BACKUP REVIVE!!', '#ffd43b', 1.3);
        this.emitHud();
        return;
      }

      if (this.getNodeLv('def_3') >= 250 && !this.immortalCoreUsed) {
        this.immortalCoreUsed = true;
        this.hp = 1;
        this.grantHealingOrShield(Math.round(this.maxHp * 0.35), true);
        this.hitInvuln = 2.0;
        audio.justDodge();
        this.addFloatingText(this.playerX + 12, this.playerY - 46, 'IMMORTAL CORE!!', '#39ff14', 1.25);
        this.emitHud();
        return;
      }

      this.handleGameOver();
    }
    this.emitHud();
  }

  private handleGameOver(): void {
    this.mode = 'gameover';
    audio.gameOver();
    this.spawnBurst(this.playerX, this.playerY, '#00f0ff', 26);
    this.spawnBurst(this.playerX, this.playerY, '#ff2a85', 20);

    const finalDepth = Math.floor(this.depth);
    const depthBits = Math.floor(finalDepth * 0.25);
    const totalEarned = Math.max(
      5,
      Math.floor((depthBits + this.runBits) * this.calcMiningMultiplier())
    );
    const isNewBest = finalDepth > this.save.bestDepth;

    this.save.bits += totalEarned;
    this.save.totalRuns += 1;
    this.save.totalKills += this.runKills;
    if (isNewBest) {
      this.save.bestDepth = finalDepth;
    }
    persistSaveData(this.save);

    this.lastRun = {
      characterId: this.activeChar,
      depth: finalDepth,
      kills: this.runKills,
      bossKills: this.runBossKills,
      bitsEarned: totalEarned,
      coresEarned: this.runCores,
      isNewBest,
      level: this.level
    };
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      const life = 0.22 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.floor(Math.random() * 4),
        color,
        life,
        maxLife: life
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.65,
      maxLife: 0.65,
      scale
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.beamEffects.length - 1; i >= 0; i--) {
      this.beamEffects[i].life -= dt;
      if (this.beamEffects[i].life <= 0) this.beamEffects.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].x -= 120 * dt;
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  // === RENDERING (Including Enemy Attack Telegraphs & Stances) ===
  private render(): void {
    const ctx = this.ctx;
    const biome = getBiomeForDepth(this.depth);
    const charSprites = getCharacterSprites(this.activeChar);

    ctx.save();
    if (this.screenShake > 0.5) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(sx, sy);
    }

    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, this.groundY);
    grad.addColorStop(0, biome.bgTop);
    grad.addColorStop(1, biome.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Distant cyber grid
    ctx.strokeStyle = biome.gridColor;
    ctx.lineWidth = 1;
    const gridSpacing = 44;
    const offsetX = -(this.scrollFar % gridSpacing);
    ctx.beginPath();
    for (let x = offsetX; x < this.width; x += gridSpacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.groundY);
    }
    for (let y = 24; y < this.groundY; y += gridSpacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Parallax buildings
    this.renderBuildings(ctx, this.farBuildings, this.scrollFar, biome.buildingFar, biome.accent, 0.28);
    this.renderBuildings(ctx, this.nearBuildings, this.scrollNear, biome.buildingNear, biome.accent, 0.5);

    // Cyber floor
    ctx.fillStyle = '#060914';
    ctx.fillRect(0, this.groundY, this.width, this.height - this.groundY);

    ctx.strokeStyle = biome.floorColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(this.width, this.groundY);
    ctx.stroke();

    ctx.strokeStyle = biome.gridColor;
    ctx.lineWidth = 1;
    const floorStep = 48;
    const fOff = -(this.scrollFloor % floorStep);
    ctx.beginPath();
    for (let x = fOff; x < this.width + floorStep; x += floorStep) {
      ctx.moveTo(x, this.groundY);
      ctx.lineTo(x - 65, this.height);
    }
    for (let row = 1; row <= 4; row++) {
      const y = this.groundY + row * row * 12;
      if (y < this.height) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
    }
    ctx.stroke();

    // === ENEMY TELEGRAPH INDICATORS ===
    this.renderEnemyTelegraphs(ctx);

    // Mortar bombs & ground target rings
    for (const b of this.mortarBombs) {
      ctx.save();
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(b.targetX, b.targetY + 8, b.radius, 12, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 59, 92, 0.3)';
      ctx.beginPath();
      ctx.ellipse(
        b.targetX,
        b.targetY + 8,
        b.radius * Math.min(1, b.progress),
        12 * Math.min(1, b.progress),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Arcing bomb shell
      const bx = b.startX + (b.targetX - b.startX) * b.progress;
      const arcLift = Math.sin(b.progress * Math.PI) * 115;
      const by = b.startY + (b.targetY - b.startY) * b.progress - arcLift;
      ctx.fillStyle = '#ff7b00';
      ctx.fillRect(Math.round(bx - 5), Math.round(by - 5), 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bx - 2), Math.round(by - 2), 4, 4);
      ctx.restore();
    }

    // Singularity gravity wells
    for (const gw of this.gravityWells) {
      ctx.save();
      ctx.fillStyle = 'rgba(138, 43, 226, 0.32)';
      ctx.beginPath();
      ctx.arc(gw.x, gw.y, 38 + Math.sin(this.elapsed * 16) * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Fired laser beams
    for (const bm of this.beamEffects) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bm.life * 4);
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bm.width * 0.38);
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life * 2.4);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Afterimages
    for (const img of this.afterimages) {
      drawSprite(ctx, charSprites.dash, img.x, img.y, 3.5, { alpha: img.life * 2.5 });
    }

    // Player
    if (this.mode !== 'gameover') {
      const blink = this.hitInvuln > 0 && Math.floor(this.elapsed * 22) % 2 === 0;
      const inCombat = this.enemies.length > 0;
      const animRate = inCombat ? 5 : 10;
      const runFrame =
        Math.floor(this.elapsed * animRate) % 2 === 0 ? charSprites.run1 : charSprites.run2;
      const spriteId = this.evadeTimer > 0 ? charSprites.dash : runFrame;

      // Overshield ring
      if (this.shield > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Phantom Parry Stance crescent ring
      if (this.parryTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.playerX + 4, this.playerY, 30, -1.25, 1.25);
        ctx.stroke();
        ctx.restore();
      }

      // Titan Iron Guard golden hexagonal/heavy shield
      if (this.guardTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 212, 59, 0.18)';
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 29, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Skill 2 / Overclock aura
      if (this.skill2Active > 0 || this.overclockBuff > 0) {
        ctx.save();
        ctx.strokeStyle =
          this.overclockBuff > 0
            ? '#ffd43b'
            : this.activeChar === 'phantom'
              ? '#ff2a85'
              : '#39ff14';
        ctx.lineWidth = 2;
        const r =
          this.activeChar === 'phantom' && this.skill2Active > 0
            ? 64
            : 28 + Math.sin(this.elapsed * 16) * 3;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, r, 0, Math.PI * 2);
        ctx.stroke();

        if (this.activeChar === 'phantom' && this.skill2Active > 0) {
          ctx.fillStyle = '#ff2a85';
          for (let b = 0; b < 3; b++) {
            const ba = this.elapsed * 11 + (b * Math.PI * 2) / 3;
            ctx.fillRect(
              this.playerX + Math.cos(ba) * r - 5,
              this.playerY + Math.sin(ba) * r - 5,
              10,
              10
            );
          }
        }
        ctx.restore();
      }

      drawSprite(ctx, spriteId, this.playerX, this.playerY, 3.5, {
        flashWhite: blink,
        alpha: this.evadeTimer > 0 ? 0.85 : 1
      });

      const droneCount = this.getStack('drone');
      for (let i = 0; i < droneCount; i++) {
        const orbitAngle = this.elapsed * 3.2 + (i * Math.PI * 2) / droneCount;
        const dx = this.playerX + Math.cos(orbitAngle) * 38;
        const dy = this.playerY - 26 + Math.sin(orbitAngle) * 18;
        drawSprite(ctx, 'ally_drone', dx, dy, 3);
      }
    }

    // Enemies
    for (const e of this.enemies) {
      const spriteMap: Record<EnemyKind, 'enemy_drone' | 'enemy_rusher' | 'enemy_turret' | 'enemy_shielder' | 'enemy_boss'> = {
        drone: 'enemy_drone',
        rusher: 'enemy_rusher',
        turret: 'enemy_turret',
        shielder: 'enemy_shielder',
        boss: 'enemy_boss'
      };

      if (e.isElite) {
        ctx.save();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, Math.max(e.width, e.height) * 0.62 + Math.sin(this.elapsed * 12) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Shielder frontal barrier visual
      if (e.kind === 'shielder' && e.stunTimer <= 0 && e.attackState === 'idle') {
        ctx.save();
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(e.x - e.width * 0.58, e.y - 18);
        ctx.lineTo(e.x - e.width * 0.58, e.y + 18);
        ctx.stroke();
        ctx.restore();
      }

      const telegraphFlash =
        e.attackState === 'telegraph' && Math.floor(this.elapsed * 18) % 2 === 0;
      const scale = e.isBoss ? 4.2 : e.isElite ? 4.0 : 3.2;
      drawSprite(ctx, spriteMap[e.kind], e.x, e.y, scale, {
        flashWhite: e.hitFlash > 0 || telegraphFlash
      });

      // Stun / Enrage status tag
      if (e.stunTimer > 0) {
        ctx.font = `bold 9px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#00f0ff';
        ctx.textAlign = 'center';
        ctx.fillText('STUN', e.x, e.y - e.height * 0.78);
      } else if (e.enrageTimer > 18) {
        ctx.font = `bold 8px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ff3b5c';
        ctx.textAlign = 'center';
        ctx.fillText('ENRAGE!', e.x, e.y - e.height * 0.78);
      }

      if (!e.isBoss) {
        const bw = e.isElite ? 44 : 34;
        const bx = e.x - bw / 2;
        const by = e.y - e.height * 0.66;
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillStyle = e.isElite ? '#ffd43b' : '#ff2a85';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // Lightning arcs
    for (const arc of this.arcs) {
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      const mx = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 16;
      const my = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 16;
      ctx.lineTo(mx, my);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Projectiles
    for (const p of this.projectiles) {
      if (p.isSlash) {
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, -1.05, 1.05);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        const s = p.radius * 2;
        ctx.fillRect(Math.round(p.x - p.radius), Math.round(p.y - p.radius), s, s);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(
          Math.round(p.x - p.radius * 0.45),
          Math.round(p.y - p.radius * 0.45),
          Math.max(2, s * 0.45),
          Math.max(2, s * 0.45)
        );
      }
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // Floating texts
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `bold ${Math.round(11 * ft.scale)}px 'Press Start 2P', monospace`;
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.restore();
    }

    if (this.bannerTimer > 0 && this.mode === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bannerTimer);
      ctx.fillStyle = 'rgba(5, 10, 24, 0.78)';
      ctx.fillRect(0, this.height * 0.26, this.width, 34);
      ctx.font = `bold 12px 'Press Start 2P', 'DotGothic16', monospace`;
      ctx.fillStyle = biome.accent;
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, this.width / 2, this.height * 0.26 + 22);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderEnemyTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.attackState !== 'telegraph' || e.stunTimer > 0) continue;
      const ratio = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.stateMaxTimer));

      ctx.save();
      if (e.attackType === 'snipe_laser') {
        const angle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
        ctx.strokeStyle = ratio > 0.72 ? '#ffffff' : 'rgba(255, 42, 133, 0.75)';
        ctx.lineWidth = ratio > 0.72 ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x - 10, e.y);
        ctx.lineTo(e.x + Math.cos(angle) * 800, e.y + Math.sin(angle) * 800);
        ctx.stroke();
      } else if (e.attackType === 'boss_beam') {
        ctx.fillStyle = `rgba(255, 59, 92, ${0.18 + ratio * 0.25})`;
        ctx.fillRect(0, e.targetY - 15, e.x - 20, 30);
        ctx.strokeStyle = '#ff3b5c';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, e.targetY - 15, e.x - 20, 30);
        ctx.font = `bold 10px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ffd43b';
        ctx.textAlign = 'center';
        ctx.fillText('! LASER !', (e.x - 20) * 0.45, e.targetY + 4);
      } else if (e.attackType === 'dash_strike' || e.attackType === 'boss_charge') {
        ctx.strokeStyle = 'rgba(255, 59, 92, 0.75)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.y);
        ctx.stroke();

        ctx.font = `bold 11px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ff3b5c';
        ctx.textAlign = 'center';
        ctx.fillText('! CHARGE', e.x, e.y - e.height * 0.8);
      } else if (e.attackType === 'shield_pulse') {
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x - 10, e.y, 155 * ratio, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.attackType === 'burst_fan' || e.attackType === 'boss_barrage') {
        ctx.font = `bold 10px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ff7b00';
        ctx.textAlign = 'center';
        ctx.fillText('!', e.x, e.y - e.height * 0.78);
      }
      ctx.restore();
    }
  }

  private renderBuildings(
    ctx: CanvasRenderingContext2D,
    buildings: Building[],
    scroll: number,
    fill: string,
    windowColor: string,
    windowAlpha: number
  ): void {
    const loopWidth = buildings.reduce((acc, b) => acc + b.w + 18, 0);
    if (loopWidth <= 0) return;

    for (const b of buildings) {
      const x = (((b.x - scroll) % loopWidth) + loopWidth) % loopWidth - 100;
      if (x > this.width + 80) continue;
      const y = this.groundY - b.h;
      ctx.fillStyle = fill;
      ctx.fillRect(Math.floor(x), Math.floor(y), b.w, b.h);

      ctx.save();
      ctx.globalAlpha = windowAlpha;
      ctx.fillStyle = windowColor;
      for (let wy = y + 8; wy < this.groundY - 12; wy += 12) {
        for (let wx = x + 6; wx < x + b.w - 8; wx += 10) {
          if ((b.seed + Math.floor(wx) + Math.floor(wy)) % 3 === 0) {
            ctx.fillRect(Math.floor(wx), Math.floor(wy), 4, 5);
          }
        }
      }
      ctx.restore();
    }
  }

  private emitHud(): void {
    const biome = getBiomeForDepth(this.depth);
    const boss = this.enemies.find((e) => e.isBoss);
    const routeDef = ROUTE_CHOICES.find((r) => r.id === this.activeRoute);
    const skill3Active = Math.max(this.evadeTimer, this.parryTimer, this.guardTimer);

    const snapshot: HudSnapshot = {
      mode: this.mode,
      characterId: this.activeChar,
      hp: Math.ceil(this.hp),
      maxHp: Math.ceil(this.maxHp),
      shield: Math.ceil(this.shield),
      exp: Math.floor(this.exp),
      expToNext: this.expToNext,
      level: this.level,
      depth: Math.floor(this.depth),
      nextBossDepth: this.nextBossDepth,
      biomeName: biome.name,
      biomeAccent: biome.accent,
      inEncounter: this.enemies.length > 0,
      waveEnemiesLeft: this.enemies.length,
      runBits: this.runBits,
      runCores: this.runCores,
      totalBits: this.save.bits,
      totalCores: this.save.cores,
      skill1Cd: this.skill1Cd,
      skill1MaxCd: this.getSkill1MaxCd(),
      skill2Cd: this.skill2Cd,
      skill2MaxCd: this.getSkill2MaxCd(),
      skill3Cd: this.skill3Cd,
      skill3MaxCd: this.getSkill3MaxCd(),
      skill2Active: this.skill2Active,
      skill3Active,
      overclockBuff: this.overclockBuff,
      holdMode: this.holdMode,
      threatLevel: this.threatLevel,
      pendingLevelUps: this.pendingLevelUps,
      activeRouteName: routeDef ? routeDef.tag : 'STANDARD',
      activeBoss: boss
        ? { name: boss.bossName ?? 'GUARDIAN', hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp }
        : null,
      protocolStacks: { ...this.protocolStacks },
      pendingChoices: this.pendingChoices,
      pendingRoutes: ROUTE_CHOICES,
      lastRun: this.lastRun
    };
    this.onHudUpdate(snapshot, this.save);
  }
}
