import { audio } from './audio';
import {
   EVOLUTIONS,
  TREE_MAX_LEVEL,
  calcBulkUpgrade,
  getBranchLevel,
  getCharacterDef,
  hasActiveEvo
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
  AllyTurret,
  CharacterId,
  CharacterTreeState,
  Enemy,
  EnemyKind,
  EvolutionId,
  FloatingText,
  GameMode,
  GravityWell,
  HudSnapshot,
  Particle,
  Projectile,
  ProtocolDef,
  ProtocolId,
  RouteId,
  RunStats,
  SaveData,
  TreeBranchId,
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
  private playerX = 110;
  private playerY = 310;
  private hp = 100;
  private maxHp = 100;
  private shield = 0;
  private exp = 0;
  private expToNext = 30;
  private level = 1;
  private depth = 0;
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

  // Cooldowns & buffs
  private fireTimer = 0;
  private droneFireTimer = 0;
  private teslaTimer = 0;
  private berserkMissileTimer = 0;
  private bladeStormTickTimer = 0;
  private regenAccum = 0;

  private dashTimer = 0;
  private dashCd = 0;
  private skillACd = 0;
  private skillBCd = 0;
  private skillBActive = 0;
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
  private turrets: AllyTurret[] = [];
  private gravityWells: GravityWell[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private arcs: LightningArc[] = [];
  private shockwaves: Shockwave[] = [];
  private afterimages: Afterimage[] = [];
  private spawnTimer = 1.0;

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
    this.playerX = Math.max(62, Math.min(165, Math.floor(this.width * 0.19)));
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

  private isEvoActive(id: EvolutionId): boolean {
    return hasActiveEvo(this.getTree(this.activeChar), id);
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

  // Character & Skill Tree Management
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

  public upgradeTreeBranch(charId: CharacterId, branchId: TreeBranchId, requestedCount: number): boolean {
    const tree = this.save.charTrees[charId];
    const currentLv = tree.branches[branchId] ?? 0;
    const { levelsToBuy, totalCost } = calcBulkUpgrade(
      currentLv,
      TREE_MAX_LEVEL,
      this.save.bits,
      requestedCount
    );
    if (levelsToBuy <= 0 || this.save.bits < totalCost) return false;

    this.save.bits -= totalCost;
    tree.branches[branchId] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public unlockEvolution(charId: CharacterId, evoId: EvolutionId): boolean {
    const evo = EVOLUTIONS.find((e) => e.id === evoId && e.characterId === charId);
    if (!evo) return false;
    const tree = this.save.charTrees[charId];
    if (tree.unlockedEvolutions.includes(evoId)) return false;
    if ((tree.branches[evo.reqBranch] ?? 0) < evo.reqLevel) return false;
    if (this.save.cores < evo.coreCost) return false;

    this.save.cores -= evo.coreCost;
    tree.unlockedEvolutions.push(evoId);
    if (!tree.activeEvolutions.includes(evoId)) {
      tree.activeEvolutions.push(evoId);
    }
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public toggleEvolution(charId: CharacterId, evoId: EvolutionId): boolean {
    const tree = this.save.charTrees[charId];
    if (!tree.unlockedEvolutions.includes(evoId)) return false;
    const idx = tree.activeEvolutions.indexOf(evoId);
    if (idx >= 0) {
      tree.activeEvolutions.splice(idx, 1);
    } else {
      tree.activeEvolutions.push(evoId);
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

  public startRun(): void {
    this.activeChar = this.save.selectedChar;
    this.mode = 'playing';
    this.depth = 0;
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

    this.fireTimer = 0;
    this.droneFireTimer = 0;
    this.teslaTimer = 0.5;
    this.berserkMissileTimer = 0.35;
    this.bladeStormTickTimer = 0.15;
    this.regenAccum = 0;

    this.dashTimer = 0;
    this.dashCd = 0;
    this.skillACd = 0;
    this.skillBCd = 0;
    this.skillBActive = 0;
    this.overclockBuff = 0;
    this.hitInvuln = 0;
    this.screenShake = 0;
    this.slowMoTimer = 0;

    this.enemies = [];
    this.projectiles = [];
    this.turrets = [];
    this.gravityWells = [];
    this.particles = [];
    this.floatingTexts = [];
    this.arcs = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.spawnTimer = 0.7;
    this.lastBiomeId = BIOMES[0].id;

    const charDef = getCharacterDef(this.activeChar);
    this.showBanner(`${charDef.name} DIVE // LAYER 01`);
    this.emitHud();
  }

  public triggerDash(): void {
    if (this.mode !== 'playing' || this.dashCd > 0) return;

    const agilityLv = getBranchLevel(this.getTree(), 'agility');
    const phaseLv = this.save.upgrades.phase;
    const milestoneBonus = agilityLv >= 25 ? 0.08 : 0;
    const archBonus = this.activeChar === 'architect' ? 0.06 : 0;
    this.dashTimer = 0.42 + phaseLv * 0.02 + milestoneBonus + archBonus;
    this.dashCd = this.getDashMaxCd();

    let nearThreat = false;
    for (const p of this.projectiles) {
      if (!p.fromPlayer) {
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 76) {
          nearThreat = true;
          break;
        }
      }
    }
    if (!nearThreat) {
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) < 88) {
          nearThreat = true;
          break;
        }
      }
    }

    if (nearThreat) {
      this.overclockBuff = 3.2 + (agilityLv >= 150 ? 2.0 : 0);
      this.dashCd = Math.max(0.35, this.dashCd * 0.62);
      this.slowMoTimer = 0.14;
      audio.justDodge();
      this.addFloatingText(this.playerX + 10, this.playerY - 36, 'JUST DODGE!!', '#ffd43b', 1.25);
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 105,
        color: '#ffd43b',
        life: 0.3
      });

      // Milestone Lv300 Agility counter or Phantom Glass Assassin dimensional slash
      if (agilityLv >= 300 || this.isEvoActive('phantom_assassin')) {
        const counterMult = this.isEvoActive('phantom_assassin') ? 3.2 : 1.6;
        const dmg = Math.round(this.calcAttackDamage() * counterMult);
        for (const e of [...this.enemies]) {
          if (this.isEvoActive('phantom_assassin') || Math.hypot(e.x - this.playerX, e.y - this.playerY) < 260) {
            this.arcs.push({
              x1: this.playerX,
              y1: this.playerY,
              x2: e.x,
              y2: e.y,
              color: '#ffd43b',
              life: 0.2
            });
            this.damageEnemy(e, dmg, true, '#ffd43b');
          }
        }
      }
    } else {
      audio.dash();
      this.addFloatingText(this.playerX, this.playerY - 28, 'PHASE!', '#00f0ff', 1.0);
    }

    this.spawnBurst(this.playerX - 10, this.playerY, '#00f0ff', 10);
    this.emitHud();
  }

  // Skill A (EMP / VOID SLASH / DEPLOY TURRET)
  public triggerSkillA(): void {
    if (this.mode !== 'playing' || this.skillACd > 0) return;

    this.skillACd = this.getSkillAMaxCd();
    this.applyTacticalMilestonesOnCast();

    const skillMult = this.calcSkillPowerMultiplier();

    if (this.activeChar === 'striker') {
      audio.emp();
      this.screenShake = 10;

      // Clear all enemy projectiles
      for (const p of this.projectiles) {
        if (!p.fromPlayer) this.spawnBurst(p.x, p.y, '#ff2a85', 4);
      }
      this.projectiles = this.projectiles.filter((p) => p.fromPlayer);

      const exStacks = this.getStack('ex_striker_emp');
      const empDamage = Math.round(
        this.calcAttackDamage() * 3.2 * skillMult * (1 + exStacks * 0.75)
      );

      for (const enemy of [...this.enemies]) {
        if (exStacks > 0) enemy.slowTimer = Math.max(enemy.slowTimer, 3.0);
        this.damageEnemy(enemy, empDamage, true, '#ff2a85');
      }

      if (this.isEvoActive('striker_singularity')) {
        this.gravityWells.push({
          x: Math.min(this.width * 0.66, this.playerX + 250),
          y: this.groundY - 58,
          life: 3.0,
          tickTimer: 0.1,
          damage: Math.max(8, Math.round(empDamage * 0.32))
        });
        this.addFloatingText(this.playerX + 12, this.playerY - 42, 'SINGULARITY EMP!', '#ff2a85', 1.2);
      } else {
        this.addFloatingText(this.playerX + 12, this.playerY - 40, 'EMP BLAST!', '#ff2a85', 1.2);
      }

      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 16,
        maxRadius: Math.max(this.width, this.height) * 0.95,
        color: '#ff2a85',
        life: 0.45
      });
    } else if (this.activeChar === 'phantom') {
      audio.emp();
      this.screenShake = 9;
      const exSlash = this.getStack('ex_phantom_slash');
      const range = 340 + exSlash * 95;

      // Slice enemy bullets in range
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (p.x >= this.playerX - 30 && p.x <= this.playerX + range) {
          this.spawnBurst(p.x, p.y, '#ff2a85', 4);
          return false;
        }
        return true;
      });

      const slashDmg = Math.round(
        this.calcAttackDamage() * 4.0 * skillMult * (1 + exSlash * 0.65)
      );
      let triggerReset = false;

      for (const e of [...this.enemies]) {
        if (e.x >= this.playerX - 30 && e.x <= this.playerX + range) {
          const prevHp = e.hp;
          this.arcs.push({
            x1: this.playerX + 15,
            y1: this.playerY - 8,
            x2: e.x,
            y2: e.y,
            color: '#ff2a85',
            life: 0.22
          });
          this.damageEnemy(e, slashDmg, true, '#ff2a85');
          if (e.isBoss || e.isElite || e.hp <= 0 || prevHp <= slashDmg) {
            triggerReset = true;
          }
        }
      }

      if (triggerReset && this.isEvoActive('phantom_reset')) {
        this.skillACd *= 0.6;
        this.dashCd *= 0.6;
        this.addFloatingText(this.playerX, this.playerY - 54, 'SHADOW RESET!', '#00f0ff', 1.1);
      }

      this.shockwaves.push({
        x: this.playerX + 80,
        y: this.playerY - 10,
        radius: 18,
        maxRadius: 190 + exSlash * 35,
        color: '#ff2a85',
        life: 0.3
      });
      this.addFloatingText(this.playerX + 14, this.playerY - 40, 'VOID SLASH!', '#ff2a85', 1.2);
    } else if (this.activeChar === 'architect') {
      audio.overdrive();
      const exTurret = this.getStack('ex_architect_turret');
      const tacLv = getBranchLevel(this.getTree(), 'tactical');
      const dur = 8.5 + exTurret * 3.5 + (tacLv >= 150 ? 1.5 : 0);
      const isTwin = this.isEvoActive('architect_vulcan');

      this.turrets.push({
        x: this.playerX + 54,
        y: this.groundY - 26,
        life: dur,
        maxLife: dur,
        fireTimer: 0.1,
        twin: isTwin
      });
      if (isTwin) {
        this.turrets.push({
          x: this.playerX + 42,
          y: this.groundY - 72,
          life: dur,
          maxLife: dur,
          fireTimer: 0.16,
          twin: true
        });
      }
      // Cap active turrets to avoid clutter
      while (this.turrets.length > 4) {
        this.turrets.shift();
      }
      this.spawnBurst(this.playerX + 54, this.groundY - 26, '#ffd43b', 12);
      this.addFloatingText(
        this.playerX + 24,
        this.playerY - 40,
        isTwin ? 'TWIN VULCAN!' : 'TURRET DEPLOY!',
        '#ffd43b',
        1.15
      );
    }

    this.emitHud();
  }

  // Backward-compatible aliases
  public triggerEmp(): void {
    this.triggerSkillA();
  }

  public triggerOverdrive(): void {
    this.triggerSkillB();
  }

  // Skill B (OVERDRIVE / BLADE STORM / AEGIS MATRIX)
  public triggerSkillB(): void {
    if (this.mode !== 'playing' || this.skillBCd > 0) return;

    this.skillBCd = this.getSkillBMaxCd();
    this.applyTacticalMilestonesOnCast();

    const tacLv = getBranchLevel(this.getTree(), 'tactical');
    const milestoneDur = tacLv >= 150 ? 1.5 : 0;

    if (this.activeChar === 'striker') {
      const exDrive = this.getStack('ex_striker_drive');
      this.skillBActive = 5.2 + this.getStack('emp_boost') * 0.5 + exDrive * 2.5 + milestoneDur;
      if (this.isEvoActive('striker_berserk')) {
        const selfCost = Math.floor(this.hp * 0.12);
        this.hp = Math.max(1, this.hp - selfCost);
        this.berserkMissileTimer = 0.1;
        this.addFloatingText(this.playerX + 12, this.playerY - 42, 'BERSERK DRIVE!!', '#ff3b5c', 1.25);
      } else {
        this.addFloatingText(this.playerX + 12, this.playerY - 40, 'OVERDRIVE!!', '#39ff14', 1.2);
      }
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 115,
        color: '#39ff14',
        life: 0.32
      });
    } else if (this.activeChar === 'phantom') {
      const exStorm = this.getStack('ex_phantom_storm');
      this.skillBActive = 6.0 + exStorm * 2.5 + milestoneDur;
      this.bladeStormTickTimer = 0.05;
      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 14,
        maxRadius: 125,
        color: '#ff2a85',
        life: 0.32
      });
      this.addFloatingText(this.playerX + 12, this.playerY - 40, 'BLADE STORM!!', '#ff2a85', 1.2);
    } else if (this.activeChar === 'architect') {
      const exAegis = this.getStack('ex_architect_aegis');
      const shieldMult = (0.38 + this.calcSkillPowerMultiplier() * 0.08) * (1 + exAegis * 0.6);
      const gain = Math.round(this.maxHp * shieldMult);
      this.shield = Math.min(this.maxHp * 1.5, this.shield + gain);
      this.skillBActive = 5.5 + milestoneDur;

      // Clear nearby enemy projectiles & optionally reflect them
      let cleared = 0;
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 280) {
          cleared += 1;
          this.spawnBurst(p.x, p.y, '#39ff14', 4);
          return false;
        }
        return true;
      });

      if (this.isEvoActive('architect_reflector') && cleared > 0) {
        const shots = Math.min(10, cleared + 2);
        for (let i = 0; i < shots; i++) {
          this.spawnHomingMissile(
            this.playerX + 12,
            this.playerY - 12 - i * 3,
            Math.round(this.calcAttackDamage() * 2.2 * this.calcSkillPowerMultiplier()),
            '#39ff14'
          );
        }
      }

      audio.overdrive();
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 14,
        maxRadius: 190,
        color: '#39ff14',
        life: 0.35
      });
      this.addFloatingText(this.playerX + 12, this.playerY - 40, `AEGIS +${gain}!`, '#39ff14', 1.2);
    }

    this.emitHud();
  }

  private applyTacticalMilestonesOnCast(): void {
    const tacLv = getBranchLevel(this.getTree(), 'tactical');
    if (tacLv >= 75) {
      const bonusShield = Math.round(this.maxHp * 0.1);
      this.shield = Math.min(this.maxHp * 1.5, this.shield + bonusShield);
    }
    if (tacLv >= 300) {
      this.projectiles = this.projectiles.filter((p) => {
        if (p.fromPlayer) return true;
        if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 170) {
          this.spawnBurst(p.x, p.y, '#00f0ff', 3);
          return false;
        }
        return true;
      });
    }
    if (tacLv >= 500) {
      const heal = Math.round(this.maxHp * 0.08);
      this.hp = Math.min(this.maxHp, this.hp + heal);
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
      this.hp = Math.min(this.maxHp, this.hp + diff + Math.floor(this.maxHp * 0.35));
      this.addFloatingText(this.playerX, this.playerY - 34, 'REPAIRED!', '#39ff14', 1.2);
    } else if (id === 'boss_guardian_heart') {
      this.maxHp = this.calcMaxHp();
      this.hp = this.maxHp;
      this.shield = Math.min(this.maxHp, this.shield + Math.round(this.maxHp * 0.3));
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
      this.hp = Math.min(this.maxHp, this.hp + heal);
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

  // === STAT CALCULATIONS (Character + 500-Lv Tree + Milestones + Evolutions + Protocols) ===
  private getStack(id: ProtocolId): number {
    return this.protocolStacks[id] ?? 0;
  }

  private calcMaxHp(): number {
    const charDef = getCharacterDef(this.activeChar);
    const chassisLv = getBranchLevel(this.getTree(), 'chassis');
    const flatBase = charDef.baseHp + this.save.upgrades.hull * 28 + chassisLv * 9;
    let mult = 1 + chassisLv * 0.009;
    if (chassisLv >= 25) mult *= 1.15;
    if (chassisLv >= 500) mult *= 1.35;
    mult *= 1 + this.getStack('repair') * 0.14;
    mult *= 1 + this.getStack('boss_guardian_heart') * 0.35;
    if (this.isEvoActive('phantom_assassin')) mult *= 0.75;
    return Math.max(20, Math.round(flatBase * mult));
  }

  private calcAttackDamage(): number {
    const charDef = getCharacterDef(this.activeChar);
    const weaponLv = getBranchLevel(this.getTree(), 'weapon');
    const agilityLv = getBranchLevel(this.getTree(), 'agility');

    const flat = charDef.baseAtk + this.save.upgrades.output * 5 + Math.floor(weaponLv * 0.45);
    let mult = 1 + weaponLv * 0.014;
    if (weaponLv >= 300) mult *= 1.2;
    if (weaponLv >= 500) mult *= 1.35;

    mult *= 1 + this.getStack('overclock') * 0.12;
    mult *= 1 + this.getStack('alien_core') * 0.25;

    if (this.overclockBuff > 0) {
      mult *= agilityLv >= 150 ? 1.75 : 1.5;
    }
    if (this.activeChar === 'striker' && this.skillBActive > 0 && this.getStack('ex_striker_drive') > 0) {
      mult *= 1 + this.getStack('ex_striker_drive') * 0.3;
    }
    if (this.activeChar === 'phantom' && this.isEvoActive('phantom_crimson')) {
      mult *= 1.3;
    }
    if (this.activeChar === 'architect' && this.shield > 0 && this.getStack('ex_architect_aegis') > 0) {
      mult *= 1 + this.getStack('ex_architect_aegis') * 0.45;
    }

    return flat * mult;
  }

  private calcCritStats(): { chance: number; mult: number } {
    const weaponLv = getBranchLevel(this.getTree(), 'weapon');
    let chance = this.activeChar === 'phantom' ? 0.16 : 0.08;
    let mult = 1.75;

    if (weaponLv >= 25) chance += 0.05;
    if (weaponLv >= 150) {
      chance += 0.1;
      mult += 0.35;
    }

    chance += this.getStack('crit') * 0.12;
    mult += this.getStack('crit') * 0.2;
    chance += this.getStack('vampiric') * 0.06;
    chance += this.getStack('boss_shatter_spine') * 0.15;

    if (this.activeChar === 'striker' && this.skillBActive > 0 && this.isEvoActive('striker_berserk')) {
      chance += 0.45;
    }
    if (this.activeChar === 'phantom' && this.skillBActive > 0) {
      chance += 0.32;
    }
    if (this.isEvoActive('phantom_assassin')) {
      mult *= 1.85;
    }

    return { chance: Math.min(0.95, chance), mult };
  }

  private calcSkillPowerMultiplier(): number {
    const tacLv = getBranchLevel(this.getTree(), 'tactical');
    let mult = 1 + tacLv * 0.016;
    if (tacLv >= 150) mult *= 1.25;
    if (tacLv >= 500) mult *= 1.5;
    mult *= 1 + this.getStack('emp_boost') * 0.28;
    mult *= 1 + this.getStack('boss_overload_core') * 0.35;
    return mult;
  }

  private calcSkillCooldownFactor(): number {
    const tacLv = getBranchLevel(this.getTree(), 'tactical');
    let factor = 1 - Math.min(0.45, tacLv * 0.0011);
    if (tacLv >= 25) factor *= 0.92;
    if (tacLv >= 300) factor *= 0.88;
    factor *= Math.pow(0.84, this.getStack('emp_boost'));
    factor *= Math.pow(0.72, this.getStack('alien_core'));
    return Math.max(0.22, factor);
  }

  private calcFireInterval(): number {
    const charDef = getCharacterDef(this.activeChar);
    const agilityLv = getBranchLevel(this.getTree(), 'agility');

    let speedMult =
      1 +
      this.save.upgrades.clock * 0.09 +
      agilityLv * 0.0075 +
      this.getStack('overclock') * 0.2 +
      this.getStack('boss_overload_core') * 0.25;

    if (agilityLv >= 75) speedMult += 0.18;
    if (agilityLv >= 500) speedMult *= 1.3;

    if (this.activeChar === 'striker' && this.skillBActive > 0) {
      speedMult *= 1.95;
    }
    if (this.overclockBuff > 0) {
      speedMult *= 1.35;
    }
    const inSiege = this.holdMode || this.enemies.some((e) => e.isBoss);
    if (this.isEvoActive('architect_fortress') && inSiege) {
      speedMult *= 1.45;
    }

    return Math.max(0.06, charDef.baseFireInterval / speedMult);
  }

  private calcDamageReduction(fromEliteOrBoss = false): number {
    const chassisLv = getBranchLevel(this.getTree(), 'chassis');
    let red = Math.min(0.45, this.save.upgrades.firewall * 0.03);
    if (chassisLv >= 25) red += 0.05;
    if (chassisLv >= 75) red += 0.07;
    if (fromEliteOrBoss && chassisLv >= 300) red += 0.16;

    const inSiege = this.holdMode || this.enemies.some((e) => e.isBoss);
    if (this.isEvoActive('architect_fortress') && inSiege) {
      red += 0.2;
    }

    return Math.min(0.78, red);
  }

  private calcMiningMultiplier(): number {
    const chassisLv = getBranchLevel(this.getTree(), 'chassis');
    let mult = 1 + this.save.upgrades.mining * 0.22 + chassisLv * 0.007;
    if (chassisLv >= 75) mult += 0.2;
    if (chassisLv >= 300) mult += 0.35;
    mult *= 1 + this.getStack('boss_abyss_miner') * 0.55;
    return mult;
  }

  private getDashMaxCd(): number {
    const charDef = getCharacterDef(this.activeChar);
    const agilityLv = getBranchLevel(this.getTree(), 'agility');
    let cd = Math.max(0.7, charDef.baseDashCd - this.save.upgrades.phase * 0.1);
    cd *= 1 - Math.min(0.42, agilityLv * 0.001);
    if (agilityLv >= 500) cd *= 0.82;
    cd *= Math.pow(0.86, this.getStack('energy_drink'));
    cd *= Math.pow(0.72, this.getStack('alien_core'));
    if (this.activeChar === 'phantom' && this.skillBActive > 0) cd *= 0.65;
    return Math.max(0.45, cd);
  }

  private getSkillAMaxCd(): number {
    const base = this.activeChar === 'phantom' ? 7.5 : this.activeChar === 'architect' ? 11.5 : 10.5;
    return Math.max(2.4, base * this.calcSkillCooldownFactor());
  }

  private getSkillBMaxCd(): number {
    const base = this.activeChar === 'phantom' ? 12.5 : this.activeChar === 'architect' ? 13.0 : 13.5;
    return Math.max(3.0, base * this.calcSkillCooldownFactor());
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.mode !== 'playing') {
      const idleSpeed = this.mode === 'levelup' || this.mode === 'boss_reward' ? 18 : 42;
      this.scrollFar += idleSpeed * 0.3 * rawDt;
      this.scrollNear += idleSpeed * 0.7 * rawDt;
      this.scrollFloor += idleSpeed * 1.4 * rawDt;
      return;
    }

    const timeScale = this.slowMoTimer > 0 ? 0.35 : 1.0;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = rawDt * timeScale;

    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.skillACd > 0) this.skillACd = Math.max(0, this.skillACd - rawDt);
    if (this.skillBCd > 0) this.skillBCd = Math.max(0, this.skillBCd - rawDt);
    if (this.skillBActive > 0) this.skillBActive = Math.max(0, this.skillBActive - rawDt);
    if (this.overclockBuff > 0) this.overclockBuff = Math.max(0, this.overclockBuff - rawDt);
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 28);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);

    // Passive HP Regen (Chassis Lv150+) & Boss Guardian Heart shield regen
    const chassisLv = getBranchLevel(this.getTree(), 'chassis');
    const guardianStacks = this.getStack('boss_guardian_heart');
    if (chassisLv >= 150 || guardianStacks > 0) {
      this.regenAccum += dt;
      if (this.regenAccum >= 0.5) {
        this.regenAccum = 0;
        if (chassisLv >= 150 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + Math.max(1, Math.round(this.maxHp * 0.005)));
        }
        if (guardianStacks > 0 && this.shield < this.maxHp * 0.5) {
          this.shield = Math.min(
            this.maxHp * 0.5,
            this.shield + Math.max(1, Math.round(this.maxHp * 0.015 * guardianStacks))
          );
        }
      }
    }

    const activeBoss = this.enemies.find((e) => e.isBoss);
    const inCombat = this.enemies.length > 0;
    const drinkMult = 1 + this.getStack('energy_drink') * 0.06;
    const fortressSlow = this.isEvoActive('architect_fortress') ? 0.85 : 1.0;
    const dashSpeedMult = (this.dashTimer > 0 ? 1.85 : 1.0) * drinkMult * fortressSlow;

    if (this.holdMode && !activeBoss) {
      this.threatLevel = Math.min(5, this.threatLevel + dt * 0.14);
    } else {
      this.threatLevel = Math.max(0, this.threatLevel - dt * 0.18);
    }

    const baseScroll = activeBoss ? 95 : this.holdMode ? 75 : inCombat ? 115 : 185;
    const scrollSpeed = baseScroll * dashSpeedMult;

    this.scrollFar += scrollSpeed * 0.18 * dt;
    this.scrollNear += scrollSpeed * 0.45 * dt;
    this.scrollFloor += scrollSpeed * 1.1 * dt;

    if (!activeBoss && !this.holdMode) {
      const combatSlow = inCombat ? 0.44 : 1.0;
      const depthRate = (12.0 + Math.min(6, this.depth * 0.002)) * combatSlow * dashSpeedMult;
      this.depth += depthRate * dt;

      const biome = getBiomeForDepth(this.depth);
      if (biome.id !== this.lastBiomeId) {
        this.lastBiomeId = biome.id;
        this.showBanner(`ENTERING ${biome.name}`);
      }

      if (this.depth >= this.nextBossDepth) {
        this.spawnBoss();
      }
    }

    if (this.dashTimer > 0 && Math.random() < 0.65) {
      this.afterimages.push({ x: this.playerX, y: this.playerY, life: 0.2 });
    }

    // Auto-fire primary weapon
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && this.enemies.length > 0) {
      this.firePlayerWeapon();
      this.fireTimer = this.calcFireInterval();
    }

    // Striker Berserk Overdrive auto-missiles
    if (
      this.activeChar === 'striker' &&
      this.skillBActive > 0 &&
      this.isEvoActive('striker_berserk') &&
      this.enemies.length > 0
    ) {
      this.berserkMissileTimer -= dt;
      if (this.berserkMissileTimer <= 0) {
        this.berserkMissileTimer = 0.36;
        this.spawnHomingMissile(
          this.playerX + 10,
          this.playerY - 18,
          Math.round(this.calcAttackDamage() * 1.7),
          '#ff3b5c'
        );
      }
    }

    // Phantom Blade Storm active orbital damage
    if (this.activeChar === 'phantom' && this.skillBActive > 0) {
      this.updateBladeStorm(dt);
    }

    // Rare Protocol: Unstable Tesla Coil
    const teslaStacks = this.getStack('tesla_coil');
    if (teslaStacks > 0 && this.enemies.length > 0) {
      this.teslaTimer -= dt;
      if (this.teslaTimer <= 0) {
        this.teslaTimer = 0.58;
        const targets = this.enemies
          .filter((e) => Math.hypot(e.x - this.playerX, e.y - this.playerY) < 280)
          .slice(0, 1 + teslaStacks);
        const dmg = Math.round(this.calcAttackDamage() * (1.1 + teslaStacks * 0.55));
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
    if (droneCount > 0 && this.enemies.length > 0) {
      this.droneFireTimer -= dt;
      if (this.droneFireTimer <= 0) {
        this.fireAllyDrones(droneCount);
        this.droneFireTimer = 0.55;
      }
    }

    // Ally turrets & gravity wells
    this.updateTurrets(dt);
    this.updateGravityWells(dt);

    // Spawn regular enemies
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      if (!activeBoss) {
        this.spawnRegularEnemy();
        const routeFreq = this.activeRoute === 'overclock' ? 0.82 : 1.0;
        const holdFreq = this.holdMode ? 0.85 : 1.0;
        const minInterval = Math.max(0.42, (1.32 - this.depth * 0.00025) * routeFreq * holdFreq);
        this.spawnTimer = minInterval + Math.random() * 0.42;
      } else {
        if (this.enemies.length < 3) {
          this.spawnRegularEnemy(true);
        }
        this.spawnTimer = 3.2;
      }
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateBladeStorm(dt: number): void {
    const exStorm = this.getStack('ex_phantom_storm');
    const radius = 64 + exStorm * 16;

    if (exStorm > 0) {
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
      this.bladeStormTickTimer = 0.22;
      const dmg = Math.round(
        this.calcAttackDamage() * 0.75 * this.calcSkillPowerMultiplier() * (exStorm > 0 ? 2 : 1)
      );
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) < radius + e.width * 0.5) {
          this.damageEnemy(e, dmg, true, '#ff2a85');
        }
      }
    }
  }

  private updateTurrets(dt: number): void {
    const exTurret = this.getStack('ex_architect_turret');
    const inSiege = this.holdMode || this.enemies.some((e) => e.isBoss);
    const decayRate = this.isEvoActive('architect_fortress') && inSiege ? 0.55 : 1.0;

    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt * decayRate;
      if (t.life <= 0) {
        this.spawnBurst(t.x, t.y, '#ffd43b', 6);
        this.turrets.splice(i, 1);
        continue;
      }

      t.fireTimer -= dt;
      if (t.fireTimer <= 0 && this.enemies.length > 0) {
        const target = this.findClosestEnemy(t.x, t.y);
        if (target) {
          const angle = Math.atan2(target.y - t.y, target.x - t.x);
          const dmg = Math.max(
            6,
            Math.round(this.calcAttackDamage() * 0.52 * this.calcSkillPowerMultiplier())
          );
          this.projectiles.push({
            x: t.x + 14,
            y: t.y - 2,
            vx: Math.cos(angle) * 560,
            vy: Math.sin(angle) * 560,
            radius: 4,
            damage: dmg,
            fromPlayer: true,
            color: '#ffd43b',
            pierceLeft: t.twin ? 1 : 0,
            chainCount: 0,
            hitIds: new Set<number>()
          });

          if (exTurret > 0 && Math.random() < 0.25) {
            this.spawnHomingMissile(t.x + 10, t.y - 8, Math.round(dmg * 2.1), '#39ff14');
          }
        }
        t.fireTimer = Math.max(0.08, 0.22 / (1 + exTurret * 0.55));
      }
    }
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const gw = this.gravityWells[i];
      gw.life -= dt;

      // Pull non-boss enemies gently toward singularity
      for (const e of this.enemies) {
        const dx = gw.x - e.x;
        const dy = gw.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 12 && dist < 250) {
          const pull = (e.isBoss ? 25 : 125) * dt;
          e.x += (dx / dist) * pull;
          e.y += (dy / dist) * pull * 0.6;
        }
      }

      gw.tickTimer -= dt;
      if (gw.tickTimer <= 0) {
        gw.tickTimer = 0.35;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 155) {
            this.damageEnemy(e, gw.damage, false, '#ff2a85');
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
      if (e.x < this.playerX - 45) continue;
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

    const weaponLv = getBranchLevel(this.getTree(), 'weapon');
    const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));

    let count =
      1 +
      this.getStack('multishot') +
      this.getStack('boss_overload_core') +
      (weaponLv >= 75 ? 1 : 0) +
      (weaponLv >= 500 ? 1 : 0);

    const twinLaser = this.activeChar === 'striker' && this.isEvoActive('striker_twinlaser');
    if (twinLaser) count += 1;

    const speedBonus = (weaponLv >= 25 ? 1.2 : 1.0) * (1 + this.getStack('pierce') * 0.15);
    let speed = (twinLaser ? 680 : this.activeChar === 'architect' ? 440 : 520) * speedBonus;

    const { chance: critChance, mult: critMult } = this.calcCritStats();
    const isCrit = Math.random() < critChance;
    const damage = Math.round(this.calcAttackDamage() * (isCrit ? critMult : 1));

    let basePierce = this.getStack('pierce') + (weaponLv >= 300 ? 1 : 0);
    if (twinLaser) basePierce += 1;
    if (this.activeChar === 'striker' && this.skillBActive > 0) {
      basePierce += this.getStack('ex_striker_drive') * 2;
    }
    if (this.activeChar === 'phantom') {
      basePierce += 1;
    }

    const isCrimson = this.activeChar === 'phantom' && this.isEvoActive('phantom_crimson');
    const spread = twinLaser ? 0.06 : 0.12;

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spread;
      const angle = baseAngle + offset;

      let radius = isCrit ? 6 : 4.5;
      let color = isCrit ? '#ffd43b' : '#00f0ff';
      let splashRadius: number | undefined;
      let isSlash = false;

      if (this.activeChar === 'phantom') {
        isSlash = true;
        radius = isCrimson ? 13 : 9;
        color = isCrit ? '#ffd43b' : '#ff2a85';
      } else if (this.activeChar === 'architect') {
        radius = isCrit ? 8 : 6.5;
        splashRadius = 56;
        color = isCrit ? '#ffd43b' : '#39ff14';
      } else if (this.skillBActive > 0) {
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
        isSlash,
        splashRadius,
        life: this.activeChar === 'phantom' ? 0.85 : undefined,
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
    const dmg = Math.max(8, Math.round(this.calcAttackDamage() * 0.65));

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

  private spawnRegularEnemy(lightOnly = false): void {
    const d = this.depth;
    const threatMult = 1 + this.threatLevel * 0.14;
    const routeHpMult = this.activeRoute === 'overclock' ? 1.2 : 1.0;
    const routeDmgMult = this.activeRoute === 'safe' ? 0.88 : 1.0;
    const scale = (1 + d / 480 + Math.pow(d / 1150, 1.35)) * threatMult * routeHpMult;

    const eliteChance = lightOnly
      ? 0
      : Math.min(
          0.65,
          (d > 120 ? 0.1 : 0.04) +
            this.threatLevel * 0.09 +
            (this.activeRoute === 'elite' ? 0.16 : 0)
        );
    const isElite = Math.random() < eliteChance;

    const roll = Math.random();
    let kind: EnemyKind = 'drone';
    if (!lightOnly) {
      if (d > 260 && roll < 0.22) kind = 'shielder';
      else if (d > 120 && roll < 0.48) kind = 'turret';
      else if (roll < 0.74) kind = 'rusher';
    } else {
      kind = roll < 0.5 ? 'drone' : 'rusher';
    }

    const spawnX = this.width + 36;
    let y = this.groundY - 20;
    let width = 34;
    let height = 30;
    let hp = 28 * scale;
    let speed = 95 + Math.min(80, d * 0.03);
    let damage = 11 * (1 + d / 620) * threatMult * routeDmgMult;
    let expValue = 10;
    let bitValue = 2;
    let fireCooldown = 1.6;

    if (kind === 'drone') {
      y = this.groundY - 70 - Math.random() * Math.min(110, this.height * 0.28);
      hp = 26 * scale;
      speed = 88 + Math.random() * 25;
      fireCooldown = 1.5 + Math.random() * 0.8;
    } else if (kind === 'rusher') {
      y = this.groundY - 18;
      hp = 22 * scale;
      speed = 195 + Math.min(100, d * 0.05);
      damage = 15 * (1 + d / 580) * threatMult * routeDmgMult;
      fireCooldown = 99;
      expValue = 12;
      bitValue = 3;
    } else if (kind === 'turret') {
      y = this.groundY - 22;
      width = 38;
      height = 34;
      hp = 44 * scale;
      speed = 65;
      fireCooldown = 1.35;
      expValue = 16;
      bitValue = 4;
    } else if (kind === 'shielder') {
      y = this.groundY - 24;
      width = 40;
      height = 38;
      hp = 78 * scale;
      speed = 58;
      damage = 18 * (1 + d / 580) * threatMult * routeDmgMult;
      fireCooldown = 2.2;
      expValue = 22;
      bitValue = 6;
    }

    if (isElite) {
      width = Math.round(width * 1.25);
      height = Math.round(height * 1.25);
      hp *= 2.4;
      damage *= 1.32;
      expValue = Math.round(expValue * 3.2);
      bitValue = Math.round(bitValue * 3.8);
      fireCooldown *= 0.82;
    }

    const rewardThreatMult = 1 + this.threatLevel * 0.16;
    const routeExpMult = this.activeRoute === 'elite' ? 1.45 : 1.0;
    const routeBitMult =
      this.activeRoute === 'overclock' ? 1.7 : this.activeRoute === 'elite' ? 1.45 : 1.0;

    this.enemies.push({
      id: this.enemySeq++,
      kind,
      x: spawnX,
      y,
      baseY: y,
      width,
      height,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      speed,
      damage: Math.round(damage),
      expValue: Math.round(expValue * rewardThreatMult * routeExpMult),
      bitValue: Math.max(1, Math.round(bitValue * rewardThreatMult * routeBitMult)),
      fireCooldown,
      phase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      slowTimer: 0,
      isElite,
      isBoss: false
    });
  }

  private spawnBoss(): void {
    this.bossCount += 1;
    this.nextBossDepth += 1000;
    this.holdMode = false;
    const scale = 1 + this.depth / 420 + Math.pow(this.bossCount, 1.4) * 0.55;
    const hp = Math.round(440 * scale);
    const bossName = `GUARDIAN MK-${this.bossCount}`;

    this.enemies.push({
      id: this.enemySeq++,
      kind: 'boss',
      x: this.width + 70,
      y: this.groundY - 76,
      baseY: this.groundY - 76,
      width: 78,
      height: 60,
      hp,
      maxHp: hp,
      speed: 70,
      damage: Math.round(22 * (1 + this.depth / 620)),
      expValue: 110,
      bitValue: 60 + this.bossCount * 40,
      fireCooldown: 1.5,
      phase: 0,
      hitFlash: 0,
      slowTimer: 0,
      isElite: false,
      isBoss: true,
      bossName
    });

    audio.bossAlert();
    this.showBanner(`WARNING // ${bossName} DETECTED`);
    this.emitHud();
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      const moveMult = e.slowTimer > 0 ? 0.52 : 1.0;
      e.phase += dt * 3.2 * moveMult;

      if (e.isBoss) {
        const targetX = Math.max(this.playerX + 190, this.width * 0.75);
        if (e.x > targetX) {
          e.x -= 130 * dt;
        } else {
          e.x = targetX + Math.sin(e.phase * 0.6) * 26;
        }
        e.y = e.baseY + Math.sin(e.phase * 0.9) * 34;

        e.fireCooldown -= dt * moveMult;
        if (e.fireCooldown <= 0) {
          this.fireBossPattern(e);
          e.fireCooldown = Math.max(1.05, 1.85 - this.bossCount * 0.1);
        }
      } else {
        e.x -= e.speed * moveMult * dt;
        if (e.kind === 'drone') {
          e.y = e.baseY + Math.sin(e.phase) * 24;
        }

        if (e.kind === 'drone' || e.kind === 'turret' || e.kind === 'shielder') {
          e.fireCooldown -= dt * moveMult;
          if (e.fireCooldown <= 0 && e.x < this.width - 20 && e.x > this.playerX + 45) {
            const angle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
            const spd = e.kind === 'turret' ? 275 : 225;
            this.projectiles.push({
              x: e.x - 14,
              y: e.y,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              radius: 5,
              damage: e.damage,
              fromPlayer: false,
              color: e.kind === 'turret' ? '#ff7b00' : '#ff2a85',
              pierceLeft: 0,
              chainCount: 0
            });
            e.fireCooldown = e.kind === 'turret' ? 1.55 : 2.1;
          }
        }
      }

      const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
      if (dist < (e.width + 26) * 0.45) {
        this.damagePlayer(e.damage, e.isBoss || e.isElite);
        if (!e.isBoss) {
          this.spawnBurst(e.x, e.y, '#ff3b5c', 8);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      if (e.x < -80 && !e.isBoss) {
        this.enemies.splice(i, 1);
      }
    }
  }

  private fireBossPattern(boss: Enemy): void {
    const baseAngle = Math.atan2(this.playerY - boss.y, this.playerX - boss.x);
    const fan = 3 + Math.min(3, Math.floor(this.bossCount / 2));
    for (let i = 0; i < fan; i++) {
      const spread = (i - (fan - 1) / 2) * 0.22;
      const a = baseAngle + spread;
      this.projectiles.push({
        x: boss.x - 28,
        y: boss.y,
        vx: Math.cos(a) * 245,
        vy: Math.sin(a) * 245,
        radius: 6,
        damage: boss.damage,
        fromPlayer: false,
        color: '#ff3b5c',
        pierceLeft: 0,
        chainCount: 0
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
        if (dist < 16 + p.radius) {
          this.damagePlayer(p.damage, false);
          this.spawnBurst(p.x, p.y, p.color, 5);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onPlayerProjectileHit(p: Projectile, target: Enemy): void {
    this.damageEnemy(target, p.damage, Boolean(p.isCrit));

    // Harvester's Scythe / Crimson Crescent crit heal
    if (p.isCrit) {
      const vamp = this.getStack('vampiric');
      const crimson = this.activeChar === 'phantom' && this.isEvoActive('phantom_crimson');
      if (vamp > 0 || crimson) {
        const heal = vamp * 2 + (crimson ? 2 : 0);
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }
    }

    // Architect splash or Homing missile splash
    if (p.splashRadius) {
      const splashDmg = Math.max(4, Math.round(p.damage * 0.48));
      for (const other of [...this.enemies]) {
        if (other.id === target.id) continue;
        if (Math.hypot(other.x - p.x, other.y - p.y) <= p.splashRadius) {
          this.damageEnemy(other, splashDmg, false, p.color);
        }
      }
    }

    // Rare: Brilliant Behemoth explosion on every hit
    const behemoth = this.getStack('behemoth');
    if (behemoth > 0) {
      const blastDmg = Math.max(4, Math.round(p.damage * (0.3 + behemoth * 0.15)));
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

    // Uncommon: Ukulele chain lightning
    if (p.chainCount > 0) {
      this.triggerChainLightning(target, Math.round(p.damage * 0.78), p.chainCount);
    }

    // Uncommon: AtG Plasma Missile proc (don't self-proc from homing missiles)
    const atg = this.getStack('atg_missile');
    if (atg > 0 && !p.homing && Math.random() < 0.22) {
      const mDmg = Math.round(this.calcAttackDamage() * (1.8 + atg * 0.8));
      this.spawnHomingMissile(this.playerX + 10, this.playerY - 18, mDmg, '#39ff14');
    }
  }

  private triggerChainLightning(source: Enemy, damage: number, maxChains: number): void {
    let current = source;
    const visited = new Set<number>([source.id]);

    for (let c = 0; c < maxChains; c++) {
      let next: Enemy | null = null;
      let bestDist = 185;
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

      // Topaz Brooch barrier on kill
      const topaz = this.getStack('topaz_barrier');
      if (topaz > 0) {
        this.shield = Math.min(this.maxHp * 1.2, this.shield + topaz * 6);
      }

      // Harvester's Scythe heal on kill
      const vamp = this.getStack('vampiric');
      if (vamp > 0) {
        this.hp = Math.min(this.maxHp, this.hp + vamp * 3);
      }

      // Uncommon: Will-o'-the-wisp kill explosion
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

      // Elite kill drops emergency HP repair + rare ABYSS CORE chance
      if (enemy.isElite) {
        const heal = Math.max(8, Math.round(this.maxHp * 0.08));
        this.hp = Math.min(this.maxHp, this.hp + heal);
        const coreChance = 0.06 * (1 + this.getStack('boss_abyss_miner') * 1.5);
        if (Math.random() < coreChance) {
          this.awardAbyssCores(1);
          this.addFloatingText(enemy.x, enemy.y - 34, '★ +1 ABYSS CORE!!', '#ffd43b', 1.3);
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

  private damagePlayer(rawDamage: number, fromEliteOrBoss = false): void {
    if (this.dashTimer > 0 || this.hitInvuln > 0) return;

    let finalDmg = Math.max(
      1,
      Math.round(rawDamage * (1 - this.calcDamageReduction(fromEliteOrBoss)))
    );

    // Shield absorbs first
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, finalDmg);
      this.shield -= absorbed;
      finalDmg -= absorbed;
      if (finalDmg <= 0) {
        this.hitInvuln = 0.3;
        audio.hit();
        this.addFloatingText(this.playerX, this.playerY - 28, `SHIELD -${absorbed}`, '#00f0ff', 1.0);
        this.emitHud();
        return;
      }
    }

    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitInvuln = 0.45;
    this.screenShake = 9;
    audio.playerHit();
    this.addFloatingText(this.playerX, this.playerY - 28, `-${finalDmg}`, '#ff3b5c', 1.15);
    this.spawnBurst(this.playerX, this.playerY, '#ff3b5c', 10);

    if (this.hp <= 0) {
      // Check Dio's Backup Memory (Rare protocol)
      const dios = this.getStack('dios_backup');
      if (dios > 0) {
        this.protocolStacks.dios_backup = dios - 1;
        this.hp = this.maxHp;
        this.hitInvuln = 2.2;
        this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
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

      // Check Chassis Lv500 Immortal Core
      const chassisLv = getBranchLevel(this.getTree(), 'chassis');
      if (chassisLv >= 500 && !this.immortalCoreUsed) {
        this.immortalCoreUsed = true;
        this.hp = 1;
        this.shield = Math.round(this.maxHp * 0.35);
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
    const depthBits = Math.floor(finalDepth * 0.28);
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

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].x -= 160 * dt;
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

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

    // Perspective floor grid lines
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

    // Ally deployed turrets
    for (const t of this.turrets) {
      drawSprite(ctx, 'ally_turret', t.x, t.y, 3.2);
      const bw = 26;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(t.x - bw / 2, t.y - 20, bw, 3);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(t.x - bw / 2, t.y - 20, bw * Math.max(0, t.life / t.maxLife), 3);
    }

    // Player
    if (this.mode !== 'gameover') {
      const blink = this.hitInvuln > 0 && Math.floor(this.elapsed * 22) % 2 === 0;
      const runFrame = Math.floor(this.elapsed * 10) % 2 === 0 ? charSprites.run1 : charSprites.run2;
      const spriteId = this.dashTimer > 0 ? charSprites.dash : runFrame;

      if (this.shield > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.skillBActive > 0 || this.overclockBuff > 0) {
        ctx.save();
        ctx.strokeStyle =
          this.overclockBuff > 0
            ? '#ffd43b'
            : this.activeChar === 'phantom'
              ? '#ff2a85'
              : '#39ff14';
        ctx.lineWidth = 2;
        const r =
          this.activeChar === 'phantom' && this.skillBActive > 0
            ? 58 + this.getStack('ex_phantom_storm') * 14
            : 28 + Math.sin(this.elapsed * 16) * 3;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, r, 0, Math.PI * 2);
        ctx.stroke();

        // Phantom orbiting plasma blades
        if (this.activeChar === 'phantom' && this.skillBActive > 0) {
          const blades = 3 + this.getStack('ex_phantom_storm');
          ctx.fillStyle = '#ff2a85';
          for (let b = 0; b < blades; b++) {
            const ba = this.elapsed * 11 + (b * Math.PI * 2) / blades;
            const bx = this.playerX + Math.cos(ba) * r;
            const by = this.playerY + Math.sin(ba) * r;
            ctx.fillRect(bx - 5, by - 5, 10, 10);
          }
        }
        ctx.restore();
      }

      drawSprite(ctx, spriteId, this.playerX, this.playerY, 3.5, {
        flashWhite: blink,
        alpha: this.dashTimer > 0 ? 0.9 : 1
      });

      // Ally drones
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

      const scale = e.isBoss ? 4.2 : e.isElite ? 4.0 : 3.2;
      drawSprite(ctx, spriteMap[e.kind], e.x, e.y, scale, { flashWhite: e.hitFlash > 0 });

      if (!e.isBoss && (e.hp < e.maxHp || e.isElite)) {
        const bw = e.isElite ? 42 : 32;
        const bx = e.x - bw / 2;
        const by = e.y - e.height * 0.68;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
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
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, -0.95, 0.95);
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

    // Zone / Boss banner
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
      runBits: this.runBits,
      runCores: this.runCores,
      totalBits: this.save.bits,
      totalCores: this.save.cores,
      dashCd: this.dashCd,
      dashMaxCd: this.getDashMaxCd(),
      skillACd: this.skillACd,
      skillAMaxCd: this.getSkillAMaxCd(),
      skillBCd: this.skillBCd,
      skillBMaxCd: this.getSkillBMaxCd(),
      skillBActive: this.skillBActive,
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
