import { audio } from './audio';
import {
  calcCreditNodeBulk,
  getCharacterDef,
  getCreditNodeDef,
  getPowerupDef,
  getVariantDef,
  hasPowerup,
  isCreditNodeUnlocked,
  isPowerupNodeAvailable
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
  PowerupNodeId,
  Projectile,
  ProtocolDef,
  ProtocolId,
  RouteId,
  RunStats,
  SaveData,
  SlotKey,
  UpgradeId,
  VariantNodeId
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
  private nextWaveDepth = 22;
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
  private fireMaxInterval = 0.35;
  private droneFireTimer = 0;
  private teslaTimer = 0;
  private driveMissileTimer = 0;
  private bladeStormTickTimer = 0;
  private repairHoTTimer = 0;
  private guardRegenTimer = 0;
  private regenAccum = 0;

  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;

  private skill2Active = 0;
  private evadeTimer = 0;
  private parryTimer = 0;
  private parryVariantActive: 0 | 1 | 2 = 0;
  private parryCritBuff = 0;
  private flashCritBuff = 0;
  private guardTimer = 0;
  private guardVariantActive: 0 | 1 | 2 = 0;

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

  private getVariant(slot: SlotKey, charId: CharacterId = this.activeChar): 0 | 1 | 2 {
    return this.getTree(charId).equippedVariants[slot] ?? 0;
  }

  private hasPwr(id: PowerupNodeId, charId: CharacterId = this.activeChar): boolean {
    return hasPowerup(this.getTree(charId), id);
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

  public grantTestResources(): void {
    this.save.bits += 5000;
    this.save.cores += 6;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
  }

  // === Character, Credit Tree, Swappable Variants, and Special Powerups ===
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

  public unlockVariant(charId: CharacterId, variantId: VariantNodeId): boolean {
    const charDef = getCharacterDef(charId);
    const vDef = getVariantDef(charDef, variantId);
    const tree = this.save.charTrees[charId];
    if (tree.unlockedVariants.includes(variantId)) return false;
    if (this.save.cores < vDef.coreCost) return false;

    this.save.cores -= vDef.coreCost;
    tree.unlockedVariants.push(variantId);
    // Auto-equip newly unlocked skill/weapon!
    tree.equippedVariants[vDef.slot] = vDef.variantNum;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public equipVariant(charId: CharacterId, slot: SlotKey, variantNum: 0 | 1 | 2): boolean {
    const tree = this.save.charTrees[charId];
    if (variantNum === 1 && !tree.unlockedVariants.includes(`${slot}_v1` as VariantNodeId)) {
      return false;
    }
    if (variantNum === 2 && !tree.unlockedVariants.includes(`${slot}_v2` as VariantNodeId)) {
      return false;
    }
    tree.equippedVariants[slot] = variantNum;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public unlockPowerup(charId: CharacterId, powerupId: PowerupNodeId): boolean {
    const charDef = getCharacterDef(charId);
    const pDef = getPowerupDef(charDef, powerupId);
    const tree = this.save.charTrees[charId];
    if (tree.unlockedPowerups.includes(powerupId)) return false;
    if (!isPowerupNodeAvailable(tree, pDef)) return false;
    if (this.save.cores < pDef.coreCost) return false;

    this.save.cores -= pDef.coreCost;
    tree.unlockedPowerups.push(powerupId);
    persistSaveData(this.save);
    audio.levelUp();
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

    this.fireMaxInterval = this.calcFireInterval();
    this.fireTimer = this.isChargePrimary() ? this.fireMaxInterval : 0.2;
    this.droneFireTimer = 0;
    this.teslaTimer = 0.5;
    this.driveMissileTimer = 0.35;
    this.bladeStormTickTimer = 0.15;
    this.repairHoTTimer = 0;
    this.guardRegenTimer = 0;
    this.regenAccum = 0;
    this.holdWaveCooldown = 0.5;

    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.skill2Active = 0;
    this.evadeTimer = 0;
    this.parryTimer = 0;
    this.parryVariantActive = 0;
    this.parryCritBuff = 0;
    this.flashCritBuff = 0;
    this.guardTimer = 0;
    this.guardVariantActive = 0;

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

  private isChargePrimary(): boolean {
    return this.getVariant('top') === 1;
  }

  // =========================================================
  // SWAPPABLE SKILL 1 (Mid Row: Default 0 / Peaky 1 / Stable 2)
  // =========================================================
  public triggerSkill1(): void {
    if (this.mode !== 'playing' || this.skill1Cd > 0) return;

    this.skill1Cd = this.getSkill1MaxCd();
    this.applySkillCastBonuses();
    const skillMult = this.calcSkillPowerMultiplier();
    const midVar = this.getVariant('mid');

    if (this.activeChar === 'striker') {
      const exStacks = this.getStack('ex_striker_emp');

      if (midVar === 1) {
        // [1: Peaky] RAILCANNON SNIPE (No bullet clear, huge guaranteed crit piercing beam + 2s stun!)
        audio.emp();
        this.screenShake = 13;
        const { mult: critMult } = this.calcCritStats();
        const railDmg = Math.round(
          this.calcAttackDamage() * 4.8 * critMult * 0.78 * skillMult * (1 + exStacks * 0.8)
        );
        this.beamEffects.push({
          x1: this.playerX + 18,
          y1: this.playerY - 6,
          x2: this.width + 40,
          y2: this.playerY - 6,
          width: 20,
          color: '#ffd43b',
          life: 0.34
        });
        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 2.0);
          this.damageEnemy(e, railDmg, true, '#ffd43b');
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'RAILCANNON!!', '#ffd43b', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] SINGULARITY DOME (Clears bullets + spawns 3.5s pulling gravity field!)
        audio.emp();
        this.screenShake = 10;
        this.clearAllEnemyBullets('#00f0ff');
        const baseDmg = Math.round(
          this.calcAttackDamage() * 2.4 * skillMult * (1 + exStacks * 0.8)
        );
        for (const e of [...this.enemies]) {
          e.slowTimer = Math.max(e.slowTimer, 3.5);
          this.damageEnemy(e, baseDmg, true, '#00f0ff');
        }
        this.gravityWells.push({
          x: Math.min(this.width * 0.66, this.homePlayerX + 225),
          y: this.groundY - 52,
          life: 3.6,
          tickTimer: 0.15,
          damage: Math.max(8, Math.round(baseDmg * 0.38))
        });
        this.addFloatingText(this.playerX + 16, this.playerY - 42, 'SINGULARITY DOME!', '#00f0ff', 1.2);
      } else {
        // [0: Default] EMP BLAST
        audio.emp();
        this.screenShake = 10;
        this.clearAllEnemyBullets('#ff2a85');
        const empDmg = Math.round(
          this.calcAttackDamage() * 3.1 * skillMult * (1 + exStacks * 0.8)
        );
        for (const e of [...this.enemies]) {
          if (exStacks > 0) this.interruptAndStunEnemy(e, 1.5);
          this.damageEnemy(e, empDmg, true, '#ff2a85');
        }
        this.shockwaves.push({
          x: this.playerX,
          y: this.playerY,
          radius: 16,
          maxRadius: Math.max(this.width, this.height) * 0.9,
          color: '#ff2a85',
          life: 0.42
        });
        this.addFloatingText(this.playerX, this.playerY - 40, 'EMP BLAST!', '#ff2a85', 1.2);
      }
    } else if (this.activeChar === 'phantom') {
      const exSlash = this.getStack('ex_phantom_slash');
      const { mult: critMult } = this.calcCritStats();

      if (midVar === 1) {
        // [1: Peaky] SHURA DIMENSION SLASH (Consumes 15% HP, full-screen guaranteed crit + 1.8s stun!)
        const hpCost = Math.floor(this.hp * 0.15);
        this.hp = Math.max(1, this.hp - hpCost);
        audio.emp();
        this.screenShake = 14;
        const dmg = Math.round(
          this.calcAttackDamage() * 5.2 * critMult * 0.78 * skillMult * (1 + exSlash * 0.7)
        );
        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 1.8);
          this.arcs.push({
            x1: this.playerX,
            y1: this.playerY - 12,
            x2: e.x,
            y2: e.y,
            color: '#ff3b5c',
            life: 0.28
          });
          this.damageEnemy(e, dmg, true, '#ff3b5c');
        }
        this.shockwaves.push({
          x: this.width * 0.5,
          y: this.groundY - 45,
          radius: 20,
          maxRadius: this.width * 0.85,
          color: '#ff3b5c',
          life: 0.35
        });
        this.addFloatingText(this.playerX + 14, this.playerY - 44, 'SHURA SLASH!!', '#ff3b5c', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] WARD CRESCENT (Clears bullets + 25% barrier + weakens enemy attack for 4s!)
        audio.emp();
        this.screenShake = 8;
        this.clearAllEnemyBullets('#00f0ff');
        this.grantHealingOrShield(Math.round(this.maxHp * 0.25), true);
        const dmg = Math.round(
          this.calcAttackDamage() * 3.8 * skillMult * (1 + exSlash * 0.7)
        );
        for (const e of [...this.enemies]) {
          e.weakenTimer = Math.max(e.weakenTimer, 4.5);
          this.damageEnemy(e, dmg, true, '#00f0ff');
        }
        this.shockwaves.push({
          x: this.playerX + 50,
          y: this.playerY,
          radius: 18,
          maxRadius: 270,
          color: '#00f0ff',
          life: 0.34
        });
        this.addFloatingText(this.playerX + 12, this.playerY - 42, 'WARD SLASH +SHIELD!', '#00f0ff', 1.2);
      } else {
        // [0: Default] VOID SLASH
        audio.emp();
        this.screenShake = 9;
        const range = 260 + exSlash * 80;
        this.projectiles = this.projectiles.filter((p) => {
          if (p.fromPlayer) return true;
          if (p.x <= this.playerX + range) {
            this.spawnBurst(p.x, p.y, '#ff2a85', 4);
            return false;
          }
          return true;
        });
        const forceCrit = exSlash > 0 || this.parryCritBuff > 0;
        const slashDmg = Math.round(
          this.calcAttackDamage() *
            3.7 *
            skillMult *
            (1 + exSlash * 0.7) *
            (forceCrit ? critMult * 0.75 : 1)
        );
        for (const e of [...this.enemies]) {
          if (e.x <= this.playerX + range) {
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
          maxRadius: 195,
          color: '#ff2a85',
          life: 0.32
        });
        this.addFloatingText(this.playerX + 12, this.playerY - 40, 'VOID SLASH!', '#ff2a85', 1.2);
      }
    } else if (this.activeChar === 'architect') {
      // TITAN Skill 1
      const exSlam = this.getStack('ex_titan_slam');
      if (exSlam > 0) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.1 * exSlam), true);
      }

      if (midVar === 1) {
        // [1: Peaky] PILE BUNKER CRASH (Consumes shield or 12% HP for colossal boss-stunning strike!)
        let consumedBonus = 1.0;
        if (this.shield > 0) {
          consumedBonus += Math.min(1.2, this.shield / Math.max(1, this.maxHp));
          this.shield = 0;
        } else {
          this.hp = Math.max(1, this.hp - Math.floor(this.hp * 0.12));
          consumedBonus += 0.35;
        }
        audio.emp();
        this.screenShake = 16;
        const bunkerDmg = Math.round(
          this.calcAttackDamage() * 5.6 * consumedBonus * skillMult * (1 + exSlam * 0.8)
        );
        this.beamEffects.push({
          x1: this.playerX + 14,
          y1: this.playerY - 4,
          x2: this.playerX + 340,
          y2: this.playerY - 4,
          width: 26,
          color: '#ff7b00',
          life: 0.28
        });
        for (const e of [...this.enemies]) {
          if (e.x <= this.playerX + 350) {
            this.interruptAndStunEnemy(e, 2.2 + exSlam * 0.3);
            this.damageEnemy(e, bunkerDmg, true, '#ff7b00');
          }
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'PILE BUNKER!!', '#ff7b00', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] FORTRESS CANNON (Wide blast + stun + instant 28% overshield!)
        audio.emp();
        this.screenShake = 11;
        this.grantHealingOrShield(Math.round(this.maxHp * 0.28), true);
        const dmg = Math.round(
          this.calcAttackDamage() * 3.8 * skillMult * (1 + exSlam * 0.8)
        );
        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 1.5 + exSlam * 0.3);
          this.damageEnemy(e, dmg, true, '#39ff14');
        }
        this.shockwaves.push({
          x: this.playerX + 40,
          y: this.groundY - 14,
          radius: 16,
          maxRadius: 340,
          color: '#39ff14',
          life: 0.38
        });
        this.addFloatingText(this.playerX + 16, this.playerY - 42, 'BASTION +SHIELD!', '#39ff14', 1.2);
      } else {
        // [0: Default] SHOCK SLAM
        audio.emp();
        this.screenShake = 12;
        const slamDmg = Math.round(
          this.calcAttackDamage() * 3.4 * skillMult * (1 + exSlam * 0.8)
        );
        for (const e of [...this.enemies]) {
          if (e.x <= this.playerX + 295) {
            if (!e.isBoss) {
              this.interruptAndStunEnemy(e, 1.35 + exSlam * 0.35);
              e.x = Math.min(this.width - 45, e.x + 34);
            }
            this.damageEnemy(e, slamDmg, true, '#ffd43b');
          }
        }
        this.shockwaves.push({
          x: this.playerX + 36,
          y: this.groundY - 12,
          radius: 16,
          maxRadius: 260,
          color: '#ffd43b',
          life: 0.36
        });
        this.addFloatingText(this.playerX + 16, this.playerY - 40, 'SHOCK SLAM!', '#ffd43b', 1.2);
      }
    }

    this.emitHud();
  }

  // =========================================================
  // SKILL 2 (DRIVE / STORM / NANO REPAIR + Mid Powerup Synergies)
  // =========================================================
  public triggerSkill2(): void {
    if (this.mode !== 'playing' || this.skill2Cd > 0) return;

    this.skill2Cd = this.getSkill2MaxCd();
    this.applySkillCastBonuses();

    if (this.activeChar === 'striker') {
      const exDrive = this.getStack('ex_striker_drive');
      this.skill2Active = 5.2 + exDrive * 2.5;
      this.driveMissileTimer = 0.12;
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 115,
        color: '#39ff14',
        life: 0.3
      });
      this.addFloatingText(this.playerX, this.playerY - 40, 'OVERDRIVE!!', '#39ff14', 1.2);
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
      const p1Bonus = this.hasPwr('mid_p1') ? 0.14 : 0;
      const pct = 0.35 + p1Bonus;
      const healAmount = Math.round(
        this.maxHp * pct * (1 + (this.calcSkillPowerMultiplier() - 1) * 0.22)
      );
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

  // =========================================================
  // SWAPPABLE SKILL 3 (Bot Row: EVADE / PARRY / GUARD Variants)
  // =========================================================
  public triggerSkill3(): void {
    if (this.mode !== 'playing' || this.skill3Cd > 0) return;

    this.skill3Cd = this.getSkill3MaxCd();
    this.applySkillCastBonuses();
    const botVar = this.getVariant('bot');

    if (this.activeChar === 'striker') {
      // Bot Powerup II fires 3 homing mirage shots on evade!
      if (this.hasPwr('bot_p2') && this.enemies.length > 0) {
        const mDmg = Math.round(this.calcAttackDamage() * 1.45);
        for (let i = 0; i < 3; i++) {
          this.spawnHomingMissile(this.playerX, this.playerY - 12 - i * 5, mDmg, '#00f0ff');
        }
      }

      if (botVar === 2) {
        // [2: Stable] AEGIS BLINK (Long invuln + 20% barrier + clear nearby enemy bullets)
        this.evadeTimer = 0.72;
        this.grantHealingOrShield(Math.round(this.maxHp * 0.2), true);
        this.projectiles = this.projectiles.filter((p) => {
          if (p.fromPlayer) return true;
          if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 220) {
            this.spawnBurst(p.x, p.y, '#00f0ff', 3);
            return false;
          }
          return true;
        });
        audio.justDodge();
        this.addFloatingText(this.playerX, this.playerY - 36, 'BLINK +SHIELD!', '#00f0ff', 1.15);
      } else {
        // [0: Default] EVADE or [1: Peaky] FLASH COUNTER
        const isFlash = botVar === 1;
        this.evadeTimer = isFlash ? 0.34 : 0.48;
        const nearThreat = this.isThreatImminent();

        if (nearThreat) {
          this.overclockBuff = 4.0;
          this.slowMoTimer = 0.15;
          audio.justDodge();

          if (isFlash) {
            this.flashCritBuff = 4.0;
            this.skill1Cd = Math.max(0, this.skill1Cd * 0.5);
            this.skill2Cd = Math.max(0, this.skill2Cd * 0.5);
            this.skill3Cd = Math.max(0.35, this.skill3Cd * 0.35);
            const boltDmg = Math.round(
              this.calcAttackDamage() * 3.8 * this.calcSkillPowerMultiplier()
            );
            for (const e of [...this.enemies]) {
              this.arcs.push({
                x1: this.playerX,
                y1: this.playerY - 12,
                x2: e.x,
                y2: e.y,
                color: '#ffd43b',
                life: 0.24
              });
              this.damageEnemy(e, boltDmg, true, '#ffd43b');
            }
            this.addFloatingText(this.playerX + 12, this.playerY - 44, 'FLASH COUNTER!!', '#ffd43b', 1.3);
          } else {
            this.skill3Cd = Math.max(0.4, this.skill3Cd * 0.52);
            this.addFloatingText(this.playerX + 10, this.playerY - 38, 'JUST EVADE!!', '#ffd43b', 1.25);
          }

          this.shockwaves.push({
            x: this.playerX,
            y: this.playerY,
            radius: 12,
            maxRadius: 120,
            color: '#ffd43b',
            life: 0.3
          });
        } else {
          audio.dash();
          this.addFloatingText(
            this.playerX,
            this.playerY - 28,
            isFlash ? 'FLASH STEP' : 'EVADE!',
            '#00f0ff',
            1.0
          );
        }
      }
      this.spawnBurst(this.playerX - 8, this.playerY, '#00f0ff', 10);
    } else if (this.activeChar === 'phantom') {
      // PARRY SKILL (Default 0 / Peaky 1 ISSEN / Stable 2 AEGIS-P)
      this.parryVariantActive = botVar;
      this.parryTimer = botVar === 1 ? 0.36 : botVar === 2 ? 0.95 : 0.55;
      audio.dash();
      this.addFloatingText(
        this.playerX,
        this.playerY - 32,
        botVar === 1 ? 'ISSEN STANCE!' : botVar === 2 ? 'AEGIS PARRY!' : 'PARRY!',
        '#00f0ff',
        1.05
      );
    } else if (this.activeChar === 'architect') {
      // TITAN GUARD SKILL (Default 0 / Peaky 1 REVENGE / Stable 2 IMMORTAL)
      const exGuard = this.getStack('ex_titan_guard');
      this.guardVariantActive = botVar;
      this.guardTimer =
        (botVar === 1 ? 1.9 : botVar === 2 ? 5.5 : 3.8) + exGuard * 1.4;
      this.guardRegenTimer = 0.5;
      this.grantHealingOrShield(Math.round(this.maxHp * 0.14), true);
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 14,
        maxRadius: 95,
        color: '#ffd43b',
        life: 0.28
      });
      this.addFloatingText(
        this.playerX,
        this.playerY - 38,
        botVar === 1 ? 'REVENGE 90%!' : botVar === 2 ? 'IMMORTAL 80%!' : 'IRON GUARD 75%!',
        '#ffd43b',
        1.15
      );
    }

    this.emitHud();
  }

  private clearAllEnemyBullets(burstColor: string): void {
    for (const p of this.projectiles) {
      if (!p.fromPlayer) this.spawnBurst(p.x, p.y, burstColor, 4);
    }
    this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
  }

  private isThreatImminent(): boolean {
    for (const p of this.projectiles) {
      if (!p.fromPlayer && Math.hypot(p.x - this.playerX, p.y - this.playerY) < 84) {
        return true;
      }
    }
    for (const b of this.mortarBombs) {
      if (b.progress > 0.65 && Math.abs(b.targetX - this.playerX) < b.radius + 30) {
        return true;
      }
    }
    for (const e of this.enemies) {
      if (
        (e.attackState === 'telegraph' && e.stateTimer < 0.36) ||
        e.attackState === 'executing'
      ) {
        return true;
      }
    }
    return false;
  }

  private executeParryCounter(): void {
    const pVar = this.parryVariantActive;
    this.parryTimer = 0;
    this.hitInvuln = 0.7;
    this.slowMoTimer = 0.18;
    this.screenShake = 12;
    audio.justDodge();

    const exParry = this.getStack('ex_phantom_parry');
    const healPct = exParry * 0.12 + (this.hasPwr('bot_p2') ? 0.12 : 0);
    if (healPct > 0) {
      this.grantHealingOrShield(Math.round(this.maxHp * healPct), false);
    }

    if (pVar === 1) {
      // [1: Peaky] ISSEN resets ALL skill cooldowns + 3s 100% crit!
      this.skill1Cd = 0;
      this.skill2Cd = 0;
      this.skill3Cd = 0;
      this.parryCritBuff = 3.2;
    } else {
      this.skill3Cd = Math.max(0.35, this.skill3Cd * 0.25);
    }

    this.projectiles = this.projectiles.filter((p) => {
      if (p.fromPlayer) return true;
      if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 230) {
        this.spawnBurst(p.x, p.y, '#ffd43b', 4);
        return false;
      }
      return true;
    });

    let mult = 5.0 * this.calcSkillPowerMultiplier() * (1 + exParry * 0.85);
    if (pVar === 1) mult *= 2.3;
    if (this.hasPwr('bot_p1')) mult *= 1.5;
    if (this.hasPwr('bot_p2')) mult *= 1.75;
    const counterDmg = Math.round(this.calcAttackDamage() * mult);

    const range = pVar === 1 ? this.width + 80 : 300;
    for (const e of [...this.enemies]) {
      if (e.x <= this.playerX + range) {
        if (!e.isBoss || pVar === 1) {
          this.interruptAndStunEnemy(e, 1.3);
        }
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 8,
          x2: e.x,
          y2: e.y,
          color: '#ffd43b',
          life: 0.26
        });
        this.damageEnemy(e, counterDmg, true, '#ffd43b');
      }
    }

    this.shockwaves.push({
      x: this.playerX + 20,
      y: this.playerY - 6,
      radius: 14,
      maxRadius: pVar === 1 ? 340 : 210,
      color: '#ffd43b',
      life: 0.34
    });
    this.addFloatingText(
      this.playerX + 18,
      this.playerY - 48,
      pVar === 1 ? 'ISSEN COUNTER!!' : 'PARRY COUNTER!!',
      '#ffd43b',
      1.35
    );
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
      if (this.activeChar === 'architect' && this.hasPwr('mid_p2') && overflow > 0) {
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

  // === STAT CALCULATIONS (Credit Tree + Swappable Loadout + Orange Powerups + Protocols) ===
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

    // Orange Primary Power-ups I & II (apply to Default AND Variants 1 & 2!)
    if (this.hasPwr('top_p1')) mult *= 1.45;
    if (this.hasPwr('top_p2')) mult *= 1.65;

    mult *= 1 + this.getStack('overclock') * 0.12;
    mult *= 1 + this.getStack('alien_core') * 0.25;

    if (this.overclockBuff > 0) {
      mult *= this.activeChar === 'striker' && this.hasPwr('bot_p1') ? 1.8 : 1.55;
    }

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      mult *= 1.25 + this.getStack('ex_striker_drive') * 0.35;
    }
    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      if (this.getStack('ex_titan_guard') > 0) {
        mult *= 1 + this.getStack('ex_titan_guard') * 0.45;
      }
      if (this.hasPwr('bot_p2')) {
        mult *= 1.45;
      }
    }

    return flat * mult;
  }

  private calcCritStats(): { chance: number; mult: number } {
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    let chance = this.activeChar === 'phantom' ? 0.15 : 0.07;
    let mult = 1.7;

    if (this.isChargePrimary()) {
      chance += 0.18;
      mult += 0.35;
    }

    if (a2 >= 1) chance += 0.08;
    mult += a2 * 0.004;
    if (a3 >= 150) mult += 0.45;

    chance += this.getStack('crit') * 0.12;
    mult += this.getStack('crit') * 0.2;
    chance += this.getStack('vampiric') * 0.06;
    chance += this.getStack('boss_shatter_spine') * 0.15;

    if (this.flashCritBuff > 0) chance += 0.45;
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

    if (this.hasPwr('mid_p1')) mult *= 1.45;
    if (this.hasPwr('mid_p2')) mult *= 1.65;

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
    if (this.hasPwr('mid_p1')) factor *= 0.86;
    factor *= Math.pow(0.85, this.getStack('emp_boost'));
    factor *= Math.pow(0.72, this.getStack('alien_core'));
    return Math.max(0.24, factor);
  }

  private calcFireInterval(): number {
    const charDef = getCharacterDef(this.activeChar);
    const s1 = this.getNodeLv('skl_1');
    const s3 = this.getNodeLv('skl_3');
    const topVar = this.getVariant('top');

    // Base interval changes dramatically based on equipped Primary Variant!
    let baseInterval = charDef.baseFireInterval;
    if (topVar === 1) {
      // [1: Peaky] Charge Laser / Iai Slash / Siege Cannon -> deliberate heavy charge!
      baseInterval =
        this.activeChar === 'architect' ? 1.18 : this.activeChar === 'phantom' ? 0.95 : 0.98;
    } else if (topVar === 2) {
      // [2: Stable] Twin Homing / Twinblade Fury / Vulcan Gatling -> faster firing!
      baseInterval =
        this.activeChar === 'architect'
          ? 0.22
          : this.activeChar === 'phantom'
            ? 0.21
            : 0.31;
    }

    let speedMult =
      1 +
      this.save.upgrades.clock * 0.08 +
      s1 * 0.005 +
      this.getStack('overclock') * 0.18 +
      this.getStack('boss_overload_core') * 0.25;

    if (s1 >= 50) speedMult += 0.14;
    if (s3 >= 1) speedMult += 0.25;
    if (this.hasPwr('top_p1')) speedMult *= 1.2;

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      speedMult *= 1.85;
    }
    if (this.activeChar === 'phantom' && this.skill2Active > 0) {
      speedMult *= 1.4;
    }
    if (this.overclockBuff > 0) {
      speedMult *= 1.3;
    }

    const minCap = topVar === 1 ? 0.28 : 0.065;
    return Math.max(minCap, baseInterval / speedMult);
  }

  private calcDamageReduction(fromEliteOrBoss = false): number {
    const d2 = this.getNodeLv('def_2');
    const d3 = this.getNodeLv('def_3');

    let red = Math.min(0.45, this.save.upgrades.firewall * 0.03) + Math.min(0.18, d2 * 0.001);
    if (d2 >= 1) red += 0.08;
    if (fromEliteOrBoss && d3 >= 1) red += 0.15;

    if (this.activeChar === 'architect' && this.hasPwr('bot_p1')) {
      red += 0.12;
    }

    let remain = Math.max(0.2, 1 - red);

    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const guardCut =
        this.guardVariantActive === 1
          ? 0.9
          : this.guardVariantActive === 2
            ? 0.8
            : 0.75;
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
    const midVar = this.getVariant('mid');
    let base = def.skill1Cd;
    if (midVar === 1 || midVar === 2) {
      const vDef = getVariantDef(def, midVar === 1 ? 'mid_v1' : 'mid_v2');
      if (vDef.cdOverride) base = vDef.cdOverride;
    }
    return Math.max(2.0, base * this.calcSkillCooldownFactor());
  }

  private getSkill2MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    return Math.max(2.6, def.skill2Cd * this.calcSkillCooldownFactor());
  }

  private getSkill3MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    const botVar = this.getVariant('bot');
    let base = def.skill3Cd;
    if (botVar === 1 || botVar === 2) {
      const vDef = getVariantDef(def, botVar === 1 ? 'bot_v1' : 'bot_v2');
      if (vDef.cdOverride) base = vDef.cdOverride;
    }

    let cd = base * (1 - this.save.upgrades.phase * 0.03);
    cd *= Math.pow(0.85, this.getStack('energy_drink'));
    if (this.hasPwr('bot_p1')) cd *= 0.8;
    if (this.activeChar === 'striker' && this.hasPwr('bot_p2')) cd *= 0.78;
    cd *= this.calcSkillCooldownFactor();
    return Math.max(0.55, cd);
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

    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - rawDt);
    if (this.skill2Cd > 0) this.skill2Cd = Math.max(0, this.skill2Cd - rawDt);
    if (this.skill3Cd > 0) this.skill3Cd = Math.max(0, this.skill3Cd - rawDt);
    if (this.skill2Active > 0) this.skill2Active = Math.max(0, this.skill2Active - rawDt);
    if (this.evadeTimer > 0) this.evadeTimer = Math.max(0, this.evadeTimer - dt);

    // Parry stance countdown (Variant 2 Aegis Parry refunds shield + 50% CD if unused!)
    if (this.parryTimer > 0) {
      this.parryTimer = Math.max(0, this.parryTimer - rawDt);
      if (this.parryTimer <= 0 && this.parryVariantActive === 2) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.14), true);
        this.skill3Cd *= 0.5;
        this.addFloatingText(this.playerX, this.playerY - 32, 'GUARD REFUND!', '#00f0ff', 0.95);
      }
    }

    if (this.parryCritBuff > 0) this.parryCritBuff = Math.max(0, this.parryCritBuff - rawDt);
    if (this.flashCritBuff > 0) this.flashCritBuff = Math.max(0, this.flashCritBuff - rawDt);
    if (this.guardTimer > 0) {
      this.guardTimer = Math.max(0, this.guardTimer - rawDt);
      // Titan Variant 2 Immortal Fortress heals HP while guarding!
      if (this.activeChar === 'architect' && this.guardVariantActive === 2) {
        this.guardRegenTimer -= dt;
        if (this.guardRegenTimer <= 0) {
          this.guardRegenTimer = 0.5;
          this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * 0.025)), false);
        }
      }
    }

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

    if (this.holdMode && !activeBoss) {
      this.threatLevel = Math.min(5, this.threatLevel + dt * 0.12);
    } else if (!inEncounter) {
      this.threatLevel = Math.max(0, this.threatLevel - dt * 0.2);
    }

    if (!inEncounter) {
      this.playerX += (this.homePlayerX - this.playerX) * Math.min(1, dt * 10);

      if (!this.holdMode) {
        const marchScroll = 185 * (this.evadeTimer > 0 ? 1.6 : 1.0);
        this.scrollFar += marchScroll * 0.18 * dt;
        this.scrollNear += marchScroll * 0.45 * dt;
        this.scrollFloor += marchScroll * 1.1 * dt;

        this.depth += 24.0 * dt;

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
        this.holdWaveCooldown -= dt;
        if (this.holdWaveCooldown <= 0) {
          this.spawnEncounterWave();
          this.holdWaveCooldown = 0.8;
        }
      }
    } else {
      this.updatePlayerCombatPosition(dt);
    }

    if (this.evadeTimer > 0 && Math.random() < 0.6) {
      this.afterimages.push({ x: this.playerX, y: this.playerY, life: 0.2 });
    }

    // Auto-fire / Charge primary weapon
    this.fireMaxInterval = this.calcFireInterval();
    if (inEncounter) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.firePlayerWeapon();
        this.fireTimer = this.fireMaxInterval;
      }
    } else if (this.isChargePrimary()) {
      // Pre-charge half way while marching
      this.fireTimer = Math.max(this.fireMaxInterval * 0.45, this.fireTimer - dt * 0.5);
    }

    // Striker Mid Powerup II: auto-missiles during OVERDRIVE
    if (
      this.activeChar === 'striker' &&
      this.skill2Active > 0 &&
      this.hasPwr('mid_p2') &&
      inEncounter
    ) {
      this.driveMissileTimer -= dt;
      if (this.driveMissileTimer <= 0) {
        this.driveMissileTimer = 0.36;
        this.spawnHomingMissile(
          this.playerX + 10,
          this.playerY - 18,
          Math.round(this.calcAttackDamage() * 1.65),
          '#39ff14'
        );
      }
    }

    if (this.activeChar === 'phantom' && this.skill2Active > 0) {
      this.updateBladeStorm(dt);
    }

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

    const meleeReach = this.hasPwr('top_p1') ? 66 : 50;
    const desiredX = Math.max(
      this.homePlayerX,
      Math.min(this.width * 0.62, frontEnemy.homeX - meleeReach)
    );
    const diff = desiredX - this.playerX;
    if (Math.abs(diff) > 3) {
      this.playerX += diff * Math.min(1, dt * 9);
    }
  }

  // === WAVE SPAWNING ===
  private spawnEncounterWave(): void {
    const d = this.depth;
    const waveSize = d < 180 ? 2 : d < 650 ? 3 : 3 + (Math.random() < 0.45 ? 1 : 0);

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

    const hpScale = (1 + d / 210 + Math.pow(d / 620, 1.55)) * threatMult * routeHpMult;
    const dmgScale = (1 + d / 340 + Math.pow(d / 900, 1.35)) * threatMult * routeDmgMult;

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
      weakenTimer: 0,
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
      weakenTimer: 0,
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

  // === ENEMY AI ===
  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.weakenTimer > 0) e.weakenTimer = Math.max(0, e.weakenTimer - dt);

      e.enrageTimer += dt;
      const enrageMult = e.enrageTimer > 18 ? 1.45 : 1.0;

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      const speedMult = (e.slowTimer > 0 ? 0.55 : 1.0) * enrageMult;
      e.phase += dt * 2.8 * speedMult;

      if (e.attackState !== 'executing' && e.x > e.homeX + 4) {
        e.x -= 260 * dt;
        continue;
      }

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
    const weakenFactor = e.weakenTimer > 0 ? 0.75 : 1.0;
    const dmg = Math.round(e.damage * enrageMult * weakenFactor);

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
    const weakenFactor = e.weakenTimer > 0 ? 0.75 : 1.0;
    e.stateTimer -= dt;
    const progress = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.stateMaxTimer));

    if (progress < 0.55) {
      const t = progress / 0.55;
      e.x = e.homeX + (e.targetX + 16 - e.homeX) * t;
      if (
        progress > 0.35 &&
        Math.hypot(e.x - this.playerX, e.y - this.playerY) < e.width * 0.6 + 26
      ) {
        const dmg = Math.round(
          e.damage * (e.isBoss ? 1.5 : 1.25) * enrageMult * weakenFactor
        );
        this.damagePlayer(dmg, e);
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

  // =========================================================
  // SWAPPABLE PRIMARY WEAPONS (Default 0 / Peaky 1 / Stable 2)
  // =========================================================
  private firePlayerWeapon(): void {
    const target = this.findClosestEnemy(this.playerX, this.playerY);
    if (!target) return;

    const topVar = this.getVariant('top');
    const a1 = this.getNodeLv('atk_1');
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    const extraCount =
      this.getStack('multishot') +
      this.getStack('boss_overload_core') +
      (a2 >= 75 ? 1 : 0);

    const { chance: critChance, mult: critMult } = this.calcCritStats();
    const isCrit = Math.random() < critChance;
    const baseAttack = this.calcAttackDamage() * (isCrit ? critMult : 1);

    // ---------------------------------------------------------
    // 1. STRIKER PRIMARIES: Pulse (0) / Charge Laser (1) / Twin Homing (2)
    // ---------------------------------------------------------
    if (this.activeChar === 'striker') {
      if (topVar === 1) {
        // [1: Peaky] CHARGE BUSTER LASER (Instant full-screen piercing beam!)
        const beamCount = 1 + extraCount;
        const beamDmg = Math.round(baseAttack * 3.7);
        this.screenShake = Math.max(this.screenShake, 5);
        const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));

        for (let i = 0; i < beamCount; i++) {
          const a = baseAngle + (i - (beamCount - 1) / 2) * 0.08;
          const endX = this.playerX + 18 + Math.cos(a) * 950;
          const endY = this.playerY - 4 + Math.sin(a) * 950;
          this.beamEffects.push({
            x1: this.playerX + 18,
            y1: this.playerY - 4,
            x2: endX,
            y2: endY,
            width: isCrit ? 16 : 12,
            color: isCrit ? '#ffd43b' : '#00f0ff',
            life: 0.24
          });

          for (const e of [...this.enemies]) {
            if (
              this.pointToSegmentDist(e.x, e.y, this.playerX + 18, this.playerY - 4, endX, endY) <
              e.height * 0.65 + 14
            ) {
              this.applyDirectWeaponHitEffects(e, beamDmg, isCrit);
            }
          }
        }
        audio.emp();
        return;
      }

      if (topVar === 2) {
        // [2: Stable] HOMING TWIN LASER (2+ homing piercing laser bolts, higher DPS than default!)
        const count = 2 + extraCount;
        const dmg = Math.round(baseAttack * 0.85);
        const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
        for (let i = 0; i < count; i++) {
          const a = baseAngle + (i - (count - 1) / 2) * 0.16;
          this.projectiles.push({
            x: this.playerX + 18,
            y: this.playerY - 4,
            vx: Math.cos(a) * 590,
            vy: Math.sin(a) * 590,
            radius: isCrit ? 6 : 4.5,
            damage: dmg,
            fromPlayer: true,
            color: isCrit ? '#ffd43b' : '#39ff14',
            pierceLeft: 1 + this.getStack('pierce') + (a3 >= 150 ? 1 : 0),
            chainCount: this.getStack('chain'),
            isCrit,
            homing: true,
            hitIds: new Set<number>()
          });
        }
        audio.shoot();
        return;
      }

      // [0: Default] Rapid Pulse Rifle
      const count = 1 + extraCount;
      const dmg = Math.round(baseAttack);
      const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
      const speed = 530 * (a1 >= 50 ? 1.15 : 1.0) * (1 + this.getStack('pierce') * 0.15);
      let pierce = this.getStack('pierce') + (a3 >= 150 ? 1 : 0);
      if (this.skill2Active > 0 && this.getStack('ex_striker_drive') > 0) pierce += 1;

      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.11;
        this.projectiles.push({
          x: this.playerX + 18,
          y: this.playerY - 4,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: isCrit ? 6 : 4.5,
          damage: dmg,
          fromPlayer: true,
          color: isCrit ? '#ffd43b' : this.skill2Active > 0 ? '#39ff14' : '#00f0ff',
          pierceLeft: pierce,
          chainCount: this.getStack('chain'),
          isCrit,
          hitIds: new Set<number>()
        });
      }
      audio.shoot();
      return;
    }

    // ---------------------------------------------------------
    // 2. PHANTOM PRIMARIES: Plasma Slash (0) / Charge Iai (1) / Twinblade Lifesteal (2)
    // ---------------------------------------------------------
    if (this.activeChar === 'phantom') {
      const meleeRange = this.hasPwr('top_p1') ? 140 : 102;
      if (Math.abs(target.x - this.playerX) > meleeRange + 28) return;

      if (topVar === 1) {
        // [1: Peaky] CHARGE IAI SLASH (Massive wide cleave!)
        const iaiDmg = Math.round(baseAttack * 3.5);
        this.screenShake = Math.max(this.screenShake, 6);
        this.beamEffects.push({
          x1: this.playerX + 8,
          y1: this.playerY - 8,
          x2: this.playerX + 240,
          y2: this.playerY - 8,
          width: 14,
          color: isCrit ? '#ffd43b' : '#ff2a85',
          life: 0.2
        });
        for (let i = 0; i < 1 + extraCount; i++) {
          this.projectiles.push({
            x: this.playerX + 34 + i * 14,
            y: target.y,
            vx: 360,
            vy: 0,
            radius: 26,
            damage: iaiDmg,
            fromPlayer: true,
            color: isCrit ? '#ffd43b' : '#ff2a85',
            pierceLeft: 5,
            chainCount: this.getStack('chain'),
            isCrit,
            isSlash: true,
            life: 0.24,
            hitIds: new Set<number>()
          });
        }
      } else if (topVar === 2) {
        // [2: Stable] TWINBLADE LIFESTEAL FURY (2 rapid slashes + guaranteed HP leech!)
        const count = 2 + extraCount;
        const dmg = Math.round(baseAttack * 0.72);
        this.grantHealingOrShield(2, false);
        for (let i = 0; i < count; i++) {
          this.projectiles.push({
            x: this.playerX + 24 + i * 9,
            y: target.y + (i - (count - 1) / 2) * 10,
            vx: 280,
            vy: 0,
            radius: 17,
            damage: dmg,
            fromPlayer: true,
            color: isCrit ? '#ffd43b' : '#39ff14',
            pierceLeft: 3,
            chainCount: this.getStack('chain'),
            isCrit,
            isSlash: true,
            life: 0.18,
            hitIds: new Set<number>()
          });
        }
      } else {
        // [0: Default] Standard Plasma Slash
        const count = 1 + extraCount;
        const dmg = Math.round(baseAttack);
        for (let i = 0; i < count; i++) {
          this.projectiles.push({
            x: this.playerX + 26 + i * 10,
            y: target.y + (i - (count - 1) / 2) * 12,
            vx: 260,
            vy: 0,
            radius: 15,
            damage: dmg,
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
      }

      // Top Powerup II sends an extra long-range sword wave toward backline!
      if (this.hasPwr('top_p2')) {
        this.projectiles.push({
          x: this.playerX + 28,
          y: this.playerY - 6,
          vx: 520,
          vy: 0,
          radius: 14,
          damage: Math.round(baseAttack * 0.65),
          fromPlayer: true,
          color: '#00f0ff',
          pierceLeft: 3,
          chainCount: 0,
          isSlash: true,
          life: 0.8,
          hitIds: new Set<number>()
        });
      }

      audio.shoot();
      return;
    }

    // ---------------------------------------------------------
    // 3. TITAN PRIMARIES: Buster Cannon (0) / Charge Siege Cannon (1) / Vulcan Gatling (2)
    // ---------------------------------------------------------
    const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
    const splashBoost = this.hasPwr('top_p1') ? 1.25 : 1.0;

    if (topVar === 1) {
      // [1: Peaky] CHARGE SIEGE CANNON (Colossal explosive shell + knockback!)
      const count = 1 + extraCount;
      const siegeDmg = Math.round(baseAttack * 3.8);
      this.screenShake = Math.max(this.screenShake, 7);
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.1;
        this.projectiles.push({
          x: this.playerX + 20,
          y: this.playerY - 6,
          vx: Math.cos(a) * 480,
          vy: Math.sin(a) * 480,
          radius: 11,
          damage: siegeDmg,
          fromPlayer: true,
          color: '#ff7b00',
          pierceLeft: 0,
          chainCount: this.getStack('chain'),
          isCrit,
          splashRadius: Math.round(115 * splashBoost),
          hitIds: new Set<number>()
        });
      }
      audio.emp();
      return;
    }

    if (topVar === 2) {
      // [2: Stable] VULCAN GRENADE GATLING (High-ROF mini-explosive stream!)
      const count = 1 + extraCount;
      const vulcanDmg = Math.round(baseAttack * 0.72);
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.1 + (Math.random() - 0.5) * 0.06;
        this.projectiles.push({
          x: this.playerX + 20,
          y: this.playerY - 4,
          vx: Math.cos(a) * 540,
          vy: Math.sin(a) * 540,
          radius: 5.5,
          damage: vulcanDmg,
          fromPlayer: true,
          color: isCrit ? '#ffd43b' : '#39ff14',
          pierceLeft: this.getStack('pierce'),
          chainCount: this.getStack('chain'),
          isCrit,
          splashRadius: Math.round(44 * splashBoost),
          hitIds: new Set<number>()
        });
      }
      audio.shoot();
      return;
    }

    // [0: Default] Heavy Buster Cannon
    const count = 1 + extraCount;
    const dmg = Math.round(baseAttack);
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i - (count - 1) / 2) * 0.11;
      this.projectiles.push({
        x: this.playerX + 18,
        y: this.playerY - 4,
        vx: Math.cos(a) * 440,
        vy: Math.sin(a) * 440,
        radius: 7.5,
        damage: dmg,
        fromPlayer: true,
        color: isCrit ? '#ffd43b' : '#39ff14',
        pierceLeft: this.getStack('pierce') + (a3 >= 150 ? 1 : 0),
        chainCount: this.getStack('chain'),
        isCrit,
        splashRadius: Math.round(62 * splashBoost),
        hitIds: new Set<number>()
      });
    }
    audio.shoot();
  }

  private applyDirectWeaponHitEffects(target: Enemy, dmg: number, isCrit: boolean): void {
    this.damageEnemy(target, dmg, isCrit, isCrit ? '#ffd43b' : '#00f0ff');
    const chain = this.getStack('chain');
    if (chain > 0) {
      this.triggerChainLightning(target, Math.round(dmg * 0.65), chain);
    }
    const atg = this.getStack('atg_missile');
    if (atg > 0 && Math.random() < 0.25) {
      this.spawnHomingMissile(
        this.playerX + 10,
        this.playerY - 18,
        Math.round(this.calcAttackDamage() * (1.8 + atg * 0.75)),
        '#39ff14'
      );
    }
  }

  private updateBladeStorm(dt: number): void {
    const radius = 68;
    if (this.hasPwr('mid_p2')) {
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < radius + 14) {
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
        if (dist > 12 && dist < 245 && !e.isBoss) {
          e.x += (dx / dist) * 115 * dt;
          e.y += (dy / dist) * 65 * dt;
        }
      }

      gw.tickTimer -= dt;
      if (gw.tickTimer <= 0) {
        gw.tickTimer = 0.35;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 155) {
            this.damageEnemy(e, gw.damage, false, '#00f0ff');
          }
        }
      }

      if (gw.life <= 0) {
        this.shockwaves.push({
          x: gw.x,
          y: gw.y,
          radius: 10,
          maxRadius: 175,
          color: '#00f0ff',
          life: 0.35
        });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 180) {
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
      if (vamp > 0) {
        this.grantHealingOrShield(vamp * 2, false);
      }
    }

    // Striker / Titan Top Powerup II bonus spark / napalm blast on hit!
    if (this.hasPwr('top_p2') && !p.homing) {
      const bonusDmg = Math.max(4, Math.round(dmg * 0.35));
      if (this.activeChar === 'striker') {
        this.triggerChainLightning(target, bonusDmg, 1);
      } else if (this.activeChar === 'architect') {
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - target.x, other.y - target.y) <= 75) {
            this.damageEnemy(other, bonusDmg, false, '#ff7b00');
          }
        }
      }
    }

    if (p.splashRadius) {
      const splashDmg = Math.max(4, Math.round(dmg * 0.62));
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: p.splashRadius,
        color: p.color,
        life: 0.16
      });
      if (p.splashRadius >= 100 && !target.isBoss) {
        target.x = Math.min(this.width - 45, target.x + 22);
      }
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
          this.addFloatingText(enemy.x, enemy.y - 34, '★ +1 SPECIAL ITEM!!', '#ffd43b', 1.3);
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
          `GUARDIAN DOWN! +${coreDrop}★`,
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

    if (this.parryTimer > 0) {
      this.executeParryCounter();
      return;
    }

    const fromEliteOrBoss = Boolean(attacker && (attacker.isBoss || attacker.isElite));
    let finalDmg = Math.max(
      1,
      Math.round(rawDamage * (1 - this.calcDamageReduction(fromEliteOrBoss)))
    );

    // TITAN GUARD REFLECT (Variant 1 REVENGE fires a colossal laser across ALL enemies!)
    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const exGuard = this.getStack('ex_titan_guard');
      const pwrMult = this.hasPwr('bot_p2') ? 2.2 : 1.0;

      if (this.guardVariantActive === 1) {
        const revDmg = Math.round(
          (this.calcAttackDamage() * 4.2 + rawDamage * 2.5) * pwrMult * (exGuard > 0 ? 1.8 : 1)
        );
        this.beamEffects.push({
          x1: this.playerX + 16,
          y1: this.playerY - 6,
          x2: this.width + 40,
          y2: this.playerY - 6,
          width: 18,
          color: '#ffd43b',
          life: 0.25
        });
        for (const e of [...this.enemies]) {
          this.damageEnemy(e, revDmg, true, '#ffd43b');
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'REVENGE BEAM!!', '#ffd43b', 1.25);
      } else {
        const reflectDmg = Math.round(
          this.calcAttackDamage() * 1.45 * pwrMult * (exGuard > 0 ? 2 : 1)
        );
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

  // === RENDERING ===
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

    const grad = ctx.createLinearGradient(0, 0, 0, this.groundY);
    grad.addColorStop(0, biome.bgTop);
    grad.addColorStop(1, biome.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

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

    this.renderBuildings(ctx, this.farBuildings, this.scrollFar, biome.buildingFar, biome.accent, 0.28);
    this.renderBuildings(ctx, this.nearBuildings, this.scrollNear, biome.buildingNear, biome.accent, 0.5);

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

    this.renderEnemyTelegraphs(ctx);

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

      const bx = b.startX + (b.targetX - b.startX) * b.progress;
      const arcLift = Math.sin(b.progress * Math.PI) * 115;
      const by = b.startY + (b.targetY - b.startY) * b.progress - arcLift;
      ctx.fillStyle = '#ff7b00';
      ctx.fillRect(Math.round(bx - 5), Math.round(by - 5), 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bx - 2), Math.round(by - 2), 4, 4);
      ctx.restore();
    }

    for (const gw of this.gravityWells) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.24)';
      ctx.beginPath();
      ctx.arc(gw.x, gw.y, 40 + Math.sin(this.elapsed * 16) * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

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
      ctx.lineWidth = Math.max(2, bm.width * 0.4);
      ctx.stroke();
      ctx.restore();
    }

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

      // Primary Charge visual orb & gauge when using Charge Variant 1!
      if (inCombat && this.isChargePrimary()) {
        const chargeRatio = Math.max(
          0,
          Math.min(1, 1 - this.fireTimer / Math.max(0.1, this.fireMaxInterval))
        );
        ctx.save();
        const orbColor =
          this.activeChar === 'phantom'
            ? '#ff2a85'
            : this.activeChar === 'architect'
              ? '#ff7b00'
              : '#00f0ff';
        ctx.fillStyle = orbColor;
        ctx.globalAlpha = 0.55 + chargeRatio * 0.45;
        ctx.beginPath();
        ctx.arc(this.playerX + 18, this.playerY - 5, 3 + chargeRatio * 8, 0, Math.PI * 2);
        ctx.fill();

        // Charge mini-bar above head
        const bw = 28;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(this.playerX - bw / 2, this.playerY - 31, bw, 4);
        ctx.fillStyle = orbColor;
        ctx.fillRect(this.playerX - bw / 2, this.playerY - 31, bw * chargeRatio, 4);
        ctx.restore();
      }

      if (this.shield > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.parryTimer > 0) {
        ctx.save();
        ctx.strokeStyle = this.parryVariantActive === 1 ? '#ffd43b' : '#00f0ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(this.playerX + 4, this.playerY, 30, -1.25, 1.25);
        ctx.stroke();
        ctx.restore();
      }

      if (this.guardTimer > 0) {
        ctx.save();
        ctx.fillStyle =
          this.guardVariantActive === 1
            ? 'rgba(255, 59, 92, 0.2)'
            : 'rgba(255, 212, 59, 0.18)';
        ctx.strokeStyle = this.guardVariantActive === 1 ? '#ff3b5c' : '#ffd43b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 29, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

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

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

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
    const chargeRatio =
      this.enemies.length > 0 && this.isChargePrimary()
        ? Math.max(0, Math.min(1, 1 - this.fireTimer / Math.max(0.1, this.fireMaxInterval)))
        : 0;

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
      primaryChargeRatio: chargeRatio,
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
