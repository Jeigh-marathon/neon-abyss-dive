import {
  type AggregatedGearBonuses,
  CHEST_META,
  GEAR_RARITY_STYLES,
  aggregateEquippedGear,
  generateGearItem,
  rollDroppedChestRarity,
  rollGearFromChest,
  rollMilestoneGearDrop
} from './accessories';
import { audio } from './audio';
import {
  BASE_CREDIT_NODES_BY_LINE,
  calcCreditNodeBulk,
  calcDefaultSlotBulk,
  calcSpecialUpgradeBulk,
  calcVariantUpgradeBulk,
  canPrestigeLine,
  coreToPlatinumCost,
  getCharacterDef,
  getCreditNodeDef,
  getEffectiveCreditLevel,
  getLinePrestige,
  getLinePrestigeCoreCost,
  getLinePrestigePlatinumCost,
  getSpecialUpgradeDef,
  getVariantDef,
  getVariantUpgradeLevels,
  isCreditNodeUnlocked,
  isSpecialUpgradeAvailable
} from './characters';
import {
  BIOMES,
  CHAR_RUN_TREE_APTITUDES,
  DEPTH_MILESTONES,
  ELEMENT_META,
  PROTOCOL_DEFS,
  RUN_TREE_NODES,
  STANDARD_ROUTE,
  calcElementMultiplier,
  calcRunTreeDamageCut,
  calcRunTreeMilestoneStat,
  calcRunTreeNodeBulk,
  calcUpgradeBulk,
  getBiomeForDepth,
  getRunTreeNodeCost,
  getRunTreeNodeDef,
  getUpgradeDef,
  isDepthMilestoneReached,
  isRunTreeNodeUnlocked,
  rollBossRelicChoices,
  rollProtocolChoices,
  rollRouteChoices
} from './constants';
import { drawSprite, getCharacterSprites } from './sprites';
import { formatNum } from './format';
import {
  MAX_GEAR_PRESETS_LIMIT,
  getPresetExpandCoreCost,
  getPresetExpandPlatinumCost,
  loadSaveData,
  persistSaveData,
  resetSaveData
} from './storage';
import type {
  CharacterId,
  CharacterTreeState,
  ChestRarity,
  CreditLineKey,
  CreditNodeId,
  CutsceneData,
  ElementType,
  Enemy,
  EnemyAttackType,
  EnemyKind,
  EventDropMode,
  FloatingText,
  GameMode,
  GameSpeed,
  GearItem,
  GearRarity,
  GearSlot,
  GravityWell,
  HudSnapshot,
  MortarBomb,
  Particle,
  Projectile,
  ProtocolDef,
  ProtocolId,
  RouteChoiceDef,
  RouteId,
  RunStats,
  RunTreeLine,
  RunTreeNodeId,
  SaveData,
  SlotKey,
  SpecialUpgradeNodeId,
  UpgradeId,
  VariantNodeId
} from './types';

interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width?: number;
  life: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth?: number;
  fillGlow?: boolean;
  life: number;
}

interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  vfxTier: number;
  life: number;
}

interface SlashLineEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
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

