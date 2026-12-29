import { audio } from './audio';
import { BIOMES, PROTOCOL_DEFS, ROUTE_CHOICES, getBiomeForDepth, getUpgradeCost, getUpgradeDef } from './constants';
import { drawSprite } from './sprites';
import { loadSaveData, persistSaveData, resetSaveData } from './storage';
import type {
  Enemy,
  EnemyKind,
  FloatingText,
  GameMode,
  HudSnapshot,
  Particle,
  Projectile,
  ProtocolDef,
  ProtocolId,
  RouteId,
  RunStats,
  SaveData,
  UpgradeId
} from './types';

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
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
  private playerX = 110;
  private playerY = 310;
  private hp = 100;
  private maxHp = 100;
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

  // Run counters
  private runKills = 0;
  private runBossKills = 0;
  private runBits = 0;
  private lastRun: RunStats | null = null;

  // Cooldowns & buffs
  private fireTimer = 0;
  private droneFireTimer = 0;
  private dashTimer = 0;
  private dashCd = 0;
  private empCd = 0;
  private overdriveCd = 0;
  private overdriveActive = 0;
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
    audio.setEnabled(this.save.soundEnabled);
    this.mode = 'title';
    this.emitHud();
  }

  public startRun(): void {
    this.mode = 'playing';
    this.depth = 0;
    this.nextBossDepth = 1000;
    this.bossCount = 0;
    this.holdMode = false;
    this.threatLevel = 0;
    this.pendingLevelUps = 0;
    this.activeRoute = null;
    this.runKills = 0;
    this.runBossKills = 0;
    this.runBits = 0;
    this.lastRun = null;

    this.protocolStacks = {};
    this.pendingChoices = [];

    this.maxHp = this.calcBaseMaxHp();
    this.hp = this.maxHp;
    this.exp = 0;
    this.expToNext = 28;
    this.level = 1;

    this.fireTimer = 0;
    this.droneFireTimer = 0;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.empCd = 0;
    this.overdriveCd = 0;
    this.overdriveActive = 0;
    this.overclockBuff = 0;
    this.hitInvuln = 0;
    this.screenShake = 0;
    this.slowMoTimer = 0;

    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.arcs = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.spawnTimer = 0.7;
    this.lastBiomeId = BIOMES[0].id;

    this.showBanner('DIVE INITIATED // LAYER 01');
    this.emitHud();
  }

  public triggerDash(): void {
    if (this.mode !== 'playing' || this.dashCd > 0) return;

    const phaseLv = this.save.upgrades.phase;
    this.dashTimer = 0.42 + phaseLv * 0.025;
    this.dashCd = this.getDashMaxCd();

    // Check Just Dodge (enemy or enemy projectile near player)
    let nearThreat = false;
    for (const p of this.projectiles) {
      if (!p.fromPlayer) {
        const dist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
        if (dist < 74) {
          nearThreat = true;
          break;
        }
      }
    }
    if (!nearThreat) {
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
        if (dist < 84) {
          nearThreat = true;
          break;
        }
      }
    }

    if (nearThreat) {
      this.overclockBuff = 3.2;
      this.dashCd = Math.max(0.4, this.dashCd * 0.65);
      this.slowMoTimer = 0.14;
      audio.justDodge();
      this.addFloatingText(this.playerX + 10, this.playerY - 36, 'JUST DODGE!!', '#ffd43b', 1.25);
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 95,
        color: '#ffd43b',
        life: 0.3
      });
    } else {
      audio.dash();
      this.addFloatingText(this.playerX, this.playerY - 28, 'PHASE!', '#00f0ff', 1.0);
    }

    this.spawnBurst(this.playerX - 10, this.playerY, '#00f0ff', 10);
    this.emitHud();
  }

  public triggerEmp(): void {
    if (this.mode !== 'playing' || this.empCd > 0) return;

    this.empCd = this.getEmpMaxCd();
    audio.emp();
    this.screenShake = 10;

    // Clear all enemy projectiles
    for (const p of this.projectiles) {
      if (!p.fromPlayer) {
        this.spawnBurst(p.x, p.y, '#ff2a85', 4);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.fromPlayer);

    // Damage all enemies
    const empBoost = this.getStack('emp_boost');
    const empDamage = Math.floor(this.calcAttackDamage() * (3.2 + empBoost * 0.95));
    for (const enemy of [...this.enemies]) {
      this.damageEnemy(enemy, empDamage, true, '#ff2a85');
    }

    this.shockwaves.push({
      x: this.playerX,
      y: this.playerY,
      radius: 16,
      maxRadius: Math.max(this.width, this.height) * 0.95,
      color: '#ff2a85',
      life: 0.45
    });
    this.addFloatingText(this.playerX + 12, this.playerY - 40, 'EMP BLAST!', '#ff2a85', 1.2);
    this.emitHud();
  }

  public triggerOverdrive(): void {
    if (this.mode !== 'playing' || this.overdriveCd > 0) return;

    this.overdriveCd = this.getOverdriveMaxCd();
    this.overdriveActive = 5.0 + this.getStack('emp_boost') * 0.6;
    audio.overdrive();
    this.shockwaves.push({
      x: this.playerX,
      y: this.playerY,
      radius: 12,
      maxRadius: 110,
      color: '#39ff14',
      life: 0.32
    });
    this.addFloatingText(this.playerX + 12, this.playerY - 40, 'OVERDRIVE!!', '#39ff14', 1.2);
    this.emitHud();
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

    const available = PROTOCOL_DEFS.filter((p) => this.getStack(p.id) < p.maxStacks);
    const pool = [...available];
    const picked: ProtocolDef[] = [];
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }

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
    if (this.mode !== 'levelup') return;
    const current = this.getStack(id);
    this.protocolStacks[id] = current + 1;
    this.pendingLevelUps = Math.max(0, this.pendingLevelUps - 1);

    if (id === 'repair') {
      const bonus = Math.floor(this.calcBaseMaxHp() * 0.15);
      this.maxHp += bonus;
      this.hp = Math.min(this.maxHp, this.hp + Math.floor(this.maxHp * 0.4));
      this.addFloatingText(this.playerX, this.playerY - 34, 'REPAIRED!', '#39ff14', 1.2);
    }

    this.pendingChoices = [];
    this.mode = 'playing';
    audio.upgradeBuy();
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
      this.showBanner('ROUTE // HIGH RISK (+70% BIT)');
    }

    this.mode = 'playing';
    audio.upgradeBuy();
    this.emitHud();
  }

  // Stat calculations
  private getStack(id: ProtocolId): number {
    return this.protocolStacks[id] ?? 0;
  }

  private calcBaseMaxHp(): number {
    return 100 + this.save.upgrades.hull * 28;
  }

  private calcAttackDamage(): number {
    const base = 16 + this.save.upgrades.output * 5;
    const ocProtocol = 1 + this.getStack('overclock') * 0.15;
    const justBuff = this.overclockBuff > 0 ? 1.5 : 1.0;
    return base * ocProtocol * justBuff;
  }

  private calcFireInterval(): number {
    const clockMult = 1 + this.save.upgrades.clock * 0.09 + this.getStack('overclock') * 0.22;
    const odMult = this.overdriveActive > 0 ? 1.95 : 1.0;
    const justMult = this.overclockBuff > 0 ? 1.35 : 1.0;
    return Math.max(0.065, 0.34 / (clockMult * odMult * justMult));
  }

  private calcDamageReduction(): number {
    return Math.min(0.6, this.save.upgrades.firewall * 0.04);
  }

  private calcMiningMultiplier(): number {
    return 1 + this.save.upgrades.mining * 0.22;
  }

  private getDashMaxCd(): number {
    return Math.max(0.9, 2.4 - this.save.upgrades.phase * 0.14);
  }

  private getEmpMaxCd(): number {
    return Math.max(4.5, 11.0 * Math.pow(0.82, this.getStack('emp_boost')));
  }

  private getOverdriveMaxCd(): number {
    return Math.max(6.0, 14.0 * Math.pow(0.82, this.getStack('emp_boost')));
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    // Background idle scroll on menus
    if (this.mode !== 'playing') {
      const idleSpeed = this.mode === 'levelup' ? 18 : 42;
      this.scrollFar += idleSpeed * 0.3 * rawDt;
      this.scrollNear += idleSpeed * 0.7 * rawDt;
      this.scrollFloor += idleSpeed * 1.4 * rawDt;
      return;
    }

    const timeScale = this.slowMoTimer > 0 ? 0.35 : 1.0;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = rawDt * timeScale;

    // Cooldowns & timers
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - rawDt);
    if (this.empCd > 0) this.empCd = Math.max(0, this.empCd - rawDt);
    if (this.overdriveCd > 0) this.overdriveCd = Math.max(0, this.overdriveCd - rawDt);
    if (this.overdriveActive > 0) this.overdriveActive = Math.max(0, this.overdriveActive - rawDt);
    if (this.overclockBuff > 0) this.overclockBuff = Math.max(0, this.overclockBuff - rawDt);
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 28);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);

    const activeBoss = this.enemies.find((e) => e.isBoss);
    const inCombat = this.enemies.length > 0;
    const dashSpeedMult = this.dashTimer > 0 ? 1.85 : 1.0;

    // Threat builds up during HOLD farming, cools down while advancing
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

    // Depth progress (paused while fighting boss or in HOLD mode)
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

    // Dash afterimages
    if (this.dashTimer > 0 && Math.random() < 0.65) {
      this.afterimages.push({ x: this.playerX, y: this.playerY, life: 0.2 });
    }

    // Auto-fire primary weapon
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && this.enemies.length > 0) {
      this.firePlayerWeapon();
      this.fireTimer = this.calcFireInterval();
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
        // Occasional add during boss
        if (this.enemies.length < 3) {
          this.spawnRegularEnemy(true);
        }
        this.spawnTimer = 3.2;
      }
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    // Throttled HUD updates (~20Hz)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private findClosestEnemy(fromX: number, fromY: number): Enemy | null {
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.x < this.playerX - 40) continue;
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

    const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
    const count = 1 + this.getStack('multishot');
    const spread = 0.13;
    const speed = 520 + this.getStack('pierce') * 55;
    const critChance = 0.08 + this.getStack('crit') * 0.15;
    const isCrit = Math.random() < critChance;
    const critMult = 1.75 + this.getStack('crit') * 0.25;
    const damage = Math.round(this.calcAttackDamage() * (isCrit ? critMult : 1));

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spread;
      const angle = baseAngle + offset;
      this.projectiles.push({
        x: this.playerX + 18,
        y: this.playerY - 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: isCrit ? 6 : 4,
        damage,
        fromPlayer: true,
        color: isCrit ? '#ffd43b' : this.overdriveActive > 0 ? '#39ff14' : '#00f0ff',
        pierceLeft: this.getStack('pierce'),
        chainCount: this.getStack('chain'),
        isCrit,
        hitIds: new Set<number>()
      });
    }
    audio.shoot();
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
      isElite,
      isBoss: false
    });
  }

  private spawnBoss(): void {
    this.bossCount += 1;
    this.nextBossDepth += 1000;
    this.holdMode = false;
    const scale = 1 + this.depth / 420 + Math.pow(this.bossCount, 1.4) * 0.55;
    const hp = Math.round(420 * scale);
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
      bitValue: 55 + this.bossCount * 35,
      fireCooldown: 1.5,
      phase: 0,
      hitFlash: 0,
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
      e.phase += dt * 3.2;

      if (e.isBoss) {
        const targetX = Math.max(this.playerX + 190, this.width * 0.75);
        if (e.x > targetX) {
          e.x -= 130 * dt;
        } else {
          e.x = targetX + Math.sin(e.phase * 0.6) * 26;
        }
        e.y = e.baseY + Math.sin(e.phase * 0.9) * 34;

        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          this.fireBossPattern(e);
          e.fireCooldown = Math.max(1.05, 1.85 - this.bossCount * 0.1);
        }
      } else {
        e.x -= e.speed * dt;
        if (e.kind === 'drone') {
          e.y = e.baseY + Math.sin(e.phase) * 24;
        }

        if (e.kind === 'drone' || e.kind === 'turret' || e.kind === 'shielder') {
          e.fireCooldown -= dt;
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

      // Collision with player
      const dist = Math.hypot(e.x - this.playerX, e.y - this.playerY);
      if (dist < (e.width + 26) * 0.45) {
        this.damagePlayer(e.damage);
        if (!e.isBoss) {
          this.spawnBurst(e.x, e.y, '#ff3b5c', 8);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      // Out of screen left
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -50 || p.x > this.width + 60 || p.y < -50 || p.y > this.height + 50) {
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
            this.damageEnemy(e, p.damage, Boolean(p.isCrit));

            if (p.chainCount > 0) {
              this.triggerChainLightning(e, Math.round(p.damage * 0.65), p.chainCount);
            }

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
          this.damagePlayer(p.damage);
          this.spawnBurst(p.x, p.y, p.color, 5);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private triggerChainLightning(source: Enemy, damage: number, maxChains: number): void {
    let current = source;
    const visited = new Set<number>([source.id]);

    for (let c = 0; c < maxChains; c++) {
      let next: Enemy | null = null;
      let bestDist = 175;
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
        life: 0.16
      });
      this.damageEnemy(next, damage, false, '#00f0ff');
      current = next;
    }
  }

  private damageEnemy(enemy: Enemy, damage: number, isCrit: boolean, customColor?: string): void {
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;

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

      // Vampiric heal
      const vamp = this.getStack('vampiric');
      if (vamp > 0) {
        const heal = vamp * 3;
        this.hp = Math.min(this.maxHp, this.hp + heal);
      }

      // Elite kill drops emergency HP repair
      if (enemy.isElite) {
        const heal = Math.max(8, Math.round(this.maxHp * 0.08));
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.addFloatingText(enemy.x, enemy.y - 26, `ELITE! +${heal}HP`, '#ffd43b', 1.15);
      }

      // Level up without pausing gameplay (player chooses when to open protocol modal)
      while (this.exp >= this.expToNext) {
        this.exp -= this.expToNext;
        this.grantLevelUp();
      }

      if (enemy.isBoss) {
        this.runBossKills += 1;
        this.screenShake = 12;
        // Clear enemy projectiles so route selection is completely safe
        this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
        this.grantLevelUp();
        this.addFloatingText(enemy.x, enemy.y - 20, `GUARDIAN DOWN! +${enemy.bitValue} BIT`, '#ffd43b', 1.3);
        this.mode = 'route';
        this.emitHud();
      }
    } else {
      audio.hit();
    }
  }

  private grantLevelUp(): void {
    this.level += 1;
    this.expToNext = Math.floor(28 * Math.pow(1.24, this.level - 1));
    this.pendingLevelUps += 1;
    audio.levelUp();
    this.addFloatingText(this.playerX, this.playerY - 40, `LV ${this.level}! PROTOCOL READY`, '#39ff14', 1.15);
    this.emitHud();
  }

  private damagePlayer(rawDamage: number): void {
    if (this.dashTimer > 0 || this.hitInvuln > 0) return;

    const finalDmg = Math.max(1, Math.round(rawDamage * (1 - this.calcDamageReduction())));
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitInvuln = 0.45;
    this.screenShake = 9;
    audio.playerHit();
    this.addFloatingText(this.playerX, this.playerY - 28, `-${finalDmg}`, '#ff3b5c', 1.15);
    this.spawnBurst(this.playerX, this.playerY, '#ff3b5c', 10);

    if (this.hp <= 0) {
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
      depth: finalDepth,
      kills: this.runKills,
      bossKills: this.runBossKills,
      bitsEarned: totalEarned,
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
      drawSprite(ctx, 'player_dash', img.x, img.y, 3.5, { alpha: img.life * 2.5 });
    }

    // Player
    if (this.mode !== 'gameover') {
      const blink = this.hitInvuln > 0 && Math.floor(this.elapsed * 22) % 2 === 0;
      const runFrame = Math.floor(this.elapsed * 10) % 2 === 0 ? 'player_run1' : 'player_run2';
      const spriteId = this.dashTimer > 0 ? 'player_dash' : runFrame;

      if (this.overdriveActive > 0 || this.overclockBuff > 0) {
        ctx.save();
        ctx.strokeStyle = this.overclockBuff > 0 ? '#ffd43b' : '#39ff14';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 26 + Math.sin(this.elapsed * 16) * 3, 0, Math.PI * 2);
        ctx.stroke();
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
      ctx.strokeStyle = '#00f0ff';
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

    // Projectiles (pixel squares)
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      const s = p.radius * 2;
      ctx.fillRect(Math.round(p.x - p.radius), Math.round(p.y - p.radius), s, s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(p.x - p.radius * 0.45), Math.round(p.y - p.radius * 0.45), Math.max(2, s * 0.45), Math.max(2, s * 0.45));
    }

    // Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // Floating damage / status texts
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
      let x = ((b.x - scroll) % loopWidth + loopWidth) % loopWidth - 100;
      if (x > this.width + 80) continue;
      const y = this.groundY - b.h;
      ctx.fillStyle = fill;
      ctx.fillRect(Math.floor(x), Math.floor(y), b.w, b.h);

      // Neon pixel windows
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
      hp: Math.ceil(this.hp),
      maxHp: Math.ceil(this.maxHp),
      exp: Math.floor(this.exp),
      expToNext: this.expToNext,
      level: this.level,
      depth: Math.floor(this.depth),
      nextBossDepth: this.nextBossDepth,
      biomeName: biome.name,
      biomeAccent: biome.accent,
      runBits: this.runBits,
      totalBits: this.save.bits,
      dashCd: this.dashCd,
      dashMaxCd: this.getDashMaxCd(),
      empCd: this.empCd,
      empMaxCd: this.getEmpMaxCd(),
      overdriveCd: this.overdriveCd,
      overdriveMaxCd: this.getOverdriveMaxCd(),
      overdriveActive: this.overdriveActive,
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