const PRISM_COLORS = ['#00f0ff', '#ff2a85', '#39ff14', '#ffd43b', '#c77dff'];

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
  private poise = 100;
  private readonly maxPoise = 100;
  private staggerTimer = 0;
  private poiseRegenDelay = 0;
  private tutActive = false;
  private tutPhase = 0;
  private tutWavesCleared = 0;
  private tutWaveActive = false;
  private tutUsedSkill = false;
  private tutUpgradedAtk = false;
  private tutRandomPrompted = false;
  private tutDelayTimer = 0;
  private tutPendingCut: CutsceneData | null = null;
  private metaTutStep: 'none' | 'nav_upgrade' | 'buy_upgrade' = 'none';
  private exp = 0;
  private expToNext = 30;
  private level = 1;
  private depth = 0;
  private nextWaveDepth = 22;
  private nextBossDepth = 1000;
  private nextGearDepth = 3000;
  private bossCount = 0;
  private holdMode = false;
  private threatLevel = 0;
  private pendingLevelUps = 0;
  private pendingBossRewards = 0;
  private randomExp = 0;
  private randomExpToNext = 650;
  private randomSkillRollCount = 0;
  private routeTransitionTimer = 0;
  private routeSelectTimer = 0;
  private selectedRouteDraft: RouteId = 'standard';
  private routeHudAccum = 0;
  private activeRouteDef: RouteChoiceDef = STANDARD_ROUTE;
  private pendingRouteChoices: RouteChoiceDef[] = rollRouteChoices();
  private immortalCoreUsed = false;

  // Run counters
  private runKills = 0;
  private runBossKills = 0;
  private runBits = 0;
  private runCores = 0;
  private runGearDrops = 0;
  private cursedDrainAccum = 0;
  private lastRun: RunStats | null = null;
  private lastGachaItems: GearItem[] = [];

  // Cooldowns & active skill timers
  private fireTimer = 0;
  private fireMaxInterval = 0.35;
  private droneFireTimer = 0;
  private teslaTimer = 0;
  private cryoTimer = 0;
  private tempestTimer = 0;
  private sanctuaryPulseTimer = 0;
  private bladeStormTickTimer = 0;
  private repairHoTTimer = 0;
  private guardRegenTimer = 0;
  private regenAccum = 0;

  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;
  private parryCharges = 3;
  private parryMaxCharges = 3;

  private skill2Active = 0;
  private skill2VariantActive: 0 | 1 | 2 = 0;
  private skill2TickTimer = 0;
  private evadeTimer = 0;
  private justEvadeGlowTimer = 0;
  private parryTimer = 0;
  private parryVariantActive: 0 | 1 | 2 = 0;
  private parryCritBuff = 0;
  private flashCritBuff = 0;
  private guardTimer = 0;
  private guardJustWindow = 0;
  private guardVariantActive: 0 | 1 | 2 = 0;
  private gameSpeed: GameSpeed = 1;

  private overclockBuff = 0;
  private reflexBuffTimer = 0;
  private skillRecycleBuffTimer = 0;
  private hitInvuln = 0;
  private screenShake = 0;
  private screenFlashColor = '#ffffff';
  private screenFlashAlpha = 0;
  private slowMoTimer = 0;
  private threatCueCooldown = 0;
  private threatImminentNow = false;
  private glintFlashTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;

  // Entities
  private enemySeq = 1;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private mortarBombs: MortarBomb[] = [];
  private beamEffects: BeamEffect[] = [];
  private slashLines: SlashLineEffect[] = [];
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
  private pendingRouteAfterProtocol = false;
  private runTreeLevels: Partial<Record<RunTreeNodeId, number>> = {};
  private runTreeTotalLv = 0;
  private nextRandomSkillAtLv = 10;
  private activeCutscene: CutsceneData | null = null;
  private postCutsceneMode: GameMode = 'playing';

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
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      try {
        this.update(rawDt);
        this.render();
      } catch (err) {
        console.error('[GameEngine] Loop error recovered:', err);
      } finally {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  public getCharacterPreviewStats(charId: CharacterId): {
    atk: number;
    atkBonusPct: number;
    hp: number;
    hpBonusPct: number;
    critChance: number;
    critMult: number;
    fireRate: number;
    spdBonusPct: number;
    skillPowerMult: number;
    sklBonusPct: number;
    damageReduction: number;
  } {
    const charDef = getCharacterDef(charId);
    const tree = this.save.charTrees[charId];
    const gear = this.getGearBonuses(charId);
    const lv = (id: CreditNodeId): number => getEffectiveCreditLevel(tree, id);

    const a1 = lv('atk_1');
    const a2 = lv('atk_2');
    const a3 = lv('atk_3');
    const a5 = lv('atk_5');
    const a6 = lv('atk_6');
    const s1 = lv('skl_1');
    const s2 = lv('skl_2');
    const s3 = lv('skl_3');
    const s5 = lv('skl_5');
    const s6 = lv('skl_6');
    const d1 = lv('def_1');
    const d2 = lv('def_2');
    const d6 = lv('def_6');

    // HP
    const hpBase = charDef.baseHp + Math.floor(this.save.upgrades.hull * 1.2) + d1 * 10;
    let hpMult = 1 + d1 * 0.0055;
    if (d6 > 0) hpMult *= 1 + d6 * 0.02;
    hpMult *= 1 + gear.hpPct / 100;
    const voidCrown = gear.cursedEffects.get('void_crown');
    if (voidCrown) hpMult *= Math.max(0.25, 1 - voidCrown.demeritMainPct / 100);
    const hp = Math.max(30, Math.round(hpBase * hpMult));

    // ATK
    const atkFlat = charDef.baseAtk + this.save.upgrades.output * 0.24 + Math.floor(a1 * 0.5);
    let atkMult = 1 + a1 * 0.01;
    if (a6 > 0) atkMult *= 1 + a6 * 0.02;
    atkMult *= 1 + gear.atkPct / 100;
    if (voidCrown) atkMult *= 1 + voidCrown.bonusPct / 100;
    const atk = Math.max(1, Math.round(atkFlat * atkMult));

    // Crit
    let critChance = 0.05 + a2 * 0.0016 + gear.critPct / 100;
    let critMult = 1.6 + a3 * 0.012;
    if (gear.accessoryTraits.acc_crit_dmg) critMult += gear.accessoryTraits.acc_crit_dmg / 100;
    const pact = gear.cursedEffects.get('blood_pact');
    if (pact) critMult += pact.bonusPct / 100;
    critChance = Math.min(1.0, critChance);

    // Fire Rate
    const topVar = tree.equippedVariants.top;
    let baseInterval = charDef.baseFireInterval;
    if (topVar === 1) {
      baseInterval = charId === 'architect' ? 3.2 : charId === 'phantom' ? 2.6 : 3.0;
    } else if (topVar === 2) {
      baseInterval = charId === 'architect' ? 0.23 : charId === 'phantom' ? 0.21 : 0.3;
    }
    let spdMult =
      1 + this.save.upgrades.clock * 0.0016 + s2 * 0.0045 + a5 * 0.009;
    if (topVar === 0) spdMult *= 1 + (tree.defaultLevels.top ?? 0) * 0.02;
    spdMult *= 1 + gear.spdPct / 100;
    const hex = gear.cursedEffects.get('overload_hex');
    if (hex) spdMult *= 1 + (hex.bonusPct * 0.65) / 100;
    const minCap = topVar === 1 ? 0.72 : 0.068;
    const interval = Math.max(minCap, baseInterval / spdMult);
    const fireRate = 1 / Math.max(0.05, interval);

    // Skill Power
    let skillPowerMult = 1 + s1 * 0.011 + s3 * 0.008 + s5 * 0.018;
    if (s6 > 0) skillPowerMult *= 1 + s6 * 0.022;
    skillPowerMult *= 1 + gear.sklPct / 100;
    if (hex) skillPowerMult *= 1 + hex.bonusPct / 100;

    // Damage Reduction (Warframe-style multiplicative stack across every source!)
    const commonCut = Math.min(0.45, this.save.upgrades.firewall * 0.0007);
    const charCut = Math.min(0.45, d2 * 0.0014);
    const gearCut = Math.min(0.55, Math.max(0, gear.defPct / 100));
    let remain = (1 - commonCut) * (1 - charCut) * (1 - gearCut);
    const greed = gear.cursedEffects.get('abyss_greed');
    if (greed) {
      remain = 1 - (1 - remain) * Math.max(0.2, 1 - greed.demeritSubPct / 100);
    }
    const damageReduction = 1 - remain;
    const atkBonusPct = Math.max(0, (atk / Math.max(1, charDef.baseAtk) - 1) * 100);
    const hpBonusPct = Math.max(0, (hp / Math.max(1, charDef.baseHp) - 1) * 100);
    const baseRate = 1 / Math.max(0.05, charDef.baseFireInterval);
    const spdBonusPct = Math.max(0, (fireRate / baseRate - 1) * 100);
    const sklBonusPct = Math.max(0, (skillPowerMult - 1) * 100);

    return {
      atk,
      atkBonusPct,
      hp,
      hpBonusPct,
      critChance,
      critMult,
      fireRate,
      spdBonusPct,
      skillPowerMult,
      sklBonusPct,
      damageReduction
    };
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
    return getEffectiveCreditLevel(this.getTree(charId), id);
  }

  private getVariant(slot: SlotKey, charId: CharacterId = this.activeChar): 0 | 1 | 2 {
    return this.getTree(charId).equippedVariants[slot] ?? 0;
  }

  private getDefaultLv(slot: SlotKey, charId: CharacterId = this.activeChar): number {
    return this.getTree(charId).defaultLevels[slot] ?? 0;
  }

  private getBranchStats(
    slot: SlotKey,
    variantNum: 1 | 2,
    charId: CharacterId = this.activeChar
  ): { vLv: number; p1: number; p2: number; total: number; vfxTier: number } {
    return getVariantUpgradeLevels(this.getTree(charId), slot, variantNum);
  }

  private getDefaultCreditVfxTier(row: 0 | 1 | 2): number {
    const slot: SlotKey = row === 0 ? 'top' : row === 1 ? 'mid' : 'bot';
    const defLv = this.getDefaultLv(slot);
    const prefix = row === 0 ? 'atk' : row === 1 ? 'skl' : 'def';
    const sum =
      this.getNodeLv(`${prefix}_1` as CreditNodeId) +
      this.getNodeLv(`${prefix}_2` as CreditNodeId) +
      this.getNodeLv(`${prefix}_3` as CreditNodeId) +
      defLv * 12;
    return sum >= 400 ? 3 : sum >= 220 ? 2 : sum >= 80 ? 1 : 0;
  }

  public toggleSound(): void {
    this.save.soundEnabled = !this.save.soundEnabled;
    audio.setEnabled(this.save.soundEnabled);
    persistSaveData(this.save);
    this.emitHud();
  }

  public cycleVfxIntensity(): void {
    const next =
      this.save.vfxIntensity === 'full'
        ? 'half'
        : this.save.vfxIntensity === 'half'
          ? 'low'
          : 'full';
    this.save.vfxIntensity = next;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
  }

  private getAllyVfxAlpha(): number {
    if (this.save.vfxIntensity === 'low') return 0.22;
    if (this.save.vfxIntensity === 'half') return 0.48;
    return 1.0;
  }

  private clearSceneForHome(): void {
    this.enemies = [];
    this.projectiles = [];
    this.mortarBombs = [];
    this.beamEffects = [];
    this.slashLines = [];
    this.gravityWells = [];
    this.shockwaves = [];
    this.arcs = [];
    this.afterimages = [];
    this.floatingTexts = [];
    this.protocolStacks = {};
    this.skill2Active = 0;
    this.overclockBuff = 0;
    this.parryTimer = 0;
    this.guardTimer = 0;
    this.evadeTimer = 0;
    this.hitInvuln = 0;
    this.depth = 0;
    this.activeChar = this.save.selectedChar;
  }

  public setHomeStageCharacter(id: CharacterId): void {
    if (this.save.unlockedChars.includes(id)) {
      this.selectCharacter(id);
      return;
    }
    this.activeChar = id;
    audio.upgradeBuy();
    this.emitHud();
  }

  public getHomeStageCharacter(): CharacterId {
    return this.activeChar;
  }

  public getClaimableMilestoneCount(): number {
    let count = 0;
    for (const m of DEPTH_MILESTONES) {
      if (
        isDepthMilestoneReached(m, this.save) &&
        !this.save.claimedDepthMilestones.includes(m.id)
      ) {
        count++;
      }
    }
    return count;
  }

  public claimDepthMilestone(id: string): boolean {
    const m = DEPTH_MILESTONES.find((x) => x.id === id);
    if (!m) return false;
    if (!isDepthMilestoneReached(m, this.save)) return false;
    if (this.save.claimedDepthMilestones.includes(m.id)) return false;

    this.save.claimedDepthMilestones.push(m.id);
    this.save.bits += m.rewardBits;
    this.save.cores += m.rewardCores;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public claimAllDepthMilestones(): number {
    let claimed = 0;
    for (const m of DEPTH_MILESTONES) {
      if (
        isDepthMilestoneReached(m, this.save) &&
        !this.save.claimedDepthMilestones.includes(m.id)
      ) {
        this.save.claimedDepthMilestones.push(m.id);
        this.save.bits += m.rewardBits;
        this.save.cores += m.rewardCores;
        claimed++;
      }
    }
    if (claimed > 0) {
      persistSaveData(this.save);
      audio.levelUp();
      this.emitHud();
    }
    return claimed;
  }

  public openTitle(): void {
    this.clearSceneForHome();
    if (
      this.save.totalRuns >= 1 &&
      !this.save.unlockedFeatures.seenMetaTutorial &&
      this.metaTutStep === 'none'
    ) {
      if (this.save.bits < 30) {
        this.save.bits += 50;
        persistSaveData(this.save);
      }
      this.postCutsceneMode = 'title';
      this.activeCutscene = {
        id: 'meta_tut_intro',
        badge: 'ARIA // 帰還ブリーフィング',
        speaker: 'NAVIGATOR: ARIA',
        title: '永続強化で強くなって再出撃しよう！',
        bodyLines: [
          '初回ダイブお疲れさま！戦闘で持ち帰った【◆ CREDIT】は、次のダイブにも引き継がれる永続強化に使えるよ！',
          '下の固定メニューからいつでも「強化（共通）」「CHARACTER（個別ツリー）」「ストア」を切り替えられるの。',
          'まずは下部メニューの【強化】を開いて、基礎能力を1つパワーアップしてみよう！'
        ],
        highlight: '▶ 次の操作：下部メニューの【強化】タブをタップ！',
        accent: '#00f0ff',
        buttonLabel: '強化チュートリアルへ ▶',
        canSkipTutorial: true
      };
      this.mode = 'cutscene';
      audio.levelUp();
      this.emitHud();
      return;
    }
    this.mode = 'title';
    this.emitHud();
  }

  public openUpgrades(): void {
    this.mode = 'upgrades';
    this.emitHud();
  }

  public openGlobalUpgrades(): void {
    if (this.metaTutStep === 'nav_upgrade') {
      this.metaTutStep = 'buy_upgrade';
    }
    this.mode = 'global_upgrades';
    this.emitHud();
  }

  public openStore(): void {
    this.mode = 'store';
    this.emitHud();
  }

  public skipMetaTutorial(): void {
    this.metaTutStep = 'none';
    this.save.unlockedFeatures.seenMetaTutorial = true;
    persistSaveData(this.save);
    this.emitHud();
  }

  public dismissCutscene(): void {
    if (this.mode !== 'cutscene') return;
    const cid = this.activeCutscene?.id;
    if (cid === 'tut_phase_7_free') {
      this.tutActive = false;
      this.save.unlockedFeatures.seenTutorial = true;
      persistSaveData(this.save);
    } else if (cid === 'meta_tut_intro') {
      this.metaTutStep = 'nav_upgrade';
    }
    this.activeCutscene = null;
    this.mode = this.postCutsceneMode;
    this.postCutsceneMode = 'playing';
    audio.upgradeBuy();
    this.emitHud();
  }

  public skipTutorial(): void {
    if (this.mode !== 'cutscene') return;
    const cid = this.activeCutscene?.id;
    if (cid === 'meta_tut_intro' || cid === 'meta_tut_done') {
      this.metaTutStep = 'none';
      this.save.unlockedFeatures.seenMetaTutorial = true;
    } else {
      this.tutActive = false;
      this.tutPhase = 7;
      this.save.unlockedFeatures.seenTutorial = true;
    }
    persistSaveData(this.save);
    this.activeCutscene = null;
    this.mode = this.postCutsceneMode;
    this.postCutsceneMode = 'playing';
    audio.upgradeBuy();
    this.emitHud();
  }

  public openEquipment(): void {
    if (!this.save.unlockedFeatures.gearSystem) return;
    this.mode = 'equipment';
    this.emitHud();
  }

  public getLastGachaItems(): GearItem[] {
    return this.lastGachaItems;
  }

  public clearLastGachaItems(): void {
    this.lastGachaItems = [];
    this.emitHud();
  }

  private getTodayDateKey(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  public canClaimDailyAdChest(): boolean {
    return this.save.lastAdChestDate !== this.getTodayDateKey();
  }

  public openChest(rarity: ChestRarity, count = 1): GearItem[] {
    const avail = this.save.chests[rarity] ?? 0;
    const toOpen = Math.min(avail, Math.max(1, count));
    if (toOpen <= 0) return [];

    this.save.chests[rarity] = avail - toOpen;
    const results: GearItem[] = [];
    for (let i = 0; i < toOpen; i++) {
      const item = rollGearFromChest(rarity, this.save.activeEventMode);
      this.save.gearInventory.unshift(item);
      results.push(item);
    }
    this.lastGachaItems = results;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return results;
  }

  public getSpecialChestRemainingToday(rarity: ChestRarity): number {
    const today = this.getTodayDateKey();
    const limit = CHEST_META[rarity].dailyCoreBuyLimit;
    if (this.save.dailySpecialChestBuys.date !== today) {
      return limit;
    }
    const used = this.save.dailySpecialChestBuys.counts[rarity] ?? 0;
    return Math.max(0, limit - used);
  }

  public buyChest(rarity: ChestRarity, currency: 'cores' | 'platinum'): boolean {
    const meta = CHEST_META[rarity];
    const cost = currency === 'platinum' ? meta.platinum : meta.cores;
    if (currency === 'platinum') {
      if (this.save.platinum < cost) return false;
      this.save.platinum -= cost;
    } else {
      const today = this.getTodayDateKey();
      if (this.save.dailySpecialChestBuys.date !== today) {
        this.save.dailySpecialChestBuys = {
          date: today,
          counts: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 }
        };
      }
      if (this.getSpecialChestRemainingToday(rarity) <= 0) return false;
      if (this.save.cores < cost) return false;
      this.save.cores -= cost;
      this.save.dailySpecialChestBuys.counts[rarity] =
        (this.save.dailySpecialChestBuys.counts[rarity] ?? 0) + 1;
    }

    // Purchase adds to owned chest stock rather than opening immediately!
    this.save.chests[rarity] = (this.save.chests[rarity] ?? 0) + 1;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public claimDailyAdChest(): GearItem | null {
    if (!this.canClaimDailyAdChest()) return null;
    this.save.lastAdChestDate = this.getTodayDateKey();
    // Two-stage roll: Stage 1 rolls chest rarity, Stage 2 rolls gear inside!
    const chestRarity = rollDroppedChestRarity('daily_ad', this.save.activeEventMode);
    const item = rollGearFromChest(chestRarity, this.save.activeEventMode);
    this.save.gearInventory.unshift(item);
    this.lastGachaItems = [item];
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return item;
  }

  public openPauseMenu(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.emitHud();
  }

  public resumeFromPause(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.emitHud();
  }

  public openRunTree(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'run_tree';
    this.emitHud();
  }

  public closeRunTree(): void {
    if (this.mode !== 'run_tree') return;
    if (this.tutActive && this.tutPhase === 5 && !this.tutUpgradedAtk) {
      // Gently guide player to upgrade Base ATK +1 first during Phase 5 tutorial
      audio.hit();
      return;
    }
    if (this.tutActive && this.tutPhase === 5 && this.tutUpgradedAtk) {
      this.tutPhase = 6;
      this.tutWavesCleared = 0;
      this.tutWaveActive = false;
      this.tutRandomPrompted = false;
    }
    this.mode = 'playing';
    this.emitHud();
  }

  public getAvailableSpeeds(): GameSpeed[] {
    const list: GameSpeed[] = [1];
    if (this.save.unlockedFeatures.speedX15) list.push(1.5);
    if (this.save.unlockedFeatures.speedX20) list.push(2);
    if (this.save.unlockedFeatures.speedX30) list.push(3);
    return list;
  }

  public cycleGameSpeed(): void {
    const list = this.getAvailableSpeeds();
    const idx = list.indexOf(this.gameSpeed);
    this.gameSpeed = list[(idx + 1) % list.length];
    audio.upgradeBuy();
    this.emitHud();
  }

  public unlockSpeedTier(tier: 'x20' | 'x30', currency: 'cores' | 'platinum'): boolean {
    if (tier === 'x20') {
      if (this.save.unlockedFeatures.speedX20) return false;
      const cost = currency === 'cores' ? 40 : 12;
      if (currency === 'cores') {
        if (this.save.cores < cost) return false;
        this.save.cores -= cost;
      } else {
        if (this.save.platinum < cost) return false;
        this.save.platinum -= cost;
      }
      this.save.unlockedFeatures.speedX15 = true;
      this.save.unlockedFeatures.speedX20 = true;
    } else {
      if (this.save.unlockedFeatures.speedX30) return false;
      if (currency !== 'platinum') return false;
      const cost = 30;
      if (this.save.platinum < cost) return false;
      this.save.platinum -= cost;
      this.save.unlockedFeatures.speedX15 = true;
      this.save.unlockedFeatures.speedX20 = true;
      this.save.unlockedFeatures.speedX30 = true;
    }
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  private getRunTreeLv(id: RunTreeNodeId): number {
    return this.runTreeLevels[id] ?? 0;
  }

  private getRunTreeApt(line: RunTreeLine): number {
    return CHAR_RUN_TREE_APTITUDES[this.activeChar][line].mult;
  }

  private calcNextCheapestRunTreeCost(): number {
    let best = Infinity;
    for (const def of RUN_TREE_NODES) {
      if (!isRunTreeNodeUnlocked(this.runTreeLevels, def)) continue;
      const curLv = this.getRunTreeLv(def.id);
      const c = getRunTreeNodeCost(def, curLv);
      if (c < best) best = c;
    }
    return Number.isFinite(best) ? best : 999999;
  }

  public upgradeRunTreeNode(id: RunTreeNodeId, count = 1): boolean {
    if (this.mode !== 'run_tree' && this.mode !== 'playing') return false;
    const def = getRunTreeNodeDef(id);
    const curLv = this.getRunTreeLv(id);
    if (!isRunTreeNodeUnlocked(this.runTreeLevels, def)) return false;

    const bulk = calcRunTreeNodeBulk(def, curLv, this.exp, count);
    if (bulk.levelsToBuy <= 0) return false;

    const gained = bulk.levelsToBuy;
    this.exp -= bulk.totalCost;
    this.runTreeLevels[id] = curLv + gained;
    this.runTreeTotalLv += gained;
    this.level = 1 + this.runTreeTotalLv;
    if (this.tutActive && this.tutPhase === 5 && id === 'rt_atk_base') {
      this.tutUpgradedAtk = true;
    }

    // Immediate effects for HP & single-attribute elemental/fusion nodes
    if (id === 'rt_def_hp') {
      const prevMax = this.maxHp;
      this.maxHp = this.calcMaxHp();
      const diff = Math.max(0, this.maxHp - prevMax);
      if (diff > 0) this.hp = Math.min(this.maxHp, this.hp + diff);
    } else if (id === 'rt_atk_bolt') {
      this.protocolStacks.chain = (this.protocolStacks.chain ?? 0) + gained;
    } else if (id === 'rt_atk_flame') {
      this.protocolStacks.behemoth = (this.protocolStacks.behemoth ?? 0) + gained;
    } else if (id === 'rt_atk_zeus') {
      this.protocolStacks.epic_plasma_storm =
        (this.protocolStacks.epic_plasma_storm ?? 0) + gained;
    } else if (id === 'rt_atk_nova') {
      this.protocolStacks.epic_solar_nova = (this.protocolStacks.epic_solar_nova ?? 0) + gained;
    } else if (id === 'rt_tac_gale') {
      this.protocolStacks.atg_missile = (this.protocolStacks.atg_missile ?? 0) + gained;
    } else if (id === 'rt_tac_zero') {
      this.protocolStacks.epic_cryo_singularity =
        (this.protocolStacks.epic_cryo_singularity ?? 0) + gained;
    }

    this.expToNext = this.calcNextCheapestRunTreeCost();
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public retreatRun(): void {
    if (this.mode !== 'paused' && this.mode !== 'playing') return;
    this.handleGameOver(true);
  }

  private getGearBonuses(charId: CharacterId = this.activeChar): AggregatedGearBonuses {
    return aggregateEquippedGear(this.save.gearInventory, this.save.equippedGearByChar[charId]);
  }

  public equipGear(charId: CharacterId, uid: string): boolean {
    const item = this.save.gearInventory.find((g) => g.uid === uid);
    if (!item) return false;
    this.save.equippedGearByChar[charId][item.slot] = item.uid;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public unequipGear(charId: CharacterId, slot: GearSlot): boolean {
    if (!this.save.equippedGearByChar[charId][slot]) return false;
    this.save.equippedGearByChar[charId][slot] = null;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public salvageGear(uid: string): boolean {
    const idx = this.save.gearInventory.findIndex((g) => g.uid === uid);
    if (idx === -1) return false;
    const item = this.save.gearInventory[idx];
    for (const cid of ['striker', 'phantom', 'architect'] as CharacterId[]) {
      if (this.save.equippedGearByChar[cid][item.slot] === item.uid) {
        this.save.equippedGearByChar[cid][item.slot] = null;
      }
    }
    for (const preset of this.save.gearPresets) {
      if (preset.gear[item.slot] === item.uid) {
        preset.gear[item.slot] = null;
      }
    }
    this.save.gearInventory.splice(idx, 1);
    this.save.bits += GEAR_RARITY_STYLES[item.rarity].salvageBits;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public saveGearPreset(index: number, charId: CharacterId): boolean {
    const preset = this.save.gearPresets[index];
    if (!preset) return false;
    preset.gear = { ...this.save.equippedGearByChar[charId] };
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public applyGearPreset(index: number, charId: CharacterId): boolean {
    const preset = this.save.gearPresets[index];
    if (!preset) return false;
    this.save.equippedGearByChar[charId] = { ...preset.gear };
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public expandGearPresets(currency: 'cores' | 'platinum' = 'cores'): boolean {
    if (this.save.maxGearPresets >= MAX_GEAR_PRESETS_LIMIT) return false;
    const cost =
      currency === 'platinum'
        ? getPresetExpandPlatinumCost(this.save.maxGearPresets)
        : getPresetExpandCoreCost(this.save.maxGearPresets);
    if (currency === 'platinum') {
      if (this.save.platinum < cost) return false;
      this.save.platinum -= cost;
    } else {
      if (this.save.cores < cost) return false;
      this.save.cores -= cost;
    }
    this.save.maxGearPresets += 1;
    this.save.gearPresets.push({
      name: `MY SET ${this.save.maxGearPresets}`,
      gear: {
        head: null,
        body: null,
        arms: null,
        legs: null,
        accessory: null,
        special: null
      }
    });
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public setEventDropMode(mode: EventDropMode): void {
    this.save.activeEventMode = mode;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
  }

  public testRollGear(forcedRarity?: GearRarity, forcedSlot?: GearSlot): GearItem {
    const item = forcedRarity
      ? generateGearItem(forcedRarity, forcedSlot)
      : rollMilestoneGearDrop(this.save.activeEventMode);
    this.save.gearInventory.unshift(item);
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return item;
  }

  private awardChestDrop(rarity: ChestRarity, count: number, reasonLabel: string): void {
    this.save.chests[rarity] = (this.save.chests[rarity] ?? 0) + count;
    this.runGearDrops += count;
    persistSaveData(this.save);
    const meta = CHEST_META[rarity];
    audio.levelUp();
    this.showBanner(`${reasonLabel} // ${meta.label} ×${count} 獲得!`);
    this.addFloatingText(
      this.playerX,
      this.playerY - 56,
      `📦 ${meta.label} +${count}!`,
      meta.color,
      rarity === 'legendary' || rarity === 'epic' ? 1.4 : 1.25
    );
    this.emitHud();
  }

  public grantTestResources(): void {
    this.save.bits += 500000;
    this.save.cores += 5000;
    this.save.platinum += 2000;
    this.save.unlockedFeatures.gearSystem = true;
    this.save.chests.common += 3;
    this.save.chests.uncommon += 2;
    this.save.chests.rare += 2;
    this.save.chests.epic += 1;
    this.save.chests.legendary += 1;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
  }

  // === Tree & Loadout Operations ===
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
    const linePs = getLinePrestige(tree, def.line);
    const { levelsToBuy, totalCost } = calcCreditNodeBulk(
      def,
      currentLv,
      this.save.bits,
      requestedLevels,
      linePs
    );
    if (levelsToBuy <= 0 || this.save.bits < totalCost) return false;

    this.save.bits -= totalCost;
    tree.creditNodes[nodeId] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public prestigeCreditLine(
    charId: CharacterId,
    line: CreditLineKey,
    currency: 'cores' | 'platinum' = 'cores'
  ): boolean {
    const tree = this.save.charTrees[charId];
    if (!canPrestigeLine(tree, line)) return false;
    const curPs = getLinePrestige(tree, line);
    const cost =
      currency === 'platinum'
        ? getLinePrestigePlatinumCost(curPs)
        : getLinePrestigeCoreCost(curPs);

    if (currency === 'platinum') {
      if (this.save.platinum < cost) return false;
      this.save.platinum -= cost;
    } else {
      if (this.save.cores < cost) return false;
      this.save.cores -= cost;
    }

    tree.prestigeByLine[line] = curPs + 1;
    // Reset only this line's T1-T3 to PS+1 Lv.0 while keeping cumulative power!
    for (const id of BASE_CREDIT_NODES_BY_LINE[line]) {
      tree.creditNodes[id] = 0;
    }
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public upgradeDefaultSlot(
    charId: CharacterId,
    slot: SlotKey,
    requestedLevels: number,
    currency: 'cores' | 'platinum' = 'cores'
  ): boolean {
    const tree = this.save.charTrees[charId];
    const currentLv = tree.defaultLevels[slot] ?? 0;
    const usePlat = currency === 'platinum';
    const available = usePlat ? this.save.platinum : this.save.cores;
    const { levelsToBuy, totalCost } = calcDefaultSlotBulk(
      currentLv,
      available,
      requestedLevels,
      usePlat
    );
    if (levelsToBuy <= 0 || available < totalCost) return false;

    if (usePlat) this.save.platinum -= totalCost;
    else this.save.cores -= totalCost;
    tree.defaultLevels[slot] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public unlockVariant(
    charId: CharacterId,
    variantId: VariantNodeId,
    currency: 'cores' | 'platinum' = 'cores'
  ): boolean {
    const charDef = getCharacterDef(charId);
    const vDef = getVariantDef(charDef, variantId);
    const tree = this.save.charTrees[charId];
    if (tree.unlockedVariants.includes(variantId)) return false;

    const cost =
      currency === 'platinum' ? coreToPlatinumCost(vDef.unlockCoreCost) : vDef.unlockCoreCost;
    if (currency === 'platinum') {
      if (this.save.platinum < cost) return false;
      this.save.platinum -= cost;
    } else {
      if (this.save.cores < cost) return false;
      this.save.cores -= cost;
    }

    tree.unlockedVariants.push(variantId);
    tree.variantLevels[variantId] = 1;
    tree.equippedVariants[vDef.slot] = vDef.variantNum;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public upgradeVariantNode(
    charId: CharacterId,
    variantId: VariantNodeId,
    requestedLevels: number,
    currency: 'cores' | 'platinum' = 'cores'
  ): boolean {
    const charDef = getCharacterDef(charId);
    const vDef = getVariantDef(charDef, variantId);
    const tree = this.save.charTrees[charId];
    if (!tree.unlockedVariants.includes(variantId)) return false;

    const currentLv = Math.max(1, tree.variantLevels[variantId] ?? 1);
    const usePlat = currency === 'platinum';
    const available = usePlat ? this.save.platinum : this.save.cores;
    const { levelsToBuy, totalCost } = calcVariantUpgradeBulk(
      vDef,
      currentLv,
      available,
      requestedLevels,
      usePlat
    );
    if (levelsToBuy <= 0 || available < totalCost) return false;

    if (usePlat) this.save.platinum -= totalCost;
    else this.save.cores -= totalCost;
    tree.variantLevels[variantId] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public equipVariant(charId: CharacterId, slot: SlotKey, variantNum: 0 | 1 | 2): boolean {
    const tree = this.save.charTrees[charId];
    // 0 (Default) is ALWAYS valid and can ALWAYS be equipped!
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

  public upgradeSpecialNode(
    charId: CharacterId,
    nodeId: SpecialUpgradeNodeId,
    requestedLevels: number,
    currency: 'cores' | 'platinum' = 'cores'
  ): boolean {
    const charDef = getCharacterDef(charId);
    const def = getSpecialUpgradeDef(charDef, nodeId);
    const tree = this.save.charTrees[charId];
    if (!isSpecialUpgradeAvailable(tree, def)) return false;

    const currentLv = tree.specialLevels[nodeId] ?? 0;
    const usePlat = currency === 'platinum';
    const available = usePlat ? this.save.platinum : this.save.cores;
    const { levelsToBuy, totalCost } = calcSpecialUpgradeBulk(
      def,
      currentLv,
      available,
      requestedLevels,
      usePlat
    );
    if (levelsToBuy <= 0 || available < totalCost) return false;

    if (usePlat) this.save.platinum -= totalCost;
    else this.save.cores -= totalCost;
    tree.specialLevels[nodeId] = currentLv + levelsToBuy;
    persistSaveData(this.save);
    audio.levelUp();
    this.emitHud();
    return true;
  }

  public buyUpgrade(id: UpgradeId, requestedLevels = 1): boolean {
    const def = getUpgradeDef(id);
    const lv = this.save.upgrades[id];
    if (lv >= def.maxLevel) return false;
    const { levelsToBuy, totalCost } = calcUpgradeBulk(def, lv, this.save.bits, requestedLevels);
    if (levelsToBuy <= 0 || this.save.bits < totalCost) return false;

    this.save.bits -= totalCost;
    this.save.upgrades[id] = lv + levelsToBuy;
    if (this.metaTutStep === 'buy_upgrade') {
      this.metaTutStep = 'none';
      this.save.unlockedFeatures.seenMetaTutorial = true;
      persistSaveData(this.save);
      this.postCutsceneMode = 'global_upgrades';
      this.activeCutscene = {
        id: 'meta_tut_done',
        badge: 'ARIA // 強化チュートリアル完了！',
        speaker: 'NAVIGATOR: ARIA',
        title: '永続パワーアップ成功！',
        bodyLines: [
          'バッチリ！これで全キャラクターの基礎ステータスが永久にアップしたよ！',
          '下部メニューの【CHARACTER】では、キャラごとのスキルツリー育成や、別キャラの解放・スキル付け替えもできるの。',
          '準備ができたら、中央の大きな【DIVE】ボタンからいつでも再出撃してね！目指せ 1,000m ボス撃破＆2,000m 装備解放！'
        ],
        highlight: '★ 下部メニューから自由に育成して、中央の【DIVE】で出撃しよう！',
        accent: '#39ff14',
        buttonLabel: '了解！育成を続ける ▶'
      };
      this.mode = 'cutscene';
      audio.levelUp();
      this.emitHud();
      return true;
    }
    persistSaveData(this.save);
    audio.upgradeBuy();
    this.emitHud();
    return true;
  }

  public resetAllProgress(): void {
    this.save = resetSaveData();
    this.activeChar = this.save.selectedChar;
    this.metaTutStep = 'none';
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
    this.nextGearDepth = 3000;
    this.bossCount = 0;
    this.holdMode = false;
    this.threatLevel = 0;
    this.pendingLevelUps = 0;
    this.pendingBossRewards = 0;
    this.randomExp = 0;
    this.randomExpToNext = 650;
    this.randomSkillRollCount = 0;
    this.routeTransitionTimer = 0;
    this.routeSelectTimer = 0;
    this.selectedRouteDraft = 'standard';
    this.routeHudAccum = 0;
    this.activeRouteDef = STANDARD_ROUTE;
    this.pendingRouteChoices = rollRouteChoices();
    this.immortalCoreUsed = false;

    this.runKills = 0;
    this.runBossKills = 0;
    this.runBits = 0;
    this.runCores = 0;
    this.runGearDrops = 0;
    this.cursedDrainAccum = 0;
    this.lastRun = null;

    this.protocolStacks = {};
    this.pendingChoices = [];
    this.pendingRouteAfterProtocol = false;
    this.runTreeLevels = {};
    this.runTreeTotalLv = 0;
    this.nextRandomSkillAtLv = 10;
    this.activeCutscene = null;
    this.postCutsceneMode = 'playing';

    this.maxHp = this.calcMaxHp();
    this.hp = this.maxHp;
    this.shield = 0;
    this.poise = this.maxPoise;
    this.staggerTimer = 0;
    this.poiseRegenDelay = 0;
    this.tutActive = !this.save.unlockedFeatures.seenTutorial;
    this.tutPhase = 0;
    this.tutWavesCleared = 0;
    this.tutWaveActive = false;
    this.tutUsedSkill = false;
    this.tutUpgradedAtk = false;
    this.tutRandomPrompted = false;
    this.tutDelayTimer = 0;
    this.tutPendingCut = null;
    this.exp = 0;
    this.expToNext = this.calcNextCheapestRunTreeCost();
    this.level = 1;

    this.fireMaxInterval = this.calcFireInterval();
    this.fireTimer = this.isChargePrimary() ? this.fireMaxInterval : 0.2;
    this.droneFireTimer = 0;
    this.teslaTimer = 0.5;
    this.cryoTimer = 0.8;
    this.tempestTimer = 1.2;
    this.sanctuaryPulseTimer = 2.0;
    this.bladeStormTickTimer = 0.15;
    this.repairHoTTimer = 0;
    this.guardRegenTimer = 0;
    this.regenAccum = 0;
    this.holdWaveCooldown = 0.5;

    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.parryMaxCharges = 3;
    this.parryCharges = this.parryMaxCharges;
    this.skill2Active = 0;
    this.skill2VariantActive = 0;
    this.skill2TickTimer = 0;
    this.evadeTimer = 0;
    this.justEvadeGlowTimer = 0;
    this.parryTimer = 0;
    this.parryVariantActive = 0;
    this.parryCritBuff = 0;
    this.flashCritBuff = 0;
    this.guardTimer = 0;
    this.guardJustWindow = 0;
    this.guardVariantActive = 0;

    this.overclockBuff = 0;
    this.reflexBuffTimer = 0;
    this.skillRecycleBuffTimer = 0;
    this.hitInvuln = 0;
    this.screenShake = 0;
    this.screenFlashAlpha = 0;
    this.slowMoTimer = 0;
    this.threatCueCooldown = 0;
    this.threatImminentNow = false;
    this.glintFlashTimer = 0;

    this.enemies = [];
    this.projectiles = [];
    this.mortarBombs = [];
    this.beamEffects = [];
    this.slashLines = [];
    this.gravityWells = [];
    this.particles = [];
    this.floatingTexts = [];
    this.arcs = [];
    this.shockwaves = [];
    this.afterimages = [];
    this.lastBiomeId = BIOMES[0].id;

    const charDef = getCharacterDef(this.activeChar);
    this.showBanner(`${charDef.name} DIVE // LAYER 01`);
    if (!this.rafId) {
      this.startLoop();
    }
    this.emitHud();
  }

  private isChargePrimary(): boolean {
    return this.getVariant('top') === 1;
  }

  private triggerScreenFlash(color: string, alpha: number): void {
    this.screenFlashColor = color;
    this.screenFlashAlpha = Math.max(this.screenFlashAlpha, alpha);
  }

  private spawnMultiShockwaves(x: number, y: number, baseRadius: number, color: string, rings: number): void {
    for (let i = 0; i < rings; i++) {
      this.shockwaves.push({
        x,
        y,
        radius: 10 + i * 14,
        maxRadius: baseRadius * (1 + i * 0.25),
        color: i % 2 === 0 ? color : '#ffffff',
        lineWidth: 3.5 - i * 0.6,
        life: 0.3 + i * 0.08
      });
    }
  }

  private spawnFullScreenSlashes(count: number, primaryColor: string, secondaryColor: string): void {
    for (let i = 0; i < count; i++) {
      const x1 = Math.random() * this.width * 0.8 + this.width * 0.1;
      const y1 = Math.random() * this.groundY * 0.85 + 20;
      const angle = (Math.random() - 0.5) * Math.PI;
      const len = 160 + Math.random() * 260;
      this.slashLines.push({
        x1: x1 - Math.cos(angle) * len * 0.5,
        y1: y1 - Math.sin(angle) * len * 0.5,
        x2: x1 + Math.cos(angle) * len * 0.5,
        y2: y1 + Math.sin(angle) * len * 0.5,
        color: i % 2 === 0 ? primaryColor : secondaryColor,
        width: 3 + (i % 3) * 1.5,
        life: 0.26 + (i % 4) * 0.05
      });
    }
  }

  // =========================================================
  // SWAPPABLE SKILL 1 + ESCALATING FLASHY VFX
  // =========================================================
  public triggerSkill1(): void {
    if (this.mode !== 'playing' || this.skill1Cd > 0) return;
    if (this.tutActive && this.tutPhase === 2) {
      this.tutUsedSkill = true;
    }

    this.skill1Cd = this.getSkill1MaxCd();
    this.applySkillCastBonuses();
    const skillMult = this.calcSkillPowerMultiplier();
    const midVar = this.getVariant('mid');

    if (this.activeChar === 'striker') {
      const exStacks = this.getStack('ex_striker_emp');

      if (midVar === 1) {
        // [1: Peaky] RAILCANNON SNIPE
        const br = this.getBranchStats('mid', 1);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.1) * (1 + br.p2 * 0.08);
        const { mult: critMult } = this.calcCritStats();
        const railDmg = Math.round(
          this.calcAttackDamage() * 4.8 * critMult * 0.78 * skillMult * pwrMult * (1 + exStacks * 0.8)
        );

        audio.emp();
        this.screenShake = 13 + br.vfxTier * 4;
        if (br.vfxTier >= 2) this.triggerScreenFlash('#ffd43b', 0.22 + br.vfxTier * 0.06);

        this.beamEffects.push({
          x1: this.playerX + 18,
          y1: this.playerY - 6,
          x2: this.width + 50,
          y2: this.playerY - 6,
          width: 20 + br.vfxTier * 9,
          color: '#ffd43b',
          vfxTier: br.vfxTier,
          life: 0.36 + br.vfxTier * 0.08
        });

        // Sonic boom rings along the beam!
        for (let r = 0; r <= br.vfxTier; r++) {
          this.shockwaves.push({
            x: this.playerX + 70 + r * 110,
            y: this.playerY - 6,
            radius: 10,
            maxRadius: 90 + br.vfxTier * 30,
            color: r % 2 === 0 ? '#ffd43b' : '#00f0ff',
            life: 0.32
          });
        }

        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 2.0);
          this.damageEnemy(e, railDmg, true, '#ffd43b');

          // Tier 2 (p2 > 0) drops heavenly thunderbolts onto every enemy!
          if (br.p2 > 0) {
            const boltDmg = Math.round(railDmg * (0.35 + br.p2 * 0.05));
            this.arcs.push({
              x1: e.x,
              y1: 0,
              x2: e.x,
              y2: e.y,
              color: '#00f0ff',
              width: 4,
              life: 0.32
            });
            this.damageEnemy(e, boltDmg, true, '#00f0ff');
          }
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'RAILCANNON!!', '#ffd43b', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] SINGULARITY DOME
        const br = this.getBranchStats('mid', 2);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.085) * (1 + br.p2 * 0.075);
        audio.emp();
        this.screenShake = 10 + br.vfxTier * 3;
        this.clearAllEnemyBullets('#00f0ff');

        const baseDmg = Math.round(
          this.calcAttackDamage() * 2.5 * skillMult * pwrMult * (1 + exStacks * 0.8)
        );
        for (const e of [...this.enemies]) {
          e.slowTimer = Math.max(e.slowTimer, 3.6 + br.p1 * 0.08);
          this.damageEnemy(e, baseDmg, true, '#00f0ff');
        }
        this.gravityWells.push({
          x: Math.min(this.width * 0.66, this.homePlayerX + 225),
          y: this.groundY - 54,
          life: 3.6 + br.p1 * 0.08,
          tickTimer: 0.15,
          damage: Math.max(8, Math.round(baseDmg * 0.4)),
          vfxTier: br.vfxTier
        });
        this.spawnMultiShockwaves(
          Math.min(this.width * 0.66, this.homePlayerX + 225),
          this.groundY - 54,
          150 + br.vfxTier * 35,
          '#00f0ff',
          1 + br.vfxTier
        );
        this.addFloatingText(this.playerX + 16, this.playerY - 42, 'SINGULARITY DOME!', '#00f0ff', 1.2);
      } else {
        // [0: Default] EMP BLAST (scales with Default [初期] node + right credit tree VFX!)
        const defTier = this.getDefaultCreditVfxTier(1);
        const defMidMult = 1 + this.getDefaultLv('mid') * 0.07;
        audio.emp();
        this.screenShake = 10 + defTier * 2;
        this.clearAllEnemyBullets('#ff2a85');
        const empDmg = Math.round(
          this.calcAttackDamage() * 3.1 * defMidMult * skillMult * (1 + exStacks * 0.8)
        );
        for (const e of [...this.enemies]) {
          if (exStacks > 0) this.interruptAndStunEnemy(e, 1.5);
          // Light knockback so Striker can push encroaching melee enemies back to shooter range!
          if (!e.isBoss) {
            e.x = Math.min(this.width - 36, e.x + 85);
          }
          this.damageEnemy(e, empDmg, true, '#ff2a85');
        }
        this.spawnMultiShockwaves(
          this.playerX,
          this.playerY,
          Math.max(this.width, this.height) * 0.85,
          '#ff2a85',
          1 + defTier
        );
        this.addFloatingText(this.playerX, this.playerY - 40, 'EMP BLAST!', '#ff2a85', 1.2);
      }
    } else if (this.activeChar === 'phantom') {
      const exSlash = this.getStack('ex_phantom_slash');
      const { mult: critMult } = this.calcCritStats();

      if (midVar === 1) {
        // [1: Peaky] SHURA DIMENSION SLASH
        const br = this.getBranchStats('mid', 1);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.105) * (1 + br.p2 * 0.085);

        if (br.p2 > 0) {
          this.grantHealingOrShield(Math.round(this.maxHp * (0.04 + br.p2 * 0.015)), false);
        } else {
          const hpCost = Math.floor(this.hp * Math.max(0.05, 0.15 - br.p1 * 0.01));
          this.hp = Math.max(1, this.hp - hpCost);
        }

        audio.emp();
        this.screenShake = 14 + br.vfxTier * 4;
        this.triggerScreenFlash('#ff2a85', 0.2 + br.vfxTier * 0.08);
        this.spawnFullScreenSlashes(6 + br.vfxTier * 4, '#ff2a85', '#ffd43b');

        const dmg = Math.round(
          this.calcAttackDamage() * 5.2 * critMult * 0.78 * skillMult * pwrMult * (1 + exSlash * 0.7)
        );
        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 1.8);
          this.spawnBurst(e.x, e.y, '#ff2a85', 10 + br.vfxTier * 5);
          this.damageEnemy(e, dmg, true, '#ff3b5c');
        }
        this.spawnMultiShockwaves(this.width * 0.5, this.groundY - 45, 320, '#ff3b5c', 1 + br.vfxTier);
        this.addFloatingText(this.playerX + 14, this.playerY - 44, 'SHURA SLASH!!', '#ff3b5c', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] WARD CRESCENT
        const br = this.getBranchStats('mid', 2);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.085) * (1 + br.p2 * 0.075);
        audio.emp();
        this.screenShake = 8 + br.vfxTier * 2;
        this.clearAllEnemyBullets('#00f0ff');
        this.grantHealingOrShield(Math.round(this.maxHp * (0.24 + br.p1 * 0.012)), true);

        const dmg = Math.round(
          this.calcAttackDamage() * 3.8 * skillMult * pwrMult * (1 + exSlash * 0.7)
        );
        for (const e of [...this.enemies]) {
          e.weakenTimer = Math.max(e.weakenTimer, 4.5);
          this.damageEnemy(e, dmg, true, '#00f0ff');
        }
        if (br.p2 > 0) {
          const blades = 3 + Math.floor(br.p2 / 4);
          const bDmg = Math.round(dmg * 0.45);
          for (let i = 0; i < blades; i++) {
            this.spawnHomingMissile(this.playerX + 12, this.playerY - 12 - i * 4, bDmg, '#00f0ff');
          }
        }
        this.spawnMultiShockwaves(this.playerX + 50, this.playerY, 260, '#00f0ff', 1 + br.vfxTier);
        this.addFloatingText(this.playerX + 12, this.playerY - 42, 'WARD SLASH +SHIELD!', '#00f0ff', 1.2);
      } else {
        // [0: Default] VOID SLASH
        const defTier = this.getDefaultCreditVfxTier(1);
        const defMidMult = 1 + this.getDefaultLv('mid') * 0.07;
        audio.emp();
        this.screenShake = 9 + defTier * 2;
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
            defMidMult *
            skillMult *
            (1 + exSlash * 0.7) *
            (forceCrit ? critMult * 0.75 : 1)
        );
        this.slashLines.push({
          x1: this.playerX,
          y1: this.playerY + 12,
          x2: this.playerX + range * 0.85,
          y2: this.playerY - 38,
          color: '#ff2a85',
          width: 4 + defTier * 2,
          life: 0.25
        });
        for (const e of [...this.enemies]) {
          if (e.x <= this.playerX + range) {
            this.damageEnemy(e, slashDmg, true, '#ff2a85');
          }
        }
        this.spawnMultiShockwaves(this.playerX + 60, this.playerY - 8, 195, '#ff2a85', 1 + defTier);
        this.addFloatingText(this.playerX + 12, this.playerY - 40, 'VOID SLASH!', '#ff2a85', 1.2);
      }
    } else if (this.activeChar === 'architect') {
      // TITAN Skill 1
      const exSlam = this.getStack('ex_titan_slam');
      if (exSlam > 0) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.1 * exSlam), true);
      }

      if (midVar === 1) {
        // [1: Peaky] PILE BUNKER CRASH
        const br = this.getBranchStats('mid', 1);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.11) * (1 + br.p2 * 0.085);

        let consumedBonus = 1.0;
        if (this.shield > 0) {
          consumedBonus += Math.min(1.2, this.shield / Math.max(1, this.maxHp));
          this.shield = 0;
        } else {
          this.hp = Math.max(1, this.hp - Math.floor(this.hp * 0.12));
          consumedBonus += 0.35;
        }
        if (br.p2 > 0) {
          this.grantHealingOrShield(Math.round(this.maxHp * 0.2), true);
        }

        audio.emp();
        this.screenShake = 16 + br.vfxTier * 5;
        if (br.vfxTier >= 2) this.triggerScreenFlash('#ff7b00', 0.25);

        const reach = br.p2 > 0 ? this.width + 60 : 360 + br.p1 * 18;
        const bunkerDmg = Math.round(
          this.calcAttackDamage() * 5.6 * consumedBonus * skillMult * pwrMult * (1 + exSlam * 0.8)
        );
        this.beamEffects.push({
          x1: this.playerX + 14,
          y1: this.playerY - 4,
          x2: this.playerX + reach,
          y2: this.playerY - 4,
          width: 26 + br.vfxTier * 10,
          color: '#ff7b00',
          vfxTier: br.vfxTier,
          life: 0.34
        });
        this.spawnMultiShockwaves(this.playerX + 50, this.playerY, 220, '#ff7b00', 1 + br.vfxTier);
        for (const e of [...this.enemies]) {
          if (e.x <= this.playerX + reach) {
            this.interruptAndStunEnemy(e, 2.2 + exSlam * 0.3);
            this.damageEnemy(e, bunkerDmg, true, '#ff7b00');
          }
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'PILE BUNKER!!', '#ff7b00', 1.3);
      } else if (midVar === 2) {
        // [2: Stable] FORTRESS CANNON
        const br = this.getBranchStats('mid', 2);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.085) * (1 + br.p2 * 0.075);
        audio.emp();
        this.screenShake = 11 + br.vfxTier * 3;
        this.grantHealingOrShield(Math.round(this.maxHp * (0.26 + br.p1 * 0.014)), true);

        const dmg = Math.round(
          this.calcAttackDamage() * 3.8 * skillMult * pwrMult * (1 + exSlam * 0.8)
        );
        for (const e of [...this.enemies]) {
          this.interruptAndStunEnemy(e, 1.5 + exSlam * 0.3);
          this.damageEnemy(e, dmg, true, '#39ff14');
        }
        if (br.p2 > 0) {
          const pods = 3 + Math.floor(br.p2 / 3);
          const podDmg = Math.round(dmg * 0.45);
          for (let i = 0; i < pods; i++) {
            this.spawnHomingMissile(this.playerX + 10, this.playerY - 24 - i * 4, podDmg, '#ffd43b');
          }
        }
        this.spawnMultiShockwaves(this.playerX + 40, this.groundY - 14, 320, '#39ff14', 1 + br.vfxTier);
        this.addFloatingText(this.playerX + 16, this.playerY - 42, 'BASTION +SHIELD!', '#39ff14', 1.2);
      } else {
        // [0: Default] SHOCK SLAM
        const defTier = this.getDefaultCreditVfxTier(1);
        const defMidMult = 1 + this.getDefaultLv('mid') * 0.07;
        audio.emp();
        this.screenShake = 12 + defTier * 2;
        const slamDmg = Math.round(
          this.calcAttackDamage() * 3.4 * defMidMult * skillMult * (1 + exSlam * 0.8)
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
        this.spawnMultiShockwaves(this.playerX + 36, this.groundY - 12, 250, '#ffd43b', 1 + defTier);
        this.addFloatingText(this.playerX + 16, this.playerY - 40, 'SHOCK SLAM!', '#ffd43b', 1.2);
      }
    }

    this.emitHud();
  }

  // =========================================================
  // SWAPPABLE SKILL 2 (DRIVE / STORM / REPAIR + VARIANTS!)
  // =========================================================
  public triggerSkill2(): void {
    if (this.mode !== 'playing' || this.skill2Cd > 0) return;
    if (this.tutActive && this.tutPhase === 3 && !this.tutUsedSkill) {
      this.tutUsedSkill = true;
      this.triggerScreenFlash('#39ff14', 0.16);
      this.addFloatingText(this.playerX + 12, this.playerY - 48, '★ 装甲突破! 一気に押し切れ!', '#39ff14', 1.25);
    }

    this.skill2Cd = this.getSkill2MaxCd();
    this.applySkillCastBonuses();
    const supVar = this.getVariant('sup');
    const defSupLv = this.getDefaultLv('sup');
    this.skill2VariantActive = supVar;
    this.skill2TickTimer = 0.25;

    if (this.activeChar === 'striker') {
      const exDrive = this.getStack('ex_striker_drive');
      if (supVar === 1) {
        // [1: Peaky] BERSERK OVERCLOCK
        const br = this.getBranchStats('sup', 1);
        const hpCostPct = Math.max(0.06, 0.16 - br.p1 * 0.004);
        this.hp = Math.max(1, this.hp - Math.floor(this.hp * hpCostPct));
        this.skill2Active = 5.4 + br.p1 * 0.08 + exDrive * 1.4;
        audio.overdrive();
        this.screenShake = Math.max(this.screenShake, 8 + br.vfxTier * 3);
        if (br.vfxTier >= 2) this.triggerScreenFlash('#ff3b5c', 0.2);
        this.spawnMultiShockwaves(this.playerX, this.playerY, 150 + br.vfxTier * 30, '#ff3b5c', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 42, 'BERSERK OVERCLOCK!!', '#ff3b5c', 1.3);
      } else if (supVar === 2) {
        // [2: Stable] TACTICAL SUPPORT FIELD
        const br = this.getBranchStats('sup', 2);
        this.skill2Active = 5.8 + br.p1 * 0.1 + exDrive * 1.4;
        const shieldPct = 0.18 + br.p1 * 0.012 + Math.max(0, br.vLv - 1) * 0.01;
        this.grantHealingOrShield(Math.round(this.maxHp * shieldPct), true);
        this.grantHealingOrShield(Math.round(this.maxHp * 0.08), false);
        audio.levelUp();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 145 + br.vfxTier * 28, '#00f0ff', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 42, 'TACTICAL FIELD +SHIELD!', '#00f0ff', 1.2);
      } else {
        // [0: Default] OVERDRIVE
        const defTier = this.getDefaultCreditVfxTier(1);
        this.skill2Active = 5.0 + defSupLv * 0.06 + exDrive * 1.4;
        audio.overdrive();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 115 + defTier * 22, '#39ff14', 1 + Math.min(2, defTier));
        this.addFloatingText(this.playerX, this.playerY - 40, 'OVERDRIVE!!', '#39ff14', 1.2);
      }
    } else if (this.activeChar === 'phantom') {
      this.bladeStormTickTimer = 0.05;
      if (supVar === 1) {
        // [1: Peaky] SHADOW-X CLONE STORM
        const br = this.getBranchStats('sup', 1);
        this.skill2Active = 5.4 + br.p1 * 0.08;
        audio.overdrive();
        this.screenShake = Math.max(this.screenShake, 8 + br.vfxTier * 3);
        if (br.vfxTier >= 2) this.triggerScreenFlash('#ff2a85', 0.18);
        this.spawnFullScreenSlashes(3 + br.vfxTier * 2, '#ff2a85', '#c77dff');
        this.spawnMultiShockwaves(this.playerX, this.playerY, 150 + br.vfxTier * 30, '#c77dff', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 42, 'SHADOW-X STORM!!', '#c77dff', 1.3);
      } else if (supVar === 2) {
        // [2: Stable] VAMP-AURA
        const br = this.getBranchStats('sup', 2);
        this.skill2Active = 6.0 + br.p1 * 0.1;
        const shieldPct = 0.16 + br.p1 * 0.011 + Math.max(0, br.vLv - 1) * 0.008;
        this.grantHealingOrShield(Math.round(this.maxHp * shieldPct), true);
        for (const e of this.enemies) {
          e.slowTimer = Math.max(e.slowTimer, 3.0);
          e.weakenTimer = Math.max(e.weakenTimer, 4.0);
        }
        audio.levelUp();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 165 + br.vfxTier * 30, '#ff2a85', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 42, 'VAMP AURA +SHIELD!', '#ff2a85', 1.2);
      } else {
        // [0: Default] BLADE STORM
        const defTier = this.getDefaultCreditVfxTier(1);
        this.skill2Active = 5.2 + defSupLv * 0.06;
        audio.overdrive();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 120 + defTier * 22, '#ff2a85', 1 + Math.min(2, defTier));
        this.addFloatingText(this.playerX, this.playerY - 40, 'BLADE STORM!!', '#ff2a85', 1.2);
      }
    } else if (this.activeChar === 'architect') {
      if (supVar === 1) {
        // [1: Peaky] OVERHEAT MELTDOWN
        const br = this.getBranchStats('sup', 1);
        this.skill2Active = 5.5 + br.p1 * 0.08;
        this.grantHealingOrShield(Math.round(this.maxHp * 0.12), false);
        if (br.p2 > 0) {
          this.grantHealingOrShield(Math.round(this.maxHp * (0.14 + br.p2 * 0.008)), true);
        }
        audio.overdrive();
        this.screenShake = Math.max(this.screenShake, 10 + br.vfxTier * 3);
        if (br.vfxTier >= 2) this.triggerScreenFlash('#ff7b00', 0.22);
        this.spawnMultiShockwaves(this.playerX, this.playerY, 170 + br.vfxTier * 35, '#ff7b00', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 44, 'CORE OVERHEAT!!', '#ff7b00', 1.3);
      } else if (supVar === 2) {
        // [2: Stable] NANO SANCTUARY
        const br = this.getBranchStats('sup', 2);
        this.skill2Active = 6.0 + br.p1 * 0.1;
        this.repairHoTTimer = 0.5;
        const vBonus = 1 + Math.max(0, br.vLv - 1) * 0.04;
        const healAmount = Math.round(this.maxHp * (0.3 + br.p1 * 0.015) * vBonus);
        const shieldAmount = Math.round(this.maxHp * (0.24 + br.p1 * 0.015) * vBonus);
        this.grantHealingOrShield(healAmount, false);
        this.grantHealingOrShield(shieldAmount, true);
        for (const e of this.enemies) {
          e.weakenTimer = Math.max(e.weakenTimer, 5.0);
        }
        audio.levelUp();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 175 + br.vfxTier * 30, '#39ff14', 1 + br.vfxTier);
        this.addFloatingText(this.playerX, this.playerY - 44, `SANCTUARY +${healAmount}!`, '#39ff14', 1.25);
      } else {
        // [0: Default] NANO REPAIR
        const defTier = this.getDefaultCreditVfxTier(1);
        const defMult = 1 + defSupLv * 0.05;
        const healAmount = Math.round(
          this.maxHp * 0.36 * defMult * (1 + (this.calcSkillPowerMultiplier() - 1) * 0.16)
        );
        this.grantHealingOrShield(healAmount, false);
        this.skill2Active = 4.0 + defSupLv * 0.06;
        this.repairHoTTimer = 0.5;
        audio.levelUp();
        this.spawnMultiShockwaves(this.playerX, this.playerY, 115 + defTier * 20, '#39ff14', 1 + Math.min(2, defTier));
        this.addFloatingText(this.playerX, this.playerY - 42, `REPAIR +${healAmount}!`, '#39ff14', 1.25);
      }
    }

    this.emitHud();
  }

  // =========================================================
  // SWAPPABLE SKILL 3 + ESCALATING FLASHY VFX
  // =========================================================
  public triggerSkill3(): void {
    if (this.mode !== 'playing') return;
    if (this.tutActive && this.tutPhase === 4 && !this.tutUsedSkill) {
      this.tutUsedSkill = true;
      this.addFloatingText(this.playerX + 12, this.playerY - 48, '★ EVADE OK! 敵を撃破しよう!', '#ffe047', 1.2);
    }

    if (this.activeChar === 'phantom') {
      // Phantom uses 3-charge stacked Parry: can trigger anytime while charges > 0 without touching ongoing recharge!
      if (this.parryCharges <= 0 || this.parryTimer > 0) return;
      const wasFull = this.parryCharges >= this.parryMaxCharges;
      this.parryCharges -= 1;
      if (wasFull && this.skill3Cd <= 0) {
        this.skill3Cd = this.getSkill3MaxCd();
      }
    } else {
      if (this.skill3Cd > 0) return;
      this.skill3Cd = this.getSkill3MaxCd();
    }
    this.applySkillCastBonuses();
    if (this.save.upgrades.phase > 0) {
      const phaseShield = Math.floor(this.save.upgrades.phase * 0.5);
      if (phaseShield > 0) this.grantHealingOrShield(phaseShield, true);
    }
    if (this.getStack('energy_drink') > 0) {
      this.reflexBuffTimer = 3.0;
    }
    const botVar = this.getVariant('bot');
    const defBotLv = this.getDefaultLv('bot');

    if (this.activeChar === 'striker') {
      if (botVar === 2) {
        // [2: Stable] AEGIS BLINK (controlled shield + close-range bullet clear)
        const br = this.getBranchStats('bot', 2);
        const vMult = 1 + Math.max(0, br.vLv - 1) * 0.075;
        this.evadeTimer = 0.42;
        this.grantHealingOrShield(
          Math.round(this.maxHp * (0.1 + br.p1 * 0.008) * (1 + Math.max(0, br.vLv - 1) * 0.015)),
          true
        );
        if (br.p2 > 0) {
          this.grantHealingOrShield(Math.round(this.maxHp * (br.p2 * 0.003)), false);
          const feathers = 3 + Math.floor(br.p2 / 3);
          const fDmg = Math.round(this.calcAttackDamage() * (1.2 + br.p2 * 0.08) * vMult);
          for (let i = 0; i < feathers; i++) {
            this.spawnHomingMissile(
              this.playerX,
              this.playerY - 12 - i * 4,
              fDmg,
              PRISM_COLORS[i % PRISM_COLORS.length],
              br.vfxTier
            );
          }
        }
        this.projectiles = this.projectiles.filter((p) => {
          if (p.fromPlayer) return true;
          if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 115) {
            this.spawnBurst(p.x, p.y, '#00f0ff', 4);
            return false;
          }
          return true;
        });
        this.spawnMultiShockwaves(this.playerX, this.playerY, 120 + br.vfxTier * 24, '#00f0ff', 1 + br.vfxTier);
        audio.justDodge();
        this.addFloatingText(this.playerX, this.playerY - 36, 'BLINK +SHIELD!', '#00f0ff', 1.15);
      } else {
        const isFlash = botVar === 1;
        const br = isFlash
          ? this.getBranchStats('bot', 1)
          : { vLv: 1, p1: 0, p2: 0, total: 0, vfxTier: this.getDefaultCreditVfxTier(2) };
        this.evadeTimer = isFlash ? 0.3 : 0.4;
        const nearThreat = this.isThreatImminent();

        if (nearThreat) {
          // Just Evade grace invulnerability (0.78s) so multi-hit bursts don't clip the player,
          // while strictly enforcing >= 1.15s post-evade CD so infinite evade loops remain impossible!
          this.evadeTimer = 0.78;
          this.justEvadeGlowTimer = 0.78;
          this.overclockBuff = 3.2 + (isFlash ? br.p1 * 0.06 : defBotLv * 0.03);
          this.slowMoTimer = 0.1;
          audio.justDodge();

          // Just Evade micro-EMP: clears nearby incoming enemy bullets so continuous attacks can be survived!
          this.projectiles = this.projectiles.filter((p) => {
            if (p.fromPlayer) return true;
            if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 125) {
              this.spawnBurst(p.x, p.y, '#ffd43b', 4);
              return false;
            }
            return true;
          });

          if (isFlash) {
            const pwrMult =
              (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.11) * (1 + br.p2 * 0.09);
            this.flashCritBuff = 3.0 + br.p1 * 0.06;
            const s12Keep = Math.max(0.65, 0.8 - br.p2 * 0.006);
            const s3Keep = Math.max(0.45, 0.58 - br.p2 * 0.006);
            this.skill1Cd = Math.max(0, this.skill1Cd * s12Keep);
            this.skill2Cd = Math.max(0, this.skill2Cd * s12Keep);
            this.skill3Cd = Math.max(1.15, this.skill3Cd * s3Keep);
            if (br.vfxTier >= 2) this.triggerScreenFlash('#ffd43b', 0.24);

            const boltDmg = Math.round(
              this.calcAttackDamage() * 3.8 * this.calcSkillPowerMultiplier() * pwrMult
            );
            for (const e of [...this.enemies]) {
              this.arcs.push({
                x1: this.playerX,
                y1: this.playerY - 12,
                x2: e.x,
                y2: e.y,
                color: '#ffd43b',
                width: 3 + br.vfxTier,
                life: 0.26
              });
              if (br.vfxTier >= 2) {
                this.arcs.push({
                  x1: e.x,
                  y1: 0,
                  x2: e.x,
                  y2: e.y,
                  color: '#00f0ff',
                  width: 3.5,
                  life: 0.28
                });
              }
              this.damageEnemy(e, boltDmg, true, '#ffd43b');
            }
            if (br.p2 > 0 && this.enemies.length > 0) {
              const orbs = 3 + Math.floor(br.p2 / 3);
              const oDmg = Math.round(boltDmg * 0.38);
              for (let i = 0; i < orbs; i++) {
                this.spawnHomingMissile(this.playerX, this.playerY - 16, oDmg, '#ffd43b', br.vfxTier);
              }
            }
            this.spawnMultiShockwaves(this.playerX, this.playerY, 150 + br.vfxTier * 40, '#ffd43b', 1 + br.vfxTier);
            this.addFloatingText(this.playerX + 12, this.playerY - 44, 'FLASH COUNTER!!', '#ffd43b', 1.3);
          } else {
            // Striker Initial Evade: clean core reward (50% Evade CD refund + Break chip + Poise recovery!)
            this.skill3Cd = Math.max(1.15, this.skill3Cd * 0.5);
            this.poise = Math.min(this.maxPoise, this.poise + 45);
            this.staggerTimer = 0;
            for (const e of [...this.enemies]) {
              if (e.maxBreak && e.maxBreak > 0) {
                this.applyBreakDamage(e, Math.round(e.maxBreak * (e.isBoss ? 0.14 : 0.28)));
              }
            }
            this.spawnMultiShockwaves(this.playerX, this.playerY, 125 + br.vfxTier * 20, '#ffd43b', 1 + Math.min(2, br.vfxTier));
            this.addFloatingText(this.playerX + 10, this.playerY - 38, 'JUST EVADE! BREAK+', '#ffd43b', 1.25);
          }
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
      this.parryVariantActive = botVar;
      this.parryTimer =
        botVar === 1 ? 0.28 : botVar === 2 ? 0.68 : 0.4 + Math.min(0.1, defBotLv * 0.003);
      audio.dash();
      this.addFloatingText(
        this.playerX,
        this.playerY - 32,
        botVar === 1 ? 'ISSEN STANCE!' : botVar === 2 ? 'AEGIS PARRY!' : 'PARRY!',
        '#00f0ff',
        1.05
      );
    } else if (this.activeChar === 'architect') {
      const exGuard = this.getStack('ex_titan_guard');
      this.guardVariantActive = botVar;
      const br2 = botVar === 2 ? this.getBranchStats('bot', 2) : null;
      const bonusDur = br2 ? br2.p1 * 0.08 : botVar === 0 ? defBotLv * 0.04 : 0;
      this.guardTimer =
        (botVar === 1 ? 1.9 : botVar === 2 ? 4.2 + bonusDur : 2.6 + bonusDur) + exGuard * 0.8;
      this.guardJustWindow = 0.45;
      this.guardRegenTimer = 0.5;
      // Paid Variants grant opening barrier; initial Guard relies on crisp Just Guard timing!
      if (botVar !== 0) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.12), true);
      }
      audio.overdrive();
      const vfx =
        botVar === 1
          ? this.getBranchStats('bot', 1).vfxTier
          : botVar === 2
            ? this.getBranchStats('bot', 2).vfxTier
            : this.getDefaultCreditVfxTier(2);
      this.spawnMultiShockwaves(this.playerX, this.playerY, 100 + vfx * 25, '#ffd43b', 1 + vfx);
      this.addFloatingText(
        this.playerX,
        this.playerY - 38,
        botVar === 1 ? 'REVENGE 70%!' : botVar === 2 ? 'IMMORTAL 65%!' : 'IRON GUARD 50%!',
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
      if (!p.fromPlayer && Math.hypot(p.x - this.playerX, p.y - this.playerY) < 52) {
        return true;
      }
    }
    for (const b of this.mortarBombs) {
      if (b.progress > 0.78 && Math.abs(b.targetX - this.playerX) < b.radius + 18) {
        return true;
      }
    }
    for (const e of this.enemies) {
      if (
        (e.attackState === 'telegraph' && e.stateTimer < 0.22) ||
        (e.attackState === 'executing' && Math.abs(e.x - this.playerX) < 110)
      ) {
        return true;
      }
    }
    return false;
  }

  // Separate slightly-earlier window for the crisp 0.18s "PIKA!" glint flash (~0.25-0.32s before impact)
  // so players can react naturally even when the screen is full of flashy elemental VFX!
  private isParryGlintWindow(): boolean {
    for (const p of this.projectiles) {
      if (!p.fromPlayer && p.vx < 0) {
        const dist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
        if (dist > 34 && dist < 118) return true;
      }
    }
    for (const b of this.mortarBombs) {
      if (b.progress > 0.7 && b.progress < 0.96 && Math.abs(b.targetX - this.playerX) < b.radius + 18) {
        return true;
      }
    }
    for (const e of this.enemies) {
      if (
        (e.attackState === 'telegraph' && e.stateTimer < 0.3 && e.stateTimer > 0.04) ||
        (e.attackState === 'executing' && Math.abs(e.x - this.playerX) < 135)
      ) {
        return true;
      }
    }
    return false;
  }

  private executeParryCounter(): void {
    const pVar = this.parryVariantActive;
    const br =
      pVar === 1
        ? this.getBranchStats('bot', 1)
        : pVar === 2
          ? this.getBranchStats('bot', 2)
          : { vLv: 1, p1: 0, p2: 0, total: 0, vfxTier: this.getDefaultCreditVfxTier(2) };

    this.parryTimer = 0;
    this.hitInvuln = 0.38;
    this.slowMoTimer = 0.12;
    this.screenShake = 12 + br.vfxTier * 4;
    audio.parrySuccess();

    const exParry = this.getStack('ex_phantom_parry');
    let healPct = exParry * 0.1;
    if (pVar === 1 && br.p2 > 0) healPct += 0.12;
    if (healPct > 0) {
      this.grantHealingOrShield(Math.round(this.maxHp * healPct), false);
    }
    if (pVar === 2 && br.p2 > 0) {
      this.grantHealingOrShield(Math.round(this.maxHp * 0.18), true);
    }

    // PHANTOM Stacked Parry: sword-focus refunds +1 Parry charge, resets Skill 1, recovers Poise, and chunks Break Gauge!
    this.poise = Math.min(this.maxPoise, this.poise + 45);
    this.staggerTimer = 0;
    this.parryCharges = Math.min(this.parryMaxCharges, this.parryCharges + 1);
    if (this.parryCharges >= this.parryMaxCharges) {
      this.skill3Cd = 0;
    }
    this.skill1Cd = 0;
    this.skill2Cd = Math.max(0, this.skill2Cd * 0.5);

    if (pVar === 1) {
      this.parryCritBuff = 2.8 + br.p1 * 0.06;
      if (br.vfxTier >= 1) {
        this.triggerScreenFlash('#ffd43b', 0.2 + br.vfxTier * 0.07);
        this.spawnFullScreenSlashes(4 + br.vfxTier * 3, '#ffd43b', '#00f0ff');
      }
    }

    this.projectiles = this.projectiles.filter((p) => {
      if (p.fromPlayer) return true;
      if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < 130) {
        this.spawnBurst(p.x, p.y, '#ffd43b', 4);
        return false;
      }
      return true;
    });

    let mult = 5.0 * this.calcSkillPowerMultiplier() * (1 + exParry * 0.85);
    if (pVar === 1) {
      mult *=
        1.85 *
        (1 + Math.max(0, br.vLv - 1) * 0.075) *
        (1 + br.p1 * 0.11) *
        (1 + br.p2 * 0.09);
    } else if (pVar === 2) {
      mult *=
        (1 + Math.max(0, br.vLv - 1) * 0.075) *
        (1 + br.p1 * 0.09) *
        (1 + br.p2 * 0.08);
    } else {
      mult *= 1 + this.getDefaultLv('bot') * 0.05;
    }
    const counterDmg = Math.round(this.calcAttackDamage() * mult);

    const range = pVar === 1 || (pVar === 2 && br.p2 > 0) ? this.width + 80 : 310;
    for (const e of [...this.enemies]) {
      if (e.x <= this.playerX + range) {
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 8,
          x2: e.x,
          y2: e.y,
          color: '#ffd43b',
          width: 3 + br.vfxTier,
          life: 0.26
        });
        this.damageEnemy(e, counterDmg, true, '#ffd43b');
        if (e.maxBreak && e.maxBreak > 0) {
          this.applyBreakDamage(e, Math.round(e.maxBreak * (e.isBoss ? 0.22 : 0.42)));
        }
      }
    }

    this.spawnMultiShockwaves(
      this.playerX + 20,
      this.playerY - 6,
      pVar === 1 ? 320 : 210,
      '#ffd43b',
      1 + br.vfxTier
    );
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

  private grantHealingOrShield(
    amount: number,
    asDirectShield: boolean,
    bypassCursedPenalty = false
  ): void {
    if (amount <= 0) return;
    const gear = this.getGearBonuses();
    let finalAmt = amount;
    if (!bypassCursedPenalty) {
      const hex = gear.cursedEffects.get('overload_hex');
      if (asDirectShield && hex) {
        finalAmt = Math.max(1, Math.round(finalAmt * Math.max(0.1, 1 - hex.demeritSubPct / 100)));
      }
      const pact = gear.cursedEffects.get('blood_pact');
      if (!asDirectShield && pact) {
        finalAmt = Math.max(1, Math.round(finalAmt * Math.max(0.15, 1 - pact.demeritSubPct / 100)));
      }
    }
    if (asDirectShield) {
      const shdEff = 1 + this.getRunTreeLv('rt_def_shd') * 0.02 * this.getRunTreeApt('def');
      this.shield = Math.min(this.calcMaxShield(), this.shield + Math.round(finalAmt * shdEff));
      return;
    }
    const missing = this.maxHp - this.hp;
    if (finalAmt <= missing) {
      this.hp += finalAmt;
    } else {
      this.hp = this.maxHp;
      const overflow = finalAmt - missing;
      const hasOverheal =
        this.activeChar === 'architect' &&
        ((this.getVariant('bot') === 2 && this.getBranchStats('bot', 2).p2 > 0) ||
          (this.getVariant('sup') === 2 && this.getBranchStats('sup', 2).p2 > 0));
      if (hasOverheal && overflow > 0) {
        this.shield = Math.min(this.calcMaxShield(), this.shield + overflow);
      }
    }
  }

  private applySkillCastBonuses(): void {
    const s3 = this.getNodeLv('skl_3');
    if (s3 > 0) {
      const shieldPct = Math.min(0.45, s3 * 0.0016);
      this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * shieldPct)), true);
    }

    // PS1 (T4) Energy Recycle: 4s attack buff on skill cast!
    const s4 = this.getNodeLv('skl_4');
    if (s4 > 0) {
      this.skillRecycleBuffTimer = 4.0;
    }

    // PS2 (T5) Chain Amp: auto lightning burst across enemies on skill cast!
    const s5 = this.getNodeLv('skl_5');
    if (s5 > 0 && this.enemies.length > 0) {
      const ampDmg = Math.round(this.calcAttackDamage() * (1.5 + s5 * 0.12));
      for (const e of [...this.enemies]) {
        if (this.mode !== 'playing') break;
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 12,
          x2: e.x,
          y2: e.y,
          color: '#ff4d1a',
          width: 3.5,
          life: 0.22
        });
        this.damageEnemy(e, ampDmg, true, '#ff4d1a');
      }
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
    if (this.mode !== 'playing') return;

    // Prioritize Major Boss Relic rolls if any are pending!
    if (this.pendingBossRewards > 0) {
      const bossRelics = rollBossRelicChoices(this.protocolStacks, 3);
      if (bossRelics.length > 0) {
        this.pendingBossRewards -= 1;
        this.pendingChoices = bossRelics;
        this.pendingRouteAfterProtocol = false;
        this.mode = 'boss_reward';
        audio.levelUp();
        this.emitHud();
        return;
      }
      // All boss relics maxed -> convert into bonus CREDIT + normal roll fallback
      const bonusBits = this.pendingBossRewards * 500;
      this.runBits += bonusBits;
      this.pendingBossRewards = 0;
      this.addFloatingText(this.playerX, this.playerY - 42, `RELIC MAX! +${bonusBits} CR`, '#ffd43b', 1.2);
    }

    if (this.pendingLevelUps <= 0) {
      this.emitHud();
      return;
    }

    // Phase 6 Tutorial: offer fixed 3-rarity sample (Common / Uncommon / Rare) so players learn rarities!
    if (this.tutActive && this.tutPhase === 6) {
      const fixedIds: ProtocolId[] = ['overclock', 'chain', 'behemoth'];
      const fixedChoices = fixedIds
        .map((pid) => PROTOCOL_DEFS.find((d) => d.id === pid))
        .filter((d): d is ProtocolDef => Boolean(d));
      if (fixedChoices.length > 0) {
        this.pendingChoices = fixedChoices;
        this.pendingRouteAfterProtocol = false;
        this.mode = 'levelup';
        audio.levelUp();
        this.emitHud();
        return;
      }
    }

    const picked = rollProtocolChoices(this.activeChar, this.protocolStacks, this.depth, 3);
    if (picked.length > 0) {
      this.pendingChoices = picked;
      this.pendingRouteAfterProtocol = false;
      this.mode = 'levelup';
      audio.levelUp();
      this.emitHud();
    } else {
      // All protocols maxed: convert overflowing skill-ups into bonus CREDIT instead of locking!
      const bonusBits = this.pendingLevelUps * 120;
      this.runBits += bonusBits;
      this.pendingLevelUps = 0;
      this.addFloatingText(this.playerX, this.playerY - 38, `ALL MAX! +${bonusBits} CR`, '#ffd43b', 1.15);
      audio.upgradeBuy();
      this.emitHud();
    }
  }

  public dismissEmptyProtocol(): void {
    if (this.mode !== 'levelup' && this.mode !== 'boss_reward') return;
    this.pendingChoices = [];
    this.pendingRouteAfterProtocol = false;
    this.mode = 'playing';
    this.emitHud();
  }

  public selectProtocol(id: ProtocolId): void {
    if (this.mode !== 'levelup' && this.mode !== 'boss_reward') return;
    const wasBossReward = this.mode === 'boss_reward';
    if (!wasBossReward && this.pendingLevelUps > 0) {
      this.pendingLevelUps -= 1;
    }

    const current = this.getStack(id);
    this.protocolStacks[id] = current + 1;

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
    } else if (id.startsWith('epic_')) {
      this.triggerScreenFlash('#d46bff', 0.28);
      this.screenShake = Math.max(this.screenShake, 12);
      this.spawnMultiShockwaves(this.playerX, this.playerY, 160, '#d46bff', 3);
      this.addFloatingText(this.playerX, this.playerY - 44, '★ EPIC AWAKENED!! ★', '#d46bff', 1.4);
    }

    this.pendingChoices = [];
    this.pendingRouteAfterProtocol = false;
    audio.upgradeBuy();

    // After picking the Phase 6 fixed 3-rarity random skill, show final ARIA briefing & release into free run!
    if (this.tutActive && this.tutPhase === 6 && !wasBossReward) {
      this.tutPhase = 7;
      this.activeCutscene = {
        id: 'tut_phase_7_free',
        speaker: 'ARIA // TACTICAL NAVIGATOR',
        badge: 'TUTORIAL COMPLETE // 実戦開始',
        title: '基本操作マスター！このまま 1,000m ボスへ挑め！',
        bodyLines: [
          '「素晴らしい！オート攻撃・スキル1〜3・⚡TREE強化・ランダムスキル獲得まで完璧に習得できたな！」',
          '「ここからは実戦だ！500m以降は黄色いブレイクゲージを持つエリートも出現する。スキル1とジャスト回避でブレイクを狙おう！」',
          '「このまま深度 1,000m のボスまで突き進め！キツければ MENU から途中帰還（CREDIT+25%）して強化して出直すのもアリだぞ！」'
        ],
        highlight: '★ OBJECTIVE: 深度 1,000m のガーディアンに到達・撃破せよ！',
        accent: '#ffe047',
        buttonLabel: '▶ 実戦開始！（1,000mへ）'
      };
      this.postCutsceneMode = 'playing';
      this.mode = 'cutscene';
      this.emitHud();
      return;
    }

    this.mode = 'playing';
    this.emitHud();
  }

  public setRouteDraft(id: RouteId): void {
    if (this.mode !== 'route') return;
    if (!this.pendingRouteChoices.some((r) => r.id === id)) return;
    this.selectedRouteDraft = id;
    audio.hit();
    this.emitHud();
  }

  public confirmRouteSelection(): void {
    if (this.mode !== 'route') return;
    this.selectRoute(this.selectedRouteDraft);
  }

  public selectRoute(id: RouteId): void {
    if (this.mode !== 'route') return;
    const picked =
      this.pendingRouteChoices.find((r) => r.id === id) ?? STANDARD_ROUTE;
    this.activeRouteDef = picked;
    this.routeSelectTimer = 0;
    this.threatLevel = Math.max(0, this.threatLevel - 1.5);

    if (picked.id === 'standard') {
      const heal = Math.floor(this.maxHp * 0.35);
      this.grantHealingOrShield(heal, false);
      this.addFloatingText(this.playerX, this.playerY - 36, `+${formatNum(heal)} HP`, '#39ff14', 1.2);
      this.showBanner('ROUTE // 通常進行 (HP回復)');
    } else {
      const elInfo = ELEMENT_META[picked.dominantElement];
      const elTag = picked.dominantElement !== 'none' ? ` [${elInfo.icon}${elInfo.name}傾向]` : '';
      this.showBanner(`ROUTE // ${picked.name}${elTag}`);
    }

    this.mode = 'playing';
    audio.upgradeBuy();
    this.emitHud();
  }

  // === STAT CALCULATIONS ===
  private getStack(id: ProtocolId): number {
    return this.protocolStacks[id] ?? 0;
  }

  private calcMaxHp(): number {
    const charDef = getCharacterDef(this.activeChar);
    const d1 = this.getNodeLv('def_1');
    const d6 = this.getNodeLv('def_6');

    const flatBase = charDef.baseHp + Math.floor(this.save.upgrades.hull * 1.2) + d1 * 10;
    let mult =
      1 +
      d1 * 0.0055 +
      calcRunTreeMilestoneStat(this.getRunTreeLv('rt_def_hp'), 0.03, this.getRunTreeApt('def'));
    if (d6 > 0) mult *= 1 + d6 * 0.02;
    mult *= 1 + this.getStack('repair') * 0.15;
    mult *= 1 + this.getStack('boss_guardian_heart') * 0.35;

    const gear = this.getGearBonuses();
    mult *= 1 + gear.hpPct / 100;
    const voidCrown = gear.cursedEffects.get('void_crown');
    if (voidCrown) {
      mult *= Math.max(0.25, 1 - voidCrown.demeritMainPct / 100);
    }

    return Math.max(30, Math.round(flatBase * mult));
  }

  private calcMaxShield(): number {
    // Base cap is 100% of maxHp; structured so future character passives can scale shieldCapRatio!
    const charDef = getCharacterDef(this.activeChar);
    const ratio = charDef.shieldCapRatio ?? 1.0;
    return Math.max(1, Math.round(this.maxHp * ratio));
  }

  private calcAttackDamage(): number {
    const charDef = getCharacterDef(this.activeChar);
    const a1 = this.getNodeLv('atk_1');
    const a6 = this.getNodeLv('atk_6');
    const s4 = this.getNodeLv('skl_4');

    const flat = charDef.baseAtk + this.save.upgrades.output * 0.24 + Math.floor(a1 * 0.5);
    let mult =
      1 +
      a1 * 0.01 +
      calcRunTreeMilestoneStat(this.getRunTreeLv('rt_atk_base'), 0.025, this.getRunTreeApt('atk'));
    if (a6 > 0) mult *= 1 + a6 * 0.02;
    if (this.skillRecycleBuffTimer > 0 && s4 > 0) {
      mult *= 1 + s4 * 0.014;
    }

    mult *= 1 + this.getStack('overclock') * 0.12;
    mult *= 1 + this.getStack('alien_core') * 0.25;

    if (this.reflexBuffTimer > 0) {
      mult *= 1 + this.getStack('energy_drink') * 0.2;
    }
    if (this.overclockBuff > 0) mult *= 1.55;

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      if (this.skill2VariantActive === 1) {
        const br = this.getBranchStats('sup', 1);
        mult *=
          (1.85 + Math.max(0, br.vLv - 1) * 0.04 + br.p1 * 0.04) *
          (1 + this.getStack('ex_striker_drive') * 0.25);
      } else if (this.skill2VariantActive === 2) {
        const br = this.getBranchStats('sup', 2);
        mult *=
          (1.3 + Math.max(0, br.vLv - 1) * 0.025) *
          (1 + this.getStack('ex_striker_drive') * 0.25);
      } else {
        mult *=
          1.25 + this.getDefaultLv('sup') * 0.025 + this.getStack('ex_striker_drive') * 0.35;
      }
    }
    if (this.activeChar === 'architect' && this.skill2Active > 0 && this.skill2VariantActive === 1) {
      const br = this.getBranchStats('sup', 1);
      mult *= 1.75 + Math.max(0, br.vLv - 1) * 0.04 + br.p1 * 0.04;
    }
    // PS2 (T5) Counter Reactor: auto shockwave retaliation on hit!
    const def5Lv = this.getNodeLv('def_5');
    if (def5Lv > 0 && this.enemies.length > 0) {
      const counterDmg = Math.round(this.calcAttackDamage() * (1.2 + def5Lv * 0.1));
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 210,
        color: '#ff4d1a',
        lineWidth: 4,
        fillGlow: true,
        life: 0.28
      });
      for (const e of [...this.enemies]) {
        if (this.mode !== 'playing') break;
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 220) {
          this.damageEnemy(e, counterDmg, true, '#ff4d1a', true);
        }
      }
    }

    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      if (this.getStack('ex_titan_guard') > 0) {
        mult *= 1 + this.getStack('ex_titan_guard') * 0.45;
      }
      if (this.guardVariantActive === 2) {
        const br = this.getBranchStats('bot', 2);
        if (br.p2 > 0) mult *= 1.15 + br.p2 * 0.03;
      }
    }

    const gear = this.getGearBonuses();
    mult *= 1 + gear.atkPct / 100;
    const voidCrown = gear.cursedEffects.get('void_crown');
    if (voidCrown) {
      mult *= 1 + voidCrown.bonusPct / 100;
    }

    return flat * mult;
  }

  private calcCritStats(): { chance: number; mult: number } {
    const a2 = this.getNodeLv('atk_2');
    const a3 = this.getNodeLv('atk_3');

    // Tightened crit baseline so 100% crit is strictly achievable only on dedicated crit builds!
    let chance = this.activeChar === 'phantom' ? 0.08 : 0.05;
    let mult = 1.65;

    if (this.isChargePrimary()) {
      chance += 0.08;
      mult += 0.35;
      if (this.activeChar === 'phantom') {
        const br = this.getBranchStats('top', 1);
        mult += br.p2 * 0.05;
      }
    }

    chance += a2 * 0.0016 + this.getRunTreeLv('rt_atk_crit') * 0.006 * this.getRunTreeApt('atk');
    mult += a3 * 0.012 + this.getRunTreeLv('rt_atk_cdmg') * 0.035 * this.getRunTreeApt('atk');

    chance += this.getStack('crit') * 0.05;
    mult += this.getStack('crit') * 0.15;
    chance += this.getStack('vampiric') * 0.03;
    chance += this.getStack('boss_shatter_spine') * 0.06;

    if (this.flashCritBuff > 0) chance += 0.2;
    if (this.activeChar === 'striker' && this.skill2Active > 0 && this.skill2VariantActive === 1) {
      chance += 0.2;
    }
    if (this.activeChar === 'phantom') {
      if (this.skill2Active > 0) {
        chance += this.skill2VariantActive === 1 ? 0.22 : 0.12;
        if (this.skill2VariantActive === 1) {
          const br = this.getBranchStats('sup', 1);
          mult += 0.4 + br.p1 * 0.04;
        }
      }
      if (this.parryCritBuff > 0) chance += 0.35;
    }

    const gear = this.getGearBonuses();
    chance += gear.critPct / 100;
    if (gear.accessoryTraits.acc_crit_dmg) {
      mult += gear.accessoryTraits.acc_crit_dmg / 100;
    }
    const pact = gear.cursedEffects.get('blood_pact');
    if (pact) {
      mult += pact.bonusPct / 100;
    }

    return { chance: Math.min(1.0, chance), mult };
  }

  private calcSkillPowerMultiplier(): number {
    const s1 = this.getNodeLv('skl_1');
    const s3 = this.getNodeLv('skl_3');
    const s5 = this.getNodeLv('skl_5');
    const s6 = this.getNodeLv('skl_6');

    let mult =
      1 +
      s1 * 0.011 +
      s3 * 0.008 +
      s5 * 0.018 +
      this.getRunTreeLv('rt_tac_skl') * 0.03 * this.getRunTreeApt('tac');
    if (s6 > 0) mult *= 1 + s6 * 0.022;

    mult *= 1 + this.getStack('emp_boost') * 0.32;
    mult *= 1 + this.getStack('boss_overload_core') * 0.35;

    const gear = this.getGearBonuses();
    mult *= 1 + gear.sklPct / 100;
    const hex = gear.cursedEffects.get('overload_hex');
    if (hex) {
      mult *= 1 + hex.bonusPct / 100;
    }
    return mult;
  }

  // Generic CDR is strictly gated: Rare Alien Core (-10%/stack) & PS3 Singularity node (-0.3%/Lv)
  private calcSkillCooldownFactor(): number {
    const s6 = this.getNodeLv('skl_6');
    let factor = Math.pow(0.9, this.getStack('alien_core')) * Math.max(0.85, 1 - s6 * 0.003);
    const hex = this.getGearBonuses().cursedEffects.get('overload_hex');
    if (hex) {
      factor *= 1 + hex.demeritMainPct / 100;
    }
    return factor;
  }

  private calcFireInterval(): number {
    const charDef = getCharacterDef(this.activeChar);
    const s2 = this.getNodeLv('skl_2');
    const a5 = this.getNodeLv('atk_5');
    const topVar = this.getVariant('top');

    let baseInterval = charDef.baseFireInterval;
    if (topVar === 1) {
      const br = this.getBranchStats('top', 1);
      baseInterval =
        (this.activeChar === 'architect' ? 3.2 : this.activeChar === 'phantom' ? 2.6 : 3.0) *
        Math.max(0.54, 1 - br.p1 * 0.014 - br.p2 * 0.012);
    } else if (topVar === 2) {
      baseInterval =
        this.activeChar === 'architect' ? 0.23 : this.activeChar === 'phantom' ? 0.21 : 0.3;
    }

    let speedMult =
      1 +
      this.save.upgrades.clock * 0.0016 +
      s2 * 0.0045 +
      a5 * 0.009 +
      this.getRunTreeLv('rt_tac_spd') * 0.02 * this.getRunTreeApt('tac') +
      this.getStack('overclock') * 0.18 +
      this.getStack('boss_overload_core') * 0.25;

    // Default weapon mastery privilege: up to +60% dedicated fire-rate boost at Lv.30!
    if (topVar === 0) {
      speedMult *= 1 + this.getDefaultLv('top') * 0.02;
    }

    if (this.activeChar === 'striker' && this.skill2Active > 0) {
      speedMult *=
        this.skill2VariantActive === 1 ? 2.1 : this.skill2VariantActive === 2 ? 1.55 : 1.85;
    }
    if (this.activeChar === 'phantom' && this.skill2Active > 0) {
      speedMult *=
        this.skill2VariantActive === 1 ? 1.75 : this.skill2VariantActive === 2 ? 1.3 : 1.4;
    }
    if (this.activeChar === 'architect' && this.skill2Active > 0 && this.skill2VariantActive === 1) {
      speedMult *= 1.35;
    }
    if (this.overclockBuff > 0) {
      speedMult *= 1.3;
    }

    const gear = this.getGearBonuses();
    speedMult *= 1 + gear.spdPct / 100;
    const hex = gear.cursedEffects.get('overload_hex');
    if (hex) {
      speedMult *= 1 + (hex.bonusPct * 0.65) / 100;
    }

    const minCap = topVar === 1 ? 0.72 : 0.068;
    return Math.max(minCap, baseInterval / speedMult);
  }

  private calcDamageReduction(fromEliteOrBoss = false): number {
    const d2 = this.getNodeLv('def_2');
    const d5 = this.getNodeLv('def_5');
    const gear = this.getGearBonuses();

    // Warframe-style multiplicative DR stack: every source reduces remaining damage independently
    // so no source ever becomes a dead stat at an artificial cap, yet 100% invulnerability is impossible!
    const commonCut = Math.min(0.45, this.save.upgrades.firewall * 0.0007);
    const charCut = Math.min(0.45, d2 * 0.0014);
    const runCut = calcRunTreeDamageCut(this.getRunTreeLv('rt_def_cut'), this.getRunTreeApt('def'));
    const gearCut = Math.min(0.55, Math.max(0, gear.defPct / 100));
    const eliteCut = fromEliteOrBoss && d5 > 0 ? Math.min(0.3, d5 * 0.003) : 0;

    let remain =
      (1 - commonCut) *
      (1 - charCut) *
      (1 - runCut) *
      (1 - gearCut) *
      (1 - eliteCut);

    const greed = gear.cursedEffects.get('abyss_greed');
    if (greed) {
      remain = 1 - (1 - remain) * Math.max(0.2, 1 - greed.demeritSubPct / 100);
    }

    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const guardCut =
        this.guardVariantActive === 1
          ? 0.7
          : this.guardVariantActive === 2
            ? 0.65
            : 0.5;
      remain *= 1 - guardCut;
    }

    if (
      this.activeChar === 'architect' &&
      this.skill2Active > 0 &&
      this.skill2VariantActive === 2 &&
      this.getBranchStats('sup', 2).p2 > 0
    ) {
      remain *= 0.75;
    }

    return 1 - remain;
  }

  private calcMiningMultiplier(): number {
    const d3 = this.getNodeLv('def_3');

    let mult = 1 + this.save.upgrades.mining * 0.006 + d3 * 0.0085;
    mult *= 1 + this.getStack('boss_abyss_miner') * 0.55;
    const gear = this.getGearBonuses();
    mult *= 1 + gear.bitPct / 100;
    const greed = gear.cursedEffects.get('abyss_greed');
    if (greed) {
      mult *= 1 + greed.bonusPct / 100;
    }
    return mult;
  }

  private getSkill1MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    const midVar = this.getVariant('mid');
    let base = def.skill1Cd;
    let dedicatedCdrFactor = 1.0;

    if (midVar === 1 || midVar === 2) {
      const vDef = getVariantDef(def, midVar === 1 ? 'mid_v1' : 'mid_v2');
      if (vDef.cdOverride) base = vDef.cdOverride;
      // Variant CDR is strictly gated to specialized outer node p2 (max -30%)
      const br = this.getBranchStats('mid', midVar);
      dedicatedCdrFactor = Math.max(0.7, 1 - br.p2 * 0.012);
    } else {
      // Default Skill 1 mastery privilege: superior dedicated CDR up to -42% at Lv.30!
      dedicatedCdrFactor = Math.max(0.58, 1 - this.getDefaultLv('mid') * 0.014);
    }
    if (this.tutActive && this.tutPhase === 2) return 2.5;
    return Math.max(3.2, base * dedicatedCdrFactor * this.calcSkillCooldownFactor());
  }

  private getSkill2MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    const supVar = this.getVariant('sup');
    let base = def.skill2Cd;
    let dedicatedCdrFactor = 1.0;

    if (supVar === 1 || supVar === 2) {
      const vDef = getVariantDef(def, supVar === 1 ? 'sup_v1' : 'sup_v2');
      if (vDef.cdOverride) base = vDef.cdOverride;
      // Variant CDR is strictly gated to specialized outer node p2 (max -30%)
      const br = this.getBranchStats('sup', supVar);
      dedicatedCdrFactor = Math.max(0.7, 1 - br.p2 * 0.012);
    } else {
      // Default Skill 2 mastery privilege: superior dedicated CDR up to -42% at Lv.30!
      dedicatedCdrFactor = Math.max(0.58, 1 - this.getDefaultLv('sup') * 0.014);
    }
    if (this.tutActive && this.tutPhase === 3) return 4.0;
    return Math.max(6.2, base * dedicatedCdrFactor * this.calcSkillCooldownFactor());
  }

  private getSkill3MaxCd(): number {
    const def = getCharacterDef(this.activeChar);
    const botVar = this.getVariant('bot');
    let base = def.skill3Cd;
    let dedicatedCdrFactor = 1.0;

    if (botVar === 1 || botVar === 2) {
      const vDef = getVariantDef(def, botVar === 1 ? 'bot_v1' : 'bot_v2');
      if (vDef.cdOverride) base = vDef.cdOverride;
      // Variant CDR is strictly gated to specialized outer node p2 (max -30%)
      const br = this.getBranchStats('bot', botVar);
      dedicatedCdrFactor = Math.max(0.7, 1 - br.p2 * 0.012);
    } else {
      // Default Skill 3 mastery privilege: superior dedicated CDR up to -45% at Lv.30!
      dedicatedCdrFactor = Math.max(0.55, 1 - this.getDefaultLv('bot') * 0.015);
    }

    if (this.tutActive && this.tutPhase === 4) return 1.4;
    const minCd = this.activeChar === 'striker' ? 1.8 : 2.6;
    return Math.max(minCd, base * dedicatedCdrFactor * this.calcSkillCooldownFactor());
  }

  private showBanner(text: string, duration = 2.4): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  // === MAIN UPDATE LOOP ===
  private update(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.mode !== 'playing') {
      const idleSpeed = this.mode === 'levelup' || this.mode === 'boss_reward' ? 14 : 36;
      this.scrollFar += idleSpeed * 0.3 * rawDt;
      this.scrollNear += idleSpeed * 0.7 * rawDt;
      this.scrollFloor += idleSpeed * 1.4 * rawDt;

      // 10-second live countdown during Route Selection (auto-confirms currently selected route!)
      if (this.mode === 'route' && this.routeSelectTimer > 0) {
        this.routeSelectTimer = Math.max(0, this.routeSelectTimer - rawDt);
        this.routeHudAccum += rawDt;
        if (this.routeSelectTimer <= 0) {
          this.confirmRouteSelection();
        } else if (this.routeHudAccum >= 0.1) {
          this.routeHudAccum = 0;
          this.emitHud();
        }
      }
      return;
    }

    // 3-second real-time countdown before transitioning into Route Selection after boss defeat!
    if (this.routeTransitionTimer > 0) {
      this.routeTransitionTimer = Math.max(0, this.routeTransitionTimer - rawDt);
      if (this.routeTransitionTimer <= 0) {
        this.pendingRouteChoices = rollRouteChoices();
        this.selectedRouteDraft = 'standard';
        this.routeSelectTimer = 10.0;
        this.routeHudAccum = 0;
        this.mode = 'route';
        audio.levelUp();
        this.emitHud();
        return;
      }
    }

    // Apply user-chosen Game Speed multiplier to the entire combat simulation!
    const simRawDt = rawDt * this.gameSpeed;
    const timeScale = this.slowMoTimer > 0 ? 0.32 : 1.0;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = simRawDt * timeScale;

    if (this.depth >= 1000 && !this.save.unlockedFeatures.speedX15) {
      this.save.unlockedFeatures.speedX15 = true;
      persistSaveData(this.save);
      this.showBanner('⚡ 1.5x 倍速モード解放！');
    }
    if (this.depth >= 3000 && !this.save.unlockedFeatures.speedX20) {
      this.save.unlockedFeatures.speedX20 = true;
      persistSaveData(this.save);
      this.showBanner('⚡ 2.0x 倍速モード解放！');
    }

    if (this.skill1Cd > 0) this.skill1Cd = Math.max(0, this.skill1Cd - simRawDt);
    if (this.skill2Cd > 0) this.skill2Cd = Math.max(0, this.skill2Cd - simRawDt);
    if (this.activeChar === 'phantom') {
      if (this.parryCharges < this.parryMaxCharges) {
        if (this.skill3Cd <= 0) {
          this.skill3Cd = this.getSkill3MaxCd();
        } else {
          this.skill3Cd = Math.max(0, this.skill3Cd - simRawDt);
          if (this.skill3Cd <= 0) {
            this.parryCharges = Math.min(this.parryMaxCharges, this.parryCharges + 1);
            if (this.parryCharges < this.parryMaxCharges) {
              this.skill3Cd = this.getSkill3MaxCd();
            }
          }
        }
      } else {
        this.skill3Cd = 0;
      }
    } else if (this.skill3Cd > 0) {
      this.skill3Cd = Math.max(0, this.skill3Cd - simRawDt);
    }
    if (this.skill2Active > 0) {
      this.skill2Active = Math.max(0, this.skill2Active - simRawDt);
      // Titan Overheat Meltdown p2 finale explosion when buff finishes!
      if (
        this.skill2Active <= 0 &&
        this.activeChar === 'architect' &&
        this.skill2VariantActive === 1 &&
        this.getBranchStats('sup', 1).p2 > 0
      ) {
        const br = this.getBranchStats('sup', 1);
        const finaleDmg = Math.round(
          this.calcAttackDamage() *
            4.5 *
            this.calcSkillPowerMultiplier() *
            (1 + Math.max(0, br.vLv - 1) * 0.075) *
            (1 + br.p2 * 0.12)
        );
        audio.emp();
        this.screenShake = Math.max(this.screenShake, 16);
        this.triggerScreenFlash('#ff7b00', 0.28);
        this.spawnMultiShockwaves(this.playerX + 40, this.playerY, 340, '#ff7b00', 3);
        for (const e of [...this.enemies]) {
          this.damageEnemy(e, finaleDmg, true, '#ff7b00');
        }
        this.addFloatingText(this.playerX + 16, this.playerY - 46, 'MELTDOWN FINALE!!', '#ff7b00', 1.35);
      }
    }
    if (this.evadeTimer > 0) this.evadeTimer = Math.max(0, this.evadeTimer - simRawDt);
    if (this.justEvadeGlowTimer > 0) {
      this.justEvadeGlowTimer = Math.max(0, this.justEvadeGlowTimer - simRawDt);
    }

    if (this.parryTimer > 0) {
      this.parryTimer = Math.max(0, this.parryTimer - simRawDt);
      if (this.parryTimer <= 0 && this.parryVariantActive === 2) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.1), true);
        this.skill3Cd = Math.max(2.6, this.skill3Cd * 0.9);
        this.addFloatingText(this.playerX, this.playerY - 32, 'GUARD REFUND!', '#00f0ff', 0.95);
      }
    }

    if (this.parryCritBuff > 0) this.parryCritBuff = Math.max(0, this.parryCritBuff - simRawDt);
    if (this.flashCritBuff > 0) this.flashCritBuff = Math.max(0, this.flashCritBuff - simRawDt);
    if (this.guardJustWindow > 0) {
      this.guardJustWindow = Math.max(0, this.guardJustWindow - simRawDt);
    }
    if (this.guardTimer > 0) {
      this.guardTimer = Math.max(0, this.guardTimer - simRawDt);
      if (this.activeChar === 'architect' && this.guardVariantActive === 2) {
        this.guardRegenTimer -= dt;
        if (this.guardRegenTimer <= 0) {
          this.guardRegenTimer = 0.5;
          const br = this.getBranchStats('bot', 2);
          const pct = 0.025 + br.p1 * 0.004;
          this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * pct)), false);
        }
      }
    }

    if (this.overclockBuff > 0) this.overclockBuff = Math.max(0, this.overclockBuff - simRawDt);
    if (this.reflexBuffTimer > 0) this.reflexBuffTimer = Math.max(0, this.reflexBuffTimer - simRawDt);
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    // Player Poise (体幹) regeneration & Stagger recovery
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      if (this.staggerTimer <= 0) {
        this.poise = this.maxPoise;
      }
    } else if (this.poiseRegenDelay > 0) {
      this.poiseRegenDelay = Math.max(0, this.poiseRegenDelay - dt);
    } else if (this.poise < this.maxPoise) {
      this.poise = Math.min(this.maxPoise, this.poise + 14 * dt);
    }
    // Interactive Hands-On Tutorial Director (First Play 0m -> 1,000m)!
    if (this.tutActive && this.routeTransitionTimer <= 0 && this.mode === 'playing') {
      const openTutCut = (cut: CutsceneData): void => {
        this.activeCutscene = cut;
        this.postCutsceneMode = 'playing';
        this.mode = 'cutscene';
        audio.levelUp();
        this.emitHud();
      };
      const queueTutCut = (cut: CutsceneData, delay = 1.15): void => {
        this.tutPendingCut = cut;
        this.tutDelayTimer = delay;
      };

      // Smooth 1.15s breather before popping the next ARIA cut-in so pacing feels unhurried!
      if (this.tutPendingCut) {
        this.tutDelayTimer = Math.max(0, this.tutDelayTimer - rawDt);
        if (this.tutDelayTimer <= 0) {
          const next = this.tutPendingCut;
          this.tutPendingCut = null;
          openTutCut(next);
          return;
        }
      }

      // Phase 0 -> Phase 1: Intro Auto-Fire (2 waves, no enemy attacks)
      if (this.tutPhase === 0) {
        this.tutPhase = 1;
        this.tutWavesCleared = 0;
        this.tutWaveActive = false;
        openTutCut({
          id: 'tut_phase_1_auto',
          speaker: 'ARIA // TACTICAL NAVIGATOR',
          badge: 'TUTORIAL 1/6 // オート進行＆自動攻撃',
          title: 'まずは基本！移動と攻撃はオートで進むぞ',
          bodyLines: [
            '「やあ、ダイバー！ナビゲーターの ARIA だ。最初の 1,000m は実戦形式でじっくり基本を覚えよう！」',
            '「移動と通常攻撃はオートで行われる。まずは攻撃してこない標的を2ウェーブ倒して、戦闘のテンポを掴んでみよう！」'
          ],
          highlight: '⚡ STEP 1: オート攻撃で敵を2ウェーブ撃破しよう',
          accent: '#00f0ff',
          buttonLabel: '▶ スタート！',
          canSkipTutorial: true,
          demoClip: 'auto'
        });
        return;
      }

      // Detect wave completion in current tutorial phase
      if (this.tutWaveActive && this.enemies.length === 0 && !this.tutPendingCut) {
        this.tutWaveActive = false;
        this.tutWavesCleared += 1;

        if (this.tutPhase === 1 && this.tutWavesCleared >= 2) {
          this.tutPhase = 2;
          this.tutWavesCleared = 0;
          this.tutUsedSkill = false;
          this.skill1Cd = 0;
          queueTutCut({
            id: 'tut_phase_2_skill1',
            speaker: 'ARIA // TACTICAL NAVIGATOR',
            badge: 'TUTORIAL 2/6 // スキル1（EMP）の弾消し＆範囲攻撃',
            title: '光っている [スキル1] で敵弾を消しつつ一掃しろ！',
            bodyLines: [
              '「次は通常弾を撃ってくる敵が現れるぞ！ここは効果を確かめるため、一時的に通常攻撃を止めて [スキル1] のCTを短縮しておく！」',
              '「[スキル1]（EMP）は敵に大ダメージを与えつつ、飛んでくる通常弾をまとめて消せる切り札だ。敵が弾を撃ったタイミングで押してみよう！」'
            ],
            highlight: '⚡ STEP 2: [スキル1] を発動して敵弾を消しつつ敵を倒せ！',
            accent: '#00f0ff',
            buttonLabel: '▶ スキル1を試す！',
            canSkipTutorial: true,
            demoClip: 'emp'
          });
        } else if (this.tutPhase === 2 && this.tutUsedSkill && this.tutWavesCleared >= 1) {
          this.tutPhase = 3;
          this.tutWavesCleared = 0;
          this.tutUsedSkill = false;
          this.skill2Cd = 0;
          queueTutCut({
            id: 'tut_phase_3_skill2',
            speaker: 'ARIA // TACTICAL NAVIGATOR',
            badge: 'TUTORIAL 3/6 // スキル2（火力ブースト）で硬い群れを打破',
            title: '硬い敵の群れには [スキル2] で一気に火力を上げろ！',
            bodyLines: [
              '「見事だ！通常攻撃をオンに戻すぞ。今度は耐久の高い敵が複数体で押し寄せてくる！」',
              '「通常射撃だけだと時間がかかるが、[スキル2]（オーバードライブ／ブラスト系）を発動すれば連射と火力が跳ね上がり、一気に打破できるぞ！」'
            ],
            highlight: '⚡ STEP 3: 光っている [スキル2] を発動して硬い敵の群れを撃破しよう！',
            accent: '#39ff14',
            buttonLabel: '▶ スキル2を試す！',
            canSkipTutorial: true,
            demoClip: 'overdrive'
          });
        } else if (this.tutPhase === 3 && this.tutUsedSkill && this.tutWavesCleared >= 1) {
          this.tutPhase = 4;
          this.tutWavesCleared = 0;
          this.tutUsedSkill = false;
          this.skill3Cd = 0;
          queueTutCut({
            id: 'tut_phase_4_skill3',
            speaker: 'ARIA // TACTICAL NAVIGATOR',
            badge: 'TUTORIAL 4/6 // スキル3（回避・防御）＆消せない攻撃',
            title: 'レーザーや突進はEMP不可！[スキル3] で回避しろ！',
            bodyLines: [
              '「最後は [スキル3（回避／パリィ／ガード）] の実践だ！狙撃レーザーや突進は、スキル1（EMP）では消せない危険な攻撃だぞ！」',
              '「赤い射線・予兆リングに合わせて [スキル3] を押してみよう！直前で合わせると『ジャスト成功』になり体幹回復＆強力な反撃が炸裂する！」'
            ],
            highlight: '⚠ STEP 4: 予兆に合わせて光っている [スキル3] を押して敵を撃破しよう！',
            accent: '#ffe047',
            buttonLabel: '▶ スキル3を試す！',
            canSkipTutorial: true,
            demoClip: 'evade'
          });
        } else if (this.tutPhase === 4 && this.tutUsedSkill && this.tutWavesCleared >= 1) {
          this.tutPhase = 5;
          this.tutWavesCleared = 0;
          this.tutUpgradedAtk = false;
          this.exp = Math.max(this.exp, 220);
          this.expToNext = this.calcNextCheapestRunTreeCost();
          queueTutCut({
            id: 'tut_phase_5_tree',
            speaker: 'ARIA // TACTICAL NAVIGATOR',
            badge: 'TUTORIAL 5/6 // ⚡TREE（リアルタイム強化ツリー）',
            title: 'EXPを使って ⚡TREE で『基礎攻撃力』を強化しよう！',
            bodyLines: [
              '「アクションの基本はバッチリだ！次は敵から獲得した EXP を使って、プレイ中にキャラを強化しよう！」',
              '「光っている ⚡TREE ボタンを押して、まずは『基礎攻撃力』を +1 強化してみてくれ。残りのEXPは自分の好きなステータスに自由に割り振ってOKだぞ！」'
            ],
            highlight: '⚡ STEP 5: ⚡TREE を開いて『基礎攻撃力』を +1 強化しよう！',
            accent: '#00f0ff',
            buttonLabel: '▶ ⚡TREE を開く準備へ',
            canSkipTutorial: true,
            demoClip: 'tree'
          });
        } else if (this.tutPhase === 6 && this.tutWavesCleared >= 2 && !this.tutRandomPrompted) {
          this.tutRandomPrompted = true;
          this.pendingLevelUps = Math.max(1, this.pendingLevelUps);
          queueTutCut({
            id: 'tut_phase_6_random',
            speaker: 'ARIA // TACTICAL NAVIGATOR',
            badge: 'TUTORIAL 6/6 // ランダムスキル獲得＆レア度',
            title: '★ RANDOM ボタンから好きな強化スキルを1つ選ぼう！',
            bodyLines: [
              '「一定EXPが貯まると、特別な『ランダムスキル抽選権』が獲得できるぞ！」',
              '「スキルには コモン（茶）・アンコモン（銀）・レア（金） などのレア度があり、高レアほど強力だ。今回は特別に3つのレア度を並べておいたから、好きな1つを選んでみよう！」'
            ],
            highlight: '★ STEP 6: 光っている ★ RANDOM ボタンを押して好きなスキルを選ぼう！',
            accent: '#ffe047',
            buttonLabel: '▶ 了解！（★ RANDOM を押そう）',
            canSkipTutorial: true,
            demoClip: 'random'
          });
        }
      }
    }
    // Tutorial safety net (Phases 1-6): auto-repair HP steadily so players never die while learning!
    if (this.tutActive && this.tutPhase < 7 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.15 * dt);
    }

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 28);
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - rawDt * 1.4);
    }
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - rawDt);

    if (this.skillRecycleBuffTimer > 0) {
      this.skillRecycleBuffTimer = Math.max(0, this.skillRecycleBuffTimer - rawDt);
    }

    const def3Lv = this.getNodeLv('def_3');
    const runRegenLv = this.getRunTreeLv('rt_def_regen');
    const sanctuaryLv = this.getRunTreeLv('rt_def_sanctuary');
    const guardianStacks = this.getStack('boss_guardian_heart');
    if (def3Lv > 0 || runRegenLv > 0 || guardianStacks > 0) {
      this.regenAccum += dt;
      if (this.regenAccum >= 0.5) {
        this.regenAccum = 0;
        const pctHeal =
          def3Lv > 0 ? Math.round(this.maxHp * Math.min(0.05, def3Lv * 0.0002)) : 0;
        // Flat HP regen with 10/100-level milestone scaling (fair across all characters!)
        const flatHeal =
          runRegenLv > 0
            ? Math.max(
                1,
                Math.round(calcRunTreeMilestoneStat(runRegenLv, 1.5, this.getRunTreeApt('def')))
              )
            : 0;
        const totalHeal = pctHeal + flatHeal;
        if (totalHeal > 0) {
          if (this.hp < this.maxHp) {
            const missing = this.maxHp - this.hp;
            const toHp = Math.min(missing, totalHeal);
            this.grantHealingOrShield(toHp, false);
            const overflow = totalHeal - toHp;
            if (overflow > 0 && sanctuaryLv > 0) {
              this.grantHealingOrShield(Math.round(overflow * (1 + sanctuaryLv * 0.3)), true);
            }
          } else if (sanctuaryLv > 0) {
            // LEGENDARY Sanctuary: excess regen at full HP converts directly into Shield!
            this.grantHealingOrShield(Math.round(totalHeal * (1 + sanctuaryLv * 0.3)), true);
          }
        }
        if (guardianStacks > 0 && this.shield < this.maxHp * 0.5) {
          this.grantHealingOrShield(
            Math.max(1, Math.round(this.maxHp * 0.015 * guardianStacks)),
            true
          );
        }
      }
    }

    // LEGENDARY DEF (不滅の聖域): Periodic Sanctuary Pulse (heal scaled by regen Lv, shield scaled by barrier Lv)
    if (sanctuaryLv > 0 && this.enemies.length > 0 && this.mode === 'playing') {
      this.sanctuaryPulseTimer -= dt;
      if (this.sanctuaryPulseTimer <= 0) {
        this.sanctuaryPulseTimer = 3.5;
        const mult = 1 + sanctuaryLv * 0.3;
        const defApt = this.getRunTreeApt('def');
        const barrierLv = this.getRunTreeLv('rt_def_barrier');
        const pulseHeal = Math.max(5, Math.round(runRegenLv * 3.5 * defApt * mult));
        const pulseShield = Math.max(8, Math.round(barrierLv * 4.5 * defApt * mult));
        this.grantHealingOrShield(pulseHeal, false);
        this.grantHealingOrShield(pulseShield, true);
        this.shockwaves.push({
          x: this.playerX,
          y: this.playerY,
          radius: 10,
          maxRadius: 96,
          color: '#ff7b47',
          lineWidth: 3,
          fillGlow: true,
          life: 0.28
        });
      }
    }
    if (this.activeChar === 'architect' && this.skill2Active > 0) {
      if (this.skill2VariantActive !== 1) {
        this.repairHoTTimer -= dt;
        if (this.repairHoTTimer <= 0) {
          this.repairHoTTimer = 0.5;
          const pct =
            this.skill2VariantActive === 2
              ? 0.028 + this.getBranchStats('sup', 2).p1 * 0.0015
              : 0.0175 + this.getDefaultLv('sup') * 0.0006;
          this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * pct)), false);
        }
      } else if (this.enemies.length > 0) {
        // Titan Overheat periodic scorching nova pulse!
        this.skill2TickTimer -= dt;
        if (this.skill2TickTimer <= 0) {
          this.skill2TickTimer = 0.95;
          const br = this.getBranchStats('sup', 1);
          const novaDmg = Math.round(
            this.calcAttackDamage() *
              1.65 *
              this.calcSkillPowerMultiplier() *
              (1 + Math.max(0, br.vLv - 1) * 0.075) *
              (1 + br.p1 * 0.1)
          );
          this.spawnMultiShockwaves(this.playerX, this.playerY, 210 + br.vfxTier * 30, '#ff7b00', 1 + Math.min(2, br.vfxTier));
          for (const e of [...this.enemies]) {
            if (e.x <= this.playerX + 260 + br.vfxTier * 35) {
              this.damageEnemy(e, novaDmg, true, '#ff7b00');
            }
          }
        }
      }
    }

    // Striker Tactical Field (sup_v2) periodic heal + orbital laser support!
    if (this.activeChar === 'striker' && this.skill2Active > 0 && this.skill2VariantActive === 2) {
      this.skill2TickTimer -= dt;
      if (this.skill2TickTimer <= 0) {
        this.skill2TickTimer = 0.85;
        const br = this.getBranchStats('sup', 2);
        this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * 0.02)), false);
        if (this.enemies.length > 0 && br.p2 > 0) {
          const satDmg = Math.round(
            this.calcAttackDamage() *
              1.4 *
              this.calcSkillPowerMultiplier() *
              (1 + Math.max(0, br.vLv - 1) * 0.075) *
              (1 + br.p2 * 0.1)
          );
          const targets = this.enemies.slice(0, 2 + Math.floor(br.p2 / 10));
          for (const t of targets) {
            this.beamEffects.push({
              x1: t.x,
              y1: 0,
              x2: t.x,
              y2: t.y,
              width: 9 + br.vfxTier * 3,
              color: '#00f0ff',
              vfxTier: br.vfxTier,
              life: 0.2
            });
            this.damageEnemy(t, satDmg, true, '#00f0ff');
          }
        }
      }
    }

    const inEncounter = this.enemies.length > 0;

    // Cursed blood_pact demerit: continuous HP drain during combat!
    const pactDrain = this.getGearBonuses().cursedEffects.get('blood_pact');
    if (inEncounter && pactDrain) {
      this.cursedDrainAccum += dt;
      if (this.cursedDrainAccum >= 0.5) {
        this.cursedDrainAccum = 0;
        const drain = Math.max(1, Math.round(this.maxHp * ((pactDrain.demeritMainPct / 100) * 0.5)));
        this.hp = Math.max(1, this.hp - drain);
      }
    }

    // HOLD no longer artificially buffs/resets enemies; layer EXP vs expToNext naturally motivates advancing!
    this.threatLevel = 0;

    // Seamless forward march & role-based frontline engagement distance:
    // - STRIKER (ranged): engages at mid-range (+215/+250) while melee enemies still march closer!
    // - TITAN (tank): holds sturdy vanguard line (+105/+165)
    // - PHANTOM (melee): pushes all the way to close melee range (+85/+145)
    this.playerX += (this.homePlayerX - this.playerX) * Math.min(1, dt * 10);

    const groundBlockDist =
      this.activeChar === 'striker' ? 215 : this.activeChar === 'architect' ? 105 : 85;
    const droneBlockDist =
      this.activeChar === 'striker' ? 250 : this.activeChar === 'architect' ? 165 : 145;

    const hasBoss = this.enemies.some((e) => e.isBoss);
    const isFrontBlocked =
      hasBoss ||
      this.enemies.some((e) =>
        e.kind === 'drone'
          ? e.x <= this.playerX + droneBlockDist
          : e.x <= this.playerX + groundBlockDist
      );

    const tutWaitForMenu =
      Boolean(this.tutPendingCut) ||
      (this.tutActive && (this.tutPhase === 5 || (this.tutPhase === 6 && this.tutRandomPrompted)));

    if (!this.holdMode && !tutWaitForMenu) {
      if (!isFrontBlocked) {
        const marchScroll = 185 * (this.evadeTimer > 0 ? 1.55 : 1.0);
        this.scrollFar += marchScroll * 0.18 * dt;
        this.scrollNear += marchScroll * 0.45 * dt;
        this.scrollFloor += marchScroll * 1.1 * dt;
        this.depth += 24.0 * dt;

        // Scroll incoming enemies closer to the player as the player marches forward!
        for (const e of this.enemies) {
          if (e.attackState !== 'executing') {
            e.x -= marchScroll * 0.55 * dt;
          }
        }

        // Starting from 3,000m (after 2,000m Cipher Breaker unlock), probabilistic encrypted chest drops every 2,000m!
        while (this.depth >= this.nextGearDepth) {
          this.nextGearDepth += 2000;
          if (this.save.unlockedFeatures.gearSystem && Math.random() < 0.65) {
            const chestRarity = rollDroppedChestRarity('milestone', this.save.activeEventMode);
            this.awardChestDrop(chestRarity, 1, `${this.nextGearDepth - 2000}m REACHED`);
          }
        }

        const biome = getBiomeForDepth(this.depth);
        if (biome.id !== this.lastBiomeId) {
          this.lastBiomeId = biome.id;
          this.showBanner(`ENTERING ${biome.name}`);
        }

        if (this.routeTransitionTimer <= 0) {
          if (this.depth >= this.nextBossDepth && !hasBoss) {
            this.depth = this.nextBossDepth;
            this.spawnBoss();
          } else if (this.depth >= this.nextWaveDepth && !hasBoss && this.enemies.length < 6) {
            this.spawnEncounterWave();
            this.nextWaveDepth = this.depth + 42 + Math.random() * 22;
          }
        }
      }
    } else if (this.holdMode && !tutWaitForMenu) {
      // HOLD mode: hold the frontline while enemies keep marching in from the right!
      if (!hasBoss && this.enemies.length < 5) {
        this.holdWaveCooldown -= dt;
        if (this.holdWaveCooldown <= 0) {
          this.spawnEncounterWave();
          this.holdWaveCooldown = 1.6;
        }
      }
    }

    if (this.evadeTimer > 0 && Math.random() < 0.6) {
      this.afterimages.push({ x: this.playerX, y: this.playerY, life: 0.2 });
    }

    this.fireMaxInterval = this.calcFireInterval();
    const disableAutoFire = this.tutActive && this.tutPhase === 2;
    if (inEncounter && !disableAutoFire) {
      this.fireTimer -= dt;
      if (this.fireTimer <= 0) {
        this.firePlayerWeapon();
        this.fireTimer = this.fireMaxInterval;
      }
    } else if (this.isChargePrimary()) {
      this.fireTimer = Math.max(this.fireMaxInterval * 0.45, this.fireTimer - dt * 0.5);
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
          if (this.mode !== 'playing') break;
          // Flashy sky-to-target lightning bolt + shockwave!
          this.arcs.push({
            x1: t.x + (Math.random() - 0.5) * 40,
            y1: 0,
            x2: t.x,
            y2: t.y,
            color: '#00f0ff',
            width: 3.5 + teslaStacks * 0.7,
            life: 0.22
          });
          this.arcs.push({
            x1: this.playerX,
            y1: this.playerY - 12,
            x2: t.x,
            y2: t.y,
            color: '#7ef9ff',
            width: 2.2,
            life: 0.16
          });
          this.shockwaves.push({
            x: t.x,
            y: t.y,
            radius: 6,
            maxRadius: 48 + teslaStacks * 10,
            color: '#00f0ff',
            lineWidth: 2.5,
            fillGlow: true,
            life: 0.18
          });
          this.spawnBurst(t.x, t.y, '#00f0ff', 7);
          this.damageEnemy(t, dmg, false, '#00f0ff');
        }
      }
    }

    // === TAC LEGENDARY (氷 × 風 → 虚空崩壊): Unified single VFX, Ice Lv scales shatter, Wind Lv scales pull slip! ===
    const tacFusion = this.getRunTreeLv('rt_tac_fusion');
    const cryoStacks = this.getStack('epic_cryo_singularity');
    const frostLv = this.getRunTreeLv('rt_tac_frost');
    const zeroLv = this.getRunTreeLv('rt_tac_zero');
    const galeLv = this.getRunTreeLv('rt_tac_gale');
    const tempestLv = this.getRunTreeLv('rt_tac_tempest');

    if (tacFusion > 0 && inEncounter && this.mode === 'playing') {
      this.cryoTimer -= dt;
      if (this.cryoTimer <= 0 && this.enemies.length > 0) {
        this.cryoTimer = Math.max(1.4, 2.2 - Math.min(0.6, tacFusion * 0.08));
        const anchor = this.enemies[Math.floor(this.enemies.length / 2)] ?? this.enemies[0];
        const baseAtk = this.calcAttackDamage();
        const fusionMult = 1 + tacFusion * 0.45;
        // Ice trait: Freeze shatter burst depends on Ice node levels (frostLv + zeroLv)
        const iceShatterDmg = Math.round(
          baseAtk * (1.2 + frostLv * 0.14 + zeroLv * 0.26) * fusionMult
        );
        // Wind trait: Gravity well continuous slip-slash damage depends on Wind node levels (galeLv + tempestLv)
        const windSlipDmg = Math.round(
          baseAtk * (0.65 + galeLv * 0.12 + tempestLv * 0.26) * (1 + tacFusion * 0.2)
        );
        // ONE unified Cryo-Void Singularity VFX (replaces separate Ice Blizzard + Wind Tempest!)
        this.triggerScreenFlash('#b86bff', 0.14);
        this.screenShake = Math.max(this.screenShake, 8);
        if (this.gravityWells.length < 2) {
          this.gravityWells.push({
            x: anchor.x,
            y: anchor.y,
            life: 1.7,
            tickTimer: 0.18,
            damage: windSlipDmg,
            vfxTier: 3
          });
        }
        this.shockwaves.push({
          x: anchor.x,
          y: anchor.y,
          radius: 12,
          maxRadius: 155,
          color: '#b86bff',
          lineWidth: 4.5,
          fillGlow: true,
          life: 0.3
        });
        this.spawnBurst(anchor.x, anchor.y, '#7ef9ff', 10);
        for (const t of [...this.enemies]) {
          if (this.mode !== 'playing') break;
          t.freezeTimer = Math.max(t.freezeTimer ?? 0, 3.2);
          t.slowTimer = Math.max(t.slowTimer, 3.2);
          this.damageEnemy(t, iceShatterDmg, false, '#c77dff', false, ['ice', 'wind']);
        }
      }
    } else {
      // Separate Ice EPIC (絶対零度) & Wind EPIC (テンペスト) when not yet fused
      if (cryoStacks > 0 && inEncounter && this.mode === 'playing') {
        this.cryoTimer -= dt;
        if (this.cryoTimer <= 0) {
          this.cryoTimer = Math.max(1.5, 2.4 - (cryoStacks - 1) * 0.3);
          const cryoDmg = Math.round(this.calcAttackDamage() * (1.45 + (cryoStacks - 1) * 0.65));
          this.triggerScreenFlash('#5ce1ff', 0.15);
          this.screenShake = Math.max(this.screenShake, 7);
          for (const t of [...this.enemies]) {
            if (this.mode !== 'playing') break;
            t.freezeTimer = Math.max(t.freezeTimer ?? 0, 3.2);
            t.slowTimer = Math.max(t.slowTimer, 3.2);
            this.shockwaves.push({
              x: t.x,
              y: t.y,
              radius: 8,
              maxRadius: 85 + cryoStacks * 18,
              color: '#5ce1ff',
              lineWidth: 3.5,
              fillGlow: true,
              life: 0.28
            });
            for (let k = 0; k < 6; k++) {
              const ang = (k * Math.PI) / 3 + this.elapsed;
              this.slashLines.push({
                x1: t.x - Math.cos(ang) * 26,
                y1: t.y - Math.sin(ang) * 26,
                x2: t.x + Math.cos(ang) * 26,
                y2: t.y + Math.sin(ang) * 26,
                color: '#8cf4ff',
                width: 3,
                life: 0.22
              });
            }
            this.spawnBurst(t.x, t.y, '#8cf4ff', 10);
            this.damageEnemy(t, cryoDmg, false, '#5ce1ff', false, ['ice']);
          }
        }
      }

      if (tempestLv > 0 && inEncounter && this.mode === 'playing') {
        this.tempestTimer -= dt;
        if (this.tempestTimer <= 0 && this.enemies.length > 0) {
          this.tempestTimer = Math.max(1.3, 2.2 - Math.min(0.6, (tempestLv - 1) * 0.15));
          const windDmg = Math.round(this.calcAttackDamage() * (1.35 + (tempestLv - 1) * 0.55));
          this.triggerScreenFlash('#4dffb8', 0.1);
          for (const t of [...this.enemies]) {
            if (this.mode !== 'playing') break;
            this.slashLines.push({
              x1: t.x - 36,
              y1: t.y + 22,
              x2: t.x + 36,
              y2: t.y - 22,
              color: '#4dffb8',
              width: 3.5,
              life: 0.22
            });
            this.spawnBurst(t.x, t.y, '#4dffb8', 6);
            this.damageEnemy(t, windDmg, false, '#4dffb8', false, ['wind']);
          }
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
    if (this.mode !== 'playing') return;
    this.updateEnemies(dt);
    if (this.mode !== 'playing') return;
    this.updateMortarBombs(dt);
    if (this.mode !== 'playing') return;
    this.updateProjectiles(dt);
    if (this.mode !== 'playing') return;
    this.updateEffects(dt);

    if (this.threatCueCooldown > 0) {
      this.threatCueCooldown = Math.max(0, this.threatCueCooldown - rawDt);
    }
    if (this.glintFlashTimer > 0) {
      this.glintFlashTimer = Math.max(0, this.glintFlashTimer - rawDt);
    }
    const wasThreat = this.threatImminentNow;
    this.threatImminentNow =
      this.evadeTimer <= 0 &&
      this.parryTimer <= 0 &&
      this.hitInvuln <= 0 &&
      this.isParryGlintWindow();
    if (!wasThreat && this.threatImminentNow && this.threatCueCooldown <= 0) {
      this.glintFlashTimer = 0.18;
      audio.parryCue();
      this.threatCueCooldown = 0.34;
    }

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  // === WAVE SPAWNING (Continuous incoming squads marching toward the player!) ===
  private spawnEncounterWave(): void {
    const d = this.depth;
    if (this.tutActive && this.tutPhase >= 1 && this.tutPhase <= 6) {
      this.tutWaveActive = true;
    }
    const baseSize =
      this.tutActive && this.tutPhase === 1
        ? 2
        : this.tutActive && this.tutPhase === 2
          ? 2
          : this.tutActive && this.tutPhase === 3
            ? 3
            : this.tutActive && this.tutPhase === 4
              ? 2
              : d < 120
                ? 1 + (Math.random() < 0.45 ? 1 : 0)
                : d < 250
                  ? 2
                  : d < 650
                    ? 2 + (Math.random() < 0.5 ? 1 : 0)
                    : 3;
    const extra =
      this.activeRouteDef.extraWaveCount > 0
        ? 1 + (Math.random() < 0.55 ? 1 : 0)
        : 0;
    const waveSize = Math.min(6, baseSize + extra);

    const accShieldPct = this.getGearBonuses().accessoryTraits.acc_shield_start ?? 0;
    const def4Lv = this.getNodeLv('def_4');
    const waveShieldPct = accShieldPct + (def4Lv > 0 ? 6 + def4Lv * 0.45 : 0);
    if (waveShieldPct > 0) {
      this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * (waveShieldPct / 100))), true);
    }

    for (let i = 0; i < waveSize; i++) {
      const isFrontSlot = i === 0;
      const frontlineX = this.homePlayerX + 56 + i * 18 + Math.random() * 14;
      this.spawnWaveEnemy(frontlineX, isFrontSlot, i * 0.45);
    }
  }

  private spawnWaveEnemy(homeX: number, isFrontSlot: boolean, initialDelay: number): void {
    const d = this.depth;
    const sector = Math.floor(d / 1000);
    const inSectorRatio = (d % 1000) / 1000;
    const route = this.activeRouteDef;
    const routeHpMult = route.hpMult;
    const routeDmgMult = route.dmgMult;

    // Sector 0 (0〜1,000m) is tuned gently so fresh unupgraded players can reliably reach the 1,000m boss
    // while learning Evade/Parry/Guard and Skills; Sector 1+ (1,000m+) ramps up with full staircase inflation!
    const sectorHpBase = Math.pow(2.35, sector);
    const sectorDmgBase = Math.pow(1.9, sector);
    const hpScale =
      sector === 0
        ? (0.78 + inSectorRatio * 0.42) * routeHpMult
        : sectorHpBase * (1 + inSectorRatio * 0.48) * routeHpMult;
    const dmgScale =
      sector === 0
        ? (0.62 + inSectorRatio * 0.25) * routeDmgMult
        : sectorDmgBase * (1 + inSectorRatio * 0.32) * 0.82 * routeDmgMult;
    const layerExpScale = Math.pow(2.1, sector) * (1 + inSectorRatio * 0.65);
    const layerBitScale = Math.pow(1.85, sector) * (1 + inSectorRatio * 0.55);

    // 0〜500m: Zero Elites (smooth intro to core combat & tree); 500m+: 6%; 1000m+: 11% + route bonus!
    const eliteChance =
      d < 500
        ? 0
        : d < 1000
          ? 0.06
          : Math.min(0.62, 0.11 + route.eliteBonus);
    const isElite = Math.random() < eliteChance;
    // ~60% of enemies in an elemental sector inherit the route's dominant element (never 100%!)
    const enemyElement: ElementType =
      route.dominantElement !== 'none' && Math.random() < 0.6
        ? route.dominantElement
        : 'none';

    let kind: EnemyKind = 'drone';
    const roll = Math.random();
    if (this.tutActive && this.tutPhase === 2) {
      // Phase 2 EMP practice: drone enemies firing clearable normal shots!
      kind = 'drone';
    } else if (this.tutActive && this.tutPhase === 4) {
      // Phase 4 Evade practice: snipe drone + dash rusher (unblockable by EMP!)
      kind = isFrontSlot ? 'rusher' : 'drone';
    } else if (isFrontSlot) {
      // Close-range shockwave/explosive enemy (shielder) only appears from 1,000m+!
      kind = d >= 1000 && roll < 0.45 ? 'shielder' : 'rusher';
    } else {
      kind = d > 180 && roll < 0.52 ? 'turret' : 'drone';
    }

    // Tutorial phase HP tuning so targets stay alive long enough to clearly feel each skill's effect!
    const tutHpMult =
      this.tutActive && this.tutPhase === 1
        ? 1.8
        : this.tutActive && this.tutPhase === 2
          ? 2.0
          : this.tutActive && this.tutPhase === 3
            ? 3.2
            : this.tutActive && this.tutPhase === 4
              ? 3.0
              : 1.0;

    let y = this.groundY - 20;
    let width = 34;
    let height = 30;
    let hp = 48 * hpScale * tutHpMult;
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

    const routeExpMult = route.expMult;
    const routeBitMult = route.bitMult;

    // Enemy engagement distance depends on BOTH enemy role & player combat style:
    // - Melee enemies (rusher / shielder) always advance to close range to pressure Striker!
    // - Ranged enemies (turret / drone) hold mid-range vs Striker, vanguard vs Titan, close vs Phantom (drone stays aerial).
    let engageX = homeX;
    if (kind === 'rusher' || kind === 'shielder') {
      engageX = this.homePlayerX + 54 + Math.random() * 26;
    } else if (kind === 'turret') {
      engageX =
        this.activeChar === 'striker'
          ? Math.min(this.width - 55, this.homePlayerX + 205 + Math.random() * 60)
          : this.activeChar === 'architect'
            ? this.homePlayerX + 115 + Math.random() * 45
            : homeX;
    } else if (kind === 'drone') {
      engageX =
        this.activeChar === 'striker'
          ? Math.min(this.width - 55, this.homePlayerX + 215 + Math.random() * 70)
          : this.activeChar === 'architect'
            ? this.homePlayerX + 150 + Math.random() * 55
            : this.homePlayerX + 125 + Math.random() * 55;
    }
    const moveSpeed =
      kind === 'rusher' ? 145 : kind === 'drone' ? 130 : kind === 'shielder' ? 95 : 108;

    this.enemies.push({
      id: this.enemySeq++,
      kind,
      x: this.width + 35 + initialDelay * 110,
      y,
      homeX: engageX,
      baseY: y,
      width,
      height,
      hp: Math.round(hp),
      maxHp: Math.round(hp),
      speed: moveSpeed,
      damage: Math.round(damage),
      expValue: Math.round(expValue * layerExpScale * routeExpMult),
      bitValue: Math.max(1, Math.round(bitValue * layerBitScale * routeBitMult)),
      fireCooldown: 0.72 + initialDelay * 0.7,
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
      isBoss: false,
      element: enemyElement,
      maxBreak: isElite ? Math.round(hp * 0.45 * route.breakMult) : undefined,
      breakGauge: isElite ? Math.round(hp * 0.45 * route.breakMult) : undefined,
      breakTimer: 0
    });
  }

  private spawnBoss(): void {
    const bossDepth = this.nextBossDepth;
    const isMajorBoss = bossDepth % 10000 === 0;
    this.bossCount += 1;
    this.nextBossDepth += 1000;
    this.holdMode = false;

    // First 1,000m Mid-Boss is tuned as a tense, beatable-by-skill first wall for fresh players!
    const isFirstBoss = this.bossCount === 1;
    const hpScale = 1 + this.depth / 220 + Math.pow(this.bossCount, 1.55) * 1.1;
    const dmgScale = 1 + this.depth / 380 + (this.bossCount - 1) * 0.45;
    const hp = isFirstBoss
      ? 2350
      : Math.round(580 * hpScale * (isMajorBoss ? 1.45 : 1.0));
    const bossDamage = isFirstBoss
      ? 52
      : Math.round(24 * dmgScale * (isMajorBoss ? 1.2 : 1.0));
    const bossExp = Math.round(
      (isMajorBoss ? 220 : 120) * (1 + this.depth / 160 + Math.pow(this.depth / 450, 1.5))
    );
    const majorIdx = Math.max(1, Math.floor(bossDepth / 10000));
    const bossName = isMajorBoss
      ? `ABYSS OVERLORD MK-${majorIdx}`
      : `MID-BOSS MK-${this.bossCount}`;
    const bossHomeX =
      this.activeChar === 'phantom'
        ? this.homePlayerX + 72
        : this.activeChar === 'striker'
          ? Math.max(this.homePlayerX + 220, Math.min(this.width * 0.68, this.homePlayerX + 290))
          : Math.max(this.homePlayerX + 130, Math.min(this.width * 0.56, this.homePlayerX + 190));

    this.enemies.push({
      id: this.enemySeq++,
      kind: 'boss',
      x: this.width + 80,
      y: this.groundY - (isMajorBoss ? 80 : 72),
      homeX: bossHomeX,
      baseY: this.groundY - (isMajorBoss ? 80 : 72),
      width: isMajorBoss ? 96 : 76,
      height: isMajorBoss ? 74 : 58,
      hp,
      maxHp: hp,
      speed: 170,
      damage: bossDamage,
      expValue: bossExp,
      bitValue: (isMajorBoss ? 260 : 80) + this.bossCount * (isMajorBoss ? 110 : 50),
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
      isMajorBoss,
      bossName,
      element: this.activeRouteDef.dominantElement,
      maxBreak: Math.round(hp * 0.65 * this.activeRouteDef.breakMult),
      breakGauge: Math.round(hp * 0.65 * this.activeRouteDef.breakMult),
      breakTimer: 0
    });

    audio.bossAlert();
    this.showBanner(
      isMajorBoss
        ? `★ MAJOR BOSS // ${bossName} ENGAGED ★`
        : `WARNING // ${bossName} ENGAGED`
    );
    this.emitHud();
  }

  // === ENEMY AI ===
  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.mode !== 'playing') break;
      const e = this.enemies[i];
      if (!e) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.weakenTimer > 0) e.weakenTimer = Math.max(0, e.weakenTimer - dt);
      if (e.freezeTimer && e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        if (Math.random() < 0.25) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.width,
            y: e.y + (Math.random() - 0.5) * e.height,
            vx: (Math.random() - 0.5) * 18,
            vy: -14 - Math.random() * 18,
            size: 3,
            color: '#8cf4ff',
            life: 0.28,
            maxLife: 0.28
          });
        }
      }
      if (e.burnTimer && e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        if (Math.random() < 0.4) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.width * 0.8,
            y: e.y + (Math.random() - 0.5) * e.height * 0.6,
            vx: (Math.random() - 0.5) * 24,
            vy: -35 - Math.random() * 35,
            size: 3 + Math.floor(Math.random() * 3),
            color: Math.random() < 0.5 ? '#ff5e1a' : '#ffe047',
            life: 0.25,
            maxLife: 0.25
          });
        }
        if (e.burnDps && e.burnDps > 0 && Math.random() < dt * 3.5) {
          const burnTick = Math.max(2, Math.round(e.burnDps * 0.28));
          this.damageEnemy(e, burnTick, false, '#ff6b1a', true);
          if (this.enemies.indexOf(e) === -1 || this.mode !== 'playing') continue;
        }
      }

      e.enrageTimer += dt;
      // Escalating DPS check: stalling with evade/defense loops becomes impossible without real attack upgrades!
      const enrageDmgMult =
        e.enrageTimer > 28 ? 4.0 : e.enrageTimer > 20 ? 2.4 : e.enrageTimer > 12 ? 1.5 : 1.0;
      const enrageSpdMult =
        e.enrageTimer > 28 ? 2.3 : e.enrageTimer > 20 ? 1.85 : e.enrageTimer > 12 ? 1.4 : 1.0;

      if (e.breakTimer && e.breakTimer > 0) {
        e.breakTimer = Math.max(0, e.breakTimer - dt);
        if (e.breakTimer <= 0 && e.maxBreak) {
          e.breakGauge = e.maxBreak;
        }
        // First 1.6s of BREAK staggers the enemy so players get a crisp burst window!
        if (e.breakTimer > 1.9) {
          continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        continue;
      }

      const speedMult = (e.slowTimer > 0 ? 0.55 : 1.0) * enrageSpdMult;
      e.phase += dt * 2.8 * speedMult;

      // Enemies naturally march/fly left from off-screen until colliding with the player's frontline!
      if (e.attackState !== 'executing' && e.x > e.homeX + 4) {
        e.x = Math.max(e.homeX, e.x - e.speed * speedMult * dt);
      }

      if (e.attackState === 'idle' || e.attackState === 'recover') {
        if (e.x < e.homeX - 4) {
          e.x += (e.homeX - e.x) * Math.min(1, dt * 6);
        }
        if (e.kind === 'drone') {
          e.y = e.baseY + Math.sin(e.phase) * 18;
        } else if (e.isBoss) {
          e.y = e.baseY + Math.sin(e.phase * 0.8) * 26;
        }
      }

      // Don't start attacks while still off-screen to the right
      if (e.x > this.width - 14) continue;

      if (e.attackState === 'idle') {
        // Phase 1 Tutorial: targets do NOT attack so player safely observes auto-attack!
        if (this.tutActive && this.tutPhase === 1) continue;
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
          this.executeEnemyAttack(e, enrageDmgMult);
        }
      } else if (e.attackState === 'executing') {
        this.updateExecutingEnemyAttack(e, dt, enrageDmgMult);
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

    if (this.tutActive && this.tutPhase === 2) {
      // Phase 2 EMP practice: strictly normal_shot so EMP clearly erases projectiles!
      type = 'normal_shot';
      telegraphDur = 0.45;
    } else if (this.tutActive && this.tutPhase === 4) {
      // Phase 4 Evade practice: unblockable snipe laser or dash strike!
      if (e.kind === 'rusher') {
        type = 'dash_strike';
        telegraphDur = 0.72;
      } else {
        type = 'snipe_laser';
        telegraphDur = 0.82;
      }
    } else if (e.isBoss) {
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
        vfxTier: 0,
        life: 0.22
      });
      if (this.pointToSegmentDist(this.playerX, this.playerY, e.x, e.y, endX, endY) < 22) {
        this.damagePlayer(Math.round(dmg * 1.4), e, true);
      }
      e.attackState = 'recover';
      e.stateTimer = 0.45;
      e.fireCooldown = 1.15;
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
        vfxTier: 1,
        life: 0.35
      });
      this.screenShake = 8;
      if (Math.abs(this.playerY - beamY) < 34) {
        this.damagePlayer(Math.round(dmg * 1.65), e, true);
      }
      e.attackState = 'recover';
      e.stateTimer = 0.55;
      e.fireCooldown = 1.1;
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
        damage: Math.round(dmg * 1.35)
      });
      e.attackState = 'recover';
      e.stateTimer = 0.4;
      e.fireCooldown = 1.2;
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
          damage: Math.max(1, Math.round(dmg * 0.78)),
          fromPlayer: false,
          color: '#ff7b00',
          pierceLeft: 0,
          chainCount: 0
        });
      }
      e.attackState = 'recover';
      e.stateTimer = 0.38;
      e.fireCooldown = 1.1;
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
        this.damagePlayer(Math.round(dmg * 1.15), e, false);
      }
      const angle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      this.projectiles.push({
        x: e.x - 16,
        y: e.y,
        vx: Math.cos(angle) * 220,
        vy: Math.sin(angle) * 220,
        radius: 7,
        damage: Math.max(1, Math.round(dmg * 0.8)),
        fromPlayer: false,
        color: '#00f0ff',
        pierceLeft: 0,
        chainCount: 0
      });
      e.attackState = 'recover';
      e.stateTimer = 0.45;
      e.fireCooldown = 1.25;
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
      e.stateTimer = 0.5;
      e.fireCooldown = 1.1;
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
        damage: Math.max(1, Math.round(dmg * 0.78)),
        fromPlayer: false,
        color: '#ff2a85',
        pierceLeft: 0,
        chainCount: 0
      });
    }
    e.attackState = 'recover';
    e.stateTimer = 0.35;
    e.fireCooldown = 0.98;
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
        this.damagePlayer(dmg, e, true);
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
      if (this.mode !== 'playing') break;
      const b = this.mortarBombs[i];
      if (!b) continue;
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
        const removeIdx = this.mortarBombs.indexOf(b);
        if (removeIdx !== -1) this.mortarBombs.splice(removeIdx, 1);
        if (Math.hypot(this.playerX - b.targetX, this.playerY - b.targetY) <= b.radius + 12) {
          this.damagePlayer(b.damage, undefined, true);
        }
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
  // SWAPPABLE PRIMARIES + ESCALATING FLASHY VFX TIERS
  // =========================================================
  private firePlayerWeapon(): void {
    const target = this.findClosestEnemy(this.playerX, this.playerY);
    if (!target) return;

    const topVar = this.getVariant('top');
    const a1 = this.getNodeLv('atk_1');
    const defaultTier = this.getDefaultCreditVfxTier(0);

    const extraCount =
      this.getStack('multishot') +
      this.getStack('boss_overload_core');
    const psPierce = this.getNodeLv('atk_6') > 0 ? 1 : 0;

    const { chance: critChance, mult: critMult } = this.calcCritStats();
    const isCrit = Math.random() < critChance;
    const baseAttack = this.calcAttackDamage() * (isCrit ? critMult : 1);

    // Random Accessory trait: auto homing plasma missile chance on weapon fire
    const accMissilePct = this.getGearBonuses().accessoryTraits.acc_missile ?? 0;
    if (accMissilePct > 0 && Math.random() < accMissilePct / 100) {
      this.spawnHomingMissile(
        this.playerX + 12,
        this.playerY - 18,
        Math.round(this.calcAttackDamage() * 1.75),
        '#00f0ff',
        1
      );
    }

    // Striker Berserk Overclock p2: linked homing plasma orbs on weapon fire!
    if (
      this.activeChar === 'striker' &&
      this.skill2Active > 0 &&
      this.skill2VariantActive === 1
    ) {
      const br = this.getBranchStats('sup', 1);
      if (br.p2 > 0 && Math.random() < Math.min(0.75, 0.25 + br.p2 * 0.02)) {
        this.spawnHomingMissile(
          this.playerX + 12,
          this.playerY - 18,
          Math.round(this.calcAttackDamage() * (1.2 + br.p2 * 0.06)),
          '#ff3b5c',
          br.vfxTier
        );
      }
    }

    // ---------------------------------------------------------
    // 1. STRIKER PRIMARIES
    // ---------------------------------------------------------
    if (this.activeChar === 'striker') {
      if (topVar === 1) {
        // [1: Peaky] CHARGE BUSTER LASER (Escalates into 3-beam Hyper Genocide Laser!)
        const br = this.getBranchStats('top', 1);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.095) * (1 + br.p2 * 0.08);
        const subBeams = br.p2 >= 16 ? 2 : br.p2 >= 1 ? 1 : 0;
        const beamCount = 1 + extraCount + subBeams;
        const beamDmg = Math.round(baseAttack * 6.5 * pwrMult);

        this.screenShake = Math.max(this.screenShake, 5 + br.vfxTier * 3);
        if (br.vfxTier >= 2) this.triggerScreenFlash('#00f0ff', 0.12 + br.vfxTier * 0.05);

        const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
        this.spawnBurst(this.playerX + 20, this.playerY - 5, '#00f0ff', 8 + br.vfxTier * 6);

        for (let i = 0; i < beamCount; i++) {
          const a = baseAngle + (i - (beamCount - 1) / 2) * 0.085;
          const endX = this.playerX + 18 + Math.cos(a) * 950;
          const endY = this.playerY - 4 + Math.sin(a) * 950;
          this.beamEffects.push({
            x1: this.playerX + 18,
            y1: this.playerY - 4,
            x2: endX,
            y2: endY,
            width: (isCrit ? 15 : 11) + br.vfxTier * 8,
            color: br.vfxTier >= 3 ? '#ff2a85' : isCrit ? '#ffd43b' : '#00f0ff',
            vfxTier: br.vfxTier,
            life: 0.24 + br.vfxTier * 0.05
          });

          for (const e of [...this.enemies]) {
            if (
              this.pointToSegmentDist(e.x, e.y, this.playerX + 18, this.playerY - 4, endX, endY) <
              e.height * 0.65 + 14 + br.vfxTier * 6
            ) {
              this.applyDirectWeaponHitEffects(e, beamDmg, isCrit, br.vfxTier);
            }
          }
        }
        audio.emp();
        return;
      }

      if (topVar === 2) {
        // [2: Stable] HOMING MULTI-LASER (Escalates into rainbow prism homing swarm!)
        const br = this.getBranchStats('top', 2);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.08) * (1 + br.p2 * 0.07);
        const bonusShots = (br.p1 >= 10 ? 1 : 0) + (br.p2 > 0 ? 1 + Math.floor(br.p2 / 10) : 0);
        const count = 2 + extraCount + bonusShots;
        const dmg = Math.round(baseAttack * 0.85 * pwrMult);
        const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));

        for (let i = 0; i < count; i++) {
          const a = baseAngle + (i - (count - 1) / 2) * 0.17;
          const col =
            br.vfxTier >= 2
              ? PRISM_COLORS[i % PRISM_COLORS.length]
              : isCrit
                ? '#ffd43b'
                : '#39ff14';
          this.projectiles.push({
            x: this.playerX + 18,
            y: this.playerY - 4,
            vx: Math.cos(a) * 600,
            vy: Math.sin(a) * 600,
            radius: (isCrit ? 6 : 4.5) + br.vfxTier * 1.3,
            damage: dmg,
            fromPlayer: true,
            color: col,
            pierceLeft: 1 + this.getStack('pierce') + psPierce,
            chainCount: this.getStack('chain') + (br.p2 >= 5 ? 1 : 0),
            isCrit,
            homing: true,
            vfxTier: br.vfxTier,
            hitIds: new Set<number>()
          });
        }
        audio.shoot();
        return;
      }

      // [0: Default] Rapid Pulse Rifle (scales with Default [初期] top level!)
      const count = 1 + extraCount;
      const dmg = Math.round(baseAttack * (1 + this.getDefaultLv('top') * 0.06));
      const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));
      const speed = 530 * (a1 >= 50 ? 1.15 : 1.0) * (1 + this.getStack('pierce') * 0.15);
      let pierce =
        this.getStack('pierce') +
        psPierce +
        (this.getGearBonuses().cursedEffects.has('void_crown') ? 1 : 0);
      if (this.skill2Active > 0 && this.getStack('ex_striker_drive') > 0) pierce += 1;

      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.11;
        this.projectiles.push({
          x: this.playerX + 18,
          y: this.playerY - 4,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: (isCrit ? 6 : 4.5) + defaultTier * 1.1,
          damage: dmg,
          fromPlayer: true,
          color: isCrit ? '#ffd43b' : this.skill2Active > 0 ? '#39ff14' : '#00f0ff',
          pierceLeft: pierce,
          chainCount: this.getStack('chain'),
          isCrit,
          vfxTier: defaultTier,
          hitIds: new Set<number>()
        });
      }
      audio.shoot();
      return;
    }

    // ---------------------------------------------------------
    // 2. PHANTOM PRIMARIES (Simple & Clear:
    //    - Close-range grounded/boss enemy => Strong 100% Direct Melee Hit (single target)
    //    - Out-of-reach / Flying drone => Non-piercing Sword Wave (1/2 damage aimed at target))
    // ---------------------------------------------------------
    if (this.activeChar === 'phantom') {
      const findMeleeTarget = (reach: number): Enemy | null => {
        let best: Enemy | null = null;
        let bestX = Infinity;
        for (const e of this.enemies) {
          if (e.kind === 'drone') continue; // Flying drones cannot be reached by direct sword!
          if (e.x >= this.playerX - 24 && e.x <= this.playerX + reach + e.width * 0.45) {
            if (e.x < bestX) {
              bestX = e.x;
              best = e;
            }
          }
        }
        return best;
      };

      const strikeDirectSingle = (
        meleeTarget: Enemy,
        hitDamage: number,
        hits: number,
        color: string,
        vfxTier: number
      ): void => {
        for (let h = 0; h < hits; h++) {
          if (this.mode !== 'playing') break;
          if (this.enemies.indexOf(meleeTarget) === -1) break;
          const swingColor =
            vfxTier >= 1 && hits > 1 ? PRISM_COLORS[h % PRISM_COLORS.length] : color;
          const dir = h % 2 === 0 ? 1 : -1;
          this.slashLines.push({
            x1: meleeTarget.x - 24,
            y1: meleeTarget.y - 22 * dir,
            x2: meleeTarget.x + 24,
            y2: meleeTarget.y + 22 * dir,
            color: isCrit ? '#ffd43b' : swingColor,
            width: 3.5 + vfxTier * 1.1,
            life: 0.16
          });
          const syntheticHit: Projectile = {
            x: meleeTarget.x,
            y: meleeTarget.y,
            vx: 300,
            vy: 0,
            radius: 18,
            damage: hitDamage,
            fromPlayer: true,
            color: swingColor,
            pierceLeft: 0,
            chainCount: this.getStack('chain'),
            isCrit,
            isSlash: true,
            vfxTier
          };
          this.onPlayerProjectileHit(syntheticHit, meleeTarget);
        }
      };

      const fireNonPiercingSwordWave = (
        waveDamage: number,
        hits: number,
        color: string,
        vfxTier: number
      ): void => {
        const baseAngle = Math.atan2(target.y - (this.playerY - 6), target.x - (this.playerX + 20));
        for (let i = 0; i < hits; i++) {
          const a = baseAngle + (i - (hits - 1) / 2) * 0.08;
          this.projectiles.push({
            x: this.playerX + 22,
            y: this.playerY - 6,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            radius: 13 + vfxTier * 2,
            damage: waveDamage,
            fromPlayer: true,
            color,
            pierceLeft: 0, // Non-piercing sword wave!
            chainCount: this.getStack('chain'),
            isCrit,
            isSlash: true,
            vfxTier,
            life: 0.9,
            hitIds: new Set<number>()
          });
        }
      };

      if (topVar === 1) {
        // [1: Peaky] CHARGE IAI SLASH (Direct heavy iai on close grounded target, or 1/2 DMG wave vs flying/far)
        const br = this.getBranchStats('top', 1);
        const reach = 125 + br.vfxTier * 18;
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.095) * (1 + br.p2 * 0.08);
        const iaiDmg = Math.round(baseAttack * 6.5 * pwrMult);
        const meleeTarget = findMeleeTarget(reach);

        if (meleeTarget) {
          strikeDirectSingle(
            meleeTarget,
            iaiDmg,
            1 + extraCount,
            isCrit ? '#ffd43b' : '#ff2a85',
            br.vfxTier
          );
          this.screenShake = Math.max(this.screenShake, 6 + br.vfxTier * 3);
          if (br.vfxTier >= 2) this.triggerScreenFlash('#ff2a85', 0.15);
          this.slashLines.push({
            x1: this.playerX + 4,
            y1: this.playerY - 6,
            x2: meleeTarget.x + 35,
            y2: meleeTarget.y - 6,
            color: isCrit ? '#ffd43b' : '#ff2a85',
            width: 4 + br.vfxTier * 2,
            life: 0.24
          });
        } else {
          fireNonPiercingSwordWave(
            Math.max(1, Math.round(iaiDmg * 0.5)),
            1 + extraCount,
            isCrit ? '#ffd43b' : '#ff2a85',
            br.vfxTier
          );
        }
        audio.shoot();
        return;
      }

      if (topVar === 2) {
        // [2: Stable] TWINBLADE LIFESTEAL FURY (Close direct twin-strikes, or 1/2 DMG non-piercing waves vs flying/far)
        const br = this.getBranchStats('top', 2);
        const reach = 78 + br.vfxTier * 6;
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.08) * (1 + br.p2 * 0.07);
        const count = 2 + extraCount;
        const dmg = Math.round(baseAttack * 0.92 * pwrMult);
        const meleeTarget = findMeleeTarget(reach);

        if (meleeTarget) {
          strikeDirectSingle(
            meleeTarget,
            dmg,
            count,
            isCrit ? '#ffd43b' : '#39ff14',
            br.vfxTier
          );
          this.grantHealingOrShield(2 + Math.floor(br.p1 / 5), false);
        } else {
          fireNonPiercingSwordWave(
            Math.max(1, Math.round(dmg * 0.5)),
            count,
            isCrit ? '#ffd43b' : '#39ff14',
            br.vfxTier
          );
        }
        audio.shoot();
        return;
      }

      // [0: Default] Plasma Slash:
      // - Close grounded enemy => 100% Strong Direct Melee (single front target)
      // - Flying drone or not yet in melee range => Non-piercing 1/2 DMG Sword Wave!
      const count = 1 + extraCount;
      const dmg = Math.round(baseAttack * 1.25 * (1 + this.getDefaultLv('top') * 0.06));
      const meleeTarget = findMeleeTarget(75 + defaultTier * 6);
      if (meleeTarget) {
        strikeDirectSingle(
          meleeTarget,
          dmg,
          count,
          isCrit ? '#ffd43b' : '#ff2a85',
          defaultTier
        );
      } else {
        fireNonPiercingSwordWave(
          Math.max(1, Math.round(dmg * 0.5)),
          count,
          isCrit ? '#ffd43b' : '#ff2a85',
          defaultTier
        );
      }
      audio.shoot();
      return;
    }

    // ---------------------------------------------------------
    // 3. TITAN PRIMARIES
    // ---------------------------------------------------------
    const baseAngle = Math.atan2(target.y - (this.playerY - 4), target.x - (this.playerX + 18));

    if (topVar === 1) {
      // [1: Peaky] CHARGE SIEGE CANNON (Escalates into Nova Cluster Meteor Cannon!)
      const br = this.getBranchStats('top', 1);
      const pwrMult =
        (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.095) * (1 + br.p2 * 0.085);
      const count = 1 + extraCount;
      const siegeDmg = Math.round(baseAttack * 6.5 * pwrMult);
      this.screenShake = Math.max(this.screenShake, 7 + br.vfxTier * 3);

      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.1;
        this.projectiles.push({
          x: this.playerX + 20,
          y: this.playerY - 6,
          vx: Math.cos(a) * 490,
          vy: Math.sin(a) * 490,
          radius: 11 + br.vfxTier * 3,
          damage: siegeDmg,
          fromPlayer: true,
          color: br.vfxTier >= 2 ? '#ff3b5c' : '#ff7b00',
          pierceLeft: 0,
          chainCount: this.getStack('chain'),
          isCrit,
          splashRadius: Math.round(115 * (1 + br.p1 * 0.018)),
          vfxTier: br.vfxTier,
          hitIds: new Set<number>()
        });
      }
      audio.emp();
      return;
    }

    if (topVar === 2) {
      // [2: Stable] VULCAN GRENADE GATLING (Escalates into Hellfire Gatling + micro-missiles!)
      const br = this.getBranchStats('top', 2);
      const pwrMult =
        (1 + Math.max(0, br.vLv - 1) * 0.07) * (1 + br.p1 * 0.08) * (1 + br.p2 * 0.07);
      const count = 1 + extraCount + (br.p1 >= 10 ? 1 : 0);
      const vulcanDmg = Math.round(baseAttack * 0.72 * pwrMult);

      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i - (count - 1) / 2) * 0.1 + (Math.random() - 0.5) * 0.06;
        this.projectiles.push({
          x: this.playerX + 20,
          y: this.playerY - 4,
          vx: Math.cos(a) * 550,
          vy: Math.sin(a) * 550,
          radius: 5.5 + br.vfxTier * 1.2,
          damage: vulcanDmg,
          fromPlayer: true,
          color: br.vfxTier >= 2 ? '#ffd43b' : isCrit ? '#ffd43b' : '#39ff14',
          pierceLeft: this.getStack('pierce'),
          chainCount: this.getStack('chain'),
          isCrit,
          splashRadius: 46 + br.vfxTier * 8,
          vfxTier: br.vfxTier,
          hitIds: new Set<number>()
        });
      }
      if (br.p2 > 0 && Math.random() < 0.25 + br.p2 * 0.04) {
        this.spawnHomingMissile(
          this.playerX + 12,
          this.playerY - 18,
          Math.round(vulcanDmg * 1.8),
          '#ff7b00',
          br.vfxTier
        );
      }
      audio.shoot();
      return;
    }

    // [0: Default] Heavy Buster Cannon (scales with Default [初期] top level; tank-tuned base damage!)
    const count = 1 + extraCount;
    const dmg = Math.round(baseAttack * 0.85 * (1 + this.getDefaultLv('top') * 0.06));
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i - (count - 1) / 2) * 0.11;
      this.projectiles.push({
        x: this.playerX + 18,
        y: this.playerY - 4,
        vx: Math.cos(a) * 440,
        vy: Math.sin(a) * 440,
        radius: 7.5 + defaultTier * 1.4,
        damage: dmg,
        fromPlayer: true,
        color: isCrit ? '#ffd43b' : '#39ff14',
        pierceLeft: this.getStack('pierce') + psPierce,
        chainCount: this.getStack('chain'),
        isCrit,
        splashRadius: 62 + defaultTier * 10,
        vfxTier: defaultTier,
        hitIds: new Set<number>()
      });
    }
    audio.shoot();
  }

  private applyDirectWeaponHitEffects(
    target: Enemy,
    dmg: number,
    isCrit: boolean,
    vfxTier: number
  ): void {
    this.damageEnemy(target, dmg, isCrit, isCrit ? '#ffd43b' : '#00f0ff');
    if (vfxTier >= 1) {
      this.spawnMultiShockwaves(target.x, target.y, 45 + vfxTier * 18, '#00f0ff', vfxTier);
      this.spawnBurst(target.x, target.y, '#ff2a85', 4 + vfxTier * 4);
    }
    const chain = this.getStack('chain') + (vfxTier >= 2 ? 1 : 0);
    if (chain > 0) {
      this.triggerChainLightning(target, Math.max(1, Math.round(dmg * 0.2)), chain);
    }
    const atg = this.getStack('atg_missile');
    if (atg > 0 && Math.random() < 0.14) {
      this.spawnHomingMissile(
        this.playerX + 10,
        this.playerY - 18,
        Math.round(this.calcAttackDamage() * (1.15 + atg * 0.35)),
        '#39ff14',
        vfxTier
      );
    }
  }

  private updateBladeStorm(dt: number): void {
    const supVar = this.skill2VariantActive;
    const br =
      supVar === 1
        ? this.getBranchStats('sup', 1)
        : supVar === 2
          ? this.getBranchStats('sup', 2)
          : { vLv: 1, p1: 0, p2: 0, total: 0, vfxTier: this.getDefaultCreditVfxTier(1) };

    const radius = supVar === 2 ? 105 + br.vfxTier * 15 : supVar === 1 ? 82 + br.vfxTier * 12 : 68;
    this.bladeStormTickTimer -= dt;
    if (this.bladeStormTickTimer <= 0) {
      this.bladeStormTickTimer = supVar === 1 ? 0.17 : 0.24;
      const baseScale =
        supVar === 1
          ? 0.95 * (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.1)
          : supVar === 2
            ? 0.78 * (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.08)
            : 0.72 * (1 + this.getDefaultLv('sup') * 0.05);
      const dmg = Math.round(this.calcAttackDamage() * baseScale * this.calcSkillPowerMultiplier());
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) < radius + e.width * 0.5) {
          this.damageEnemy(e, dmg, true, supVar === 1 ? '#c77dff' : '#ff2a85');
          if (supVar === 2) {
            this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * 0.015)), false);
            e.slowTimer = Math.max(e.slowTimer, 1.5);
          }
        }
      }

      // Vamp-Aura p2 slices nearby enemy bullets!
      if (supVar === 2 && br.p2 > 0) {
        this.projectiles = this.projectiles.filter((p) => {
          if (p.fromPlayer) return true;
          if (Math.hypot(p.x - this.playerX, p.y - this.playerY) < radius + 24) {
            this.spawnBurst(p.x, p.y, '#00f0ff', 3);
            return false;
          }
          return true;
        });
      }
    }

    // Shadow-X p2 fires periodic piercing cross sword waves across the screen!
    if (supVar === 1 && br.p2 > 0 && this.enemies.length > 0) {
      this.skill2TickTimer -= dt;
      if (this.skill2TickTimer <= 0) {
        this.skill2TickTimer = 0.75;
        const wDmg = Math.round(
          this.calcAttackDamage() *
            0.625 *
            this.calcSkillPowerMultiplier() *
            (1 + Math.max(0, br.vLv - 1) * 0.075) *
            (1 + br.p2 * 0.1)
        );
        this.projectiles.push({
          x: this.playerX + 26,
          y: this.playerY - 8,
          vx: 580,
          vy: 0,
          radius: 18 + br.vfxTier * 3,
          damage: wDmg,
          fromPlayer: true,
          color: '#ffd43b',
          pierceLeft: 6,
          chainCount: 0,
          isSlash: true,
          vfxTier: br.vfxTier,
          life: 0.9,
          hitIds: new Set<number>()
        });
      }
    }
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      if (this.mode !== 'playing') break;
      const gw = this.gravityWells[i];
      if (!gw) continue;
      gw.life -= dt;
      const pullRadius = 240 + gw.vfxTier * 35;

      for (const e of this.enemies) {
        const dx = gw.x - e.x;
        const dy = gw.y - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 12 && dist < pullRadius && !e.isBoss) {
          e.x += (dx / dist) * (115 + gw.vfxTier * 20) * dt;
          e.y += (dy / dist) * 65 * dt;
        }
      }

      gw.tickTimer -= dt;
      if (gw.tickTimer <= 0) {
        gw.tickTimer = 0.35;
        for (const e of [...this.enemies]) {
          if (this.mode !== 'playing') break;
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 155 + gw.vfxTier * 25) {
            if (gw.vfxTier >= 1) {
              this.arcs.push({
                x1: gw.x,
                y1: gw.y,
                x2: e.x,
                y2: e.y,
                color: '#00f0ff',
                life: 0.14
              });
            }
            this.damageEnemy(e, gw.damage, false, '#00f0ff');
          }
        }
      }

      if (gw.life <= 0) {
        const idx = this.gravityWells.indexOf(gw);
        if (idx !== -1) this.gravityWells.splice(idx, 1);
        const superMult = gw.vfxTier >= 2 ? 5.5 : 3.0;
        if (gw.vfxTier >= 2) this.triggerScreenFlash('#00f0ff', 0.22);
        this.spawnMultiShockwaves(gw.x, gw.y, 180 + gw.vfxTier * 45, '#00f0ff', 1 + gw.vfxTier);
        for (const e of [...this.enemies]) {
          if (this.mode !== 'playing') break;
          if (Math.hypot(e.x - gw.x, e.y - gw.y) < 190 + gw.vfxTier * 45) {
            this.damageEnemy(e, Math.round(gw.damage * superMult), true, '#00f0ff');
          }
        }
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

  private spawnHomingMissile(
    x: number,
    y: number,
    damage: number,
    color: string,
    vfxTier = 1
  ): void {
    const angle = -0.45 + (Math.random() - 0.5) * 0.6;
    this.projectiles.push({
      x,
      y,
      vx: Math.cos(angle) * 440,
      vy: Math.sin(angle) * 440,
      radius: 5.5 + vfxTier,
      damage,
      fromPlayer: true,
      color,
      pierceLeft: 0,
      chainCount: 0,
      homing: true,
      splashRadius: 42,
      vfxTier,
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
      if (this.mode !== 'playing') break;
      const p = this.projectiles[i];
      if (!p) continue;

      if (p.life !== undefined) {
        p.life -= dt;
        if (p.life <= 0) {
          const idx = this.projectiles.indexOf(p);
          if (idx !== -1) this.projectiles.splice(idx, 1);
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
          const nextAngle = cur + Math.max(-9.5 * dt, Math.min(9.5 * dt, diff));
          p.vx = Math.cos(nextAngle) * spd;
          p.vy = Math.sin(nextAngle) * spd;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Flashy projectile trail particles for upgraded VFX tiers!
      if (p.fromPlayer && (p.vfxTier ?? 0) >= 1 && Math.random() < 0.45 + (p.vfxTier ?? 0) * 0.18) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 4,
          y: p.y + (Math.random() - 0.5) * 4,
          vx: -p.vx * 0.08,
          vy: -p.vy * 0.08,
          size: 2 + Math.min(3, p.vfxTier ?? 1),
          color: p.color,
          life: 0.16,
          maxLife: 0.16
        });
      }

      if (p.x < -60 || p.x > this.width + 80 || p.y < -80 || p.y > this.height + 60) {
        const idx = this.projectiles.indexOf(p);
        if (idx !== -1) this.projectiles.splice(idx, 1);
        continue;
      }

      if (p.fromPlayer) {
        let remove = false;
        for (const e of [...this.enemies]) {
          if (this.mode !== 'playing') break;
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
          const idx = this.projectiles.indexOf(p);
          if (idx !== -1) this.projectiles.splice(idx, 1);
        }
      } else {
        const dist = Math.hypot(p.x - this.playerX, p.y - this.playerY);
        if (dist < 17 + p.radius) {
          const idx = this.projectiles.indexOf(p);
          if (idx !== -1) this.projectiles.splice(idx, 1);
          this.spawnBurst(p.x, p.y, p.color, 5);
          this.damagePlayer(p.damage);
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
      target.attackState === 'idle' &&
      this.getNodeLv('atk_4') <= 0
    ) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
    }

    const tier = p.vfxTier ?? 0;
    this.damageEnemy(target, dmg, Boolean(p.isCrit));

    if (p.isCrit) {
      const vamp = this.getStack('vampiric');
      if (vamp > 0) {
        this.grantHealingOrShield(vamp * 2, false);
      }
    }

    if (p.splashRadius) {
      const splashDmg = Math.max(4, Math.round(dmg * 0.65));
      this.spawnMultiShockwaves(target.x, target.y, p.splashRadius, p.color, 1 + Math.min(2, tier));
      if (p.splashRadius >= 100 && !target.isBoss) {
        target.x = Math.min(this.width - 45, target.x + 24);
      }
      for (const other of [...this.enemies]) {
        if (other.id === target.id) continue;
        if (Math.hypot(other.x - p.x, other.y - p.y) <= p.splashRadius) {
          this.damageEnemy(other, splashDmg, false, p.color);
        }
      }

      // Titan Siege Cannon p2 cluster sub-explosions!
      if (
        this.activeChar === 'architect' &&
        this.getVariant('top') === 1 &&
        p.splashRadius >= 100
      ) {
        const br = this.getBranchStats('top', 1);
        if (br.p2 > 0) {
          const clusterDmg = Math.round(dmg * (0.28 + br.p2 * 0.03));
          for (let c = 0; c < 3; c++) {
            const cx = target.x + (c - 1) * 48;
            const cy = target.y + (Math.random() - 0.5) * 26;
            this.shockwaves.push({
              x: cx,
              y: cy,
              radius: 6,
              maxRadius: 55,
              color: '#ffd43b',
              life: 0.22
            });
            this.spawnBurst(cx, cy, '#ffd43b', 6);
          }
          for (const other of [...this.enemies]) {
            if (Math.hypot(other.x - target.x, other.y - target.y) <= 130) {
              this.damageEnemy(other, clusterDmg, false, '#ffd43b');
            }
          }
        }
      }
    }

    const behemoth = this.getStack('behemoth');
    if (behemoth > 0) {
      const blastDmg = Math.max(2, Math.round(dmg * (0.18 + behemoth * 0.08)));
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: 68 + behemoth * 10,
        color: '#ff6b1a',
        lineWidth: 3.5,
        fillGlow: true,
        life: 0.2
      });
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 4,
        maxRadius: 42 + behemoth * 6,
        color: '#ffe047',
        lineWidth: 2,
        life: 0.15
      });
      this.spawnBurst(target.x, target.y, '#ff7b00', 7 + behemoth * 2);
      for (const other of [...this.enemies]) {
        if (Math.hypot(other.x - target.x, other.y - target.y) <= 70 + behemoth * 10) {
          this.damageEnemy(other, blastDmg, false, '#ff7b00');
        }
      }
    }

    if (p.chainCount > 0) {
      this.triggerChainLightning(target, Math.max(1, Math.round(dmg * 0.22)), p.chainCount);
    } else {
      const accChainPct = this.getGearBonuses().accessoryTraits.acc_chain ?? 0;
      if (accChainPct > 0 && Math.random() < accChainPct / 100) {
        this.triggerChainLightning(target, Math.max(1, Math.round(dmg * 0.22)), 1);
      }
    }

    const atg = this.getStack('atg_missile');
    if (atg > 0 && !p.homing && Math.random() < 0.14) {
      const mDmg = Math.round(this.calcAttackDamage() * (1.15 + atg * 0.35));
      this.spawnHomingMissile(this.playerX + 10, this.playerY - 18, mDmg, '#39ff14', tier);
    }

    // PS2 (T5) Overload Flurry: chance for 180% plasma burst followup!
    const a5 = this.getNodeLv('atk_5');
    if (a5 > 0 && !p.homing && Math.random() < (8 + a5 * 0.4) / 100) {
      const flurryDmg = Math.round(this.calcAttackDamage() * 1.8);
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 6,
        maxRadius: 72,
        color: '#ff4d1a',
        lineWidth: 3,
        fillGlow: true,
        life: 0.2
      });
      this.spawnBurst(target.x, target.y, '#ff4d1a', 8);
      this.damageEnemy(target, flurryDmg, true, '#ff4d1a', true);
    }

    // RARE ICE (氷結弾): Slow + Cryo bonus damage (balanced 6% + 3.5%/Lv)
    const frostLv = this.getRunTreeLv('rt_tac_frost');
    if (frostLv > 0 && !p.homing) {
      target.slowTimer = Math.max(target.slowTimer, 2.0);
      const frostDmg = Math.max(1, Math.round(dmg * (0.06 + (frostLv - 1) * 0.035)));
      this.spawnBurst(target.x, target.y, '#7ef9ff', 3);
      this.damageEnemy(target, frostDmg, false, '#7ef9ff', true, ['ice']);
    }

    // === ATK FUSION (雷 × 炎 → プラズマ太陽嵐): Unified single VFX & effect! ===
    const atkFusion = this.getRunTreeLv('rt_atk_fusion');
    const plasmaStorm = this.getStack('epic_plasma_storm');
    const solarNova = this.getStack('epic_solar_nova');

    if (atkFusion > 0) {
      if (!p.homing && Math.random() < 0.12) {
        const baseAtk = this.calcAttackDamage();
        const boltLv = this.getRunTreeLv('rt_atk_bolt');
        const zeusLv = this.getRunTreeLv('rt_atk_zeus');
        const flameLv = this.getRunTreeLv('rt_atk_flame');
        const novaLv = this.getRunTreeLv('rt_atk_nova');

        // LEGENDARY core scales direct strike; Fire Lv scales radius & Burn DoT; Thunder Lv scales chain count & chain dmg!
        const directDmg = Math.round(baseAtk * (2.0 + atkFusion * 0.9));
        const radius = 130 + Math.min(130, flameLv * 6 + novaLv * 8);
        const burnDps = Math.round(baseAtk * (0.35 + flameLv * 0.14 + novaLv * 0.28));
        const chainDmg = Math.round(
          baseAtk * (0.85 + boltLv * 0.12 + zeusLv * 0.25) * (1 + atkFusion * 0.2)
        );
        const chainCount = 2 + Math.min(8, Math.floor((boltLv + zeusLv) / 3));

        // ONE unified Crimson-Gold Plasma Solar Storm VFX (replaces separate Thunder + Nova!)
        this.screenShake = Math.max(this.screenShake, 9);
        this.triggerScreenFlash('#ff7b29', 0.13);
        this.beamEffects.push({
          x1: target.x,
          y1: 0,
          x2: target.x,
          y2: target.y + 18,
          width: 18,
          color: '#ff5e2b',
          vfxTier: 3,
          life: 0.26
        });
        this.shockwaves.push({
          x: target.x,
          y: target.y,
          radius: 12,
          maxRadius: radius,
          color: '#ffe047',
          lineWidth: 5,
          fillGlow: true,
          life: 0.28
        });
        this.spawnBurst(target.x, target.y, '#ff6b1a', 14);
        for (const other of [...this.enemies]) {
          if (Math.hypot(other.x - target.x, other.y - target.y) <= radius) {
            other.burnTimer = Math.max(other.burnTimer ?? 0, 4.0);
            other.burnDps = Math.max(other.burnDps ?? 0, burnDps);
            this.damageEnemy(other, directDmg, true, '#ff9f1c', false, ['lightning', 'fire']);
          }
        }
        this.triggerChainLightning(target, chainDmg, chainCount);
      }
    } else {
      // Separate Thunder EPIC & Fire EPIC when not yet fused
      if (plasmaStorm > 0 && !p.homing && Math.random() < 0.1) {
        const boltDmg = Math.round(this.calcAttackDamage() * (1.85 + (plasmaStorm - 1) * 0.8));
        this.screenShake = Math.max(this.screenShake, 9);
        this.triggerScreenFlash('#00f0ff', 0.12);
        this.beamEffects.push({
          x1: target.x,
          y1: 0,
          x2: target.x,
          y2: target.y + 18,
          width: 14 + plasmaStorm * 4,
          color: '#00f0ff',
          vfxTier: 2 + Math.min(1, plasmaStorm - 1),
          life: 0.24
        });
        this.arcs.push({
          x1: target.x - 16,
          y1: 0,
          x2: target.x,
          y2: target.y,
          color: '#ffffff',
          width: 4.5,
          life: 0.24
        });
        this.shockwaves.push({
          x: target.x,
          y: target.y,
          radius: 10,
          maxRadius: 115 + plasmaStorm * 18,
          color: '#00f0ff',
          lineWidth: 4,
          fillGlow: true,
          life: 0.26
        });
        this.spawnBurst(target.x, target.y, '#00f0ff', 14);
        this.damageEnemy(target, boltDmg, true, '#00f0ff', false, ['lightning']);
        this.triggerChainLightning(target, Math.round(boltDmg * 0.5), 2 + plasmaStorm);
      }

      if (solarNova > 0 && !p.homing && Math.random() < 0.1) {
        this.triggerSolarNova(target.x, target.y, solarNova);
      }
    }

    const voidCollapse = this.getStack('epic_void_collapse');
    if (voidCollapse > 0 && !p.homing && this.gravityWells.length < 3 && Math.random() < 0.09) {
      const wellDmg = Math.round(this.calcAttackDamage() * (0.75 + (voidCollapse - 1) * 0.35));
      this.gravityWells.push({
        x: target.x,
        y: target.y,
        life: 1.8,
        tickTimer: 0.15,
        damage: wellDmg,
        vfxTier: 2 + Math.min(1, voidCollapse - 1)
      });
      this.shockwaves.push({
        x: target.x,
        y: target.y,
        radius: 10,
        maxRadius: 90,
        color: '#d46bff',
        lineWidth: 3.5,
        fillGlow: true,
        life: 0.24
      });
      this.spawnBurst(target.x, target.y, '#d46bff', 12);
    }
  }

  private triggerSolarNova(x: number, y: number, stacks: number): void {
    const novaDmg = Math.round(this.calcAttackDamage() * (1.65 + (stacks - 1) * 0.7));
    const radius = 135 + stacks * 22;
    this.screenShake = Math.max(this.screenShake, 8);
    this.triggerScreenFlash('#ff6b1a', 0.12);
    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: radius,
      color: '#ff3b1a',
      lineWidth: 5,
      fillGlow: true,
      life: 0.3
    });
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius: radius * 0.72,
      color: '#ffe047',
      lineWidth: 3.5,
      fillGlow: true,
      life: 0.22
    });
    this.spawnBurst(x, y, '#ff5e1a', 14);
    this.spawnBurst(x, y, '#ffe047', 10);
    for (const near of [...this.enemies]) {
      if (this.mode !== 'playing') break;
      if (Math.hypot(near.x - x, near.y - y) <= radius) {
        near.burnTimer = Math.max(near.burnTimer ?? 0, 4.0);
        near.burnDps = Math.max(near.burnDps ?? 0, Math.round(this.calcAttackDamage() * (0.65 + stacks * 0.3)));
        this.damageEnemy(near, novaDmg, true, '#ff6b1a', true);
      }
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
        width: 3.2,
        life: 0.2
      });
      this.shockwaves.push({
        x: next.x,
        y: next.y,
        radius: 5,
        maxRadius: 38,
        color: '#00f0ff',
        lineWidth: 2.2,
        fillGlow: true,
        life: 0.14
      });
      this.spawnBurst(next.x, next.y, '#7ef9ff', 6);
      this.damageEnemy(next, damage, false, '#00f0ff', false, ['lightning']);
      current = next;
    }
  }

  private applyBreakDamage(enemy: Enemy, amount: number): void {
    if (!enemy.maxBreak || enemy.maxBreak <= 0) return;
    if (enemy.breakTimer && enemy.breakTimer > 0) return;
    if (amount <= 0) return;
    enemy.breakGauge = Math.max(0, (enemy.breakGauge ?? enemy.maxBreak) - amount);
    if (enemy.breakGauge <= 0) {
      enemy.breakTimer = 3.5;
      if (enemy.attackState === 'telegraph') {
        enemy.attackState = 'recover';
        enemy.stateTimer = 0.8;
      }
      this.screenShake = Math.max(this.screenShake, 12);
      this.triggerScreenFlash('#ffe047', 0.18);
      this.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 12,
        maxRadius: enemy.isBoss ? 180 : 120,
        color: '#ffe047',
        lineWidth: 5,
        fillGlow: true,
        life: 0.34
      });
      this.spawnBurst(enemy.x, enemy.y, '#ffe047', 16);
      audio.levelUp();
      this.addFloatingText(
        enemy.x,
        enemy.y - enemy.height * 0.72,
        '★ BREAK! 1.8x DMG ★',
        '#ffe047',
        1.35
      );
    }
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    isCrit: boolean,
    customColor?: string,
    isSecondaryBlast = false,
    attackElements?: ElementType[]
  ): void {
    if (this.mode !== 'playing') return;
    const idx = this.enemies.indexOf(enemy);
    if (idx === -1) return;

    let damage = rawDamage;
    let elemKind: 'weak' | 'resist' | 'neutral' = 'neutral';
    if (attackElements && attackElements.length > 0 && enemy.element && enemy.element !== 'none') {
      const res = calcElementMultiplier(attackElements, enemy.element);
      damage = Math.max(1, Math.round(damage * res.mult));
      elemKind = res.kind;
    }
    // Break Gauge interaction: Armored poise (0.78x) before break, 1.8x burst damage during BREAK!
    if (enemy.maxBreak && enemy.maxBreak > 0) {
      if (enemy.breakTimer && enemy.breakTimer > 0) {
        damage = Math.round(damage * 1.8);
      } else {
        damage = Math.round(damage * 0.78);
        if (!isSecondaryBlast) {
          // Chip break gauge on direct hits (skills & crits chip noticeably faster!)
          const breakChip = Math.max(1, Math.round(rawDamage * (isCrit ? 0.24 : 0.14)));
          this.applyBreakDamage(enemy, breakChip);
        }
      }
    }
    if (enemy.burnTimer && enemy.burnTimer > 0) {
      damage = Math.round(damage * 1.15);
    }
    if (isCrit && enemy.freezeTimer && enemy.freezeTimer > 0) {
      damage = Math.round(damage * 1.25);
    }
    if (enemy.isBoss || enemy.isElite) {
      const accSlayer = (this.getGearBonuses().accessoryTraits.acc_boss_slayer ?? 0) / 100;
      const psSlayer = this.getNodeLv('atk_4') * 0.024;
      damage = Math.round(
        damage * (1 + this.getStack('boss_shatter_spine') * 0.45 + accSlayer + psSlayer)
      );
    }

    // Tutorial anti-brute-force stoppers: ensures players genuinely experience Skill 2 & Skill 3!
    if (this.tutActive && this.tutPhase === 3 && !this.tutUsedSkill) {
      damage = Math.max(1, Math.round(damage * 0.2));
      enemy.hp = Math.max(Math.ceil(enemy.maxHp * 0.3), enemy.hp - damage);
    } else if (this.tutActive && this.tutPhase === 4 && !this.tutUsedSkill) {
      enemy.hp = Math.max(1, enemy.hp - damage);
    } else {
      enemy.hp -= damage;
    }
    enemy.hitFlash = 0.08;
    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 16,
      enemy.y - enemy.height * 0.45,
      elemKind === 'weak' ? `${formatNum(damage)}!` : formatNum(damage),
      elemKind === 'weak' ? '#ffe047' : (customColor ?? (isCrit ? '#ffd43b' : '#ffffff')),
      elemKind === 'weak' ? 1.28 : isCrit ? 1.2 : 0.95
    );
    this.spawnBurst(enemy.x, enemy.y, customColor ?? '#00f0ff', 4);

    if (enemy.hp <= 0) {
      this.enemies.splice(idx, 1);
      this.runKills += 1;
      this.runBits += enemy.bitValue;
      const expMult = 1 + this.getRunTreeLv('rt_tac_eco') * 0.025 * this.getRunTreeApt('tac');
      const gainedExp = Math.round(enemy.expValue * expMult);
      this.exp += gainedExp;
      // Independent EXP gauge for earning Random Protocol Skill rolls (traditional roguelite pacing!)
      this.randomExp += gainedExp;
      while (this.randomExp >= this.randomExpToNext) {
        this.randomExp -= this.randomExpToNext;
        this.randomSkillRollCount += 1;
        this.randomExpToNext = Math.floor(
          650 * Math.pow(1.55, this.randomSkillRollCount) + this.randomSkillRollCount * 380
        );
        this.pendingLevelUps += 1;
        audio.levelUp();
        this.addFloatingText(
          this.playerX,
          this.playerY - 46,
          '★ RANDOM SKILL READY!',
          '#ffe047',
          1.2
        );
      }
      audio.enemyDown();
      this.spawnBurst(enemy.x, enemy.y, enemy.isBoss ? '#ffd43b' : '#ff2a85', enemy.isBoss ? 28 : 12);

      const topaz = this.getStack('topaz_barrier');
      const barrierLv = this.getRunTreeLv('rt_def_barrier');
      const killShield =
        topaz * 6 +
        Math.round(calcRunTreeMilestoneStat(barrierLv, 4, this.getRunTreeApt('def')));
      if (killShield > 0) {
        this.grantHealingOrShield(killShield, true);
      }

      const vamp = this.getStack('vampiric');
      if (vamp > 0) {
        this.grantHealingOrShield(vamp * 3, false);
      }

      const gear = this.getGearBonuses();
      if (gear.accessoryTraits.acc_vamp) {
        this.grantHealingOrShield(
          Math.max(1, Math.round(this.maxHp * (gear.accessoryTraits.acc_vamp / 100))),
          false
        );
      }
      if (gear.cursedEffects.has('blood_pact')) {
        this.grantHealingOrShield(Math.max(2, Math.round(this.maxHp * 0.03)), false, true);
      }

      // Normal enemy kill lucky chest drop (only in 3,000m+ deep sectors once Gear System is unlocked!)
      if (this.save.unlockedFeatures.gearSystem && this.depth >= 3000 && Math.random() < 0.005) {
        const chestRarity = rollDroppedChestRarity('normal_kill', this.save.activeEventMode);
        this.awardChestDrop(chestRarity, 1, 'LUCKY CHEST');
      }

      const wisp = this.getStack('wisp_blast');
      if (wisp > 0 && !isSecondaryBlast) {
        const wispDmg = Math.round(this.calcAttackDamage() * (1.5 + wisp * 0.85));
        this.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 10,
          maxRadius: 115 + wisp * 16,
          color: '#ff6b1a',
          lineWidth: 4,
          fillGlow: true,
          life: 0.28
        });
        this.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 6,
          maxRadius: 72 + wisp * 10,
          color: '#ffe047',
          lineWidth: 2.5,
          life: 0.2
        });
        this.spawnBurst(enemy.x, enemy.y, '#ff7b00', 12);
        for (const near of [...this.enemies]) {
          if (Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 120 + wisp * 16) {
            this.damageEnemy(near, wispDmg, false, '#ff7b00', true);
          }
        }
      }

      // EPIC Solar Nova 50% detonation on kill!
      const solarNovaKill = this.getStack('epic_solar_nova');
      if (solarNovaKill > 0 && !isSecondaryBlast && Math.random() < 0.5) {
        this.triggerSolarNova(enemy.x, enemy.y, solarNovaKill);
      }

      // EPIC Cryo Shatter chain explosion when killing a frozen enemy!
      const cryoKill = this.getStack('epic_cryo_singularity');
      if (cryoKill > 0 && enemy.freezeTimer && enemy.freezeTimer > 0 && !isSecondaryBlast) {
        const shatterDmg = Math.round(this.calcAttackDamage() * (1.5 + (cryoKill - 1) * 0.65));
        this.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 10,
          maxRadius: 130 + cryoKill * 20,
          color: '#8cf4ff',
          lineWidth: 4,
          fillGlow: true,
          life: 0.28
        });
        this.spawnBurst(enemy.x, enemy.y, '#8cf4ff', 14);
        this.addFloatingText(enemy.x, enemy.y - 30, 'ICE SHATTER!', '#8cf4ff', 1.15);
        for (const near of [...this.enemies]) {
          if (Math.hypot(near.x - enemy.x, near.y - enemy.y) <= 135 + cryoKill * 20) {
            near.freezeTimer = Math.max(near.freezeTimer ?? 0, 2.5);
            this.damageEnemy(near, shatterDmg, true, '#5ce1ff', true);
          }
        }
      }

      if (enemy.isElite) {
        const heal = Math.max(8, Math.round(this.maxHp * 0.08));
        this.grantHealingOrShield(heal, false);
        const greedMult = this.getGearBonuses().cursedEffects.has('abyss_greed') ? 2.0 : 1.0;
        const accLuckMult = 1 + (this.getGearBonuses().accessoryTraits.acc_core_luck ?? 0) / 100;
        const coreChance =
          0.08 * (1 + this.getStack('boss_abyss_miner') * 1.5) * greedMult * accLuckMult;
        if (Math.random() < coreChance) {
          this.awardAbyssCores(2);
          this.addFloatingText(enemy.x, enemy.y - 34, '★ +2 SPECIAL!!', '#ffd43b', 1.3);
        } else {
          this.addFloatingText(enemy.x, enemy.y - 26, `ELITE! +${heal}HP`, '#ffd43b', 1.15);
        }
      }

      // EXP now accumulates as spendable In-Run Tree points (no forced auto-levelup)!
      this.expToNext = this.calcNextCheapestRunTreeCost();

      if (enemy.isBoss) {
        this.runBossKills += 1;
        this.screenShake = enemy.isMajorBoss ? 18 : 12;
        this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
        this.mortarBombs = [];

        if (enemy.isMajorBoss) {
          // 10,000m MAJOR BOSS: full Boss Relic reward + generous special cores + Elite & Standard Chests!
          const majorIdx = Math.max(1, Math.floor(this.bossCount / 10));
          const coreDrop = 6 + majorIdx * 4;
          this.awardAbyssCores(coreDrop);
          if (!this.save.unlockedFeatures.gearSystem) {
            this.save.unlockedFeatures.gearSystem = true;
            persistSaveData(this.save);
          }
          const majorChest1 = rollDroppedChestRarity('major_boss', this.save.activeEventMode);
          const majorChest2 = rollDroppedChestRarity('mid_boss', this.save.activeEventMode);
          this.awardChestDrop(majorChest1, 1, 'MAJOR BOSS CHEST');
          this.awardChestDrop(majorChest2, 2, 'MAJOR BOSS BONUS');

          this.addFloatingText(
            enemy.x,
            enemy.y - 26,
            `★ MAJOR BOSS DOWN! +${coreDrop}★ / RELIC READY!`,
            '#ffd43b',
            1.4
          );
          // Non-blocking: grant Boss Relic roll right + start 3s countdown to Route Selection!
          this.pendingBossRewards += 1;
          this.routeTransitionTimer = 3.0;
        } else {
          // 1,000m / 2,000m / 3,000m+ MID-BOSS progression & cutscenes!
          const coreDrop = 1 + Math.floor(this.bossCount / 5);
          this.awardAbyssCores(coreDrop);

          let triggeredCutscene: CutsceneData | null = null;

          if (this.bossCount === 1 && !this.save.unlockedFeatures.seen1000mCutscene) {
            // 1,000m First Boss Clear Cutscene: tease deeper bosses & 2,000m encrypted signal!
            this.save.unlockedFeatures.seen1000mCutscene = true;
            persistSaveData(this.save);
            triggeredCutscene = {
              id: 'cutscene_1000m',
              badge: 'SYSTEM TRANSMISSION // DEPTH 1,000m',
              title: '第1ガーディアン撃破 ―― 深淵は終わらない',
              bodyLines: [
                '表層防衛ユニットの撃破を確認。見事な戦闘記録だ。',
                '……だが、スキャンはさらに深層に無数の守護機体が待ち構えていることを示している。',
                '深度 2,000m 地点に強力な『未知の暗号化信号』を検知。装備を鍛え、さらに奥を目指せ！'
              ],
              highlight: 'NEXT OBJECTIVE // 深度 2,000m のボスを撃破せよ',
              accent: '#00f0ff',
              buttonLabel: '▶ 深層へ進軍を続ける'
            };
          } else if (this.bossCount >= 2 && !this.save.unlockedFeatures.gearSystem) {
            // 2,000m First Clear: Drop Unique Artifact "CIPHER BREAKER" unlocking Gear & Chest System!
            this.save.unlockedFeatures.gearSystem = true;
            this.save.chests.common += 2;
            this.save.chests.uncommon += 1;
            persistSaveData(this.save);
            triggeredCutscene = {
              id: 'cutscene_2000m_artifact',
              badge: '★ UNIQUE ARTIFACT ACQUIRED // DEPTH 2,000m ★',
              title: '固有アーティファクト『暗号解読キー』獲得！',
              bodyLines: [
                '2,000m ガーディアンの残骸から、古代の解読装置『CIPHER BREAKER』を回収した！',
                'これは深淵に眠る“暗号化されたボックス（宝箱）”を解読し、内部のサイバー装備を抽出できるアーティファクトだ。',
                '以降、3,000m以降のボス撃破や深層探索から確率で暗号化ボックスがドロップするようになる！'
              ],
              highlight: '★ 装備システム解放！ 初回解析ボーナス: ブロンズ宝箱×2 / シルバー宝箱×1 獲得',
              accent: '#ffe047',
              buttonLabel: '▶ 解読キーを起動して続行'
            };
          } else if (this.save.unlockedFeatures.gearSystem && this.bossCount >= 3) {
            // 3,000m+ Mid-Bosses drop encrypted chests probabilistically (55%)!
            if (Math.random() < 0.55) {
              const midChest = rollDroppedChestRarity('mid_boss', this.save.activeEventMode);
              this.awardChestDrop(midChest, 1, 'MID-BOSS BOX');
            }
          }

          this.addFloatingText(
            enemy.x,
            enemy.y - 24,
            `MID-BOSS DOWN! +${coreDrop}★ / SKILL READY!`,
            '#00f0ff',
            1.25
          );

          // Non-blocking: grant Random Skill roll right + start 3s countdown to Route Selection!
          this.pendingLevelUps += 1;
          this.routeTransitionTimer = 3.0;

          if (triggeredCutscene) {
            this.activeCutscene = triggeredCutscene;
            this.postCutsceneMode = 'playing';
            this.mode = 'cutscene';
          }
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

  private damagePlayer(rawDamage: number, attacker?: Enemy, isHeavy = false): void {
    if (this.mode !== 'playing') return;
    if (this.evadeTimer > 0 || this.hitInvuln > 0) return;

    if (this.parryTimer > 0) {
      this.executeParryCounter();
      return;
    }

    const fromEliteOrBoss = Boolean(attacker && (attacker.isBoss || attacker.isElite));
    const gear = this.getGearBonuses();
    let cursedTakenMult = 1.0;
    const voidCrown = gear.cursedEffects.get('void_crown');
    const greed = gear.cursedEffects.get('abyss_greed');
    if (voidCrown) cursedTakenMult *= 1 + voidCrown.demeritSubPct / 100;
    if (greed) cursedTakenMult *= 1 + greed.demeritMainPct / 100;
    const staggerMult = this.staggerTimer > 0 ? 1.5 : 1.0;
    let finalDmg = Math.max(
      1,
      Math.round(
        rawDamage * cursedTakenMult * staggerMult * (1 - this.calcDamageReduction(fromEliteOrBoss))
      )
    );

    // Random Accessory trait: thorns electric counter on hit!
    const accThornsPct = gear.accessoryTraits.acc_thorns ?? 0;
    if (accThornsPct > 0) {
      const targetEnemy = attacker ?? this.enemies[0];
      if (targetEnemy) {
        const thornsDmg = Math.max(4, Math.round(this.calcAttackDamage() * (accThornsPct / 100)));
        this.arcs.push({
          x1: this.playerX,
          y1: this.playerY - 8,
          x2: targetEnemy.x,
          y2: targetEnemy.y,
          color: '#00f0ff',
          life: 0.18
        });
        this.damageEnemy(targetEnemy, thornsDmg, false, '#00f0ff');
      }
    }

    // PS2 (T5) Counter Reactor: auto shockwave retaliation on hit!
    const def5Lv = this.getNodeLv('def_5');
    if (def5Lv > 0 && this.enemies.length > 0) {
      const counterDmg = Math.round(this.calcAttackDamage() * (1.2 + def5Lv * 0.1));
      this.shockwaves.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        maxRadius: 210,
        color: '#ff4d1a',
        lineWidth: 4,
        fillGlow: true,
        life: 0.28
      });
      for (const e of [...this.enemies]) {
        if (this.mode !== 'playing') break;
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 220) {
          this.damageEnemy(e, counterDmg, true, '#ff4d1a', true);
        }
      }
    }

    // TITAN JUST GUARD: Blocking within 0.45s negates ALL damage + Shockwave Big Break!
    // Paid Variant ① (REVENGE) adds Skill 1 Overcharge CD-1.8s; Paid Variant ② (IMMORTAL) adds Kinetic Absorb Shield!
    if (this.activeChar === 'architect' && this.guardTimer > 0 && this.guardJustWindow > 0) {
      this.guardJustWindow = 0;
      this.poise = Math.min(this.maxPoise, this.poise + 45);
      this.staggerTimer = 0;
      this.hitInvuln = 0.36;
      this.slowMoTimer = 0.1;
      this.screenShake = Math.max(this.screenShake, 12);
      this.triggerScreenFlash('#ffd43b', 0.16);
      audio.parrySuccess();
      let label = '★ JUST GUARD! BREAK++';
      if (this.guardVariantActive === 2) {
        this.grantHealingOrShield(Math.round(this.maxHp * 0.14), true);
        label = '★ ABSORB GUARD! +SHD';
      } else if (this.guardVariantActive === 1) {
        this.skill1Cd = Math.max(0, this.skill1Cd - 1.8);
        label = '★ OVERCHARGE GUARD!';
      }
      this.shockwaves.push({
        x: this.playerX + 16,
        y: this.playerY,
        radius: 14,
        maxRadius: 230,
        color: '#ffd43b',
        lineWidth: 5,
        fillGlow: true,
        life: 0.3
      });
      const justDmg = Math.round(this.calcAttackDamage() * 4.2 * this.calcSkillPowerMultiplier());
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 260) {
          this.damageEnemy(e, justDmg, true, '#ffd43b');
          if (e.maxBreak && e.maxBreak > 0) {
            this.applyBreakDamage(e, Math.round(e.maxBreak * (e.isBoss ? 0.28 : 0.55)));
          }
        }
      }
      this.addFloatingText(this.playerX + 14, this.playerY - 42, label, '#ffd43b', 1.3);
      this.emitHud();
      return;
    }

    if (this.activeChar === 'architect' && this.guardTimer > 0) {
      const exGuard = this.getStack('ex_titan_guard');

      if (this.guardVariantActive === 1) {
        const br = this.getBranchStats('bot', 1);
        const pwrMult =
          (1 + Math.max(0, br.vLv - 1) * 0.075) * (1 + br.p1 * 0.11) * (1 + br.p2 * 0.09);
        if (br.p2 > 0) {
          this.grantHealingOrShield(Math.round(this.maxHp * 0.06), true);
        }
        const revDmg = Math.round(
          (this.calcAttackDamage() * 4.2 + rawDamage * 2.5) * pwrMult * (exGuard > 0 ? 1.8 : 1)
        );
        this.beamEffects.push({
          x1: this.playerX + 16,
          y1: this.playerY - 6,
          x2: this.width + 40,
          y2: this.playerY - 6,
          width: 18 + br.vfxTier * 8,
          color: '#ffd43b',
          vfxTier: br.vfxTier,
          life: 0.28
        });
        for (const e of [...this.enemies]) {
          if (br.vfxTier >= 2) {
            this.arcs.push({
              x1: e.x,
              y1: 0,
              x2: e.x,
              y2: e.y,
              color: '#ffd43b',
              width: 3.5,
              life: 0.24
            });
          }
          this.damageEnemy(e, revDmg, true, '#ffd43b');
        }
        this.addFloatingText(this.playerX + 20, this.playerY - 44, 'REVENGE BEAM!!', '#ffd43b', 1.25);
      } else {
        const reflectDmg = Math.round(
          this.calcAttackDamage() * 1.45 * (exGuard > 0 ? 2 : 1)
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

    // Player Poise (体幹) chip on hit: taking repeated hits breaks posture into STAGGER (1.5x dmg taken)!
    if (this.staggerTimer <= 0) {
      const basePoiseDmg = isHeavy ? 38 : 15;
      const guardPoiseMult = this.activeChar === 'architect' && this.guardTimer > 0 ? 0.55 : 1.0;
      this.poise = Math.max(0, this.poise - Math.round(basePoiseDmg * guardPoiseMult));
      this.poiseRegenDelay = 1.8;
      if (this.poise <= 0) {
        this.staggerTimer = 2.0;
        this.screenShake = Math.max(this.screenShake, 11);
        this.triggerScreenFlash('#ff3b5c', 0.16);
        this.addFloatingText(this.playerX, this.playerY - 46, '⚠ 体勢崩れ! 1.5x DMG', '#ff3b5c', 1.25);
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
    // Tutorial immortality floor: ARIA emergency repair prevents death during Phases 1-6!
    if (this.tutActive && this.tutPhase < 7 && this.hp < Math.round(this.maxHp * 0.3)) {
      this.hp = Math.round(this.maxHp * 0.65);
      this.addFloatingText(this.playerX, this.playerY - 46, 'ARIA 緊急修復!', '#39ff14', 1.15);
    }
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

      if (this.getNodeLv('def_6') > 0 && !this.immortalCoreUsed) {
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

  private handleGameOver(retreated = false): void {
    this.mode = 'gameover';
    this.pendingChoices = [];
    this.pendingRouteAfterProtocol = false;
    this.activeCutscene = null;
    this.postCutsceneMode = 'playing';
    if (retreated) {
      audio.upgradeBuy();
    } else {
      audio.gameOver();
      this.spawnBurst(this.playerX, this.playerY, '#00f0ff', 26);
      this.spawnBurst(this.playerX, this.playerY, '#ff2a85', 20);
    }

    const finalDepth = Math.floor(this.depth);
    const depthBits = Math.floor(finalDepth * 0.25);
    const baseEarned = Math.max(
      retreated ? 0 : 5,
      Math.floor((depthBits + this.runBits) * this.calcMiningMultiplier())
    );
    // SAFE RETREAT BONUS: +25% CREDIT reward for clean tactical withdrawal!
    const retreatBonusBits = retreated ? Math.round(baseEarned * 0.25) : 0;
    const totalEarned = baseEarned + retreatBonusBits;
    const isNewBest = finalDepth > this.save.bestDepth;
    const prevCharBest = this.save.bestDepthByChar[this.activeChar] ?? 0;
    const isNewCharBest = finalDepth > prevCharBest;

    this.save.bits += totalEarned;
    this.save.totalRuns += 1;
    this.save.totalKills += this.runKills;
    if (isNewBest) {
      this.save.bestDepth = finalDepth;
    }
    if (isNewCharBest) {
      this.save.bestDepthByChar[this.activeChar] = finalDepth;
    }
    persistSaveData(this.save);

    this.lastRun = {
      characterId: this.activeChar,
      depth: finalDepth,
      kills: this.runKills,
      bossKills: this.runBossKills,
      bitsEarned: totalEarned,
      retreatBonusBits,
      coresEarned: this.runCores,
      isNewBest,
      isNewCharBest,
      level: this.level,
      retreated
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

    for (let i = this.slashLines.length - 1; i >= 0; i--) {
      this.slashLines[i].life -= dt;
      if (this.slashLines[i].life <= 0) this.slashLines.splice(i, 1);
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

  // === RENDERING (With Escalating Flashy VFX Tiers!) ===
  private render(): void {
    const ctx = this.ctx;
    const biome = getBiomeForDepth(this.depth);
    const charSprites = getCharacterSprites(this.activeChar);
    const savedGroundY = this.groundY;
    const isHomeStageView =
      this.mode === 'title' || (this.mode === 'cutscene' && this.postCutsceneMode === 'title');
    if (isHomeStageView) {
      this.groundY = Math.floor(this.height * 0.54);
    }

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

    const vfxAlpha = this.getAllyVfxAlpha();

    // Singularity Gravity Wells (escalates with vfxTier; respects ally VFX opacity!)
    for (const gw of this.gravityWells) {
      ctx.save();
      ctx.globalAlpha = vfxAlpha;
      const baseR = 40 + gw.vfxTier * 14 + Math.sin(this.elapsed * 16) * 6;
      ctx.fillStyle = gw.vfxTier >= 2 ? 'rgba(138, 43, 226, 0.38)' : 'rgba(0, 240, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(gw.x, gw.y, baseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      if (gw.vfxTier >= 1) {
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gw.x, gw.y, baseR * 1.32, this.elapsed * 6, this.elapsed * 6 + Math.PI * 1.35);
        ctx.stroke();
      }
      if (gw.vfxTier >= 2) {
        ctx.fillStyle = '#030308';
        ctx.beginPath();
        ctx.arc(gw.x, gw.y, baseR * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Multi-layered Laser Beams with Helical Lightning Coils at higher VFX tiers!
    for (const bm of this.beamEffects) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bm.life * 4.2) * vfxAlpha;

      if (bm.vfxTier >= 2) {
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.32)';
        ctx.lineWidth = bm.width * 1.65;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
      }

      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bm.width * 0.42);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      // Helical electric coil along upgraded beams!
      if (bm.vfxTier >= 1) {
        ctx.strokeStyle = bm.vfxTier >= 3 ? '#ffd43b' : '#ff2a85';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const lx = bm.x1 + (bm.x2 - bm.x1) * t;
          const ly =
            bm.y1 +
            (bm.y2 - bm.y1) * t +
            Math.sin(t * 22 + this.elapsed * 35) * (bm.width * 0.72);
          if (s === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dimensional Slash Lines
    for (const sl of this.slashLines) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, sl.life * 4.5) * vfxAlpha;
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = sl.width;
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, sl.width * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves (Enhanced neon glow fill + crisp double ring; respects ally VFX opacity!)
    for (const sw of this.shockwaves) {
      ctx.save();
      const alpha = Math.max(0, Math.min(1, sw.life * 3.0)) * vfxAlpha;
      if (sw.fillGlow) {
        ctx.globalAlpha = alpha * 0.22;
        ctx.fillStyle = sw.color;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth ?? 3;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      if (sw.fillGlow) {
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, (sw.lineWidth ?? 3) * 0.35);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, Math.max(2, sw.radius * 0.92), 0, Math.PI * 2);
        ctx.stroke();
      }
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

      if (inCombat && this.isChargePrimary()) {
        const br = this.getBranchStats('top', 1);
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
        ctx.arc(
          this.playerX + 18,
          this.playerY - 5,
          3 + chargeRatio * (8 + br.vfxTier * 3),
          0,
          Math.PI * 2
        );
        ctx.fill();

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
        const gTier =
          this.guardVariantActive === 1
            ? this.getBranchStats('bot', 1).vfxTier
            : this.guardVariantActive === 2
              ? this.getBranchStats('bot', 2).vfxTier
              : 0;
        ctx.fillStyle =
          this.guardVariantActive === 1
            ? 'rgba(255, 59, 92, 0.22)'
            : 'rgba(255, 212, 59, 0.2)';
        ctx.strokeStyle = this.guardVariantActive === 1 ? '#ff3b5c' : '#ffd43b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 29, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (gTier >= 1) {
          ctx.strokeStyle = '#39ff14';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(
            this.playerX,
            this.playerY,
            35,
            this.elapsed * 4,
            this.elapsed * 4 + Math.PI * 1.4
          );
          ctx.stroke();
        }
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

      if (this.justEvadeGlowTimer > 0) {
        ctx.save();
        const gAlpha = Math.min(1, this.justEvadeGlowTimer / 0.35);
        ctx.globalAlpha = gAlpha * 0.85;
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 27 + Math.sin(this.elapsed * 26) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 212, 59, 0.16)';
        ctx.beginPath();
        ctx.arc(this.playerX, this.playerY, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const isHomeStage =
        this.mode === 'title' || (this.mode === 'cutscene' && this.postCutsceneMode === 'title');
      if (isHomeStage) {
        const hx = Math.floor(this.width * 0.5);
        const hy = Math.floor(this.groundY - 26);
        const accent = getCharacterDef(this.activeChar).accent;
        const unlocked = this.save.unlockedChars.includes(this.activeChar);

        ctx.save();
        // Glowing cyber stage pedestal ellipse under hero
        ctx.translate(hx, this.groundY - 2);
        ctx.scale(1, 0.32);
        ctx.fillStyle = unlocked ? `${accent}26` : 'rgba(140, 160, 190, 0.14)';
        ctx.beginPath();
        ctx.arc(0, 0, 68 + Math.sin(this.elapsed * 3.5) * 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = unlocked ? accent : '#7f95b8';
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, 64, this.elapsed * 1.4, this.elapsed * 1.4 + Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawSprite(ctx, spriteId, hx, hy, 5.2, {
          flashWhite: false,
          alpha: unlocked ? 1 : 0.58
        });
      } else {
        drawSprite(ctx, spriteId, this.playerX, this.playerY, 3.5, {
          flashWhite: blink,
          alpha: this.evadeTimer > 0 ? 0.72 : 1
        });
      }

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

      // Clearly separate HIT reaction (subtle knockback jitter + crisp white cross impact spark)
      // from TELEGRAPH warning (never share white sprite blinking!)
      const scale = e.isMajorBoss ? 5.0 : e.isBoss ? 4.2 : e.isElite ? 4.0 : 3.2;
      const hitJitterX = e.hitFlash > 0 ? e.hitFlash * 42 : 0;
      const hitJitterY = e.hitFlash > 0 ? Math.sin(this.elapsed * 90) * 2.2 : 0;
      drawSprite(ctx, spriteMap[e.kind], e.x + hitJitterX, e.y + hitJitterY, scale, {
        flashWhite: false
      });

      // Crisp white hit impact cross spark on damage (visually distinct from red telegraph!)
      if (e.hitFlash > 0) {
        ctx.save();
        const fAlpha = Math.min(1, e.hitFlash / 0.08);
        const r = 10 + (1 - fAlpha) * 12;
        ctx.globalAlpha = fAlpha * 0.92;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(e.x - r, e.y - r);
        ctx.lineTo(e.x + r, e.y + r);
        ctx.moveTo(e.x + r, e.y - r);
        ctx.lineTo(e.x - r, e.y + r);
        ctx.stroke();
        ctx.restore();
      }

      // Elemental status visuals: Burn aura (orange) & Freeze crystal diamond (ice blue)
      if (e.burnTimer && e.burnTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 107, 26, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, Math.max(e.width, e.height) * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (e.freezeTimer && e.freezeTimer > 0) {
        ctx.save();
        const cr = Math.max(e.width, e.height) * 0.58;
        ctx.strokeStyle = '#8cf4ff';
        ctx.fillStyle = 'rgba(92, 225, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - cr);
        ctx.lineTo(e.x + cr * 0.85, e.y);
        ctx.lineTo(e.x, e.y + cr);
        ctx.lineTo(e.x - cr * 0.85, e.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (e.breakTimer && e.breakTimer > 0) {
        ctx.font = `bold 9px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ffe047';
        ctx.textAlign = 'center';
        ctx.fillText('BREAK! 1.8x', e.x, e.y - e.height * 0.78);
      } else if (e.stunTimer > 0) {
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
        // Element badge icon beside HP bar when enemy carries an element!
        if (e.element && e.element !== 'none') {
          const elMeta = ELEMENT_META[e.element];
          ctx.font = `10px sans-serif`;
          ctx.textAlign = 'right';
          ctx.fillText(elMeta.icon, bx - 3, by + 6);
        }
        // Yellow Break Gauge bar right underneath HP bar for Elites!
        if (e.maxBreak && e.maxBreak > 0) {
          const isBroken = Boolean(e.breakTimer && e.breakTimer > 0);
          ctx.fillStyle = 'rgba(0,0,0,0.8)';
          ctx.fillRect(bx, by + 5, bw, 3);
          ctx.fillStyle = isBroken ? '#00f0ff' : '#ffe047';
          const ratio = isBroken
            ? Math.max(0, (e.breakTimer ?? 0) / 3.5)
            : Math.max(0, (e.breakGauge ?? 0) / e.maxBreak);
          ctx.fillRect(bx, by + 5, bw * ratio, 3);
        }
      }
    }

    // High-voltage Multi-Segment Lightning Arcs (Outer neon glow + white-hot plasma core!)
    for (const arc of this.arcs) {
      ctx.save();
      const segs = 5;
      const pts: { x: number; y: number }[] = [{ x: arc.x1, y: arc.y1 }];
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const spread = (arc.width ?? 2.5) * 6.5;
        pts.push({
          x: arc.x1 + (arc.x2 - arc.x1) * t + (Math.random() - 0.5) * spread,
          y: arc.y1 + (arc.y2 - arc.y1) * t + (Math.random() - 0.5) * spread
        });
      }
      pts.push({ x: arc.x2, y: arc.y2 });

      // Outer glow
      ctx.globalAlpha = 0.38 * vfxAlpha;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = (arc.width ?? 2.5) * 3.0;
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Main colored arc
      ctx.globalAlpha = 0.95 * vfxAlpha;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.width ?? 2.5;
      ctx.stroke();

      // White-hot core
      ctx.globalAlpha = vfxAlpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, (arc.width ?? 2.5) * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    // Ally Projectiles (drawn BEFORE enemy hazards & telegraphs so they never obscure enemy attacks!)
    for (const p of this.projectiles) {
      if (!p.fromPlayer) continue;
      const tier = p.vfxTier ?? 0;
      if (p.isSlash) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.45, vfxAlpha);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4 + tier * 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, -1.08, 1.08);
        ctx.stroke();
        if (tier >= 1) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x - 3, p.y, p.radius * 0.82, -0.95, 0.95);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = Math.max(0.45, vfxAlpha);
        if (tier >= 2) {
          ctx.save();
          ctx.globalAlpha = 0.35 * vfxAlpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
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
        ctx.restore();
      }
    }

    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * vfxAlpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      ctx.restore();
    }

    // Screen Flash for Ultimate VFX (drawn BEFORE foreground enemy hazards so telegraphs stay crystal clear!)
    if (this.screenFlashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlashAlpha * vfxAlpha;
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    // =========================================================
    // TOPMOST FOREGROUND COMBAT CLARITY LAYER (ALWAYS ABOVE ALL ALLY VFX!)
    // 1) Enemy Telegraphs, 2) Enemy Mortar Zones, 3) High-Contrast Enemy Bullets,
    // 4) Player-side Golden Glint Parry/Just-Evade Cue!
    // =========================================================
    this.renderEnemyTelegraphs(ctx);

    for (const b of this.mortarBombs) {
      ctx.save();
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(b.targetX, b.targetY + 8, b.radius, 12, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 42, 85, 0.36)';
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(bx - 6), Math.round(by - 6), 12, 12);
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(Math.round(bx - 5), Math.round(by - 5), 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bx - 2), Math.round(by - 2), 4, 4);
      ctx.restore();
    }

    // High-contrast Enemy Projectiles (always on top of Zeus/Solar Nova/particles with crisp white rim!)
    for (const p of this.projectiles) {
      if (p.fromPlayer) continue;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 42, 85, 0.35)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.radius * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Crisp 0.18s "PIKA!" Lens-Flare Glint Flash right in front of the player (no lingering clutter text!)
    if (this.mode === 'playing' && this.glintFlashTimer > 0) {
      ctx.save();
      const t = this.glintFlashTimer / 0.18; // 1 -> 0
      const env = Math.sin(t * Math.PI); // Smooth sharp flash peak
      const gx = this.playerX + 18;
      const gy = this.playerY - 12;

      // Rapidly snapping golden focus ring
      ctx.globalAlpha = env * 0.85;
      ctx.strokeStyle = '#ffe047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(gx, gy, 8 + t * 30, 0, Math.PI * 2);
      ctx.stroke();

      // Horizontal anamorphic pure-white/gold lens flare streak ("PIKA!")
      const streakW = 54 * env + 14;
      const streakH = 3.5 * env + 1;
      const grad = ctx.createLinearGradient(gx - streakW, gy, gx + streakW, gy);
      grad.addColorStop(0, 'rgba(255, 224, 71, 0)');
      grad.addColorStop(0.35, 'rgba(255, 224, 71, 0.9)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.65, 'rgba(255, 224, 71, 0.9)');
      grad.addColorStop(1, 'rgba(255, 224, 71, 0)');
      ctx.globalAlpha = Math.min(1, env * 1.2);
      ctx.fillStyle = grad;
      ctx.fillRect(gx - streakW, gy - streakH / 2, streakW * 2, streakH);

      // Vertical sharp glint cross
      const vLen = 28 * env + 6;
      const vGrad = ctx.createLinearGradient(gx, gy - vLen, gx, gy + vLen);
      vGrad.addColorStop(0, 'rgba(255, 224, 71, 0)');
      vGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      vGrad.addColorStop(1, 'rgba(255, 224, 71, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(gx - 1.5, gy - vLen, 3, vLen * 2);

      // Bright white glint core dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, gy, 5.5 * env + 1.5, 0, Math.PI * 2);
      ctx.fill();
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

    if (this.routeTransitionTimer > 0 && this.mode === 'playing') {
      const sec = Math.ceil(this.routeTransitionTimer);
      ctx.save();
      ctx.fillStyle = 'rgba(5, 10, 24, 0.86)';
      ctx.fillRect(0, this.height * 0.24, this.width, 54);
      ctx.strokeStyle = '#ffe047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, this.height * 0.24);
      ctx.lineTo(this.width, this.height * 0.24);
      ctx.moveTo(0, this.height * 0.24 + 54);
      ctx.lineTo(this.width, this.height * 0.24 + 54);
      ctx.stroke();
      ctx.font = `bold 13px 'Press Start 2P', 'DotGothic16', monospace`;
      ctx.fillStyle = '#ffe047';
      ctx.textAlign = 'center';
      ctx.fillText(`SECTOR CLEAR! ルート分岐まで ${sec}...`, this.width / 2, this.height * 0.24 + 24);
      ctx.font = `11px 'DotGothic16', sans-serif`;
      ctx.fillStyle = '#9af9ff';
      ctx.fillText('NEXT SECTOR BRANCH INCOMING', this.width / 2, this.height * 0.24 + 44);
      ctx.restore();
    } else if (this.bannerTimer > 0 && this.mode === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.bannerTimer);
      ctx.fillStyle = 'rgba(5, 10, 24, 0.78)';
      ctx.fillRect(0, this.height * 0.26, this.width, 34);
      ctx.font = `bold 12px 'Press Start 2P', 'DotGothic16', monospace`;
      ctx.fillStyle = biome.accent;
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, this.width / 2, this.height * 0.26 + 22);
      ctx.restore();
    } else if (this.tutActive && this.mode === 'playing' && !this.tutPendingCut) {
      let guideLine = '';
      if (this.tutPhase === 2) guideLine = '▶ 光っている [スキル1] を押して敵弾を消しつつ攻撃しよう！';
      else if (this.tutPhase === 3 && !this.tutUsedSkill)
        guideLine = '▶ 装甲が硬い！光っている [スキル2] で火力を一気に上げよう！';
      else if (this.tutPhase === 4 && !this.tutUsedSkill)
        guideLine = '▶ 予兆に合わせて光っている [スキル3] で回避してみよう！';
      else if (this.tutPhase === 5 && !this.tutUpgradedAtk)
        guideLine = '▶ 光っている ⚡TREE を開いて「基礎攻撃力」を +1 強化しよう！';
      else if (this.tutPhase === 6 && this.tutRandomPrompted)
        guideLine = '▶ 光っている ★ RANDOM を押して好きなスキルを1つ選ぼう！';

      if (guideLine) {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 10, 24, 0.82)';
        ctx.fillRect(0, this.height * 0.25, this.width, 30);
        ctx.font = `bold 11px 'DotGothic16', sans-serif`;
        ctx.fillStyle = '#ffe047';
        ctx.textAlign = 'center';
        ctx.fillText(guideLine, this.width / 2, this.height * 0.25 + 20);
        ctx.restore();
      }
    }

    ctx.restore();
    this.groundY = savedGroundY;
  }

  private renderEnemyTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.attackState !== 'telegraph' || e.stunTimer > 0) continue;
      const ratio = 1 - Math.max(0, e.stateTimer / Math.max(0.01, e.stateMaxTimer));
      const imminent = ratio > 0.72;
      const warnColor = imminent ? '#ffd43b' : '#ff2a55';

      ctx.save();

      // 1) Universal shrinking danger charge ring around the attacking enemy (unmistakable!)
      const baseRadius = Math.max(e.width, e.height) * 0.58;
      const outerR = baseRadius + (1 - ratio) * 34;
      ctx.strokeStyle = warnColor;
      ctx.lineWidth = imminent ? 3.5 : 2.2;
      ctx.globalAlpha = 0.55 + ratio * 0.45;
      ctx.beginPath();
      ctx.arc(e.x, e.y, outerR, 0, Math.PI * 2);
      ctx.stroke();

      // Red pulsing danger aura fill behind enemy
      ctx.fillStyle = imminent ? 'rgba(255, 212, 59, 0.24)' : 'rgba(255, 42, 85, 0.20)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, baseRadius, 0, Math.PI * 2);
      ctx.fill();

      // 2) Overhead crimson warning diamond + exclamation badge + charge gauge!
      const badgeY = e.y - e.height * 0.92 - (imminent ? Math.sin(this.elapsed * 45) * 2.5 : 0);
      const dSize = imminent ? 11 : 9;
      ctx.globalAlpha = 1;
      ctx.fillStyle = imminent ? '#ffd43b' : '#ff2a55';
      ctx.beginPath();
      ctx.moveTo(e.x, badgeY - dSize);
      ctx.lineTo(e.x + dSize, badgeY);
      ctx.lineTo(e.x, badgeY + dSize);
      ctx.lineTo(e.x - dSize, badgeY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = `bold 10px 'Press Start 2P', monospace`;
      ctx.fillStyle = '#090912';
      ctx.textAlign = 'center';
      ctx.fillText('!', e.x, badgeY + 4);

      // Telegraph charge bar right below warning diamond
      const barW = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.8)';
      ctx.fillRect(e.x - barW / 2, badgeY + dSize + 2, barW, 3);
      ctx.fillStyle = warnColor;
      ctx.fillRect(e.x - barW / 2, badgeY + dSize + 2, barW * ratio, 3);

      // 3) Attack-type specific danger trajectory visuals
      if (e.attackType === 'snipe_laser') {
        const angle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
        ctx.strokeStyle = imminent ? '#ffd43b' : 'rgba(255, 42, 85, 0.85)';
        ctx.lineWidth = imminent ? 3.5 : 1.8;
        ctx.setLineDash(imminent ? [] : [8, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x - 10, e.y);
        ctx.lineTo(e.x + Math.cos(angle) * 820, e.y + Math.sin(angle) * 820);
        ctx.stroke();
      } else if (e.attackType === 'boss_beam') {
        const bandH = Math.max(14, 34 - ratio * 8);
        ctx.fillStyle = imminent ? 'rgba(255, 212, 59, 0.34)' : `rgba(255, 42, 85, ${0.18 + ratio * 0.28})`;
        ctx.fillRect(0, e.targetY - bandH / 2, e.x - 20, bandH);
        ctx.strokeStyle = warnColor;
        ctx.lineWidth = imminent ? 3 : 2;
        ctx.strokeRect(0, e.targetY - bandH / 2, e.x - 20, bandH);
        ctx.font = `bold 10px 'Press Start 2P', monospace`;
        ctx.fillStyle = '#ffd43b';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ LASER ⚠', (e.x - 20) * 0.45, e.targetY + 4);
      } else if (e.attackType === 'dash_strike' || e.attackType === 'boss_charge') {
        const minX = Math.min(e.x, e.targetX);
        const len = Math.abs(e.x - e.targetX);
        ctx.fillStyle = imminent ? 'rgba(255, 212, 59, 0.24)' : 'rgba(255, 42, 85, 0.16)';
        ctx.fillRect(minX, e.y - 14, len, 28);
        ctx.strokeStyle = warnColor;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.font = `bold 10px 'Press Start 2P', monospace`;
        ctx.fillStyle = warnColor;
        ctx.textAlign = 'center';
        ctx.fillText('<<< CHARGE', (e.x + e.targetX) * 0.5, e.y - 18);
      } else if (e.attackType === 'shield_pulse') {
        ctx.strokeStyle = warnColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x - 10, e.y, 155 * ratio, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.attackType === 'burst_fan' || e.attackType === 'boss_barrage') {
        // Rotating reticle brackets around shooter
        ctx.strokeStyle = warnColor;
        ctx.lineWidth = 2.2;
        const rot = this.elapsed * 6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, baseRadius + 8, rot, rot + 1.1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(e.x, e.y, baseRadius + 8, rot + Math.PI, rot + Math.PI + 1.1);
        ctx.stroke();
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
    const routeDef = this.activeRouteDef;
    const elMeta = ELEMENT_META[routeDef.dominantElement];
    const routeDisplayName =
      routeDef.dominantElement !== 'none'
        ? `${elMeta.icon}${routeDef.name}`
        : routeDef.tag;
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
      poise: Math.ceil(this.poise),
      maxPoise: this.maxPoise,
      staggerTimer: this.staggerTimer,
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
      runGearDrops: this.runGearDrops,
      totalBits: this.save.bits,
      totalCores: this.save.cores,
      skill1Cd: this.skill1Cd,
      skill1MaxCd: this.getSkill1MaxCd(),
      skill2Cd: this.skill2Cd,
      skill2MaxCd: this.getSkill2MaxCd(),
      skill3Cd: this.skill3Cd,
      skill3MaxCd: this.getSkill3MaxCd(),
      skill3Charges: this.activeChar === 'phantom' ? this.parryCharges : undefined,
      skill3MaxCharges: this.activeChar === 'phantom' ? this.parryMaxCharges : undefined,
      skill2Active: this.skill2Active,
      skill3Active,
      overclockBuff: this.overclockBuff,
      holdMode: this.holdMode,
      gameSpeed: this.gameSpeed,
      threatLevel: this.threatLevel,
      pendingLevelUps: this.pendingLevelUps,
      pendingBossRewards: this.pendingBossRewards,
      randomExp: Math.floor(this.randomExp),
      randomExpToNext: this.randomExpToNext,
      runTreeLevels: { ...this.runTreeLevels },
      runTreeTotalLv: this.runTreeTotalLv,
      nextRandomSkillAtLv: this.nextRandomSkillAtLv,
      routeTransitionTimer: this.routeTransitionTimer,
      routeSelectTimer: this.routeSelectTimer,
      selectedRouteDraft: this.selectedRouteDraft,
      tutorialHighlight: (() => {
        if (this.metaTutStep === 'nav_upgrade' && this.mode !== 'playing') {
          return 'meta_nav_upgrade';
        }
        if (this.metaTutStep === 'buy_upgrade' && this.mode === 'global_upgrades') {
          return 'meta_buy_upgrade';
        }
        if (!this.tutActive) return 'none';
        if (this.tutPhase === 2) return 'skill1';
        if (this.tutPhase === 3 && !this.tutUsedSkill) return 'skill2';
        if (this.tutPhase === 4 && !this.tutUsedSkill) return 'skill3';
        if (this.tutPhase === 5 && !this.tutUpgradedAtk) {
          return this.mode === 'run_tree' ? 'tree_atk_buy' : 'tree';
        }
        if (this.tutPhase === 6 && this.tutRandomPrompted) return 'random';
        return 'none';
      })(),
      activeRouteName: routeDisplayName,
      activeBoss: boss
        ? {
            name:
              boss.element && boss.element !== 'none'
                ? `${ELEMENT_META[boss.element].icon} ${boss.bossName ?? 'GUARDIAN'}`
                : (boss.bossName ?? 'GUARDIAN'),
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            breakGauge: boss.breakGauge,
            maxBreak: boss.maxBreak,
            broken: Boolean(boss.breakTimer && boss.breakTimer > 0)
          }
        : null,
      protocolStacks: { ...this.protocolStacks },
      pendingChoices: this.pendingChoices,
      pendingRouteAfterProtocol: this.pendingRouteAfterProtocol,
      pendingRoutes: this.pendingRouteChoices,
      activeCutscene: this.activeCutscene,
      lastRun: this.lastRun,
      liveStats:
        this.mode === 'paused' || this.mode === 'run_tree'
          ? (() => {
              const crit = this.calcCritStats();
              return {
                attackDamage: Math.round(this.calcAttackDamage()),
                fireInterval: this.calcFireInterval(),
                critChance: crit.chance,
                critMult: crit.mult,
                skillPowerMult: this.calcSkillPowerMultiplier(),
                damageReduction: this.calcDamageReduction(false),
                miningMult: this.calcMiningMultiplier(),
                kills: this.runKills,
                bossKills: this.runBossKills
              };
            })()
          : undefined
    };
    this.onHudUpdate(snapshot, this.save);
  }
}
