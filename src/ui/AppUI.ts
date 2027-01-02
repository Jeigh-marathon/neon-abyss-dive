import {
  ACCESSORY_TRAITS,
  CHEST_META,
  CHEST_RARITIES,
  CURSED_EFFECTS,
  GEAR_RARITY_STYLES,
  GEAR_SLOTS,
  GEAR_SLOT_LABELS,
  GEAR_STAT_LABELS,
  NORMAL_GEAR_SLOTS,
  aggregateEquippedGear,
  formatAccessoryTrait,
  formatGearStatsSummary,
  getCursedItemValues
} from '../game/accessories';
import {
  BASE_CREDIT_NODES_BY_LINE,
  CHARACTERS,
  CREDIT_LINES,
  CREDIT_LINE_LABELS,
  CREDIT_NODES,
  DEFAULT_SLOT_MAX_LEVEL,
  MAX_PRESTIGE_LEVEL,
  calcCreditNodeBulk,
  calcDefaultSlotBulk,
  calcSpecialUpgradeBulk,
  calcVariantUpgradeBulk,
  canPrestigeLine,
  coreToPlatinumCost,
  getActiveSkill1Info,
  getActiveSkill2Info,
  getActiveSkill3Info,
  getCharacterDef,
  getCreditNodeCost,
  getCreditNodeDef,
  getDefaultSlotCost,
  getDefaultSlotStatText,
  getEffectiveCreditLevel,
  getEquippedPrimaryName,
  getLinePrestige,
  getLinePrestigeCoreCost,
  getLinePrestigePlatinumCost,
  getMaxLinePrestige,
  getSlotStatGraph,
  getSpecialUpgradeCost,
  getSpecialUpgradeDef,
  getTotalSpecialLevel,
  getTotalTreeLevel,
  getVariantDef,
  getVariantUpgradeCost,
  getVariantUpgradeLevels,
  isCreditNodeUnlocked,
  isSpecialUpgradeAvailable
} from '../game/characters';
import {
  CHAR_RUN_TREE_APTITUDES,
  DEPTH_MILESTONES,
  ELEMENT_META,
  PROTOCOL_DEFS,
  RUN_TREE_NODES,
  UPGRADE_DEFS,
  calcRunTreeNodeBulk,
  calcUpgradeBulk,
  getRunTreeLinePoints,
  getRunTreeMilestoneMult,
  getRunTreeNodeCost,
  getRunTreeNodeDef,
  getUpgradeCost,
  isDepthMilestoneReached,
  isRunTreeNodeUnlocked
} from '../game/constants';
import { formatNum, formatPct } from '../game/format';
import type { GameEngine } from '../game/engine';
import { getCharacterSprites, getSpriteDataUrl } from '../game/sprites';
import {
  MAX_GEAR_PRESETS_LIMIT,
  getPresetExpandCoreCost,
  getPresetExpandPlatinumCost
} from '../game/storage';
import type {
  AccessoryTraitId,
  CharacterId,
  ChestRarity,
  CreditLineKey,
  CreditNodeId,
  EventDropMode,
  GameMode,
  GearRarity,
  GearSlot,
  GearStatKey,
  HudSnapshot,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteId,
  RunTreeLine,
  RunTreeNodeId,
  SaveData,
  SlotKey,
  SpecialUpgradeNodeId,
  TutorialDemoClip,
  UpgradeId,
  VariantNodeId
} from '../game/types';

type SelectedTreeTarget =
  | { kind: 'core' }
  | { kind: 'default_slot'; slot: SlotKey }
  | { kind: 'credit'; id: CreditNodeId }
  | { kind: 'variant'; id: VariantNodeId }
  | { kind: 'special_upg'; id: SpecialUpgradeNodeId };

const SLOT_LABELS: Record<SlotKey, string> = {
  top: '基本攻撃',
  mid: 'スキル1(攻)',
  sup: 'スキル2(補)',
  bot: '回避/防御技'
};

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private renderedMode: GameMode | null = null;
  private renderedKey = '';
  private viewingChar: CharacterId = 'striker';
  private selectedNode: SelectedTreeTarget = { kind: 'core' };

  // Preserve scroll positions across node selection / upgrades!
  private treeScrollLeft: number | null = null;
  private treeScrollTop: number | null = null;
  private needsCenterTree = true;
  private runTreeScrollLeft: number | null = null;
  private runTreeScrollTop: number | null = null;
  private globalScrollTop = 0;
  private equipScrollTop = 0;
  private storeScrollTop = 0;
  private homeModal: 'none' | 'settings' | 'records' | 'chests' | 'missions' | 'events' = 'none';
  private lastTutHighlight: HudSnapshot['tutorialHighlight'] = 'none';
  private selectedGearSlot: GearSlot | null = null;
  private equipStatFilters = new Set<GearStatKey>();
  private equipFilterLogic: 'and' | 'or' = 'and';
  private selectedRunTreeNode: RunTreeNodeId = 'rt_atk_base';
  private tutPickedAtkNode = false;
  private demoClipRafId = 0;
  private prevRunTreeStats: {
    atk: number;
    hp: number;
    crit: number;
    cdmg: number;
    spd: number;
    dr: number;
  } | null = null;
  private prevCharTreeStats: {
    charId: CharacterId;
    atk: number;
    hp: number;
    crit: number;
    cdmg: number;
    spd: number;
    skl: number;
    dr: number;
  } | null = null;

  // Cached playing HUD elements
  private hpFill?: HTMLElement;
  private hpText?: HTMLElement;
  private shieldFill?: HTMLElement;
  private poiseFill?: HTMLElement;
  private expFill?: HTMLElement;
  private expText?: HTMLElement;
  private depthVal?: HTMLElement;
  private zoneLabel?: HTMLElement;
  private bossDistLabel?: HTMLElement;
  private bitVal?: HTMLElement;
  private bossWrap?: HTMLElement;
  private bossName?: HTMLElement;
  private bossHpText?: HTMLElement;
  private bossFill?: HTMLElement;
  private bossBreakFill?: HTMLElement;
  private buffsWrap?: HTMLElement;
  private runTreeBtn?: HTMLButtonElement;
  private levelUpBtn?: HTMLButtonElement;
  private speedBtn?: HTMLButtonElement;
  private holdBtn?: HTMLButtonElement;
  private skill1Btn?: HTMLButtonElement;
  private skill1Mask?: HTMLElement;
  private skill1CdText?: HTMLElement;
  private skill2Btn?: HTMLButtonElement;
  private skill2Mask?: HTMLElement;
  private skill2CdText?: HTMLElement;
  private skill3Btn?: HTMLButtonElement;
  private skill3Mask?: HTMLElement;
  private skill3CdText?: HTMLElement;
  private skill3ChargeBadge?: HTMLElement;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.viewingChar = engine.getSave().selectedChar;
  }

  public update(hud: HudSnapshot, save: SaveData): void {
    this.lastTutHighlight = hud.tutorialHighlight;
    const modeChanged = this.renderedMode !== hud.mode;
    if (modeChanged && this.demoClipRafId) {
      cancelAnimationFrame(this.demoClipRafId);
      this.demoClipRafId = 0;
    }

    if (hud.mode === 'playing') {
      if (modeChanged) {
        this.renderPlayingLayout(hud, save);
        this.renderedMode = 'playing';
      }
      this.patchPlayingHud(hud, save);
      return;
    }

    if (hud.mode === 'paused') {
      const key = `paused_${hud.depth}_${hud.hp}_${save.soundEnabled}_${save.vfxIntensity}_${save.unlockedFeatures.speedX15}_${save.unlockedFeatures.speedX20}_${save.unlockedFeatures.speedX30}_${save.cores}_${save.platinum}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'paused';
        this.renderedKey = key;
        this.renderPauseMenu(hud, save);
      }
      return;
    }

    if (hud.mode === 'run_tree') {
      if (modeChanged) {
        this.prevRunTreeStats = null;
        if (hud.tutorialHighlight === 'tree_atk_buy') {
          this.tutPickedAtkNode = false;
          this.selectedRunTreeNode = 'rt_def_hp';
        }
      }
      const key = `runtree_${this.selectedRunTreeNode}_${this.tutPickedAtkNode}_${hud.tutorialHighlight}_${hud.exp}_${hud.runTreeTotalLv}_${hud.pendingLevelUps}_${hud.pendingBossRewards}_${JSON.stringify(hud.runTreeLevels)}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'run_tree';
        this.renderedKey = key;
        this.renderRunTree(hud);
      }
      return;
    }

    if (hud.mode === 'title') {
      if (modeChanged) {
        this.homeModal = 'none';
      }
      const chestSum = CHEST_RARITIES.reduce((s, r) => s + (save.chests[r] ?? 0), 0);
      const stageChar = this.engine.getHomeStageCharacter();
      const gachaIds = this.engine.getLastGachaItems().map((g) => g.uid).join(',');
      const key = `title_${this.homeModal}_${stageChar}_${hud.tutorialHighlight}_${save.bits}_${save.cores}_${save.platinum}_${save.bestDepth}_${JSON.stringify(save.bestDepthByChar)}_${save.claimedDepthMilestones.length}_${save.totalRuns}_${save.totalKills}_${save.soundEnabled}_${save.vfxIntensity}_${save.unlockedFeatures.gearSystem}_${chestSum}_${save.lastAdChestDate ?? ''}_${gachaIds}_${save.activeEventMode}_${save.selectedChar}_${JSON.stringify(save.unlockedChars)}_${JSON.stringify(save.charTrees[stageChar])}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'title';
        this.renderedKey = key;
        this.viewingChar = save.selectedChar;
        this.renderTitle(save);
      }
      return;
    }

    if (hud.mode === 'upgrades') {
      if (modeChanged) {
        this.needsCenterTree = true;
        this.prevCharTreeStats = null;
      }
      const selKey =
        this.selectedNode.kind === 'core'
          ? 'core'
          : this.selectedNode.kind === 'default_slot'
            ? `def_${this.selectedNode.slot}`
            : `${this.selectedNode.kind}_${this.selectedNode.id}`;
      const key = `tree_${hud.tutorialHighlight}_${this.viewingChar}_${selKey}_${save.selectedChar}_${save.bits}_${save.cores}_${save.platinum}_${save.unlockedFeatures.gearSystem}_${save.gearInventory.length}_${JSON.stringify(save.unlockedChars)}_${JSON.stringify(save.charTrees)}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'upgrades';
        this.renderedKey = key;
        this.renderSkillTreeScreen(save);
      }
      return;
    }

    if (hud.mode === 'global_upgrades') {
      if (modeChanged) {
        this.globalScrollTop = 0;
      }
      const key = `global_${hud.tutorialHighlight}_${save.bits}_${save.cores}_${save.selectedChar}_${JSON.stringify(save.upgrades)}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'global_upgrades';
        this.renderedKey = key;
        this.renderGlobalUpgradesScreen(save);
      }
      return;
    }

    if (hud.mode === 'equipment') {
      if (modeChanged) {
        this.equipScrollTop = 0;
        this.selectedGearSlot = null;
        this.equipStatFilters.clear();
        this.viewingChar = save.selectedChar;
      }
      const statFilterKey = [...this.equipStatFilters].sort().join(',');
      const gachaIds = this.engine.getLastGachaItems().map((g) => g.uid).join(',');
      const chestKey = CHEST_RARITIES.map(
        (r) => `${save.chests[r] ?? 0}:${this.engine.getSpecialChestRemainingToday(r)}`
      ).join(',');
      const key = `equip_${hud.tutorialHighlight}_${this.viewingChar}_${this.selectedGearSlot ?? 'root'}_${this.equipFilterLogic}_${statFilterKey}_${save.bits}_${save.cores}_${save.platinum}_${chestKey}_${save.lastAdChestDate ?? ''}_${gachaIds}_${save.maxGearPresets}_${save.activeEventMode}_${JSON.stringify(save.equippedGearByChar[this.viewingChar])}_${JSON.stringify(save.gearPresets)}_${save.gearInventory.length}_${save.gearInventory[0]?.uid ?? ''}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'equipment';
        this.renderedKey = key;
        this.renderEquipmentScreen(save);
      }
      return;
    }

    if (hud.mode === 'store') {
      if (modeChanged) {
        this.storeScrollTop = 0;
      }
      const gachaIds = this.engine.getLastGachaItems().map((g) => g.uid).join(',');
      const chestKey = CHEST_RARITIES.map(
        (r) => `${save.chests[r] ?? 0}:${this.engine.getSpecialChestRemainingToday(r)}`
      ).join(',');
      const key = `store_${hud.tutorialHighlight}_${save.selectedChar}_${save.bits}_${save.cores}_${save.platinum}_${save.unlockedFeatures.gearSystem}_${save.unlockedFeatures.speedX15}_${save.unlockedFeatures.speedX20}_${save.unlockedFeatures.speedX30}_${chestKey}_${save.lastAdChestDate ?? ''}_${gachaIds}_${save.activeEventMode}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'store';
        this.renderedKey = key;
        this.renderStoreScreen(save);
      }
      return;
    }

    if (hud.mode === 'levelup') {
      const key = `lvl_${hud.pendingRouteAfterProtocol ? 'mid' : 'std'}_${hud.pendingChoices.map((c) => c.id).join(',')}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'levelup';
        this.renderedKey = key;
        this.renderLevelUp(hud, false);
      }
      return;
    }

    if (hud.mode === 'boss_reward') {
      const key = `boss_${hud.pendingChoices.map((c) => c.id).join(',')}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'boss_reward';
        this.renderedKey = key;
        this.renderLevelUp(hud, true);
      }
      return;
    }

    if (hud.mode === 'cutscene') {
      const key = `cutscene_${hud.activeCutscene?.id ?? 'none'}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'cutscene';
        this.renderedKey = key;
        this.renderCutscene(hud);
      }
      return;
    }

    if (hud.mode === 'route') {
      const key = `route_${hud.nextBossDepth}_${hud.selectedRouteDraft}`;
      if (modeChanged || this.renderedKey !== key) {
        this.renderedMode = 'route';
        this.renderedKey = key;
        this.renderRouteChoice(hud);
      } else {
        // Patch 10-second countdown smoothly without rebuilding DOM!
        const timerText = this.root.querySelector('#route-timer-text') as HTMLElement | null;
        const timerFill = this.root.querySelector('#route-timer-fill') as HTMLElement | null;
        if (timerText) {
          timerText.textContent = `自動進行まで ${Math.max(0, hud.routeSelectTimer).toFixed(1)}s`;
        }
        if (timerFill) {
          timerFill.style.width = `${Math.max(0, Math.min(100, (hud.routeSelectTimer / 10) * 100))}%`;
        }
      }
      return;
    }

    if (hud.mode === 'gameover') {
      if (modeChanged) {
        this.renderedMode = 'gameover';
        this.renderGameOver(hud, save);
      }
    }
  }

  private buildMetaTutorialBannerHtml(): string {
    if (this.lastTutHighlight === 'meta_nav_upgrade') {
      return `
        <div class="meta-tut-banner">
          <span>▶ <strong>ARIA:</strong> 下部メニューの【強化】タブをタップして、共通強化画面を開こう！</span>
          <button class="icon-btn" id="btn-skip-meta-tut" style="border-color: rgba(255,255,255,0.35); color: var(--text-dim);">スキップ</button>
        </div>
      `;
    }
    if (this.lastTutHighlight === 'meta_buy_upgrade') {
      return `
        <div class="meta-tut-banner">
          <span>▶ <strong>ARIA:</strong> 光っている【+1】ボタンを押して、所持CREDITで永続強化してみよう！</span>
          <button class="icon-btn" id="btn-skip-meta-tut" style="border-color: rgba(255,255,255,0.35); color: var(--text-dim);">スキップ</button>
        </div>
      `;
    }
    return '';
  }

  private buildCharSubTabsHtml(activeSub: 'tree' | 'gear', save: SaveData): string {
    const chestTotal = CHEST_RARITIES.reduce((s, r) => s + (save.chests[r] ?? 0), 0);
    const gearUnlocked = save.unlockedFeatures.gearSystem;
    return `
      <div class="char-subtabs-bar">
        <button class="char-subtab-btn ${activeSub === 'tree' ? 'active' : ''}" id="btn-subtab-tree">
          スキルツリー
        </button>
        <button
          class="char-subtab-btn ${activeSub === 'gear' ? 'active' : ''}"
          id="btn-subtab-gear"
          ${gearUnlocked ? '' : 'disabled'}
        >
          ${gearUnlocked ? `装備 (${save.gearInventory.length})${chestTotal > 0 ? ` 📦${chestTotal}` : ''}` : '🔒 装備 (2000mボス)'}
        </button>
      </div>
    `;
  }

  private buildBottomNavHtml(
    activeTab: 'home' | 'character' | 'upgrade' | 'store',
    save: SaveData
  ): string {
    const chestTotal = CHEST_RARITIES.reduce((s, r) => s + (save.chests[r] ?? 0), 0);
    const storeBadge =
      save.unlockedFeatures.gearSystem && (this.engine.canClaimDailyAdChest() || chestTotal > 0);
    const upgHighlight = this.lastTutHighlight === 'meta_nav_upgrade';
    return `
      <nav class="bottom-nav-bar interactive" aria-label="Main Navigation">
        <button class="bottom-nav-item ${activeTab === 'home' ? 'active' : ''}" id="nav-tab-home">
          <span class="bnav-ico">⌂</span>
          <span class="bnav-lbl">HOME</span>
        </button>
        <button class="bottom-nav-item ${activeTab === 'character' ? 'active' : ''}" id="nav-tab-character">
          <span class="bnav-ico">⚔</span>
          <span class="bnav-lbl">CHARACTER</span>
        </button>
        <div class="bottom-nav-dive-slot">
          <button class="bottom-nav-dive" data-char="${save.selectedChar}" id="nav-btn-dive" title="DIVE START (${getCharacterDef(save.selectedChar).name})">
            <span class="bnav-dive-main">DIVE</span>
            <span class="bnav-dive-sub">${getCharacterDef(save.selectedChar).name}</span>
          </button>
        </div>
        <button class="bottom-nav-item ${activeTab === 'upgrade' ? 'active' : ''} ${upgHighlight ? 'tut-highlight' : ''}" id="nav-tab-upgrade">
          <span class="bnav-ico">▲</span>
          <span class="bnav-lbl">強化</span>
        </button>
        <button class="bottom-nav-item ${activeTab === 'store' ? 'active' : ''}" id="nav-tab-store">
          <span class="bnav-ico">★${storeBadge ? '<i class="bnav-dot"></i>' : ''}</span>
          <span class="bnav-lbl">ストア</span>
        </button>
      </nav>
    `;
  }

  private bindBottomNavEvents(): void {
    this.root.querySelector('#nav-tab-home')?.addEventListener('click', () => this.engine.openTitle());
    this.root.querySelector('#nav-tab-character')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#nav-btn-dive')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#nav-tab-upgrade')?.addEventListener('click', () => this.engine.openGlobalUpgrades());
    this.root.querySelector('#nav-tab-store')?.addEventListener('click', () => this.engine.openStore());
    this.root.querySelector('#btn-skip-meta-tut')?.addEventListener('click', () => this.engine.skipMetaTutorial());
    this.root.querySelector('#btn-subtab-tree')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-subtab-gear')?.addEventListener('click', () => this.engine.openEquipment());
  }

  private buildHomeSubModalHtml(save: SaveData): string {
    if (this.homeModal === 'none') return '';

    if (this.homeModal === 'settings') {
      return `
        <div class="home-submodal-backdrop" id="home-modal-backdrop">
          <div class="modal-panel home-submodal-panel">
            <div class="upgrade-header">
              <div class="pixel-num" style="color: var(--cyan); font-size: 12px;">⚙ SYSTEM SETTINGS // 設定</div>
              <button class="icon-btn" id="btn-close-home-modal">✕ 閉じる</button>
            </div>
            <div class="pause-section">
              <div class="pause-sec-title">AUDIO & VISUAL</div>
              <div class="btn-row">
                <button class="cyber-btn ghost" id="btn-sound-toggle">SOUND: ${save.soundEnabled ? 'ON' : 'OFF'}</button>
                <button class="cyber-btn ghost" id="btn-vfx-toggle">VFX: ${save.vfxIntensity.toUpperCase()}</button>
              </div>
            </div>
            <div class="pause-section" style="margin-top: 8px; border-color: rgba(255,255,255,0.16);">
              <div class="pause-sec-title" style="color: var(--text-dim);">ACCOUNT & DEV TOOLS</div>
              <div style="font-size: 11px; color: var(--text-dim); margin-bottom: 6px;">
                総ダイブ数: <strong style="color: var(--text-main);">${save.totalRuns}回</strong> ／
                総撃破数: <strong style="color: var(--text-main);">${formatNum(save.totalKills)}体</strong>
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button class="icon-btn" id="btn-home-test-grant" style="border-color: rgba(57,255,20,0.5); color: var(--lime);">+TEST通貨支給</button>
                <button class="icon-btn" id="btn-home-reset-save" style="border-color: rgba(255,59,92,0.5); color: var(--danger);">セーブ初期化</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.homeModal === 'records') {
      const claimableCount = this.engine.getClaimableMilestoneCount();
      const charCardsHtml = CHARACTERS.map((c) => {
        const unlocked = save.unlockedChars.includes(c.id);
        const cBest = save.bestDepthByChar[c.id] ?? 0;
        const spr = getSpriteDataUrl(getCharacterSprites(c.id).run1, 3);
        return `
          <div class="record-char-card" style="border-color: ${unlocked ? c.accent : 'rgba(255,255,255,0.18)'};">
            <img src="${spr}" alt="${c.name}" style="width: 28px; height: 28px; image-rendering: pixelated; opacity: ${unlocked ? 1 : 0.45};" />
            <div style="min-width: 0;">
              <div class="pixel-num" style="font-size: 9px; color: ${unlocked ? c.accent : 'var(--text-dim)'};">${c.name}</div>
              <div class="pixel-num" style="font-size: 11px; color: var(--text-main); margin-top: 2px;">${cBest}m</div>
              <div style="font-size: 9px; color: var(--text-dim);">${unlocked ? '解放済' : '🔒未解放'}</div>
            </div>
          </div>
        `;
      }).join('');

      const milestonesHtml = DEPTH_MILESTONES.map((m) => {
        const reached = isDepthMilestoneReached(m, save);
        const claimed = save.claimedDepthMilestones.includes(m.id);
        const curVal =
          m.scope === 'account' ? save.bestDepth : (save.bestDepthByChar[m.scope] ?? 0);
        const rewardParts: string[] = [];
        if (m.rewardBits > 0) rewardParts.push(`◆${formatNum(m.rewardBits)}`);
        if (m.rewardCores > 0) rewardParts.push(`★${m.rewardCores}`);
        const scopeAccent =
          m.scope === 'account' ? 'var(--cyan)' : getCharacterDef(m.scope).accent;
        return `
          <div class="milestone-row ${reached && !claimed ? 'is-claimable' : claimed ? 'is-claimed' : ''}">
            <div style="min-width: 0;">
              <div style="font-size: 11px; font-weight: bold; color: ${scopeAccent};">
                ${m.label}
                ${m.featureNote ? `<span style="font-size: 10px; color: #ffe047; margin-left: 4px;">(${m.featureNote})</span>` : ''}
              </div>
              <div style="font-size: 10px; color: var(--text-dim);">
                進捗: ${Math.min(curVal, m.reqDepth)}m / ${m.reqDepth}m ・ 報酬: <strong style="color: var(--gold);">${rewardParts.join(' + ')}</strong>
              </div>
            </div>
            <div>
              ${
                claimed
                  ? `<span class="kit-chip" style="opacity: 0.6;">受取済</span>`
                  : reached
                    ? `<button class="icon-btn tut-highlight" data-claim-ms="${m.id}" style="border-color: var(--lime); color: var(--lime); padding: 4px 10px;">受取！</button>`
                    : `<span style="font-size: 10px; color: var(--text-dim);">未達成</span>`
              }
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="home-submodal-backdrop" id="home-modal-backdrop">
          <div class="modal-panel wide-modal home-submodal-panel">
            <div class="upgrade-header">
              <div>
                <div class="pixel-num" style="color: var(--gold); font-size: 12px;">🏆 DEPTH RECORDS & REWARDS // 深度記録＆報酬</div>
                <div style="font-size: 11px; color: var(--text-dim);">アカウント総合記録とキャラクター別ベスト深度</div>
              </div>
              <button class="icon-btn" id="btn-close-home-modal">✕ 閉じる</button>
            </div>

            <div class="stats-strip" style="margin-bottom: 8px;">
              <div class="stat-card">
                <div class="stat-card-label">アカウント最高深度</div>
                <div class="stat-card-val cyan">${save.bestDepth}m</div>
              </div>
              <div class="stat-card">
                <div class="stat-card-label">総出撃回数</div>
                <div class="stat-card-val">${save.totalRuns}</div>
              </div>
              <div class="stat-card">
                <div class="stat-card-label">総撃破エネミー</div>
                <div class="stat-card-val gold">${formatNum(save.totalKills)}</div>
              </div>
            </div>

            <div style="font-size: 11px; color: var(--cyan); font-weight: bold; margin-bottom: 4px;">キャラクター別 最高到達深度</div>
            <div class="record-char-grid">${charCardsHtml}</div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin: 10px 0 6px;">
              <span style="font-size: 11px; color: #ffe047; font-weight: bold;">到達マイルストーン報酬</span>
              <button
                class="icon-btn"
                id="btn-claim-all-ms"
                style="border-color: var(--lime); color: var(--lime);"
                ${claimableCount > 0 ? '' : 'disabled'}
              >
                ${claimableCount > 0 ? `★ 一括受取 (${claimableCount}件)` : '受取可能な報酬なし'}
              </button>
            </div>
            <div class="milestone-list-scroll">${milestonesHtml}</div>
          </div>
        </div>
      `;
    }

    if (this.homeModal === 'chests') {
      const bodyHtml = save.unlockedFeatures.gearSystem
        ? this.buildChestGachaPanelHtml(save)
        : `
          <div class="pause-section" style="text-align: center; padding: 18px 12px;">
            <div class="pixel-num" style="color: #ffe047; font-size: 12px; margin-bottom: 8px;">🔒 暗号化宝箱＆無料ガチャ（2,000mで解放）</div>
            <div style="font-size: 12px; color: var(--text-dim); line-height: 1.5;">
              深度 <strong>2,000m ボス</strong>を撃破してアーティファクト「CIPHER BREAKER」を入手すると、<br/>
              HOME画面から直接宝箱の開封や <strong>1日1回無料広告ガチャ</strong> を回せるようになります！<br/>
              <span style="color: var(--cyan);">現在の最高到達深度: ${save.bestDepth}m / 2,000m</span>
            </div>
          </div>
        `;
      return `
        <div class="home-submodal-backdrop" id="home-modal-backdrop">
          <div class="modal-panel wide-modal home-submodal-panel">
            <div class="upgrade-header">
              <div class="pixel-num" style="color: #ffe047; font-size: 12px;">📦 SUPPLY CHESTS & GACHA // 宝箱・ガチャ</div>
              <button class="icon-btn" id="btn-close-home-modal">✕ 閉じる</button>
            </div>
            ${bodyHtml}
          </div>
        </div>
      `;
    }

    if (this.homeModal === 'missions') {
      const adDone = !this.engine.canClaimDailyAdChest();
      const mList = [
        {
          title: '初回ダイブに出撃する',
          done: save.totalRuns >= 1,
          sub: `通算ダイブ: ${save.totalRuns}回`
        },
        {
          title: '深度 1,000m のボスを突破する',
          done: save.bestDepth >= 1000,
          sub: `現在ベスト: ${save.bestDepth}m / 1,000m`
        },
        {
          title: '深度 2,000m で装備システムを解放する',
          done: save.unlockedFeatures.gearSystem,
          sub: save.unlockedFeatures.gearSystem ? 'CIPHER BREAKER 回収済' : '2,000m ボスが所持'
        },
        {
          title: '【デイリー】1日1回無料広告ガチャを引く',
          done: adDone,
          sub: save.unlockedFeatures.gearSystem
            ? adDone
              ? '本日受取済'
              : '右の「無料ガチャ」から受取可能！'
            : '2,000m 装備解放後に利用可能'
        }
      ];
      return `
        <div class="home-submodal-backdrop" id="home-modal-backdrop">
          <div class="modal-panel home-submodal-panel">
            <div class="upgrade-header">
              <div class="pixel-num" style="color: var(--lime); font-size: 12px;">🎯 ABYSS MISSIONS // 指令・目標</div>
              <button class="icon-btn" id="btn-close-home-modal">✕ 閉じる</button>
            </div>
            <div class="milestone-list-scroll">
              ${mList
                .map(
                  (m) => `
                  <div class="milestone-row ${m.done ? 'is-claimed' : ''}">
                    <div>
                      <div style="font-size: 12px; font-weight: bold; color: ${m.done ? 'var(--lime)' : 'var(--text-main)'};">
                        ${m.done ? '✓ ' : '□ '}${m.title}
                      </div>
                      <div style="font-size: 10px; color: var(--text-dim);">${m.sub}</div>
                    </div>
                    <span class="kit-chip" style="border-color: ${m.done ? 'var(--lime)' : 'rgba(255,255,255,0.2)'}; color: ${m.done ? 'var(--lime)' : 'var(--text-dim)'};">
                      ${m.done ? '達成' : '進行中'}
                    </span>
                  </div>
                `
                )
                .join('')}
            </div>
            <div style="font-size: 10px; color: var(--text-dim); text-align: center; margin-top: 8px;">
              ※ デイリー報酬・ウィークリー指令は今後のアップデートでさらに拡張予定！
            </div>
          </div>
        </div>
      `;
    }

    if (this.homeModal === 'events') {
      return `
        <div class="home-submodal-backdrop" id="home-modal-backdrop">
          <div class="modal-panel home-submodal-panel">
            <div class="upgrade-header">
              <div class="pixel-num" style="color: #d46bff; font-size: 12px;">⚡ ABYSS EVENTS // 開催イベント</div>
              <button class="icon-btn" id="btn-close-home-modal">✕ 閉じる</button>
            </div>
            <div class="pause-section">
              <div class="pause-sec-title">装備ドロップイベント切替（テスト体験可能）</div>
              <div style="font-size: 11px; color: var(--text-dim); margin-bottom: 8px;">
                深層での特殊装備・呪われしCURSEDアクセサリの出現テーブルを切り替えられます。
              </div>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button class="slot-sw-btn ${save.activeEventMode === 'none' ? 'active' : ''}" data-home-event="none">通常稼働</button>
                <button class="slot-sw-btn ${save.activeEventMode === 'special_event' ? 'active' : ''}" data-home-event="special_event">★ 特殊イベント (EPIC/LEG率UP)</button>
                <button class="slot-sw-btn ${save.activeEventMode === 'cursed_event' ? 'active' : ''}" data-home-event="cursed_event">☠ 超特殊 (CURSED解禁)</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  private getNextTargetInfo(save: SaveData): {
    title: string;
    current: number;
    target: number;
    pct: number;
  } {
    const d = save.bestDepth;
    const steps = [
      { target: 1000, title: '1,000m ボス撃破 → ⚡1.5x倍速モード解放' },
      { target: 2000, title: '2,000m ボス撃破 → 📦装備＆宝箱システム解放' },
      { target: 3000, title: '3,000m 到達 → ⚡2.0x倍速モード無料解放' },
      { target: 5000, title: '5,000m 深淵突破 → 🏆★35 SPECIAL 到達報酬' },
      { target: 10000, title: '10,000m 最深部到達 → 🏆★60 SPECIAL 到達報酬' }
    ];
    for (const s of steps) {
      if (d < s.target) {
        return {
          title: s.title,
          current: d,
          target: s.target,
          pct: Math.max(0, Math.min(100, (d / s.target) * 100))
        };
      }
    }
    return {
      title: '全主要システム解放済！さらなる限界深度＆全キャラ記録更新へ挑め！',
      current: d,
      target: d,
      pct: 100
    };
  }

  private renderTitle(save: SaveData): void {
    const stageCharId = this.engine.getHomeStageCharacter();
    const charDef = getCharacterDef(stageCharId);
    const isUnlocked = save.unlockedChars.includes(stageCharId);
    const isSelected = stageCharId === save.selectedChar;
    const tree = save.charTrees[stageCharId];
    const totalLv = getTotalTreeLevel(tree);
    const spLv = getTotalSpecialLevel(tree);
    const priName = getEquippedPrimaryName(charDef, tree);
    const s1 = getActiveSkill1Info(charDef, tree);
    const s2 = getActiveSkill2Info(charDef, tree);
    const s3 = getActiveSkill3Info(charDef, tree);
    const ps = this.engine.getCharacterPreviewStats(stageCharId);
    const charBest = save.bestDepthByChar[stageCharId] ?? 0;

    const chestTotal = CHEST_RARITIES.reduce((s, r) => s + (save.chests[r] ?? 0), 0);
    const canAdGacha = save.unlockedFeatures.gearSystem && this.engine.canClaimDailyAdChest();
    const claimableMs = this.engine.getClaimableMilestoneCount();
    const nextTarget = this.getNextTargetInfo(save);
    const eventActive = save.activeEventMode !== 'none';

    this.root.innerHTML = `
      <div class="app-shell home-stage-shell interactive">
        <!-- ① Top Persistent Status Bar -->
        <header class="home-top-hud">
          <button class="home-best-pill" id="btn-home-top-best" title="深度記録＆到達報酬を見る">
            <span class="hb-lbl">総合 BEST</span>
            <strong class="hb-val">${save.bestDepth}m</strong>
            ${claimableMs > 0 ? `<span class="float-badge">${claimableMs}</span>` : ''}
          </button>

          <div class="home-currencies">
            <span class="hcurr-pill gold">◆ ${formatNum(save.bits)}</span>
            <span class="hcurr-pill core">★ ${save.cores}</span>
            <span class="hcurr-pill plat">❖ ${save.platinum}</span>
            <button class="home-gear-btn" id="btn-home-settings" title="設定">⚙</button>
          </div>
        </header>

        ${this.buildMetaTutorialBannerHtml() ? `<div style="padding: 0 10px;">${this.buildMetaTutorialBannerHtml()}</div>` : ''}

        <!-- ② & ③ Center Open Hero Stage + Left/Right Floating Quick Icons -->
        <div class="home-stage-area">
          <!-- Left Floating Column -->
          <div class="home-side-col left">
            <button class="home-float-btn" id="btn-home-records">
              <span class="hf-ico">🏆</span>
              <span class="hf-lbl">深度記録</span>
              ${claimableMs > 0 ? `<span class="float-badge">${claimableMs}</span>` : ''}
            </button>
            <button class="home-float-btn" id="btn-home-missions">
              <span class="hf-ico">🎯</span>
              <span class="hf-lbl">指令</span>
            </button>
          </div>

          <!-- Center Stage (Canvas character runs right in the middle!) -->
          <div class="home-center-stage">
            <div class="home-brand-watermark">
              <div class="pixel-num home-brand-title">NEON ABYSS: DIVE</div>
            </div>

            <div class="home-char-arrows">
              <button class="home-arrow-btn" id="btn-home-prev-char" aria-label="前のキャラ">◀</button>
              <button class="home-arrow-btn" id="btn-home-next-char" aria-label="次のキャラ">▶</button>
            </div>
          </div>

          <!-- Right Floating Column -->
          <div class="home-side-col right">
            <button class="home-float-btn" id="btn-home-chests">
              <span class="hf-ico">${save.unlockedFeatures.gearSystem ? '📦' : '🔒'}</span>
              <span class="hf-lbl">宝箱</span>
              ${chestTotal > 0 ? `<span class="float-badge">${chestTotal}</span>` : ''}
            </button>
            <button class="home-float-btn ${canAdGacha ? 'is-glow' : ''}" id="btn-home-adgacha">
              <span class="hf-ico">🎁</span>
              <span class="hf-lbl">無料ガチャ</span>
              ${canAdGacha ? `<span class="float-badge">!</span>` : ''}
            </button>
            <button class="home-float-btn ${eventActive ? 'is-event' : ''}" id="btn-home-events">
              <span class="hf-ico">⚡</span>
              <span class="hf-lbl">イベント</span>
              ${eventActive ? `<span class="float-badge" style="background:#d46bff;">ON</span>` : ''}
            </button>
          </div>
        </div>

        <!-- ④ Bottom Hero Loadout Dock & Next Target Progress Bar -->
        <div class="home-bottom-dock">
          <div class="home-hero-card" style="border-color: ${isUnlocked ? charDef.accent : 'rgba(127,149,184,0.5)'};">
            <div class="home-hero-top">
              <div>
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <span class="pixel-num" style="font-size: 12px; color: ${charDef.accent};">${charDef.name}</span>
                  <span class="kit-chip" style="border-color: ${charDef.accent}; color: ${charDef.accent};">
                    CHAR BEST: ${charBest}m
                  </span>
                  ${
                    isSelected
                      ? `<span style="font-size: 10px; color: var(--lime); font-weight: bold;">★出撃編成中</span>`
                      : !isUnlocked
                        ? `<span style="font-size: 10px; color: var(--danger); font-weight: bold;">🔒未解放プレビュー</span>`
                        : ''
                  }
                </div>
                <div style="font-size: 10px; color: var(--text-dim); margin-top: 2px;">${charDef.roleLabel}</div>
              </div>

              <div>
                ${
                  isUnlocked
                    ? `<div class="pixel-num" style="font-size: 8.5px; color: var(--lime); text-align: right;">
                        CR LV ${totalLv}<br/>SP LV ${spLv}
                      </div>`
                    : `<button
                        class="icon-btn"
                        id="btn-home-unlock-char"
                        style="border-color: var(--gold); color: var(--gold); padding: 5px 9px;"
                        ${save.bits >= charDef.unlockCost ? '' : 'disabled'}
                      >
                        🔒 解放 (◆${formatNum(charDef.unlockCost)})
                      </button>`
                }
              </div>
            </div>

            <div class="char-kit-tags" style="margin-top: 4px;">
              <span class="kit-chip">通常: ${priName}</span>
              <span class="kit-chip">技1: ${s1.code}</span>
              <span class="kit-chip">技2: ${s2.code}</span>
              <span class="kit-chip">技3: ${s3.code}</span>
            </div>

            <div class="home-mini-stats" style="margin-top: 4px;">
              <span>ATK <strong>${formatNum(ps.atk)}</strong></span>
              <span>HP <strong>${formatNum(ps.hp)}</strong></span>
              <span>会心 <strong>${(ps.critChance * 100).toFixed(1)}%</strong></span>
              <span>軽減 <strong>${(ps.damageReduction * 100).toFixed(1)}%</strong></span>
            </div>
          </div>

          <button class="home-next-target" id="btn-home-next-target">
            <div class="hnt-bar" style="width: ${nextTarget.pct.toFixed(1)}%;"></div>
            <div class="hnt-content">
              <span class="pixel-num" style="color: #ffe047; font-size: 8.5px;">NEXT</span>
              <span class="hnt-title">${nextTarget.title}</span>
              <span class="pixel-num hnt-prog">${nextTarget.current}m / ${nextTarget.target}m</span>
            </div>
          </button>
        </div>

        ${this.buildBottomNavHtml('home', save)}
        ${this.buildHomeSubModalHtml(save)}
      </div>
    `;

    // Cycle characters on HOME stage
    const cycleChar = (dir: -1 | 1) => {
      const idx = CHARACTERS.findIndex((c) => c.id === stageCharId);
      const nextIdx = (idx + dir + CHARACTERS.length) % CHARACTERS.length;
      this.engine.setHomeStageCharacter(CHARACTERS[nextIdx].id);
    };
    this.root.querySelector('#btn-home-prev-char')?.addEventListener('click', () => cycleChar(-1));
    this.root.querySelector('#btn-home-next-char')?.addEventListener('click', () => cycleChar(1));
    this.root.querySelector('#btn-home-unlock-char')?.addEventListener('click', () => {
      this.engine.unlockCharacter(stageCharId);
    });

    // Open sub-modals
    const openModal = (m: typeof this.homeModal) => {
      this.homeModal = m;
      this.renderedKey = '';
      this.renderTitle(this.engine.getSave());
    };
    this.root.querySelector('#btn-home-settings')?.addEventListener('click', () => openModal('settings'));
    this.root.querySelector('#btn-home-top-best')?.addEventListener('click', () => openModal('records'));
    this.root.querySelector('#btn-home-records')?.addEventListener('click', () => openModal('records'));
    this.root.querySelector('#btn-home-next-target')?.addEventListener('click', () => openModal('records'));
    this.root.querySelector('#btn-home-chests')?.addEventListener('click', () => openModal('chests'));
    this.root.querySelector('#btn-home-adgacha')?.addEventListener('click', () => openModal('chests'));
    this.root.querySelector('#btn-home-missions')?.addEventListener('click', () => openModal('missions'));
    this.root.querySelector('#btn-home-events')?.addEventListener('click', () => openModal('events'));

    // Close sub-modal
    this.root.querySelector('#btn-close-home-modal')?.addEventListener('click', () => openModal('none'));
    this.root.querySelector('#home-modal-backdrop')?.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) openModal('none');
    });

    // Settings modal bindings
    this.root.querySelector('#btn-sound-toggle')?.addEventListener('click', () => this.engine.toggleSound());
    this.root.querySelector('#btn-vfx-toggle')?.addEventListener('click', () => this.engine.cycleVfxIntensity());
    this.root.querySelector('#btn-home-test-grant')?.addEventListener('click', () => {
      this.engine.grantTestResources();
    });
    this.root.querySelector('#btn-home-reset-save')?.addEventListener('click', () => {
      if (window.confirm('セーブデータと全スキルツリーを初期化しますか？')) {
        this.homeModal = 'none';
        this.engine.resetAllProgress();
      }
    });

    // Depth milestone claim bindings
    this.root.querySelectorAll<HTMLButtonElement>('[data-claim-ms]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.claimMs || '';
        this.engine.claimDepthMilestone(id);
      });
    });
    this.root.querySelector('#btn-claim-all-ms')?.addEventListener('click', () => {
      this.engine.claimAllDepthMilestones();
    });

    // Chests & Gacha modal bindings
    this.root.querySelectorAll<HTMLButtonElement>('[data-open-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.openChest as ChestRarity;
        const count = Number(btn.dataset.chestCount || '1');
        this.engine.openChest(rarity, count);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.buyChest as ChestRarity;
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.buyChest(rarity, curr);
      });
    });
    this.root.querySelector('#btn-daily-ad-chest')?.addEventListener('click', () => {
      this.engine.claimDailyAdChest();
    });
    this.root.querySelector('#btn-close-gacha-res')?.addEventListener('click', () => {
      this.engine.clearLastGachaItems();
    });

    // Events modal bindings
    this.root.querySelectorAll<HTMLButtonElement>('[data-home-event]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setEventDropMode(btn.dataset.homeEvent as EventDropMode);
      });
    });

    this.bindBottomNavEvents();
  }

  // =========================================================
  // DEDICATED GLOBAL UPGRADES SCREEN (500 Lv + Scroll Preservation!)
  // =========================================================
  private renderGlobalUpgradesScreen(save: SaveData): void {
    const prevPanel = this.root.querySelector('#global-upgrade-panel') as HTMLElement | null;
    if (prevPanel) {
      this.globalScrollTop = prevPanel.scrollTop;
    }

    const isBuyTut = this.lastTutHighlight === 'meta_buy_upgrade';
    let highlightedFirstBuy = false;

    const cardsHtml = UPGRADE_DEFS.map((def) => {
      const lv = save.upgrades[def.id];
      const isMax = lv >= def.maxLevel;
      const cost1 = getUpgradeCost(def, lv);
      const bulk10 = calcUpgradeBulk(def, lv, save.bits, 10);
      const bulkMax = calcUpgradeBulk(def, lv, save.bits, def.maxLevel);
      const canBuy1 = !isMax && save.bits >= cost1;
      const shouldPulse = isBuyTut && canBuy1 && !highlightedFirstBuy;
      if (shouldPulse) highlightedFirstBuy = true;
      return `
        <div class="upgrade-item">
          <div>
            <div class="upgrade-top">
              <span class="upgrade-name">${def.name}</span>
              <span class="upgrade-lv">LV ${lv} / ${def.maxLevel}</span>
            </div>
            <div class="upgrade-desc">${def.description}<br/><strong>${def.effectText(lv)}</strong></div>
          </div>
          <div class="bulk-btn-row" style="margin-top: 4px;">
            <button
              class="upgrade-buy-btn ${shouldPulse ? 'tut-highlight' : ''}"
              data-upgrade="${def.id}"
              data-buy-count="1"
              ${canBuy1 ? '' : 'disabled'}
            >
              ${isMax ? 'MAX' : `+1 (◆${formatNum(cost1)})`}
            </button>
            <button
              class="upgrade-buy-btn"
              data-upgrade="${def.id}"
              data-buy-count="10"
              ${isMax || bulk10.levelsToBuy === 0 ? 'disabled' : ''}
            >
              ${isMax ? 'MAX' : `+${bulk10.levelsToBuy || 10} (◆${bulk10.totalCost ? formatNum(bulk10.totalCost) : '-'})`}
            </button>
            <button
              class="upgrade-buy-btn"
              data-upgrade="${def.id}"
              data-buy-count="500"
              ${isMax || bulkMax.levelsToBuy === 0 ? 'disabled' : ''}
            >
              ${isMax ? 'MAX' : `+MAX (+${bulkMax.levelsToBuy})`}
            </button>
          </div>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="app-shell interactive">
        <div class="app-viewport" id="global-upgrade-panel">
          <div class="modal-panel wide-modal shell-inner-panel">
            ${this.buildMetaTutorialBannerHtml()}
            <div class="upgrade-header">
              <div>
                <div class="pixel-num" style="color: var(--cyan); font-size: 13px;">GLOBAL CORE // 共通強化 (MAX 500)</div>
                <div style="font-size: 12px; color: var(--text-dim);">全キャラクターに常時適用される基礎能力強化（コツコツ積み上げ型）</div>
              </div>
              <div class="bit-badge">◆ ${formatNum(save.bits)} CREDIT</div>
            </div>

            <div class="upgrade-grid">${cardsHtml}</div>
          </div>
        </div>
        ${this.buildBottomNavHtml('upgrade', save)}
      </div>
    `;

    // Restore scroll position immediately so buying upgrades NEVER jumps back to top!
    const panelEl = this.root.querySelector('#global-upgrade-panel') as HTMLElement | null;
    if (panelEl) {
      panelEl.scrollTop = this.globalScrollTop;
      panelEl.addEventListener('scroll', () => {
        this.globalScrollTop = panelEl.scrollTop;
      });
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        const count = Number(btn.dataset.buyCount || '1');
        this.engine.buyUpgrade(id, count);
      });
    });
    this.bindBottomNavEvents();
  }

  // =========================================================
  // STORE SCREEN (Chests, Ad Gacha, Game Speed Unlocks, Dev/Test Tools)
  // =========================================================
  private renderStoreScreen(save: SaveData): void {
    const prevPanel = this.root.querySelector('#store-modal-panel') as HTMLElement | null;
    if (prevPanel) {
      this.storeScrollTop = prevPanel.scrollTop;
    }

    const chestSectionHtml = save.unlockedFeatures.gearSystem
      ? this.buildChestGachaPanelHtml(save)
      : `
        <div class="chest-gacha-panel" style="text-align: center; padding: 14px 10px;">
          <div class="pixel-num" style="color: #ffe047; font-size: 11px; margin-bottom: 6px;">🔒 暗号化宝箱ショップ（未解放）</div>
          <div style="font-size: 12px; color: var(--text-dim);">
            深度 <strong>2,000m ボス</strong>を撃破してアーティファクト「CIPHER BREAKER」を獲得すると、<br/>
            1日1回無料広告ガチャ・レア度別宝箱ショップ・装備システムが解放されます！
          </div>
        </div>
      `;

    this.root.innerHTML = `
      <div class="app-shell interactive">
        <div class="app-viewport" id="store-modal-panel">
          <div class="modal-panel wide-modal shell-inner-panel">
            ${this.buildMetaTutorialBannerHtml()}
            <div class="upgrade-header">
              <div>
                <div class="pixel-num" style="color: #ff9f1c; font-size: 13px;">ABYSS STORE // ストア＆ショップ</div>
                <div style="font-size: 11px; color: var(--text-dim);">宝箱ガチャ・倍速解放・各種機能アクセス</div>
              </div>
              <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                <div class="bit-badge">◆ ${formatNum(save.bits)}</div>
                <div class="bit-badge" style="color: #ff9f1c;">★ ${save.cores}</div>
                <div class="bit-badge" style="color: #7ef9ff;">❖ ${save.platinum}</div>
              </div>
            </div>

            ${chestSectionHtml}

            <div class="pause-section" style="margin-top: 10px;">
              <div class="pause-sec-title">GAME SPEED // 倍速モード解放</div>
              <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 11px;">
                <span class="kit-chip" style="border-color: var(--lime); color: var(--lime);">1.0x 解放済</span>
                <span class="kit-chip" style="border-color: ${save.unlockedFeatures.speedX15 ? 'var(--lime)' : 'var(--text-dim)'}; color: ${save.unlockedFeatures.speedX15 ? 'var(--lime)' : 'var(--text-dim)'};">
                  ${save.unlockedFeatures.speedX15 ? '✓ 1.5x 解放済' : '🔒 1.5x (1000m到達で無料)'}
                </span>
                ${
                  save.unlockedFeatures.speedX20
                    ? `<span class="kit-chip" style="border-color: var(--cyan); color: var(--cyan);">✓ 2.0x 解放済</span>`
                    : `<button class="icon-btn" id="btn-store-spd20-core" style="border-color: #ff9f1c; color: #ffd8a8;" ${save.cores >= 40 ? '' : 'disabled'}>2.0x 解放 (★40 / 3000m無料)</button>
                       <button class="icon-btn" id="btn-store-spd20-plat" style="border-color: #7ef9ff; color: #7ef9ff;" ${save.platinum >= 12 ? '' : 'disabled'}>2.0x (❖12)</button>`
                }
                ${
                  save.unlockedFeatures.speedX30
                    ? `<span class="kit-chip" style="border-color: #ff4d1a; color: #ff4d1a;">✓ 3.0x VIP解放済</span>`
                    : `<button class="icon-btn" id="btn-store-spd30-plat" style="border-color: #ff4d1a; color: #ff94c8;" ${save.platinum >= 30 ? '' : 'disabled'}>⚡ 3.0x 超高速解放 (❖30)</button>`
                }
              </div>
            </div>

            <div class="pause-section" style="margin-top: 10px; border-color: rgba(255,255,255,0.16);">
              <div class="pause-sec-title" style="color: var(--text-dim);">DEV / TEST TOOLS // 開発テスト用</div>
              <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                <button class="icon-btn" id="btn-store-test-grant" style="border-color: rgba(57,255,20,0.5); color: var(--lime);">+TEST通貨支給</button>
                <button class="icon-btn" id="btn-store-reset-save" style="border-color: rgba(255,59,92,0.5); color: var(--danger);">セーブ初期化</button>
              </div>
            </div>
          </div>
        </div>
        ${this.buildBottomNavHtml('store', save)}
      </div>
    `;

    const panelEl = this.root.querySelector('#store-modal-panel') as HTMLElement | null;
    if (panelEl) {
      panelEl.scrollTop = this.storeScrollTop;
      panelEl.addEventListener('scroll', () => {
        this.storeScrollTop = panelEl.scrollTop;
      });
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-open-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.openChest as ChestRarity;
        const count = Number(btn.dataset.chestCount || '1');
        this.engine.openChest(rarity, count);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.buyChest as ChestRarity;
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.buyChest(rarity, curr);
      });
    });
    this.root.querySelector('#btn-daily-ad-chest')?.addEventListener('click', () => {
      this.engine.claimDailyAdChest();
    });
    this.root.querySelector('#btn-close-gacha-res')?.addEventListener('click', () => {
      this.engine.clearLastGachaItems();
    });
    this.root.querySelector('#btn-store-spd20-core')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x20', 'cores');
    });
    this.root.querySelector('#btn-store-spd20-plat')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x20', 'platinum');
    });
    this.root.querySelector('#btn-store-spd30-plat')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x30', 'platinum');
    });
    this.root.querySelector('#btn-store-test-grant')?.addEventListener('click', () => {
      this.engine.grantTestResources();
    });
    this.root.querySelector('#btn-store-reset-save')?.addEventListener('click', () => {
      if (window.confirm('セーブデータと全スキルツリーを初期化しますか？')) {
        this.engine.resetAllProgress();
      }
    });
    this.bindBottomNavEvents();
  }

  // =========================================================
  // EQUIPMENT / ACCESSORIES SCREEN (2-Step: Slot Overview -> Item Picker!)
  // =========================================================
  private buildChestGachaPanelHtml(save: SaveData): string {
    const canAdFree = this.engine.canClaimDailyAdChest();
    const lastItems = this.engine.getLastGachaItems();

    const chestCardsHtml = CHEST_RARITIES.map((rarity) => {
      const meta = CHEST_META[rarity];
      const count = save.chests[rarity] ?? 0;
      const coreRemain = this.engine.getSpecialChestRemainingToday(rarity);
      const canBuyCore = coreRemain > 0 && save.cores >= meta.cores;
      const canBuyPlat = save.platinum >= meta.platinum;
      return `
        <div class="chest-card" style="border-color: ${meta.color}; box-shadow: 0 0 10px ${meta.glow};">
          <div class="chest-card-head">
            <span style="color: ${meta.color};">📦 ${meta.label}</span>
            <span style="color: var(--text-main);">×${count}</span>
          </div>
          <div style="font-size: 8px; color: var(--text-dim);">${meta.oddsSummary}</div>
          <div class="chest-btn-row">
            <button class="icon-btn" data-open-chest="${rarity}" data-chest-count="1" style="border-color: ${meta.color}; color: ${meta.color};" ${count > 0 ? '' : 'disabled'}>1開封</button>
            <button class="icon-btn" data-open-chest="${rarity}" data-chest-count="${Math.max(1, count)}" style="border-color: var(--lime); color: var(--lime);" ${count > 1 ? '' : 'disabled'}>全開</button>
          </div>
          <div class="chest-btn-row">
            <button class="icon-btn" data-buy-chest="${rarity}" data-pay-curr="cores" style="border-color: #ff9f1c; color: #ff9f1c;" ${canBuyCore ? '' : 'disabled'}>
              ${coreRemain > 0 ? `買★${meta.cores} (残${coreRemain})` : '★本日上限'}
            </button>
            <button class="icon-btn" data-buy-chest="${rarity}" data-pay-curr="platinum" style="border-color: #7ef9ff; color: #7ef9ff;" ${canBuyPlat ? '' : 'disabled'}>買❖${meta.platinum}</button>
          </div>
        </div>
      `;
    }).join('');

    const resultHtml =
      lastItems.length > 0
        ? `
          <div class="gacha-result-box">
            <div class="gear-filter-top">
              <span style="font-size: 11px; color: #e8a6ff; font-weight: bold;">★ 宝箱開封結果 (${lastItems.length}個獲得！)</span>
              <button class="icon-btn" id="btn-close-gacha-res">閉じる</button>
            </div>
            <div class="gacha-result-grid">
              ${lastItems
                .map((item) => {
                  const st = GEAR_RARITY_STYLES[item.rarity];
                  const stats = formatGearStatsSummary(item).join(' / ');
                  const slotJa = GEAR_SLOT_LABELS[item.slot].ja;
                  return `
                    <div class="gacha-res-item" style="border-color: ${st.color}; background: ${st.bg};">
                      <div style="display: flex; justify-content: space-between; font-size: 9px;">
                        <span style="color: ${st.color}; font-weight: bold;">[${st.jaLabel}]</span>
                        <span style="color: var(--text-dim);">${slotJa}</span>
                      </div>
                      <div style="color: ${st.color}; font-weight: bold;">${item.name}</div>
                      <div style="color: var(--text-main); font-size: 9px;">${stats}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        : '';

    return `
      <div class="chest-gacha-panel">
        <div class="gear-filter-top">
          <span style="font-size: 11px; color: #ffe047; font-weight: bold;">
            📦 レア度別宝箱ガチャ（二段確率抽選：箱レア度 → 中身レア度）
          </span>
          <button
            class="icon-btn"
            id="btn-daily-ad-chest"
            style="border-color: ${canAdFree ? 'var(--lime)' : 'rgba(255,255,255,0.2)'}; color: ${canAdFree ? 'var(--lime)' : 'var(--text-dim)'};"
            ${canAdFree ? '' : 'disabled'}
          >
            ${canAdFree ? '▶ 広告で1日1回無料ガチャ' : '無料広告ガチャ: 本日済'}
          </button>
        </div>
        <div class="chest-cards-row">${chestCardsHtml}</div>
        ${resultHtml}
      </div>
    `;
  }

  private renderEquipmentScreen(save: SaveData): void {
    const prevPanel = this.root.querySelector('#equip-modal-panel') as HTMLElement | null;
    if (prevPanel) {
      this.equipScrollTop = prevPanel.scrollTop;
    }

    const activeCharDef = getCharacterDef(this.viewingChar);
    const charEquipped = save.equippedGearByChar[this.viewingChar];

    // === STEP 2: SLOT ITEM PICKER VIEW ===
    if (this.selectedGearSlot !== null) {
      const slot = this.selectedGearSlot;
      const slotInfo = GEAR_SLOT_LABELS[slot];
      const equippedUid = charEquipped[slot];
      const equippedItem = equippedUid
        ? save.gearInventory.find((g) => g.uid === equippedUid)
        : null;

      const allSlotItems = save.gearInventory.filter((g) => g.slot === slot);
      const selectedStats = [...this.equipStatFilters];
      const hasStatFilter = selectedStats.length > 0;

      const filteredSlotItems = hasStatFilter
        ? allSlotItems.filter((g) => {
            if (this.equipFilterLogic === 'and') {
              return selectedStats.every((k) => (g.stats[k] ?? 0) > 0);
            }
            return selectedStats.some((k) => (g.stats[k] ?? 0) > 0);
          })
        : allSlotItems;

      const slotItems = [...filteredSlotItems].sort((a, b) => {
        if (hasStatFilter) {
          const sumA = selectedStats.reduce((acc, k) => acc + (a.stats[k] ?? 0), 0);
          const sumB = selectedStats.reduce((acc, k) => acc + (b.stats[k] ?? 0), 0);
          if (Math.abs(sumB - sumA) > 0.001) return sumB - sumA;
        }
        const rDiff = GEAR_RARITY_STYLES[b.rarity].order - GEAR_RARITY_STYLES[a.rarity].order;
        if (rDiff !== 0) return rDiff;
        return (b.rollQuality ?? 50) - (a.rollQuality ?? 50);
      });

      const statKeysOrder: GearStatKey[] = [
        'atkPct',
        'hpPct',
        'spdPct',
        'critPct',
        'defPct',
        'sklPct',
        'bitPct'
      ];
      const statFilterChipsHtml = statKeysOrder
        .map((k) => {
          const active = this.equipStatFilters.has(k);
          return `<button class="slot-sw-btn ${active ? 'active' : ''}" data-gear-stat-toggle="${k}">${GEAR_STAT_LABELS[k]}</button>`;
        })
        .join('');

      const filterPanelHtml = `
        <div class="gear-filter-panel">
          <div class="gear-filter-top">
            <span style="font-size: 11px; color: var(--cyan); font-weight: bold;">
              効果で絞り込み＆並び替え (${slotItems.length}/${allSlotItems.length}件${hasStatFilter ? '・選択効果の合計値順' : '・レア度順'})
            </span>
            <div class="gear-logic-toggle">
              <button
                class="slot-sw-btn ${this.equipFilterLogic === 'and' ? 'active' : ''}"
                data-gear-logic="and"
                title="選んだ効果をすべて持っている装備だけ表示"
              >
                すべて含む (AND)
              </button>
              <button
                class="slot-sw-btn ${this.equipFilterLogic === 'or' ? 'active' : ''}"
                data-gear-logic="or"
                title="選んだ効果のどれか1つでも持つ装備を表示"
              >
                いずれか含む (OR)
              </button>
              ${
                hasStatFilter
                  ? `<button class="icon-btn" id="btn-gear-stat-clear" style="padding: 2px 7px; font-size: 9px; border-color: var(--danger); color: var(--danger);">解除</button>`
                  : ''
              }
            </div>
          </div>
          <div class="gear-stat-chips">${statFilterChipsHtml}</div>
        </div>
      `;

      const currentBoxHtml = equippedItem
        ? (() => {
            const st = GEAR_RARITY_STYLES[equippedItem.rarity];
            const accTrait = equippedItem.accessoryTrait
              ? formatAccessoryTrait(equippedItem.accessoryTrait)
              : '';
            const cursed = equippedItem.cursedEffectId
              ? CURSED_EFFECTS[equippedItem.cursedEffectId]
              : null;
            const cursedVals = getCursedItemValues(equippedItem);
            return `
              <div class="gear-inv-card ${equippedItem.rarity === 'cursed' ? 'is-cursed' : ''}" style="border-color: ${st.color}; background: ${st.bg}; box-shadow: 0 0 12px ${st.glow}; margin-bottom: 10px;">
                <div>
                  <div class="gear-slot-head">
                    <span class="gear-rarity-pill" style="color: ${st.color}; border-color: ${st.color};">装着中 // ${st.jaLabel}</span>
                    <button class="gear-mini-btn" data-gear-unequip="${slot}" style="flex: 0 0 auto; padding: 3px 10px;">外す</button>
                  </div>
                  <div class="gear-item-name" style="color: ${st.color}; margin-top: 3px;">${equippedItem.name}</div>
                  <div class="gear-stat-list">${formatGearStatsSummary(equippedItem).map((l) => `<span>${l}</span>`).join('')}</div>
                  ${accTrait ? `<div class="gear-acc-trait-box" style="margin-top: 4px;">✦ ${accTrait}</div>` : ''}
                  ${
                    cursed && cursedVals
                      ? `<div class="gear-cursed-detail">
                          <div style="color: #ffd43b;">${cursed.formatBonus(cursedVals)}</div>
                          <div style="color: #ff5c77;">${cursed.formatDemerit(cursedVals)}</div>
                        </div>`
                      : ''
                  }
                </div>
              </div>
            `;
          })()
        : `<div class="gear-summary-box" style="margin-bottom: 10px; font-size: 12px; color: var(--text-dim);">
            現在この部位（${slotInfo.ja}）には何も装着されていません。下の所持アイテムから選択してください。
          </div>`;

      const itemsHtml =
        slotItems.length === 0
          ? `<div style="text-align: center; padding: 26px 12px; color: var(--text-dim); font-size: 12px;">
              ${
                hasStatFilter
                  ? `選択した効果条件（${this.equipFilterLogic === 'and' ? 'すべて含む' : 'いずれか含む'}）に一致する装備がありません。<br/><button class="icon-btn" id="btn-gear-stat-clear-empty" style="margin-top: 8px;">絞り込みを解除する</button>`
                  : `「${slotInfo.ja}」に装着できるアイテムを所持していません。<br/>${slot === 'special' ? '特別なイベントアイテム専用の空き枠です。' : '10万mごとの抽選や通常ドロップ（レア0.01%）で入手できます。'}`
              }
            </div>`
          : slotItems
              .map((item) => {
                const st = GEAR_RARITY_STYLES[item.rarity];
                const isEq = equippedUid === item.uid;
                const statLines = formatGearStatsSummary(item);
                const accTraitText = item.accessoryTrait
                  ? formatAccessoryTrait(item.accessoryTrait)
                  : '';
                const cursed = item.cursedEffectId ? CURSED_EFFECTS[item.cursedEffectId] : null;
                const cursedVals = getCursedItemValues(item);
                const q = item.rollQuality ?? 50;
                const rollBadge =
                  q >= 88
                    ? `<span style="font-size: 9px; color: #39ff14; font-weight: bold;">★GOD ROLL</span>`
                    : q >= 68
                      ? `<span style="font-size: 9px; color: #ffe047; font-weight: bold;">▲上振れ</span>`
                      : '';
                return `
                  <div class="gear-inv-card ${item.rarity === 'cursed' ? 'is-cursed' : ''} ${isEq ? 'is-equipped' : ''}" style="border-color: ${st.color}; background: ${st.bg}; box-shadow: 0 0 10px ${st.glow};">
                    <div>
                      <div class="gear-slot-head">
                        <span class="gear-rarity-pill" style="color: ${st.color}; border-color: ${st.color};">${st.jaLabel}</span>
                        <div style="display: flex; gap: 4px; align-items: center;">
                          ${rollBadge}
                          ${isEq ? '<span style="font-size: 10px; color: var(--lime); font-weight: bold;">★装着中</span>' : ''}
                        </div>
                      </div>
                      <div class="gear-item-name" style="color: ${st.color}; margin-top: 3px;">${item.name}</div>
                      <div class="gear-stat-list">${statLines.map((l) => `<span>${l}</span>`).join('')}</div>
                      ${accTraitText ? `<div class="gear-acc-trait-box" style="margin-top: 4px;">✦ ランダム効果: ${accTraitText}</div>` : ''}
                      ${
                        cursed && cursedVals
                          ? `<div class="gear-cursed-detail">
                              <div style="color: #ffd43b;">${cursed.formatBonus(cursedVals)}</div>
                              <div style="color: #ff5c77;">${cursed.formatDemerit(cursedVals)}</div>
                            </div>`
                          : ''
                      }
                    </div>
                    <div class="gear-card-actions">
                      ${
                        isEq
                          ? `<button class="gear-mini-btn" data-gear-unequip="${item.slot}">外す</button>`
                          : `<button class="gear-mini-btn equip" data-gear-equip="${item.uid}" style="border-color: ${st.color}; color: ${st.color};">装着する</button>`
                      }
                      <button class="gear-mini-btn salvage" data-gear-salvage="${item.uid}">分解 (+◆${st.salvageBits})</button>
                    </div>
                  </div>
                `;
              })
              .join('');

      this.root.innerHTML = `
        <div class="app-shell interactive">
          <div class="app-viewport" id="equip-modal-panel">
            <div class="modal-panel wide-modal shell-inner-panel">
              ${this.buildCharSubTabsHtml('gear', save)}
              <div class="upgrade-header">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <button class="icon-btn" id="btn-gear-back-slots" style="padding: 6px 10px;">◀ 部位一覧</button>
                  <div>
                    <div class="pixel-num" style="color: #ffe047; font-size: 12px;">${activeCharDef.name} // ${slotInfo.ja} [${slotInfo.code}]</div>
                    <div style="font-size: 11px; color: var(--text-dim);">所持数: ${allSlotItems.length}個</div>
                  </div>
                </div>
                <div class="bit-badge">◆ ${formatNum(save.bits)}</div>
              </div>

              ${currentBoxHtml}
              ${filterPanelHtml}
              <div class="gear-inv-grid">${itemsHtml}</div>

              <div class="btn-row" style="margin-top: 12px;">
                <button class="cyber-btn primary" id="btn-gear-back-slots-btm">◀ 部位一覧に戻る</button>
              </div>
            </div>
          </div>
          ${this.buildBottomNavHtml('character', save)}
        </div>
      `;

      const panelEl = this.root.querySelector('#equip-modal-panel') as HTMLElement | null;
      if (panelEl) {
        panelEl.scrollTop = this.equipScrollTop;
        panelEl.addEventListener('scroll', () => {
          this.equipScrollTop = panelEl.scrollTop;
        });
      }

      const goBack = () => {
        this.selectedGearSlot = null;
        this.equipStatFilters.clear();
        this.equipScrollTop = 0;
        this.renderedKey = '';
        this.renderEquipmentScreen(this.engine.getSave());
      };
      this.root.querySelector('#btn-gear-back-slots')?.addEventListener('click', goBack);
      this.root.querySelector('#btn-gear-back-slots-btm')?.addEventListener('click', goBack);

      this.root.querySelectorAll<HTMLButtonElement>('[data-gear-stat-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.gearStatToggle as GearStatKey;
          if (this.equipStatFilters.has(key)) {
            this.equipStatFilters.delete(key);
          } else {
            this.equipStatFilters.add(key);
          }
          this.renderedKey = '';
          this.renderEquipmentScreen(this.engine.getSave());
        });
      });
      this.root.querySelectorAll<HTMLButtonElement>('[data-gear-logic]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.equipFilterLogic = btn.dataset.gearLogic as 'and' | 'or';
          this.renderedKey = '';
          this.renderEquipmentScreen(this.engine.getSave());
        });
      });
      const clearStatFilters = () => {
        this.equipStatFilters.clear();
        this.renderedKey = '';
        this.renderEquipmentScreen(this.engine.getSave());
      };
      this.root.querySelector('#btn-gear-stat-clear')?.addEventListener('click', clearStatFilters);
      this.root.querySelector('#btn-gear-stat-clear-empty')?.addEventListener('click', clearStatFilters);

      this.root.querySelectorAll<HTMLButtonElement>('[data-gear-equip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.equipGear(this.viewingChar, btn.dataset.gearEquip || '');
        });
      });
      this.root.querySelectorAll<HTMLButtonElement>('[data-gear-unequip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.unequipGear(this.viewingChar, btn.dataset.gearUnequip as GearSlot);
        });
      });
      this.root.querySelectorAll<HTMLButtonElement>('[data-gear-salvage]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.salvageGear(btn.dataset.gearSalvage || '');
        });
      });
      this.bindBottomNavEvents();
      return;
    }

    // === STEP 1: 6-SLOT OVERVIEW (Per-Character Tabs + My Sets + Clickable Slots!) ===
    const bonuses = aggregateEquippedGear(save.gearInventory, charEquipped);

    const charTabsHtml = CHARACTERS.map((c) => {
      const active = c.id === this.viewingChar;
      const isSelected = c.id === save.selectedChar;
      const eqCount = GEAR_SLOTS.filter((s) => Boolean(save.equippedGearByChar[c.id][s])).length;
      return `
        <button
          class="char-tab-btn ${active ? 'active' : ''}"
          data-equip-char="${c.id}"
          style="${active ? `border-color: ${c.accent}; color: ${c.accent};` : ''}"
        >
          <span>${c.name}${isSelected ? ' ★' : ''}</span>
          <span style="font-size: 8px; opacity: 0.85;">装備 ${eqCount}/6</span>
        </button>
      `;
    }).join('');

    const expandCoreCost = getPresetExpandCoreCost(save.maxGearPresets);
    const expandPlatCost = getPresetExpandPlatinumCost(save.maxGearPresets);
    const canExpandCore =
      save.maxGearPresets < MAX_GEAR_PRESETS_LIMIT && save.cores >= expandCoreCost;
    const canExpandPlat =
      save.maxGearPresets < MAX_GEAR_PRESETS_LIMIT && save.platinum >= expandPlatCost;

    const presetsHtml = save.gearPresets
      .map((preset, idx) => {
        const count = GEAR_SLOTS.filter((s) => Boolean(preset.gear[s])).length;
        return `
          <div class="gear-preset-chip">
            <div class="gear-preset-head">
              <span class="pixel-num" style="font-size: 9px; color: var(--cyan);">${preset.name}</span>
              <span style="font-size: 10px; color: var(--text-dim);">${count}/6</span>
            </div>
            <div class="gear-preset-btns">
              <button class="slot-sw-btn active" data-preset-apply="${idx}" ${count === 0 ? 'disabled' : ''}>装着</button>
              <button class="slot-sw-btn" data-preset-save="${idx}">登録</button>
            </div>
          </div>
        `;
      })
      .join('');

    const renderSlotCard = (slot: GearSlot, isSpecialSlot = false): string => {
      const uid = charEquipped[slot];
      const item = uid ? save.gearInventory.find((g) => g.uid === uid) : null;
      const slotInfo = GEAR_SLOT_LABELS[slot];
      const ownedCount = save.gearInventory.filter((g) => g.slot === slot).length;

      if (!item) {
        return `
          <button class="gear-slot-card slot-clickable empty ${isSpecialSlot ? 'special-slot-empty' : ''}" data-open-gear-slot="${slot}">
            <div class="gear-slot-head">
              <span class="gear-slot-tag" style="${isSpecialSlot ? 'color: #d46bff;' : ''}">
                ${isSpecialSlot ? '★ 別枠: ' : ''}${slotInfo.ja} [${slotInfo.code}]
              </span>
              <span class="gear-owned-pill">所持 ${ownedCount}</span>
            </div>
            <div style="font-size: 11px; color: var(--text-dim); padding: 6px 0; text-align: left;">
              ${isSpecialSlot ? '特別なアイテム専用枠（タップして確認）' : '未装着 — タップして装備を選択 ▶'}
            </div>
          </button>
        `;
      }
      const st = GEAR_RARITY_STYLES[item.rarity];
      const statLines = formatGearStatsSummary(item);
      const accTraitText = item.accessoryTrait ? formatAccessoryTrait(item.accessoryTrait) : '';
      const cursed = item.cursedEffectId ? CURSED_EFFECTS[item.cursedEffectId] : null;
      return `
        <button class="gear-slot-card slot-clickable ${item.rarity === 'cursed' ? 'is-cursed' : ''}" data-open-gear-slot="${slot}" style="border-color: ${st.color}; background: ${st.bg}; box-shadow: 0 0 12px ${st.glow};">
          <div class="gear-slot-head">
            <span class="gear-slot-tag" style="${isSpecialSlot ? 'color: #d46bff;' : ''}">
              ${isSpecialSlot ? '★別枠: ' : ''}${slotInfo.ja}
            </span>
            <span class="gear-rarity-pill" style="color: ${st.color}; border-color: ${st.color};">${st.jaLabel}</span>
          </div>
          <div class="gear-item-name" style="color: ${st.color}; text-align: left;">${item.name}</div>
          <div class="gear-stat-list" style="text-align: left;">${statLines.map((l) => `<span>${l}</span>`).join('')}</div>
          ${accTraitText ? `<div class="gear-acc-trait-box" style="text-align: left;">✦ ${accTraitText}</div>` : ''}
          ${cursed ? `<div class="gear-cursed-mini" style="text-align: left;">${cursed.title}</div>` : ''}
          <div class="gear-slot-foot">
            <span>所持 ${ownedCount}個</span>
            <span style="color: var(--cyan);">変更する ▶</span>
          </div>
        </button>
      `;
    };

    const equippedNormalSlotsHtml = NORMAL_GEAR_SLOTS.map((slot) => renderSlotCard(slot, false)).join('');
    const equippedSpecialSlotHtml = renderSlotCard('special', true);

    const totalParts: string[] = [];
    if (bonuses.atkPct > 0) totalParts.push(`ATK +${bonuses.atkPct.toFixed(1)}%`);
    if (bonuses.hpPct > 0) totalParts.push(`HP +${bonuses.hpPct.toFixed(1)}%`);
    if (bonuses.spdPct > 0) totalParts.push(`速度 +${bonuses.spdPct.toFixed(1)}%`);
    if (bonuses.critPct > 0) totalParts.push(`会心 +${bonuses.critPct.toFixed(1)}%`);
    if (bonuses.defPct > 0) totalParts.push(`軽減 +${bonuses.defPct.toFixed(1)}%`);
    if (bonuses.sklPct > 0) totalParts.push(`スキル +${bonuses.sklPct.toFixed(1)}%`);
    if (bonuses.bitPct > 0) totalParts.push(`CREDIT +${bonuses.bitPct.toFixed(1)}%`);

    const activeAccTraitsHtml = (Object.keys(bonuses.accessoryTraits) as AccessoryTraitId[])
      .map((tid) => {
        const val = bonuses.accessoryTraits[tid] ?? 0;
        if (val <= 0) return '';
        const def = ACCESSORY_TRAITS[tid];
        return `<div class="gear-acc-trait-box">✦ アクセ特殊効果 [${def.name}]: ${def.formatText(val)}</div>`;
      })
      .join('');

    const cursedWarningsHtml = [...bonuses.cursedEffects.entries()]
      .map(([cid, vals]) => {
        const c = CURSED_EFFECTS[cid];
        return `
          <div class="cursed-active-box">
            <strong style="color: #ff1744;">${c.title}</strong>
            <div style="color: #ffd43b;">${c.formatBonus(vals)}</div>
            <div style="color: #ff5c77;">${c.formatDemerit(vals)}</div>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="app-shell interactive">
        <div class="app-viewport" id="equip-modal-panel">
          <div class="modal-panel wide-modal shell-inner-panel">
            ${this.buildMetaTutorialBannerHtml()}
            ${this.buildCharSubTabsHtml('gear', save)}
            <div class="upgrade-header">
              <div>
                <div class="pixel-num" style="color: #ffe047; font-size: 13px;">GEAR & ACCESSORIES // 装備 (${activeCharDef.name})</div>
                <div style="font-size: 11px; color: var(--text-dim);">
                  キャラごとに自由に装着可能・部位をタップして選択（総所持: ${save.gearInventory.length}個）
                </div>
              </div>
              <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                <div class="bit-badge">◆ ${formatNum(save.bits)}</div>
                <div class="bit-badge" style="color: #ff9f1c;">★ ${save.cores}</div>
                <div class="bit-badge" style="color: #7ef9ff;">❖ ${save.platinum}</div>
              </div>
            </div>

            <div class="char-tabs-row compact" style="margin-bottom: 8px;">${charTabsHtml}</div>

            ${this.buildChestGachaPanelHtml(save)}

            <div class="gear-presets-panel">
              <div class="gear-filter-top">
                <span style="font-size: 11px; color: #ffe047; font-weight: bold;">
                  装備マイセット (${save.gearPresets.length} / ${MAX_GEAR_PRESETS_LIMIT}枠)
                </span>
                ${
                  save.maxGearPresets < MAX_GEAR_PRESETS_LIMIT
                    ? `<div style="display: flex; gap: 4px;">
                        <button class="icon-btn" id="btn-expand-presets-core" style="border-color: #ff9f1c; color: #ff9f1c;" ${canExpandCore ? '' : 'disabled'}>+1枠 (★${expandCoreCost})</button>
                        <button class="icon-btn" id="btn-expand-presets-plat" style="border-color: #7ef9ff; color: #7ef9ff;" ${canExpandPlat ? '' : 'disabled'}>+1枠 (❖${expandPlatCost})</button>
                      </div>`
                    : `<span style="font-size: 10px; color: var(--lime);">MAX枠解放済み</span>`
                }
              </div>
              <div class="gear-presets-row">${presetsHtml}</div>
            </div>

            <div class="gear-slots-grid">${equippedNormalSlotsHtml}</div>
            <div class="gear-cursed-slot-row">${equippedSpecialSlotHtml}</div>

            <div class="gear-summary-box">
              <div style="font-size: 11px; color: var(--cyan); font-weight: bold;">
                合計装備ボーナス: ${totalParts.length > 0 ? totalParts.join(' / ') : 'なし（各部位をタップして装備を装着）'}
              </div>
              ${activeAccTraitsHtml}
              ${cursedWarningsHtml}
            </div>

            <div class="gear-event-bar">
              <span style="font-size: 11px; color: var(--text-dim);">イベント状態(テスト切替):</span>
              <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                <button class="slot-sw-btn ${save.activeEventMode === 'none' ? 'active' : ''}" data-event-mode="none">通常</button>
                <button class="slot-sw-btn ${save.activeEventMode === 'special_event' ? 'active' : ''}" data-event-mode="special_event">特殊イベント(EPIC/LEG)</button>
                <button class="slot-sw-btn ${save.activeEventMode === 'cursed_event' ? 'active' : ''}" data-event-mode="cursed_event">超特殊(CURSED)</button>
              </div>
              <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                <button class="icon-btn" id="btn-test-gear-roll" style="border-color: #ffe047; color: #ffe047;">+10万mテスト抽選</button>
                <button class="icon-btn" id="btn-test-gear-all" style="border-color: #ff4d1a; color: #ff4d1a;">+全レア度サンプル</button>
              </div>
            </div>
          </div>
        </div>
        ${this.buildBottomNavHtml('character', save)}
      </div>
    `;

    const panelEl = this.root.querySelector('#equip-modal-panel') as HTMLElement | null;
    if (panelEl) {
      panelEl.scrollTop = this.equipScrollTop;
      panelEl.addEventListener('scroll', () => {
        this.equipScrollTop = panelEl.scrollTop;
      });
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-equip-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewingChar = btn.dataset.equipChar as CharacterId;
        this.renderedKey = '';
        this.renderEquipmentScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-preset-apply]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.presetApply || '0');
        this.engine.applyGearPreset(idx, this.viewingChar);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-preset-save]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.presetSave || '0');
        this.engine.saveGearPreset(idx, this.viewingChar);
      });
    });

    this.root.querySelector('#btn-expand-presets-core')?.addEventListener('click', () => {
      this.engine.expandGearPresets('cores');
    });
    this.root.querySelector('#btn-expand-presets-plat')?.addEventListener('click', () => {
      this.engine.expandGearPresets('platinum');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-open-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.openChest as ChestRarity;
        const count = Number(btn.dataset.chestCount || '1');
        this.engine.openChest(rarity, count);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-buy-chest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rarity = btn.dataset.buyChest as ChestRarity;
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.buyChest(rarity, curr);
      });
    });

    this.root.querySelector('#btn-daily-ad-chest')?.addEventListener('click', () => {
      this.engine.claimDailyAdChest();
    });

    this.root.querySelector('#btn-close-gacha-res')?.addEventListener('click', () => {
      this.engine.clearLastGachaItems();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-open-gear-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedGearSlot = btn.dataset.openGearSlot as GearSlot;
        this.equipScrollTop = 0;
        this.renderedKey = '';
        this.renderEquipmentScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-event-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setEventDropMode(btn.dataset.eventMode as EventDropMode);
      });
    });
    this.root.querySelector('#btn-test-gear-roll')?.addEventListener('click', () => {
      this.engine.testRollGear();
    });
    this.root.querySelector('#btn-test-gear-all')?.addEventListener('click', () => {
      const samples: Array<{ r: GearRarity; s?: GearSlot }> = [
        { r: 'common', s: 'head' },
        { r: 'uncommon', s: 'body' },
        { r: 'rare', s: 'arms' },
        { r: 'epic', s: 'legs' },
        { r: 'legendary', s: 'accessory' },
        { r: 'cursed', s: 'accessory' }
      ];
      for (const sm of samples) {
        this.engine.testRollGear(sm.r, sm.s);
      }
    });

    this.bindBottomNavEvents();
  }

  // =========================================================
  // PERSISTENT SPLIT-PANE CHARACTER SKILL TREE SCREEN
  // (Tree stays visible on top while inspector dock shows details below;
  //  scroll starts centered on red core and NEVER jumps back on click!)
  // =========================================================
  private renderSkillTreeScreen(save: SaveData): void {
    // Capture current scroll before DOM rebuild so selection/level-up NEVER resets position!
    const prevScroll = this.root.querySelector('.tree-map-scroll') as HTMLElement | null;
    if (prevScroll && !this.needsCenterTree) {
      this.treeScrollLeft = prevScroll.scrollLeft;
      this.treeScrollTop = prevScroll.scrollTop;
    }

    const charTabsHtml = CHARACTERS.map((c) => {
      const unlocked = save.unlockedChars.includes(c.id);
      const active = c.id === this.viewingChar;
      const equipped = c.id === save.selectedChar;
      const cBest = save.bestDepthByChar[c.id] ?? 0;
      return `
        <button
          class="char-tab-btn ${active ? 'active' : ''}"
          data-view-char="${c.id}"
          style="${active ? `border-color: ${c.accent}; color: ${c.accent};` : ''}"
        >
          <span>${c.name}${equipped ? ' ★' : ''}</span>
          <span style="font-size: 8px; opacity: 0.85;">${unlocked ? `BEST ${cBest}m` : `🔒 ${c.unlockCost}`}</span>
        </button>
      `;
    }).join('');

    const ps = this.engine.getCharacterPreviewStats(this.viewingChar);
    const curCS = {
      charId: this.viewingChar,
      atk: ps.atk,
      hp: ps.hp,
      crit: Math.round(ps.critChance * 1000) / 10,
      cdmg: Math.round(ps.critMult * 100) / 100,
      spd: Math.round(ps.fireRate * 10) / 10,
      skl: Math.round(ps.skillPowerMult * 100) / 100,
      dr: Math.round(ps.damageReduction * 1000) / 10
    };
    const prevCS =
      this.prevCharTreeStats && this.prevCharTreeStats.charId === this.viewingChar
        ? this.prevCharTreeStats
        : null;
    const dAtk = prevCS && curCS.atk > prevCS.atk ? curCS.atk - prevCS.atk : 0;
    const dHp = prevCS && curCS.hp > prevCS.hp ? curCS.hp - prevCS.hp : 0;
    const dCrit = prevCS && curCS.crit > prevCS.crit ? +(curCS.crit - prevCS.crit).toFixed(1) : 0;
    const dCdmg = prevCS && curCS.cdmg > prevCS.cdmg ? +(curCS.cdmg - prevCS.cdmg).toFixed(2) : 0;
    const dSpd = prevCS && curCS.spd > prevCS.spd ? +(curCS.spd - prevCS.spd).toFixed(1) : 0;
    const dSkl = prevCS && curCS.skl > prevCS.skl ? +(curCS.skl - prevCS.skl).toFixed(2) : 0;
    const dDr = prevCS && curCS.dr > prevCS.dr ? +(curCS.dr - prevCS.dr).toFixed(1) : 0;
    this.prevCharTreeStats = curCS;

    let charTgt: 'atk' | 'hp' | 'crit' | 'spd' | 'skl' | 'dr' | null = null;
    if (this.selectedNode.kind === 'credit') {
      const cid = this.selectedNode.id;
      if (cid === 'atk_1' || cid === 'atk_4' || cid === 'atk_6') charTgt = 'atk';
      else if (cid === 'atk_2' || cid === 'atk_3') charTgt = 'crit';
      else if (cid === 'atk_5' || cid === 'skl_2') charTgt = 'spd';
      else if (cid === 'skl_1' || cid === 'skl_3' || cid === 'skl_5' || cid === 'skl_6') charTgt = 'skl';
      else if (cid === 'def_1' || cid === 'def_6') charTgt = 'hp';
      else if (cid === 'def_2') charTgt = 'dr';
    } else if (this.selectedNode.kind === 'default_slot' && this.selectedNode.slot === 'top') {
      charTgt = 'spd';
    }

    const charLiveStripHtml = `
      <div class="runtree-live-strip char-live-strip">
        <div class="rt-live-cell ${charTgt === 'atk' ? 'is-target-stat' : ''} ${dAtk > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'atk' ? '▲ ' : ''}ATK</span>
          <strong>${formatNum(curCS.atk)}${dAtk > 0 ? `<em class="rt-delta">+${formatNum(dAtk)}</em>` : ''}</strong>
          <small class="rt-pct-sub">+${formatPct(ps.atkBonusPct)}</small>
        </div>
        <div class="rt-live-cell ${charTgt === 'hp' ? 'is-target-stat' : ''} ${dHp > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'hp' ? '▲ ' : ''}HP</span>
          <strong>${formatNum(curCS.hp)}${dHp > 0 ? `<em class="rt-delta">+${formatNum(dHp)}</em>` : ''}</strong>
          <small class="rt-pct-sub">+${formatPct(ps.hpBonusPct)}</small>
        </div>
        <div class="rt-live-cell ${charTgt === 'crit' ? 'is-target-stat' : ''} ${dCrit > 0 || dCdmg > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'crit' ? '▲ ' : ''}会心</span>
          <strong>${curCS.crit.toFixed(1)}%/×${curCS.cdmg.toFixed(2)}${dCrit > 0 ? `<em class="rt-delta">+${dCrit}%</em>` : dCdmg > 0 ? `<em class="rt-delta">+${dCdmg}</em>` : ''}</strong>
          <small class="rt-pct-sub">+${Math.max(0, curCS.crit - 5).toFixed(1)}% / +${Math.max(0, (curCS.cdmg - 1.6) * 100).toFixed(0)}%</small>
        </div>
        <div class="rt-live-cell ${charTgt === 'spd' ? 'is-target-stat' : ''} ${dSpd > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'spd' ? '▲ ' : ''}速度</span>
          <strong>${curCS.spd.toFixed(1)}/s${dSpd > 0 ? `<em class="rt-delta">+${dSpd}</em>` : ''}</strong>
          <small class="rt-pct-sub">+${formatPct(ps.spdBonusPct)}</small>
        </div>
        <div class="rt-live-cell ${charTgt === 'skl' ? 'is-target-stat' : ''} ${dSkl > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'skl' ? '▲ ' : ''}スキル</span>
          <strong>×${curCS.skl.toFixed(2)}${dSkl > 0 ? `<em class="rt-delta">+${dSkl}</em>` : ''}</strong>
          <small class="rt-pct-sub">+${formatPct(ps.sklBonusPct)}</small>
        </div>
        <div class="rt-live-cell ${charTgt === 'dr' ? 'is-target-stat' : ''} ${dDr > 0 ? 'stat-pop' : ''}">
          <span>${charTgt === 'dr' ? '▲ ' : ''}軽減</span>
          <strong>${curCS.dr.toFixed(1)}%${dDr > 0 ? `<em class="rt-delta">+${dDr}%</em>` : ''}</strong>
          <small class="rt-pct-sub">計${curCS.dr.toFixed(1)}%</small>
        </div>
      </div>
    `;

    this.root.innerHTML = `
      <div class="app-shell interactive">
        <div class="app-viewport tree-viewport">
          <div class="tree-shell-header">
            ${this.buildMetaTutorialBannerHtml()}
            <div class="tree-header-top">
              <div class="pixel-num" style="color: var(--gold); font-size: 11px;">CHARACTER // スキルツリー</div>
              <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                <span class="bit-badge">◆ ${formatNum(save.bits)}</span>
                <span class="bit-badge" style="color: #ff9f1c;">★ ${save.cores}</span>
                <span class="bit-badge" style="color: #7ef9ff;">❖ ${save.platinum}</span>
              </div>
            </div>
            ${this.buildCharSubTabsHtml('tree', save)}
            <div class="char-tabs-row compact">${charTabsHtml}</div>
            ${charLiveStripHtml}
          </div>

          <div class="tree-shell-canvas-pane">
            ${this.buildVisualTreeDiagramHtml(save)}
          </div>

          <div class="tree-shell-inspector-pane">
            ${this.buildNodeInspectorHtml(save)}
          </div>
        </div>
        ${this.buildBottomNavHtml('character', save)}
      </div>
    `;

    // Restore or Center tree scroll immediately without visual jump!
    const scrollEl = this.root.querySelector('.tree-map-scroll') as HTMLElement | null;
    if (scrollEl) {
      if (this.needsCenterTree || this.treeScrollLeft === null) {
        const curTree = save.charTrees[this.viewingChar];
        const boardW = 880 + getMaxLinePrestige(curTree) * 92;
        const coreRatioX = 490 / boardW;
        const targetLeft = Math.max(
          0,
          Math.round(scrollEl.scrollWidth * coreRatioX - scrollEl.clientWidth / 2)
        );
        const targetTop = Math.max(
          0,
          Math.round((scrollEl.scrollHeight - scrollEl.clientHeight) / 2)
        );
        scrollEl.scrollLeft = targetLeft;
        scrollEl.scrollTop = targetTop;
        this.treeScrollLeft = scrollEl.scrollLeft;
        this.treeScrollTop = scrollEl.scrollTop;
        this.needsCenterTree = false;
      } else {
        scrollEl.scrollLeft = this.treeScrollLeft;
        scrollEl.scrollTop = this.treeScrollTop ?? 0;
      }

      scrollEl.addEventListener('scroll', () => {
        this.treeScrollLeft = scrollEl.scrollLeft;
        this.treeScrollTop = scrollEl.scrollTop;
      });
    }

    this.bindUpgradeEvents(save);
  }

  private buildVisualTreeDiagramHtml(save: SaveData): string {
    const charDef = getCharacterDef(this.viewingChar);
    const tree = save.charTrees[this.viewingChar];
    const totalLv = getTotalTreeLevel(tree);
    const spriteUrl = getSpriteDataUrl(getCharacterSprites(this.viewingChar).run1, 4);

    const maxPs = getMaxLinePrestige(tree);
    const W = 880 + maxPs * 92;
    const H = 470;
    const centerX = 490;
    const centerY = 235;
    const leftRowY = [66, 178, 290, 402]; // 4 left rows: top, mid (Skill 1), sup (Skill 2), bot (Skill 3)
    const rightRowY = [95, 235, 375]; // 3 right credit rows: ATK, SKL, DEF
    const slots: SlotKey[] = ['top', 'mid', 'sup', 'bot'];

    const leftForkX = 418;
    const defNodeX = 374;
    const variantX = 282;
    const branchOffsetY = 24;
    const pwr1X = 172;
    const pwr2X = 64;

    const rightForkX = 562;
    const rightColX: Record<1 | 2 | 3 | 4 | 5 | 6, number> = {
      1: 626,
      2: 724,
      3: 816,
      4: 908,
      5: 1000,
      6: 1092
    };

    const svgLines: string[] = [];

    // Left trunk emerging from core center, mirroring the right credit trunk!
    svgLines.push(
      `<line x1="444" y1="${centerY}" x2="${leftForkX}" y2="${centerY}" stroke="#f7e018" stroke-width="3" />`
    );

    for (let r = 0; r < 4; r++) {
      const cy = leftRowY[r];
      const y1 = cy - branchOffsetY;
      const y2 = cy + branchOffsetY;

      svgLines.push(
        `<polyline points="${leftForkX},${centerY} ${leftForkX - 18},${cy} ${defNodeX},${cy}" fill="none" stroke="#f7e018" stroke-width="2.6" />`
      );
      svgLines.push(
        `<polyline points="${defNodeX},${cy} ${defNodeX - 24},${y1} ${variantX},${y1}" fill="none" stroke="#f7e018" stroke-width="2.4" />`
      );
      svgLines.push(
        `<polyline points="${defNodeX},${cy} ${defNodeX - 24},${y2} ${variantX},${y2}" fill="none" stroke="#f7e018" stroke-width="2.4" />`
      );
      svgLines.push(
        `<line x1="${variantX}" y1="${y1}" x2="${pwr1X}" y2="${y1}" stroke="#ff9f1c" stroke-width="2.6" />`
      );
      svgLines.push(
        `<line x1="${pwr1X}" y1="${y1}" x2="${pwr2X}" y2="${y1}" stroke="#ff9f1c" stroke-width="2.6" />`
      );
      svgLines.push(
        `<line x1="${variantX}" y1="${y2}" x2="${pwr1X}" y2="${y2}" stroke="#ff9f1c" stroke-width="2.6" />`
      );
      svgLines.push(
        `<line x1="${pwr1X}" y1="${y2}" x2="${pwr2X}" y2="${y2}" stroke="#ff9f1c" stroke-width="2.6" />`
      );
    }

    svgLines.push(
      `<line x1="536" y1="${centerY}" x2="${rightForkX}" y2="${centerY}" stroke="#a97142" stroke-width="3" />`
    );
    for (let r = 0; r < 3; r++) {
      const cy = rightRowY[r];
      const line = CREDIT_LINES[r];
      const linePs = getLinePrestige(tree, line);
      svgLines.push(
        `<polyline points="${rightForkX},${centerY} ${rightForkX + 18},${cy} ${rightColX[1]},${cy}" fill="none" stroke="#a97142" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[1]}" y1="${cy}" x2="${rightColX[2]}" y2="${cy}" stroke="#c8d6e5" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[2]}" y1="${cy}" x2="${rightColX[3]}" y2="${cy}" stroke="#ffe047" stroke-width="2.8" />`
      );
      if (linePs >= 1) {
        svgLines.push(
          `<line x1="${rightColX[3]}" y1="${cy}" x2="${rightColX[4]}" y2="${cy}" stroke="#d46bff" stroke-width="2.8" />`
        );
      }
      if (linePs >= 2) {
        svgLines.push(
          `<line x1="${rightColX[4]}" y1="${cy}" x2="${rightColX[5]}" y2="${cy}" stroke="#ff4d1a" stroke-width="2.8" />`
        );
      }
      if (linePs >= 3) {
        svgLines.push(
          `<line x1="${rightColX[5]}" y1="${cy}" x2="${rightColX[6]}" y2="${cy}" stroke="#7ef9ff" stroke-width="3" />`
        );
      }
    }

    const rowCaptions = [
      { y: leftRowY[0] - 43, text: '基本攻撃' },
      { y: leftRowY[1] - 43, text: 'スキル1(攻)' },
      { y: leftRowY[2] - 43, text: 'スキル2(補)' },
      { y: leftRowY[3] - 43, text: '回避/防御' }
    ]
      .map(
        (rc) =>
          `<div class="tree-row-tag" style="left: ${((defNodeX / W) * 100).toFixed(1)}%; top: ${((rc.y / H) * 100).toFixed(1)}%;">${rc.text}</div>`
      )
      .join('');

    const defaultSlotBtnsHtml = slots
      .map((slot, idx) => {
        const xPct = ((defNodeX / W) * 100).toFixed(2);
        const yPct = ((leftRowY[idx] / H) * 100).toFixed(2);
        const isEquipped = tree.equippedVariants[slot] === 0;
        const defLv = tree.defaultLevels[slot] ?? 0;
        const isSelected =
          this.selectedNode.kind === 'default_slot' && this.selectedNode.slot === slot;

        return `
          <button
            class="tree-node-circle default-zero ${isEquipped ? 'is-equipped' : ''} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-default="${slot}"
            title="初期装備の強化 / 装着"
          >
            <span class="node-code">初期</span>
            <span class="node-lv" style="color: ${isEquipped ? '#39ff14' : '#9af9ff'};">L${defLv}</span>
          </button>
        `;
      })
      .join('');

    const variantBtnsHtml = charDef.variants
      .map((v) => {
        const y = leftRowY[v.row] + (v.variantNum === 1 ? -branchOffsetY : branchOffsetY);
        const xPct = ((variantX / W) * 100).toFixed(2);
        const yPct = ((y / H) * 100).toFixed(2);
        const unlocked = tree.unlockedVariants.includes(v.id);
        const vLv = tree.variantLevels[v.id] ?? (unlocked ? 1 : 0);
        const equipped = tree.equippedVariants[v.slot] === v.variantNum;
        const isSelected =
          this.selectedNode.kind === 'variant' && this.selectedNode.id === v.id;

        return `
          <button
            class="tree-node-circle variant-yellow ${equipped ? 'is-equipped' : unlocked ? 'is-unlocked' : 'is-avail'} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-variant="${v.id}"
            title="${v.name}"
          >
            <span class="variant-num">${v.variantNum}</span>
            <span class="variant-sub">${unlocked ? `L${vLv}` : `★${v.unlockCoreCost}`}</span>
          </button>
        `;
      })
      .join('');

    const specialUpgBtnsHtml = charDef.specialUpgrades
      .map((u) => {
        const x = u.tier === 1 ? pwr1X : pwr2X;
        const y = leftRowY[u.row] + (u.variantNum === 1 ? -branchOffsetY : branchOffsetY);
        const xPct = ((x / W) * 100).toFixed(2);
        const yPct = ((y / H) * 100).toFixed(2);
        const lv = tree.specialLevels[u.id] ?? 0;
        const avail = isSpecialUpgradeAvailable(tree, u);
        const isSelected =
          this.selectedNode.kind === 'special_upg' && this.selectedNode.id === u.id;

        return `
          <button
            class="tree-node-circle special-orange ${u.tier === 2 ? 'tier2' : ''} ${lv > 0 ? 'is-active' : avail ? 'is-avail' : 'is-locked'} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-spupg="${u.id}"
            title="${u.name}"
          >
            <span class="node-code">${u.shortLabel}</span>
            <span class="node-lv">${avail ? `L${lv}` : '🔒'}</span>
          </button>
        `;
      })
      .join('');

    const creditBtnsHtml = CREDIT_NODES.filter((cn) => cn.reqPrestige <= getLinePrestige(tree, cn.line))
      .map((cn) => {
        const linePs = getLinePrestige(tree, cn.line);
        const xPct = ((rightColX[cn.col] / W) * 100).toFixed(2);
        const yPct = ((rightRowY[cn.row] / H) * 100).toFixed(2);
        const lv = tree.creditNodes[cn.id] ?? 0;
        const avail = isCreditNodeUnlocked(tree, cn);
        const isSelected =
          this.selectedNode.kind === 'credit' && this.selectedNode.id === cn.id;

        return `
          <button
            class="tree-node-circle credit-${cn.tier} ${lv > 0 ? 'is-leveled' : avail ? 'is-avail' : 'is-locked'} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-credit="${cn.id}"
            title="${cn.name}"
          >
            <span class="node-code">${cn.shortLabel}</span>
            <span class="node-lv">${avail ? (cn.col <= 3 ? `P${linePs}:${lv}` : `L${lv}`) : '🔒'}</span>
          </button>
        `;
      })
      .join('');

    const coreSelected = this.selectedNode.kind === 'core';
    const centerXPct = ((centerX / W) * 100).toFixed(2);
    const centerYPct = ((centerY / H) * 100).toFixed(2);

    return `
      <div class="tree-map-scroll">
        <div class="tree-map-board" style="width: ${W}px; min-width: ${W}px;">
          <div class="tree-side-caption left">◀ 専用極限(★/❖) ── ①/②開放＆強化(★/❖) ── [初期]強化</div>
          <div class="tree-side-caption right">クレジット強化 (銅→銀→金${maxPs > 0 ? `→PS${maxPs}` : ''}) ▶</div>
          <svg class="tree-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
            ${svgLines.join('')}
          </svg>
          ${rowCaptions}
          ${specialUpgBtnsHtml}
          ${variantBtnsHtml}
          ${defaultSlotBtnsHtml}

          <button
            class="tree-core-circle ${coreSelected ? 'is-selected' : ''}"
            style="left: ${centerXPct}%; top: ${centerYPct}%;"
            data-sel-core="1"
          >
            <img src="${spriteUrl}" alt="${charDef.name}" class="core-sprite" />
            <span class="core-name">${charDef.name}</span>
            <span class="core-lv">LV ${totalLv}</span>
          </button>

          ${creditBtnsHtml}
        </div>
      </div>
    `;
  }

  private buildSlotQuickSwitchBar(save: SaveData, slot: SlotKey): string {
    const charDef = getCharacterDef(this.viewingChar);
    const tree = save.charTrees[this.viewingChar];
    const cur = tree.equippedVariants[slot];
    const v1 = getVariantDef(charDef, `${slot}_v1` as VariantNodeId);
    const v2 = getVariantDef(charDef, `${slot}_v2` as VariantNodeId);
    const u1 = tree.unlockedVariants.includes(v1.id);
    const u2 = tree.unlockedVariants.includes(v2.id);

    const defLabel =
      slot === 'top'
        ? '初期武器'
        : slot === 'mid'
          ? charDef.skill1.code
          : slot === 'sup'
            ? charDef.skill2.code
            : charDef.skill3.code;

    return `
      <div class="slot-switcher-bar fixed-bar">
        <span class="slot-switcher-label">${SLOT_LABELS[slot]}:</span>
        <div class="slot-switcher-btns nowrap-btns">
          <button
            class="slot-sw-btn ${cur === 0 ? 'active' : ''}"
            data-quick-equip="${slot}:0"
          >
            ${cur === 0 ? '★' : ''}[初期] ${defLabel}
          </button>
          <button
            class="slot-sw-btn ${cur === 1 ? 'active' : ''}"
            data-quick-equip="${slot}:1"
            ${u1 ? '' : 'disabled'}
          >
            ${cur === 1 ? '★' : ''}[①] ${v1.buttonCode}${u1 ? '' : '🔒'}
          </button>
          <button
            class="slot-sw-btn ${cur === 2 ? 'active' : ''}"
            data-quick-equip="${slot}:2"
            ${u2 ? '' : 'disabled'}
          >
            ${cur === 2 ? '★' : ''}[②] ${v2.buttonCode}${u2 ? '' : '🔒'}
          </button>
        </div>
      </div>
    `;
  }

  private buildStatGraphHtml(save: SaveData, slot: SlotKey, variantNum: 0 | 1 | 2): string {
    const tree = save.charTrees[this.viewingChar];
    const metrics = getSlotStatGraph(this.viewingChar, slot, variantNum, tree);
    const barsHtml = metrics
      .map(
        (m) => `
          <div class="stat-graph-row">
            <span class="stat-graph-label">${m.label}</span>
            <div class="stat-graph-track">
              <div class="stat-graph-fill" style="width: ${m.baseValue}%; background: ${m.color};"></div>
              ${
                m.gain > 0
                  ? `<div class="stat-graph-gain" style="left: ${m.baseValue}%; width: ${m.gain}%;"></div>`
                  : ''
              }
            </div>
            <span class="stat-graph-val" style="color: ${m.color};">
              ${m.value}${m.gain > 0 ? `<span class="stat-graph-plus">+${m.gain}</span>` : ''}
            </span>
          </div>
        `
      )
      .join('');
    return `<div class="stat-graph-grid">${barsHtml}</div>`;
  }

  private buildCostGaugeHtml(
    available: number,
    cost: number,
    unit: string,
    isMax = false,
    lockedText?: string
  ): string {
    if (lockedText) {
      return `<div class="insp-track-gauge"><span style="font-size: 10px; color: var(--text-dim);">${lockedText}</span></div>`;
    }
    if (isMax) {
      return `<div class="insp-track-gauge"><span style="font-size: 10px; color: var(--gold);">★ MAX強化済み</span></div>`;
    }
    if (available >= cost && available > 0) {
      const spendPct = Math.min(100, (cost / available) * 100);
      const remainPct = Math.max(0, 100 - spendPct);
      const remainAfter = Math.max(0, available - cost);
      return `
        <div class="insp-track-gauge">
          <div class="rt-exp-gauge-head">
            <span>必要 (+1): <strong style="color: #ffe047;">${unit}${formatNum(cost)} (${spendPct.toFixed(0)}%)</strong></span>
            <span style="color: var(--lime);">残高: ${unit}${formatNum(remainAfter)}</span>
          </div>
          <div class="rt-exp-gauge-track">
            <div class="rt-exp-gauge-remain" style="width: ${remainPct.toFixed(1)}%;"></div>
            <div class="rt-exp-gauge-spend" style="left: ${remainPct.toFixed(1)}%; width: ${spendPct.toFixed(1)}%;"></div>
          </div>
        </div>
      `;
    }
    const chargePct = Math.min(100, (available / Math.max(1, cost)) * 100);
    const lack = Math.max(0, cost - available);
    return `
      <div class="insp-track-gauge">
        <div class="rt-exp-gauge-head">
          <span style="color: #ff7b6b;">不足: あと <strong>${unit}${formatNum(lack)}</strong> (${chargePct.toFixed(0)}%)</span>
          <span style="color: var(--text-dim);">必要: ${unit}${formatNum(cost)}</span>
        </div>
        <div class="rt-exp-gauge-track">
          <div class="rt-exp-gauge-lack" style="width: ${chargePct.toFixed(1)}%;"></div>
        </div>
      </div>
    `;
  }

  private buildNodeInspectorHtml(save: SaveData): string {
    const charDef = getCharacterDef(this.viewingChar);
    const isCharUnlocked = save.unlockedChars.includes(this.viewingChar);
    const isEquipped = save.selectedChar === this.viewingChar;
    const tree = save.charTrees[this.viewingChar];

    if (!isCharUnlocked || this.selectedNode.kind === 'core') {
      const priName = getEquippedPrimaryName(charDef, tree);
      const s1 = getActiveSkill1Info(charDef, tree);
      const s2 = getActiveSkill2Info(charDef, tree);
      const s3 = getActiveSkill3Info(charDef, tree);

      const psSummary = `攻PS${getLinePrestige(tree, 'atk')} / 技PS${getLinePrestige(tree, 'skl')} / 防PS${getLinePrestige(tree, 'def')}`;
      const readyLine = CREDIT_LINES.find((l) => canPrestigeLine(tree, l));

      let coreActionHtml: string;
      if (!isCharUnlocked) {
        coreActionHtml = `<button class="upgrade-buy-btn" id="btn-unlock-char" style="width: 100%; height: 100%;" ${
          save.bits >= charDef.unlockCost ? '' : 'disabled'
        }>機体解放 // ◆ ${charDef.unlockCost}</button>`;
      } else if (readyLine) {
        const curPs = getLinePrestige(tree, readyLine);
        const cCost = getLinePrestigeCoreCost(curPs);
        const pCost = getLinePrestigePlatinumCost(curPs);
        coreActionHtml = `
          <div class="bulk-btn-row">
            <button class="upgrade-buy-btn" data-prestige-line="${readyLine}" data-pay-curr="cores" style="border-color: #ff9f1c; color: #ff9f1c;" ${save.cores >= cCost ? '' : 'disabled'}>
              ${CREDIT_LINE_LABELS[readyLine]} PS${curPs + 1} (★${cCost})
            </button>
            <button class="upgrade-buy-btn" data-prestige-line="${readyLine}" data-pay-curr="platinum" style="border-color: #7ef9ff; color: #7ef9ff;" ${save.platinum >= pCost ? '' : 'disabled'}>
              ${CREDIT_LINE_LABELS[readyLine]} PS${curPs + 1} (❖${pCost})
            </button>
          </div>
        `;
      } else if (!isEquipped) {
        coreActionHtml = `<button class="cyber-btn primary" id="btn-select-char" style="width: 100%; min-height: 34px; padding: 4px; font-size: 11px;">この機体を出撃機体にする</button>`;
      } else {
        coreActionHtml = `<div class="insp-status-note" style="color: var(--lime);">✓ 出撃中（各ラインの銅・銀・金をLv100にするとライン別にPS解放可）</div>`;
      }

      return `
        <div class="node-inspector inspector-fixed-grid" style="border-color: ${charDef.accent};">
          <div class="insp-track-bar">
            <span class="slot-switcher-label">CHARACTER CORE // ${psSummary}</span>
            <div class="nowrap-chips">
              <span class="kit-chip">[技1] ${s1.code}</span>
              <span class="kit-chip">[技2] ${s2.code}</span>
              <span class="kit-chip" style="border-color: var(--gold);">[技3] ${s3.code}</span>
            </div>
          </div>
          <div class="insp-track-head">
            <div class="insp-head-left">
              <span class="choice-tag" style="color: var(--text-dim);">${charDef.roleLabel}</span>
              <div class="upgrade-name" style="color: ${charDef.accent};">${charDef.name}</div>
            </div>
            <span class="upgrade-lv" style="color: ${isEquipped ? 'var(--lime)' : charDef.accent};">
              ${!isCharUnlocked ? `🔒 ◆${charDef.unlockCost}` : isEquipped ? '★ 出撃中' : '解放済み'}
            </span>
          </div>
          <div class="insp-track-stat" style="color: #9af9ff;">装備中の通常攻撃: ${priName}</div>
          <div class="insp-track-graph">${this.buildStatGraphHtml(save, 'top', tree.equippedVariants.top)}</div>
          <div class="insp-track-desc">${charDef.description}</div>
          ${
            !isCharUnlocked
              ? this.buildCostGaugeHtml(save.bits, charDef.unlockCost, '◆')
              : readyLine
                ? this.buildCostGaugeHtml(save.cores, getLinePrestigeCoreCost(getLinePrestige(tree, readyLine)), '★')
                : this.buildCostGaugeHtml(0, 0, '◆', false, 'ノードを選択して強化・装備切替を行えます')
          }
          <div class="insp-track-action">${coreActionHtml}</div>
        </div>
      `;
    }

    if (this.selectedNode.kind === 'default_slot') {
      const slot = this.selectedNode.slot;
      const isThisEquipped = tree.equippedVariants[slot] === 0;
      const lv = tree.defaultLevels[slot] ?? 0;
      const isMax = lv >= DEFAULT_SLOT_MAX_LEVEL;
      const cost1Core = getDefaultSlotCost(lv);
      const cost1Plat = coreToPlatinumCost(cost1Core);
      const bulkMaxCore = calcDefaultSlotBulk(lv, save.cores, DEFAULT_SLOT_MAX_LEVEL, false);
      const bulkMaxPlat = calcDefaultSlotBulk(lv, save.platinum, DEFAULT_SLOT_MAX_LEVEL, true);

      const name =
        slot === 'top'
          ? charDef.primaryName
          : slot === 'mid'
            ? charDef.skill1.name
            : slot === 'sup'
              ? charDef.skill2.name
              : charDef.skill3.name;
      const desc =
        slot === 'top'
          ? charDef.primaryDesc
          : slot === 'mid'
            ? charDef.skill1Desc
            : slot === 'sup'
              ? charDef.skill2Desc
              : charDef.skill3Desc;

      return `
        <div class="node-inspector inspector-fixed-grid" style="border-color: var(--cyan);">
          <div class="insp-track-bar">${this.buildSlotQuickSwitchBar(save, slot)}</div>
          <div class="insp-track-head">
            <div class="insp-head-left">
              <span class="choice-tag" style="color: var(--cyan);">[初期装備マスタリー // 極めるとCT・連射効率が最強クラス]</span>
              <div class="upgrade-name" style="color: var(--cyan);">
                ${name}${isThisEquipped ? ' <span style="color: var(--lime); font-size: 10px;">(★装着中)</span>' : ''}
              </div>
            </div>
            <span class="upgrade-lv" style="color: var(--cyan);">LV ${lv} / ${DEFAULT_SLOT_MAX_LEVEL}</span>
          </div>
          <div class="insp-track-stat" style="color: #9af9ff;">
            現在合計: ${getDefaultSlotStatText(slot, lv)}
            ${!isMax ? `<span style="color: var(--lime); margin-left: 6px;">▶ 次Lv: ${getDefaultSlotStatText(slot, lv + 1)}</span>` : ''}
          </div>
          <div class="insp-track-graph">${this.buildStatGraphHtml(save, slot, 0)}</div>
          <div class="insp-track-desc">${desc}</div>
          ${this.buildCostGaugeHtml(save.cores, cost1Core, '★', isMax)}
          <div class="insp-track-action">
            <div class="bulk-btn-row">
              <button
                class="upgrade-buy-btn"
                data-default-buy="${slot}"
                data-buy-count="1"
                data-pay-curr="cores"
                style="border-color: #ff9f1c; color: #ffd8a8;"
                ${isMax || save.cores < cost1Core ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+1 (★${cost1Core})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-default-buy="${slot}"
                data-buy-count="30"
                data-pay-curr="cores"
                style="border-color: #ff9f1c; color: #ffd8a8;"
                ${isMax || bulkMaxCore.levelsToBuy === 0 ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+MAX★(+${bulkMaxCore.levelsToBuy})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-default-buy="${slot}"
                data-buy-count="1"
                data-pay-curr="platinum"
                style="border-color: #7ef9ff; color: #7ef9ff;"
                ${isMax || save.platinum < cost1Plat ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+1 (❖${cost1Plat})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-default-buy="${slot}"
                data-buy-count="30"
                data-pay-curr="platinum"
                style="border-color: #7ef9ff; color: #7ef9ff;"
                ${isMax || bulkMaxPlat.levelsToBuy === 0 ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+MAX❖(+${bulkMaxPlat.levelsToBuy})`}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.selectedNode.kind === 'credit') {
      const def = getCreditNodeDef(this.selectedNode.id);
      const linePs = getLinePrestige(tree, def.line);
      const lv = tree.creditNodes[def.id] ?? 0;
      const effLv = getEffectiveCreditLevel(tree, def.id);
      const isMax = lv >= def.maxLevel;
      const unlocked = isCreditNodeUnlocked(tree, def);
      const parentDef = def.parentId ? getCreditNodeDef(def.parentId) : null;

      const cost1 = getCreditNodeCost(def, lv, linePs);
      const bulk10 = calcCreditNodeBulk(def, lv, save.bits, 10, linePs);
      const bulkMax = calcCreditNodeBulk(def, lv, save.bits, def.maxLevel, linePs);
      const lineReadyForPs = def.col <= 3 && canPrestigeLine(tree, def.line);
      const psCoreCost = getLinePrestigeCoreCost(linePs);
      const psPlatCost = getLinePrestigePlatinumCost(linePs);
      const lineMaxedCount = BASE_CREDIT_NODES_BY_LINE[def.line].filter(
        (id) => (tree.creditNodes[id] ?? 0) >= 100
      ).length;

      const tierColorMap: Record<typeof def.tier, string> = {
        bronze: '#a97142',
        silver: '#c8d6e5',
        gold: '#ffe047',
        epic: '#d46bff',
        legendary: '#ff4d1a',
        platinum: '#7ef9ff'
      };
      const tierColor = tierColorMap[def.tier];
      const lvBadgeText =
        def.col <= 3
          ? `PS${linePs} LV ${lv} / ${def.maxLevel}${linePs > 0 ? ` (累計${effLv})` : ''}`
          : `PS${def.reqPrestige} LV ${lv} / ${def.maxLevel}`;

      return `
        <div class="node-inspector inspector-fixed-grid" style="border-color: ${tierColor};">
          <div class="insp-track-bar">
            <span class="slot-switcher-label">${CREDIT_LINE_LABELS[def.line]} // ${def.col <= 3 ? `PS${linePs} (${lineMaxedCount}/3 MAX)` : `PS${def.reqPrestige} 解放特殊ノード`}</span>
            <span class="kit-chip" style="border-color: ${tierColor}; color: ${tierColor};">TIER ${def.col}</span>
          </div>
          <div class="insp-track-head">
            <div class="insp-head-left">
              <span class="choice-tag" style="color: ${tierColor};">${def.col <= 3 ? 'ブロンズ → シルバー → ゴールド段階強化' : 'プレステージ解放 特殊強化ノード'}</span>
              <div class="upgrade-name" style="color: ${tierColor};">${def.name}</div>
            </div>
            <span class="upgrade-lv" style="color: ${tierColor};">${lvBadgeText}</span>
          </div>
          <div class="insp-track-stat" style="color: var(--text-main);">
            現在合計: ${def.statText(effLv)}
            ${!isMax ? `<span style="color: var(--lime); margin-left: 6px;">▶ 次Lv: ${def.statText(effLv + 1)}</span>` : ''}
          </div>
          <div class="insp-track-graph">
            <div class="step-bonus-line fixed-step-box">★ 効果 / 解放: ${def.stepBonusDesc}</div>
          </div>
          <div class="insp-track-desc">${def.description}</div>
          ${
            !unlocked && parentDef
              ? this.buildCostGaugeHtml(0, 0, '◆', false, `🔒 解放条件: ${parentDef.name} Lv.${def.reqParentLevel}`)
              : lineReadyForPs
                ? this.buildCostGaugeHtml(save.cores, psCoreCost, '★')
                : this.buildCostGaugeHtml(save.bits, cost1, '◆', isMax)
          }
          <div class="insp-track-action">
            ${
              !unlocked && parentDef
                ? `<div class="insp-status-note" style="color: var(--danger);">🔒 解放条件: 「${parentDef.name}」を PS${linePs}-Lv.${def.reqParentLevel} 以上に強化</div>`
                : lineReadyForPs
                  ? `<div class="bulk-btn-row">
                      <button class="upgrade-buy-btn" data-prestige-line="${def.line}" data-pay-curr="cores" style="border-color: #ff9f1c; color: #ff9f1c;" ${save.cores >= psCoreCost ? '' : 'disabled'}>
                        PS${linePs + 1} 解放 (★${psCoreCost})
                      </button>
                      <button class="upgrade-buy-btn" data-prestige-line="${def.line}" data-pay-curr="platinum" style="border-color: #7ef9ff; color: #7ef9ff;" ${save.platinum >= psPlatCost ? '' : 'disabled'}>
                        PS${linePs + 1} 解放 (❖${psPlatCost})
                      </button>
                    </div>`
                  : `<div class="bulk-btn-row">
                      <button
                        class="upgrade-buy-btn"
                        data-credit-buy="${def.id}"
                        data-buy-count="1"
                        ${isMax || save.bits < cost1 ? 'disabled' : ''}
                      >
                        ${isMax ? (linePs >= MAX_PRESTIGE_LEVEL ? 'MAX' : `Lv100 (${lineMaxedCount}/3)`) : `+1 (◆${cost1})`}
                      </button>
                      <button
                        class="upgrade-buy-btn"
                        data-credit-buy="${def.id}"
                        data-buy-count="10"
                        ${isMax || bulk10.levelsToBuy === 0 ? 'disabled' : ''}
                      >
                        ${isMax ? 'MAX' : `+${bulk10.levelsToBuy || 10} (◆${bulk10.totalCost || '-'})`}
                      </button>
                      <button
                        class="upgrade-buy-btn"
                        data-credit-buy="${def.id}"
                        data-buy-count="100"
                        ${isMax || bulkMax.levelsToBuy === 0 ? 'disabled' : ''}
                      >
                        ${isMax ? 'MAX' : `+MAX (+${bulkMax.levelsToBuy})`}
                      </button>
                    </div>`
            }
          </div>
        </div>
      `;
    }

    if (this.selectedNode.kind === 'variant') {
      const vDef = getVariantDef(charDef, this.selectedNode.id);
      const unlocked = tree.unlockedVariants.includes(vDef.id);
      const vLv = tree.variantLevels[vDef.id] ?? (unlocked ? 1 : 0);
      const isMax = vLv >= vDef.maxLevel;
      const curEquipped = tree.equippedVariants[vDef.slot];
      const isThisEquipped = curEquipped === vDef.variantNum;
      const br = getVariantUpgradeLevels(tree, vDef.slot, vDef.variantNum);

      const unlockPlatCost = coreToPlatinumCost(vDef.unlockCoreCost);
      const cost1Core = unlocked ? getVariantUpgradeCost(vDef, vLv) : 0;
      const cost1Plat = unlocked ? coreToPlatinumCost(cost1Core) : 0;
      const bulkMaxCore = unlocked
        ? calcVariantUpgradeBulk(vDef, vLv, save.cores, vDef.maxLevel, false)
        : { levelsToBuy: 0, totalCost: 0 };
      const bulkMaxPlat = unlocked
        ? calcVariantUpgradeBulk(vDef, vLv, save.platinum, vDef.maxLevel, true)
        : { levelsToBuy: 0, totalCost: 0 };

      return `
        <div class="node-inspector inspector-fixed-grid" style="border-color: #f7e018;">
          <div class="insp-track-bar">${this.buildSlotQuickSwitchBar(save, vDef.slot)}</div>
          <div class="insp-track-head">
            <div class="insp-head-left">
              <span class="choice-tag" style="color: #ff4d4d;">${vDef.styleTag}</span>
              <div class="upgrade-name" style="color: #f7e018;">
                ${vDef.name}
                <span style="font-size: 10px; color: ${isThisEquipped ? 'var(--lime)' : '#ff9f1c'};">
                  (${isThisEquipped ? '★装着中・' : ''}VFX ${br.vfxTier})
                </span>
              </div>
            </div>
            <span class="upgrade-lv" style="color: #f7e018;">
              ${unlocked ? `LV ${vLv} / ${vDef.maxLevel}` : `解放 ★${vDef.unlockCoreCost}`}
            </span>
          </div>
          <div class="insp-track-stat" style="color: #fff3bf;">
            ${
              unlocked
                ? `現在合計: ${vDef.levelStatText(vLv)}${!isMax ? ` ▶ 次Lv: ${vDef.levelStatText(vLv + 1)}` : ''}`
                : '未解放: 開放時点でビルドが劇的に変化＆直接Lv強化が解禁！'
            }
          </div>
          <div class="insp-track-graph">${this.buildStatGraphHtml(save, vDef.slot, vDef.variantNum)}</div>
          <div class="insp-track-desc">${vDef.description}</div>
          ${
            !unlocked
              ? this.buildCostGaugeHtml(save.cores, vDef.unlockCoreCost, '★')
              : this.buildCostGaugeHtml(save.cores, cost1Core, '★', isMax)
          }
          <div class="insp-track-action">
            ${
              !unlocked
                ? `<div class="bulk-btn-row">
                    <button class="upgrade-buy-btn evo-buy" data-variant-unlock="${vDef.id}" data-pay-curr="cores" style="border-color: #ff9f1c; color: #ff9f1c;" ${
                      save.cores >= vDef.unlockCoreCost ? '' : 'disabled'
                    }>解放 (★${vDef.unlockCoreCost})</button>
                    <button class="upgrade-buy-btn evo-buy" data-variant-unlock="${vDef.id}" data-pay-curr="platinum" style="border-color: #7ef9ff; color: #7ef9ff;" ${
                      save.platinum >= unlockPlatCost ? '' : 'disabled'
                    }>解放 (❖${unlockPlatCost})</button>
                  </div>`
                : `<div class="bulk-btn-row">
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-variant-buy="${vDef.id}"
                      data-buy-count="1"
                      data-pay-curr="cores"
                      style="border-color: #ff9f1c; color: #ffd8a8;"
                      ${isMax || save.cores < cost1Core ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+1 (★${cost1Core})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-variant-buy="${vDef.id}"
                      data-buy-count="20"
                      data-pay-curr="cores"
                      style="border-color: #ff9f1c; color: #ffd8a8;"
                      ${isMax || bulkMaxCore.levelsToBuy === 0 ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+MAX★(+${bulkMaxCore.levelsToBuy})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-variant-buy="${vDef.id}"
                      data-buy-count="1"
                      data-pay-curr="platinum"
                      style="border-color: #7ef9ff; color: #7ef9ff;"
                      ${isMax || save.platinum < cost1Plat ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+1 (❖${cost1Plat})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-variant-buy="${vDef.id}"
                      data-buy-count="20"
                      data-pay-curr="platinum"
                      style="border-color: #7ef9ff; color: #7ef9ff;"
                      ${isMax || bulkMaxPlat.levelsToBuy === 0 ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+MAX❖(+${bulkMaxPlat.levelsToBuy})`}
                    </button>
                  </div>`
            }
          </div>
        </div>
      `;
    }

    // Special Upgrade Node Inspector (Orange Lv 0..25 each!)
    const uDef = getSpecialUpgradeDef(charDef, this.selectedNode.id);
    const lv = tree.specialLevels[uDef.id] ?? 0;
    const isMax = lv >= uDef.maxLevel;
    const avail = isSpecialUpgradeAvailable(tree, uDef);
    const parentVar = getVariantDef(charDef, uDef.parentVariantId);
    const parentUpg = uDef.parentUpgradeId
      ? getSpecialUpgradeDef(charDef, uDef.parentUpgradeId)
      : null;
    const br = getVariantUpgradeLevels(tree, uDef.slot, uDef.variantNum);

    const cost1Core = getSpecialUpgradeCost(uDef, lv);
    const cost1Plat = coreToPlatinumCost(cost1Core);
    const bulkMaxCore = calcSpecialUpgradeBulk(uDef, lv, save.cores, uDef.maxLevel, false);
    const bulkMaxPlat = calcSpecialUpgradeBulk(uDef, lv, save.platinum, uDef.maxLevel, true);
    const parentVarLv = tree.variantLevels[uDef.parentVariantId] ?? 0;

    return `
      <div class="node-inspector inspector-fixed-grid" style="border-color: #ff9f1c;">
        <div class="insp-track-bar">${this.buildSlotQuickSwitchBar(save, uDef.slot)}</div>
        <div class="insp-track-head">
          <div class="insp-head-left">
            <span class="choice-tag" style="color: #ffd43b;">
              [${parentVar.name} 専用${uDef.cdrPerLevel ? ' // 専用CT短縮' : ''}] VFX STAGE ${br.vfxTier}/3
            </span>
            <div class="upgrade-name" style="color: #ff9f1c;">${uDef.name}</div>
          </div>
          <span class="upgrade-lv" style="color: #ff9f1c;">LV ${lv} / ${uDef.maxLevel}</span>
        </div>
        <div class="insp-track-stat" style="color: #ffd8a8;">
          現在合計: ${uDef.statText(lv)}
          ${!isMax ? `<span style="color: var(--lime); margin-left: 6px;">▶ 次Lv: ${uDef.statText(lv + 1)}</span>` : ''}
        </div>
        <div class="insp-track-graph">${this.buildStatGraphHtml(save, uDef.slot, uDef.variantNum)}</div>
        <div class="insp-track-desc">${uDef.description} ✨ ${uDef.vfxNote}</div>
        ${
          !tree.unlockedVariants.includes(uDef.parentVariantId) || parentVarLv < uDef.reqVariantLevel
            ? this.buildCostGaugeHtml(0, 0, '★', false, `🔒 要: ${parentVar.name} Lv.${uDef.reqVariantLevel}`)
            : !avail && parentUpg
              ? this.buildCostGaugeHtml(0, 0, '★', false, `🔒 要: ${parentUpg.name} Lv.${uDef.reqParentLevel}`)
              : this.buildCostGaugeHtml(save.cores, cost1Core, '★', isMax)
        }
        <div class="insp-track-action">
          ${
            !tree.unlockedVariants.includes(uDef.parentVariantId) || parentVarLv < uDef.reqVariantLevel
              ? `<div class="insp-status-note" style="color: var(--danger);">🔒 解放条件: 「${parentVar.name}」を解放し Lv.${uDef.reqVariantLevel} 以上に強化（現在 Lv.${parentVarLv}）</div>`
              : !avail && parentUpg
                ? `<div class="insp-status-note" style="color: var(--danger);">🔒 解放条件: 「${parentUpg.name}」を Lv.${uDef.reqParentLevel} 以上に強化</div>`
                : `<div class="bulk-btn-row">
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-spupg-buy="${uDef.id}"
                      data-buy-count="1"
                      data-pay-curr="cores"
                      style="border-color: #ff9f1c; color: #ffd8a8;"
                      ${isMax || save.cores < cost1Core ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+1 (★${cost1Core})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-spupg-buy="${uDef.id}"
                      data-buy-count="25"
                      data-pay-curr="cores"
                      style="border-color: #ff9f1c; color: #ffd8a8;"
                      ${isMax || bulkMaxCore.levelsToBuy === 0 ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+MAX★(+${bulkMaxCore.levelsToBuy})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-spupg-buy="${uDef.id}"
                      data-buy-count="1"
                      data-pay-curr="platinum"
                      style="border-color: #7ef9ff; color: #7ef9ff;"
                      ${isMax || save.platinum < cost1Plat ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+1 (❖${cost1Plat})`}
                    </button>
                    <button
                      class="upgrade-buy-btn evo-buy"
                      data-spupg-buy="${uDef.id}"
                      data-buy-count="25"
                      data-pay-curr="platinum"
                      style="border-color: #7ef9ff; color: #7ef9ff;"
                      ${isMax || bulkMaxPlat.levelsToBuy === 0 ? 'disabled' : ''}
                    >
                      ${isMax ? 'MAX' : `+MAX❖(+${bulkMaxPlat.levelsToBuy})`}
                    </button>
                  </div>`
          }
        </div>
      </div>
    `;
  }

  private bindUpgradeEvents(save: SaveData): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-view-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.viewChar as CharacterId;
        this.viewingChar = cid;
        this.needsCenterTree = true;
        if (!save.unlockedChars.includes(cid)) {
          this.selectedNode = { kind: 'core' };
        }
        if (save.unlockedChars.includes(cid) && save.selectedChar !== cid) {
          this.engine.selectCharacter(cid);
        } else {
          this.renderedKey = '';
          this.renderSkillTreeScreen(this.engine.getSave());
        }
      });
    });

    // Tree diagram node clicks — keep exact scroll position!
    this.root.querySelector('[data-sel-core]')?.addEventListener('click', () => {
      this.selectedNode = { kind: 'core' };
      this.renderedKey = '';
      this.renderSkillTreeScreen(this.engine.getSave());
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-default]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.selDefault as SlotKey;
        this.selectedNode = { kind: 'default_slot', slot };
        this.renderedKey = '';
        this.renderSkillTreeScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-credit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'credit', id: btn.dataset.selCredit as CreditNodeId };
        this.renderedKey = '';
        this.renderSkillTreeScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'variant', id: btn.dataset.selVariant as VariantNodeId };
        this.renderedKey = '';
        this.renderSkillTreeScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-spupg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = {
          kind: 'special_upg',
          id: btn.dataset.selSpupg as SpecialUpgradeNodeId
        };
        this.renderedKey = '';
        this.renderSkillTreeScreen(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-quick-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [slotStr, numStr] = (btn.dataset.quickEquip || 'top:0').split(':');
        this.engine.equipVariant(
          this.viewingChar,
          slotStr as SlotKey,
          Number(numStr) as 0 | 1 | 2
        );
      });
    });

    this.root.querySelector('#btn-unlock-char')?.addEventListener('click', () => {
      this.engine.unlockCharacter(this.viewingChar);
    });
    this.root.querySelector('#btn-select-char')?.addEventListener('click', () => {
      this.engine.selectCharacter(this.viewingChar);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-prestige-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const line = btn.dataset.prestigeLine as CreditLineKey;
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.prestigeCreditLine(this.viewingChar, line, curr);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-credit-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nodeId = btn.dataset.creditBuy as CreditNodeId;
        const count = Number(btn.dataset.buyCount || '1');
        this.engine.upgradeCreditNode(this.viewingChar, nodeId, count);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-default-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.defaultBuy as SlotKey;
        const count = Number(btn.dataset.buyCount || '1');
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.upgradeDefaultSlot(this.viewingChar, slot, count, curr);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-variant-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vId = btn.dataset.variantUnlock as VariantNodeId;
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.unlockVariant(this.viewingChar, vId, curr);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-variant-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vId = btn.dataset.variantBuy as VariantNodeId;
        const count = Number(btn.dataset.buyCount || '1');
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.upgradeVariantNode(this.viewingChar, vId, count, curr);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-spupg-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uId = btn.dataset.spupgBuy as SpecialUpgradeNodeId;
        const count = Number(btn.dataset.buyCount || '1');
        const curr = (btn.dataset.payCurr === 'platinum' ? 'platinum' : 'cores') as 'cores' | 'platinum';
        this.engine.upgradeSpecialNode(this.viewingChar, uId, count, curr);
      });
    });

    this.bindBottomNavEvents();
  }

  // Unified neon rarity palette matching Equipment (Brown -> Silver -> Gold -> Purple -> Red-Orange)
  private getRarityStyle(rarity: ProtocolRarity | 'legendary'): { border: string; tagColor: string; glow: string } {
    switch (rarity) {
      case 'common':
        return { border: '#a97142', tagColor: '#a97142', glow: 'rgba(169,113,66,0.3)' };
      case 'uncommon':
        return { border: '#c8d6e5', tagColor: '#c8d6e5', glow: 'rgba(200,214,229,0.38)' };
      case 'rare':
        return { border: '#ffe047', tagColor: '#ffe047', glow: 'rgba(255,224,71,0.46)' };
      case 'epic':
        return { border: '#d46bff', tagColor: '#e8a6ff', glow: 'rgba(212,107,255,0.75)' };
      case 'legendary':
        return { border: '#ff4d1a', tagColor: '#ff7b47', glow: 'rgba(255,77,26,0.88)' };
      case 'exclusive':
        return { border: '#00f0ff', tagColor: '#7ef9ff', glow: 'rgba(0,240,255,0.48)' };
      case 'boss':
        return { border: '#ff4d1a', tagColor: '#ff4d1a', glow: 'rgba(255,77,26,0.62)' };
    }
  }

  private renderChoiceCard(choice: ProtocolDef, curStacks: number): string {
    const st = this.getRarityStyle(choice.rarity);
    const isEpic = choice.rarity === 'epic';
    return `
      <button
        class="choice-card ${isEpic ? 'epic-roll' : ''}"
        data-protocol="${choice.id}"
        style="border-color: ${st.border}; box-shadow: 0 0 ${isEpic ? '24px' : '16px'} ${st.glow};"
      >
        <span class="choice-tag" style="color: ${st.tagColor};">[${choice.tag}] LV ${curStacks} → ${curStacks + 1}</span>
        <span class="choice-title" style="color: ${st.border};">${choice.name}</span>
        <span class="choice-desc">${choice.description}</span>
      </button>
    `;
  }

  private renderLevelUp(hud: HudSnapshot, isBossReward: boolean): void {
    const isMidBossReward = !isBossReward && Boolean(hud.pendingRouteAfterProtocol);
    const cardsHtml =
      hud.pendingChoices.length > 0
        ? hud.pendingChoices
            .map((choice) => this.renderChoiceCard(choice, hud.protocolStacks[choice.id] ?? 0))
            .join('')
        : `
          <button class="choice-card" id="btn-dismiss-empty-protocol" style="border-color: var(--gold);">
            <span class="choice-tag" style="color: var(--gold);">[ALL MAX]</span>
            <span class="choice-title" style="color: var(--gold);">全スキル最大強化済み</span>
            <span class="choice-desc">取得可能なスキルがすべて上限に達しました。クリックして続行します。</span>
          </button>
        `;

    const titleText = isBossReward
      ? '★ MAJOR BOSS DEFEATED // BOSS RELIC ★'
      : isMidBossReward
        ? 'MID-BOSS DEFEATED // PROTOCOL ACQUISITION'
        : `PROTOCOL ACQUISITION // LV ${hud.level}`;
    const titleColor = isBossReward ? 'var(--gold)' : isMidBossReward ? 'var(--cyan)' : 'var(--lime)';
    const hintText = isBossReward
      ? '10,000m大ボス撃破ボーナス！特別なボスレリックを1つ選択（★ 特殊アイテムも大量獲得！）'
      : isMidBossReward
        ? '中ボス撃破！通常レベルアップと同じ抽選からスキルを1つ選択（10,000m大ボスで特別レリック解禁）'
        : '今回のダイブで稼働させる強化スキルを1つ選択（深層ほどRARE確率UP）';

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel ${isBossReward ? 'gold' : ''}">
          <div class="pixel-num" style="color: ${titleColor}; font-size: 13px; text-align: center;">
            ${titleText}
          </div>
          <div class="hint-text" style="margin-top: 4px;">
            ${hintText}
          </div>
          <div class="choice-grid">${cardsHtml}</div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('[data-protocol]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.protocol as ProtocolId;
        this.engine.selectProtocol(id);
      });
    });

    this.root.querySelector('#btn-dismiss-empty-protocol')?.addEventListener('click', () => {
      this.engine.dismissEmptyProtocol();
    });
  }

  private renderCutscene(hud: HudSnapshot): void {
    const cs = hud.activeCutscene;
    if (!cs) {
      this.engine.dismissCutscene();
      return;
    }
    const linesHtml = cs.bodyLines
      .map((line) => `<p class="cutscene-line">${line}</p>`)
      .join('');

    const operatorHtml = cs.speaker
      ? `
        <div class="nav-cutin-header" style="border-color: ${cs.accent};">
          <div class="nav-avatar-box" style="border-color: ${cs.accent}; box-shadow: 0 0 14px ${cs.accent}66;">
            <svg viewBox="0 0 64 64" class="nav-avatar-svg" aria-hidden="true">
              <defs>
                <linearGradient id="ariaVisor" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#00f0ff" />
                  <stop offset="100%" stop-color="#d46bff" />
                </linearGradient>
              </defs>
              <rect width="64" height="64" fill="#061224" />
              <path d="M12 64 C14 48, 22 44, 32 44 C42 44, 50 48, 52 64 Z" fill="#10294a" stroke="${cs.accent}" stroke-width="1.5" />
              <circle cx="32" cy="27" r="14" fill="#183254" stroke="${cs.accent}" stroke-width="1.5" />
              <path d="M16 24 C17 11, 25 8, 32 8 C39 8, 47 11, 48 24 L45 19 L32 16 L19 19 Z" fill="#00d4ff" opacity="0.85" />
              <rect x="20" y="22" width="24" height="9" rx="4" fill="url(#ariaVisor)" stroke="#ffffff" stroke-width="1.2" />
              <line x1="23" y1="26.5" x2="41" y2="26.5" stroke="#ffffff" stroke-width="1.2" opacity="0.85" />
              <circle cx="48" cy="30" r="3" fill="${cs.accent}" />
              <line x1="45" y1="32" x2="36" y2="35" stroke="${cs.accent}" stroke-width="1.5" />
            </svg>
          </div>
          <div class="nav-speaker-meta">
            <div class="nav-speaker-name" style="color: ${cs.accent};">${cs.speaker}</div>
            <div class="cutscene-badge" style="color: ${cs.accent}; border-color: ${cs.accent}; margin: 2px 0 0;">${cs.badge}</div>
          </div>
        </div>
      `
      : `<div class="cutscene-badge" style="color: ${cs.accent}; border-color: ${cs.accent};">${cs.badge}</div>`;

    const demoClipHtml = cs.demoClip
      ? `
        <div class="nav-demo-wrap" style="border-color: ${cs.accent};">
          <div class="nav-demo-label" style="color: ${cs.accent};">▶ ACTION DEMO // LOOP</div>
          <canvas id="nav-demo-canvas" width="320" height="104"></canvas>
        </div>
      `
      : '';

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel cutscene-panel ${cs.speaker ? 'nav-cutin-panel' : ''}" style="border-color: ${cs.accent}; box-shadow: 0 0 28px ${cs.accent}55;">
          ${operatorHtml}
          <div class="cutscene-title" style="color: ${cs.accent};">${cs.title}</div>
          ${demoClipHtml}
          <div class="cutscene-body">${linesHtml}</div>
          ${
            cs.highlight
              ? `<div class="cutscene-highlight" style="border-color: ${cs.accent}; color: ${cs.accent};">${cs.highlight}</div>`
              : ''
          }
          <div class="btn-row" style="margin-top: 10px; gap: 8px;">
            <button class="cyber-btn primary" id="btn-cutscene-next" style="flex: 1.6; border-color: ${cs.accent}; color: ${cs.accent};">
              ${cs.buttonLabel}
            </button>
            ${
              cs.canSkipTutorial
                ? `<button class="cyber-btn ghost" id="btn-cutscene-skip" style="flex: 1; font-size: 11px;">スキップ (今後非表示)</button>`
                : ''
            }
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-cutscene-next')?.addEventListener('click', () => {
      this.engine.dismissCutscene();
    });
    this.root.querySelector('#btn-cutscene-skip')?.addEventListener('click', () => {
      this.engine.skipTutorial();
    });

    if (cs.demoClip) {
      const canvas = this.root.querySelector('#nav-demo-canvas') as HTMLCanvasElement | null;
      if (canvas) {
        this.startTutorialDemoClip(canvas, cs.demoClip);
      }
    }
  }

  // Live 60fps DMC-style looping mini action preview clip inside ARIA cut-ins!
  private startTutorialDemoClip(canvas: HTMLCanvasElement, clip: TutorialDemoClip): void {
    if (this.demoClipRafId) {
      cancelAnimationFrame(this.demoClipRafId);
      this.demoClipRafId = 0;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    const groundY = 84;
    const startTs = performance.now();

    const drawGridBg = (scroll: number, accent: string): void => {
      ctx.fillStyle = '#050b1a';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
      ctx.lineWidth = 1;
      for (let x = -((scroll * 40) % 24); x < W; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, groundY);
        ctx.stroke();
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(W, groundY);
      ctx.stroke();
    };

    const drawUnit = (x: number, y: number, color: string, label: string, r = 11): void => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 8px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - r - 5);
      ctx.restore();
    };

    const tick = (now: number): void => {
      if (!canvas.isConnected) {
        this.demoClipRafId = 0;
        return;
      }
      const elapsed = (now - startTs) / 1000;
      const t = (elapsed % 2.8) / 2.8; // 2.8s crisp action loop!

      if (clip === 'auto') {
        drawGridBg(elapsed, '#00f0ff');
        drawUnit(64, groundY - 12, '#00f0ff', 'YOU');
        drawUnit(242, groundY - 12, '#ff2a85', 'ENEMY');
        for (let i = 0; i < 3; i++) {
          const bt = (t * 2.2 + i * 0.33) % 1;
          const bx = 78 + bt * 158;
          ctx.fillStyle = '#7ef9ff';
          ctx.fillRect(bx, groundY - 15, 14, 4);
        }
        ctx.fillStyle = '#7ef9ff';
        ctx.font = `bold 10px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('AUTO ADVANCE & AUTO FIRE', W / 2, 18);
      } else if (clip === 'emp') {
        drawGridBg(elapsed * 0.3, '#00f0ff');
        drawUnit(58, groundY - 12, '#00f0ff', 'YOU');
        drawUnit(254, groundY - 12, '#ff2a85', 'ENEMY');
        if (t < 0.45) {
          const p = t / 0.45;
          for (let i = 0; i < 3; i++) {
            const bx = 238 - p * 125 - i * 18;
            ctx.fillStyle = '#ff3b5c';
            ctx.beginPath();
            ctx.arc(bx, groundY - 14 + (i - 1) * 8, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#ff7b6b';
          ctx.font = `bold 10px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('敵弾が接近！ ▶ [スキル1: EMP] を押す！', W / 2, 18);
        } else {
          const ep = (t - 0.45) / 0.55;
          ctx.save();
          ctx.strokeStyle = '#00f0ff';
          ctx.lineWidth = 4 * (1 - ep * 0.6);
          ctx.beginPath();
          ctx.arc(58, groundY - 12, 16 + ep * 220, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = '#ffe047';
          ctx.font = `bold 11px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('★ 敵弾全消去 ＆ 範囲大ダメージ！', W / 2, 18);
        }
      } else if (clip === 'overdrive') {
        drawGridBg(elapsed * 0.4, '#39ff14');
        const active = t > 0.3;
        if (active) {
          ctx.save();
          ctx.strokeStyle = '#39ff14';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(58, groundY - 12, 18 + Math.sin(elapsed * 20) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawUnit(58, groundY - 12, active ? '#39ff14' : '#00f0ff', active ? 'BOOST!' : 'YOU');
        const remain = t > 0.8 ? 0 : t > 0.62 ? 1 : t > 0.46 ? 2 : 3;
        for (let i = 0; i < remain; i++) {
          drawUnit(212 + i * 32, groundY - 12, '#ff2a85', 'ARMOR', 10);
        }
        if (active) {
          for (let i = 0; i < 6; i++) {
            const bt = (elapsed * 4.5 + i * 0.17) % 1;
            ctx.fillStyle = '#39ff14';
            ctx.fillRect(74 + bt * 175, groundY - 18 + (i % 3) * 5, 16, 3);
          }
        }
        ctx.fillStyle = active ? '#39ff14' : '#c8d6e5';
        ctx.font = `bold 10px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(
          active ? '★ [スキル2] 連射＆火力ブーストで一気に打破！' : '硬い敵の群れ ▶ [スキル2] 発動！',
          W / 2,
          18
        );
      } else if (clip === 'evade') {
        drawGridBg(elapsed * 0.3, '#ffe047');
        const dodgePhase = t > 0.5 && t < 0.82;
        if (dodgePhase) {
          ctx.globalAlpha = 0.35;
          drawUnit(58, groundY - 12, '#00f0ff', '');
          ctx.globalAlpha = 1;
        }
        drawUnit(dodgePhase ? 86 : 58, groundY - 12, dodgePhase ? '#ffe047' : '#00f0ff', dodgePhase ? 'JUST!' : 'YOU');
        drawUnit(254, groundY - 12, '#ff2a85', 'SNIPER');
        if (t < 0.52) {
          ctx.save();
          ctx.strokeStyle = '#ff3b5c';
          ctx.setLineDash([6, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(240, groundY - 12);
          ctx.lineTo(10, groundY - 12);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = '#ff5e62';
          ctx.font = `bold 10px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('⚠ レーザー予兆（EMP不可！）▶ 直前で [スキル3]', W / 2, 18);
        } else {
          ctx.fillStyle = '#ff3b5c';
          ctx.fillRect(10, groundY - 15, 232, 6);
          if (dodgePhase) {
            ctx.strokeStyle = '#ffe047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(86, groundY - 12, 22 + (t - 0.5) * 90, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = '#ffe047';
          ctx.font = `bold 11px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('★ JUST EVADE! 無敵回避＆体幹回復！', W / 2, 18);
        }
      } else if (clip === 'tree') {
        drawGridBg(0, '#00f0ff');
        const boosted = t > 0.5;
        ctx.fillStyle = boosted ? '#ffe047' : '#00f0ff';
        ctx.font = `bold 11px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(boosted ? '★ Lv.10 超強化 (×2.0倍) 発動！' : '⚡TREE で 基礎攻撃 を強化！', W / 2, 20);
        const barW = boosted ? 210 : 88 + t * 50;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(55, 42, 210, 16);
        ctx.fillStyle = boosted ? '#ffe047' : '#39ff14';
        ctx.fillRect(55, 42, barW, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 10px monospace`;
        ctx.fillText(boosted ? 'ATK x2.0!!' : 'ATK +1', W / 2, 54);
      } else if (clip === 'random') {
        drawGridBg(0, '#ffe047');
        const cards = [
          { x: 64, col: '#a97142', label: 'COMMON' },
          { x: 160, col: '#c8d6e5', label: 'UNCOMMON' },
          { x: 256, col: '#ffe047', label: 'RARE ★' }
        ];
        cards.forEach((c, idx) => {
          const lift = Math.sin(elapsed * 4 + idx * 1.4) * 4;
          ctx.save();
          ctx.fillStyle = 'rgba(10, 18, 38, 0.95)';
          ctx.strokeStyle = c.col;
          ctx.lineWidth = 2.5;
          ctx.fillRect(c.x - 36, 26 + lift, 72, 48);
          ctx.strokeRect(c.x - 36, 26 + lift, 72, 48);
          ctx.fillStyle = c.col;
          ctx.font = `bold 9px monospace`;
          ctx.textAlign = 'center';
          ctx.fillText(c.label, c.x, 54 + lift);
          ctx.restore();
        });
        ctx.fillStyle = '#ffe047';
        ctx.font = `bold 10px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('茶(C) ＜ 銀(U) ＜ 金(R) のレア度から1つ選択！', W / 2, 16);
      }

      this.demoClipRafId = requestAnimationFrame(tick);
    };

    this.demoClipRafId = requestAnimationFrame(tick);
  }

  private renderRouteChoice(hud: HudSnapshot): void {
    const selectedId = hud.selectedRouteDraft;
    const selectedRoute =
      hud.pendingRoutes.find((r) => r.id === selectedId) ?? hud.pendingRoutes[0];
    const cardsHtml = hud.pendingRoutes
      .map((route) => {
        const isSel = route.id === selectedId;
        const elMeta = ELEMENT_META[route.dominantElement];
        const weakMeta = elMeta.weakTo ? ELEMENT_META[elMeta.weakTo] : null;
        const elemLine =
          route.dominantElement !== 'none' && weakMeta
            ? `<div style="font-size: 11px; font-weight: 700; color: ${elMeta.color}; margin: 4px 0 2px;">
                出現傾向: ${elMeta.icon}${elMeta.name}属性(約60%) ▶ 弱点: <span style="color: ${weakMeta.color};">${weakMeta.icon}${weakMeta.name} (1.45倍)</span>
              </div>`
            : `<div style="font-size: 11px; color: var(--text-dim); margin: 4px 0 2px;">出現傾向: 無属性中心（安定進行）</div>`;
        const bonusChips: string[] = [];
        if (route.bitMult > 1) bonusChips.push(`CREDIT +${Math.round((route.bitMult - 1) * 100)}%`);
        if (route.expMult > 1) bonusChips.push(`EXP +${Math.round((route.expMult - 1) * 100)}%`);
        if (route.id === 'standard') bonusChips.push('HP 35%即時回復');
        const bonusHtml = bonusChips
          .map((c) => `<span class="kit-chip" style="border-color: ${route.accent}; color: ${route.accent};">${c}</span>`)
          .join(' ');
        return `
          <button
            class="choice-card ${isSel ? 'is-selected' : ''}"
            data-route="${route.id}"
            style="border-color: ${route.accent}; ${isSel ? `box-shadow: 0 0 20px ${route.accent}88; background: rgba(16, 28, 56, 0.96);` : 'opacity: 0.78;'}"
          >
            <span class="choice-tag" style="color: ${route.accent};">${isSel ? '★ 選択中 // ' : ''}[${route.tag}]</span>
            <span class="choice-title">${route.dominantElement !== 'none' ? `${elMeta.icon} ` : ''}${route.name}</span>
            ${elemLine}
            <div style="display: flex; flex-wrap: wrap; gap: 4px; margin: 2px 0 4px;">${bonusHtml}</div>
            <span class="choice-desc">${route.description}</span>
          </button>
        `;
      })
      .join('');

    const pct = Math.max(0, Math.min(100, (hud.routeSelectTimer / 10) * 100));

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel gold">
          <div class="pixel-num" style="color: var(--gold); font-size: 13px; text-align: center;">
            NEXT SECTOR BRANCH
          </div>
          <div class="hint-text" style="margin-top: 4px;">
            次の1000m区間（${hud.nextBossDepth}m ${hud.nextBossDepth % 10000 === 0 ? '★大ボス' : '中ボス'}まで）の進路を選択（時間切れ時は選択中のルートへ自動進行）
          </div>
          <div style="margin: 8px 0 10px;">
            <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 3px;">
              <span style="color: var(--cyan);">選択中: ${selectedRoute?.name ?? '通常進行ルート'}</span>
              <strong id="route-timer-text" style="color: var(--gold);">自動進行まで ${Math.max(0, hud.routeSelectTimer).toFixed(1)}s</strong>
            </div>
            <div class="bar-track" style="height: 6px;">
              <div id="route-timer-fill" style="height: 100%; width: ${pct}%; background: linear-gradient(90deg, #ff9f1c, #ffe047); transition: width 0.1s linear;"></div>
            </div>
          </div>
          <div class="choice-grid">${cardsHtml}</div>
          <div class="btn-row" style="margin-top: 12px;">
            <button class="cyber-btn primary" id="btn-route-confirm" style="width: 100%; border-color: ${selectedRoute?.accent ?? 'var(--cyan)'}; color: ${selectedRoute?.accent ?? 'var(--cyan)'};">
              ▶ 「${selectedRoute?.name ?? '通常進行ルート'}」へ進む
            </button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.route as RouteId;
        this.engine.setRouteDraft(id);
      });
    });
    this.root.querySelector('#btn-route-confirm')?.addEventListener('click', () => {
      this.engine.confirmRouteSelection();
    });
  }

  private renderRunTree(hud: HudSnapshot): void {
    // Capture current scroll before DOM rebuild so node selection/upgrade NEVER jumps back!
    const prevScroll = this.root.querySelector('.runtree-canvas-scroll') as HTMLElement | null;
    if (prevScroll) {
      this.runTreeScrollLeft = prevScroll.scrollLeft;
      this.runTreeScrollTop = prevScroll.scrollTop;
    }

    const charDef = getCharacterDef(hud.characterId);
    const remainRandomExp = Math.max(0, hud.randomExpToNext - hud.randomExp);
    const totalPendingRolls = hud.pendingBossRewards + hud.pendingLevelUps;

    // Visual root-branching SVG coordinates (W=660, H=430):
    // Top CORE splits into 3 roots (ATK / DEF / TAC),
    // each Tier 1 trunk splits into 2 straight elemental evolution paths,
    // then both Epics converge into a single FUSION composite node at Tier 5!
    const W = 660;
    const H = 430;
    const corePos = { x: 330, y: 28 };
    const lineMeta: Record<RunTreeLine, { cx: number; color: string; label: string }> = {
      atk: { cx: 114, color: '#ff5e62', label: '攻撃 ATK' },
      def: { cx: 330, color: '#39ff14', label: '防御 DEF' },
      tac: { cx: 546, color: '#00f0ff', label: '戦術 TAC' }
    };

    const nodePos: Record<RunTreeNodeId, { x: number; y: number }> = {
      // ATK: 雷 (left straight) × 炎 (right straight) → プラズマ太陽嵐
      rt_atk_base: { x: 114, y: 94 },
      rt_atk_crit: { x: 64, y: 164 },
      rt_atk_bolt: { x: 64, y: 236 },
      rt_atk_zeus: { x: 64, y: 308 },
      rt_atk_cdmg: { x: 164, y: 164 },
      rt_atk_flame: { x: 164, y: 236 },
      rt_atk_nova: { x: 164, y: 308 },
      rt_atk_fusion: { x: 114, y: 386 },

      // DEF: リジェネ (left) × 撃破障壁 (right) → 不滅の聖域
      rt_def_hp: { x: 330, y: 94 },
      rt_def_cut: { x: 280, y: 174 },
      rt_def_regen: { x: 280, y: 268 },
      rt_def_shd: { x: 380, y: 174 },
      rt_def_barrier: { x: 380, y: 268 },
      rt_def_sanctuary: { x: 330, y: 386 },

      // TAC: 氷 (left straight) × 風 (right straight) → 虚空崩壊
      rt_tac_spd: { x: 546, y: 94 },
      rt_tac_skl: { x: 496, y: 164 },
      rt_tac_frost: { x: 496, y: 236 },
      rt_tac_zero: { x: 496, y: 308 },
      rt_tac_eco: { x: 596, y: 164 },
      rt_tac_gale: { x: 596, y: 236 },
      rt_tac_tempest: { x: 596, y: 308 },
      rt_tac_fusion: { x: 546, y: 386 }
    };

    const shortLabels: Record<RunTreeNodeId, string> = {
      rt_atk_base: '基礎攻撃',
      rt_atk_crit: '会心率',
      rt_atk_bolt: '⚡電撃',
      rt_atk_zeus: '⚡ゼウス',
      rt_atk_cdmg: '会心倍率',
      rt_atk_flame: '🔥爆裂',
      rt_atk_nova: '🔥超新星',
      rt_atk_fusion: 'プラズマ',
      rt_def_hp: '最大HP',
      rt_def_cut: 'ダメ軽減',
      rt_def_regen: 'HP再生',
      rt_def_shd: '盾効率',
      rt_def_barrier: '撃破障壁',
      rt_def_sanctuary: '🛡聖域',
      rt_tac_spd: '攻撃速度',
      rt_tac_skl: 'スキル力',
      rt_tac_frost: '❄氷結',
      rt_tac_zero: '❄零度',
      rt_tac_eco: 'EXP効率',
      rt_tac_gale: '🌪風刃',
      rt_tac_tempest: '🌪暴風',
      rt_tac_fusion: '虚空崩壊'
    };

    const edgeColorMap: Partial<Record<RunTreeNodeId, string>> = {
      rt_atk_bolt: '#00f0ff',
      rt_atk_zeus: '#00f0ff',
      rt_atk_flame: '#ff6b1a',
      rt_atk_nova: '#ff6b1a',
      rt_atk_fusion: '#ff4d1a',
      rt_def_regen: '#39ff14',
      rt_def_barrier: '#7ef9ff',
      rt_def_sanctuary: '#ff4d1a',
      rt_tac_frost: '#5ce1ff',
      rt_tac_zero: '#5ce1ff',
      rt_tac_gale: '#4dffb8',
      rt_tac_tempest: '#4dffb8',
      rt_tac_fusion: '#ff4d1a'
    };

    const svgPaths: string[] = [];
    const branchCaptionsHtml: string[] = [];

    (['atk', 'def', 'tac'] as RunTreeLine[]).forEach((ln) => {
      const m = lineMeta[ln];
      const apt = CHAR_RUN_TREE_APTITUDES[hud.characterId][ln];
      const pts = getRunTreeLinePoints(hud.runTreeLevels, ln);
      const t1 = { x: m.cx, y: 94 };

      svgPaths.push(
        `<path d="M ${corePos.x} ${corePos.y + 14} C ${corePos.x} 62, ${t1.x} 54, ${t1.x} ${t1.y}" fill="none" stroke="${m.color}" stroke-width="2.6" opacity="0.85" />`
      );
      branchCaptionsHtml.push(
        `<div class="runtree-branch-cap" style="left: ${((m.cx / W) * 100).toFixed(1)}%; top: 15.5%; color: ${m.color};">${m.label} (${pts}Pt) · ${apt.tag}</div>`
      );
    });

    // Draw edges directly from each node's parent prerequisites (straight evolution + curved convergence!)
    for (const node of RUN_TREE_NODES) {
      const childPos = nodePos[node.id];
      const strokeCol = edgeColorMap[node.id] ?? lineMeta[node.line].color;
      for (const req of node.requires) {
        const parentPos = nodePos[req.id];
        const met = (hud.runTreeLevels[req.id] ?? 0) >= req.lv;
        if (Math.abs(parentPos.x - childPos.x) < 2) {
          svgPaths.push(
            `<line x1="${parentPos.x}" y1="${parentPos.y}" x2="${childPos.x}" y2="${childPos.y}" stroke="${strokeCol}" stroke-width="2.6" opacity="${met ? 0.95 : 0.3}" />`
          );
        } else {
          const midY = (parentPos.y + childPos.y) / 2;
          svgPaths.push(
            `<path d="M ${parentPos.x} ${parentPos.y} C ${parentPos.x} ${midY}, ${childPos.x} ${midY}, ${childPos.x} ${childPos.y}" fill="none" stroke="${strokeCol}" stroke-width="${node.rarity === 'legendary' ? '3.0' : '2.2'}" opacity="${met ? 0.95 : 0.3}" />`
          );
        }
      }
    }

    const isCoreMilestoneNode = (id: RunTreeNodeId): boolean =>
      id === 'rt_atk_base' ||
      id === 'rt_def_hp' ||
      id === 'rt_def_regen' ||
      id === 'rt_def_barrier';

    // Map each parent node -> lowest still-unmet child unlock level so the map shows e.g. "14/20" at a glance!
    const nextUnlockReqByNode = new Map<RunTreeNodeId, number>();
    for (const child of RUN_TREE_NODES) {
      for (const req of child.requires) {
        const parentLv = hud.runTreeLevels[req.id] ?? 0;
        if (parentLv < req.lv) {
          const prev = nextUnlockReqByNode.get(req.id);
          if (prev === undefined || req.lv < prev) {
            nextUnlockReqByNode.set(req.id, req.lv);
          }
        }
      }
    }

    const tutNeedPickAtk =
      hud.tutorialHighlight === 'tree_atk_buy' && !this.tutPickedAtkNode;

    const nodeBtnsHtml = RUN_TREE_NODES.map((node) => {
      const pos = nodePos[node.id];
      const curLv = hud.runTreeLevels[node.id] ?? 0;
      const unlocked = isRunTreeNodeUnlocked(hud.runTreeLevels, node);
      const reqLocked = !unlocked;
      const buyableCount = unlocked
        ? calcRunTreeNodeBulk(node, curLv, hud.exp, 999).levelsToBuy
        : 0;
      const canBuy = buyableCount > 0;
      const isSelected = this.selectedRunTreeNode === node.id;
      const rStyle = this.getRarityStyle(node.rarity);

      const xPct = ((pos.x / W) * 100).toFixed(2);
      const yPct = ((pos.y / H) * 100).toFixed(2);
      const stateCls = reqLocked
        ? 'is-locked'
        : canBuy
          ? 'is-buyable'
          : curLv > 0
            ? 'is-leveled'
            : 'is-avail';
      const fusionCls = node.rarity === 'legendary' ? 'is-fusion-node' : '';

      const nextChildReq = nextUnlockReqByNode.get(node.id);
      const lvLabel = reqLocked
        ? '🔒'
        : nextChildReq !== undefined
          ? `${curLv}/${nextChildReq}`
          : `Lv.${curLv}`;

      let buyBadgeHtml = '';
      if (buyableCount > 0) {
        const isMs = isCoreMilestoneNode(node.id);
        const reachLv = curLv + buyableCount;
        const hitsHundred = isMs && Math.floor(reachLv / 100) > Math.floor(curLv / 100);
        const hitsTen = isMs && Math.floor(reachLv / 10) > Math.floor(curLv / 10);
        const hitsUnlock = nextChildReq !== undefined && reachLv >= nextChildReq;
        const badgeCls = hitsHundred
          ? 'rt-buy-badge is-hyper'
          : hitsTen
            ? 'rt-buy-badge is-super'
            : hitsUnlock
              ? 'rt-buy-badge is-unlock'
              : 'rt-buy-badge';
        const prefix = hitsHundred ? '★★' : hitsTen ? '★' : hitsUnlock ? '🔓' : '';
        buyBadgeHtml = `<span class="${badgeCls}">${prefix}+${buyableCount}</span>`;
      }

      const isTutNode = tutNeedPickAtk && node.id === 'rt_atk_base';

      return `
        <button
          class="runtree-root-node ${stateCls} ${fusionCls} ${isSelected ? 'is-selected' : ''} ${isTutNode ? 'tut-highlight' : ''}"
          style="left: ${xPct}%; top: ${yPct}%; border-color: ${rStyle.border}; box-shadow: 0 0 ${isSelected ? '18px' : '10px'} ${rStyle.glow};"
          data-sel-runtree="${node.id}"
          title="${node.name}"
        >
          ${buyBadgeHtml}
          <span class="rt-node-name" style="color: ${rStyle.border};">${isTutNode ? '👆' : ''}${shortLabels[node.id]}</span>
          <span class="rt-node-lv">${lvLabel}</span>
        </button>
      `;
    }).join('');

    // Selected node bottom inspector
    const selNode =
      RUN_TREE_NODES.find((n) => n.id === this.selectedRunTreeNode) ?? RUN_TREE_NODES[0];
    const selApt = CHAR_RUN_TREE_APTITUDES[hud.characterId][selNode.line];
    const selCurLv = hud.runTreeLevels[selNode.id] ?? 0;
    const selCost1 = getRunTreeNodeCost(selNode, selCurLv);
    const selBulk5 = calcRunTreeNodeBulk(selNode, selCurLv, hud.exp, 5);
    const selBulkMax = calcRunTreeNodeBulk(selNode, selCurLv, hud.exp, 999);
    const selReqLocked = !isRunTreeNodeUnlocked(hud.runTreeLevels, selNode);
    const selCanBuy1 = !selReqLocked && hud.exp >= selCost1;
    const selStyle = this.getRarityStyle(selNode.rarity);
    const selReqText = selNode.requires
      .map((r) => {
        const pDef = getRunTreeNodeDef(r.id);
        const pLv = hud.runTreeLevels[r.id] ?? 0;
        return `${pDef.name} Lv.${pLv}/${r.lv}`;
      })
      .join(' ＋ ');
    const isMilestoneNode =
      selNode.id === 'rt_atk_base' ||
      selNode.id === 'rt_def_hp' ||
      selNode.id === 'rt_def_regen' ||
      selNode.id === 'rt_def_barrier';
    const nextTen = (Math.floor(selCurLv / 10) + 1) * 10;
    const remTen = nextTen - selCurLv;
    const isNextHundred = nextTen % 100 === 0;
    const curMsMult = getRunTreeMilestoneMult(selCurLv);
    const msBadgeHtml = isMilestoneNode
      ? `<div style="font-size: 10px; color: ${isNextHundred ? '#ff4d1a' : '#ffe047'};">
          ${curMsMult > 1 ? `★ ブレイク倍率: ×${formatNum(curMsMult)} ｜ ` : ''}
          ${isNextHundred ? `★★ Lv.${nextTen}で超絶強化 (×10倍) まであと ${remTen}Lv!` : `★ Lv.${nextTen}で超強化 (×2.0倍) まであと ${remTen}Lv`}
        </div>`
      : '';

    const getMsBtnStyle = (
      buyCount: number,
      fallbackBorder: string,
      fallbackColor: string
    ): { prefix: string; border: string; color: string; glow: string } => {
      if (!isMilestoneNode || selReqLocked || buyCount <= 0) {
        return { prefix: '', border: fallbackBorder, color: fallbackColor, glow: '' };
      }
      const targetLv = selCurLv + buyCount;
      if (Math.floor(targetLv / 100) > Math.floor(selCurLv / 100)) {
        return {
          prefix: '★★超絶強化 ',
          border: '#ff4d1a',
          color: '#ff946b',
          glow: 'box-shadow: 0 0 14px rgba(255, 77, 26, 0.72);'
        };
      }
      if (Math.floor(targetLv / 10) > Math.floor(selCurLv / 10)) {
        return {
          prefix: '★超強化 ',
          border: '#ffe047',
          color: '#ffe047',
          glow: 'box-shadow: 0 0 12px rgba(255, 224, 71, 0.62);'
        };
      }
      return { prefix: '', border: fallbackBorder, color: fallbackColor, glow: '' };
    };
    const tutForceAtkBuy =
      hud.tutorialHighlight === 'tree_atk_buy' &&
      this.tutPickedAtkNode &&
      selNode.id === 'rt_atk_base';
    const msBtn1 = getMsBtnStyle(1, selStyle.border, selStyle.border);
    const msBtn5 = getMsBtnStyle(
      selBulk5.levelsToBuy > 1 ? selBulk5.levelsToBuy : 5,
      selStyle.border,
      selStyle.border
    );
    const msBtnMax = getMsBtnStyle(selBulkMax.levelsToBuy, 'var(--lime)', 'var(--lime)');

    const ls = hud.liveStats;
    const curStats = {
      atk: ls ? ls.attackDamage : 0,
      hp: hud.maxHp,
      crit: ls ? Math.round(ls.critChance * 1000) / 10 : 0,
      cdmg: ls ? Math.round(ls.critMult * 100) / 100 : 1,
      spd: ls ? Math.round((1 / Math.max(0.05, ls.fireInterval)) * 10) / 10 : 0,
      dr: ls ? Math.round(ls.damageReduction * 1000) / 10 : 0
    };
    const prevS = this.prevRunTreeStats;
    const atkGain = prevS && curStats.atk > prevS.atk ? curStats.atk - prevS.atk : 0;
    const hpGain = prevS && curStats.hp > prevS.hp ? curStats.hp - prevS.hp : 0;
    const critGain = prevS && curStats.crit > prevS.crit ? +(curStats.crit - prevS.crit).toFixed(1) : 0;
    const cdmgGain = prevS && curStats.cdmg > prevS.cdmg ? +(curStats.cdmg - prevS.cdmg).toFixed(2) : 0;
    const spdGain = prevS && curStats.spd > prevS.spd ? +(curStats.spd - prevS.spd).toFixed(1) : 0;
    const drGain = prevS && curStats.dr > prevS.dr ? +(curStats.dr - prevS.dr).toFixed(1) : 0;
    this.prevRunTreeStats = curStats;

    const targetStatMap: Partial<Record<RunTreeNodeId, 'atk' | 'hp' | 'crit' | 'spd' | 'dr'>> = {
      rt_atk_base: 'atk',
      rt_atk_crit: 'crit',
      rt_atk_cdmg: 'crit',
      rt_def_hp: 'hp',
      rt_def_cut: 'dr',
      rt_tac_spd: 'spd'
    };
    const tgtStat = targetStatMap[selNode.id];

    const liveStripHtml = `
      <div class="runtree-live-strip">
        <div class="rt-live-cell ${tgtStat === 'atk' ? 'is-target-stat' : ''} ${atkGain > 0 ? 'stat-pop' : ''}"><span>${tgtStat === 'atk' ? '▲ ' : ''}ATK</span><strong>${formatNum(curStats.atk)}${atkGain > 0 ? `<em class="rt-delta">+${formatNum(atkGain)}</em>` : ''}</strong></div>
        <div class="rt-live-cell ${tgtStat === 'hp' ? 'is-target-stat' : ''} ${hpGain > 0 ? 'stat-pop' : ''}"><span>${tgtStat === 'hp' ? '▲ ' : ''}HP</span><strong>${formatNum(curStats.hp)}${hpGain > 0 ? `<em class="rt-delta">+${formatNum(hpGain)}</em>` : ''}</strong></div>
        <div class="rt-live-cell ${tgtStat === 'crit' ? 'is-target-stat' : ''} ${critGain > 0 || cdmgGain > 0 ? 'stat-pop' : ''}"><span>${tgtStat === 'crit' ? '▲ ' : ''}会心</span><strong>${curStats.crit.toFixed(1)}%/×${curStats.cdmg.toFixed(2)}${critGain > 0 ? `<em class="rt-delta">+${critGain}%</em>` : cdmgGain > 0 ? `<em class="rt-delta">+${cdmgGain}</em>` : ''}</strong></div>
        <div class="rt-live-cell ${tgtStat === 'spd' ? 'is-target-stat' : ''} ${spdGain > 0 ? 'stat-pop' : ''}"><span>${tgtStat === 'spd' ? '▲ ' : ''}速度</span><strong>${curStats.spd.toFixed(1)}/s${spdGain > 0 ? `<em class="rt-delta">+${spdGain}</em>` : ''}</strong></div>
        <div class="rt-live-cell ${tgtStat === 'dr' ? 'is-target-stat' : ''} ${drGain > 0 ? 'stat-pop' : ''}"><span>${tgtStat === 'dr' ? '▲ ' : ''}軽減</span><strong>${curStats.dr.toFixed(1)}%${drGain > 0 ? `<em class="rt-delta">+${drGain}%</em>` : ''}</strong></div>
      </div>
    `;

    // EXP Consumption Preview Gauge against current EXP!
    let expGaugeHtml = '';
    if (!selReqLocked) {
      if (hud.exp >= selCost1 && hud.exp > 0) {
        const spendPct = Math.min(100, (selCost1 / hud.exp) * 100);
        const remainPct = Math.max(0, 100 - spendPct);
        const remainExpAfter = Math.max(0, hud.exp - selCost1);
        expGaugeHtml = `
          <div class="rt-exp-gauge-wrap">
            <div class="rt-exp-gauge-head">
              <span>消費プレビュー (+1): <strong style="color: #ffe047;">-${formatNum(selCost1)} EXP (${spendPct.toFixed(0)}%)</strong></span>
              <span style="color: var(--lime);">残高: ${formatNum(remainExpAfter)} EXP</span>
            </div>
            <div class="rt-exp-gauge-track">
              <div class="rt-exp-gauge-remain" style="width: ${remainPct.toFixed(1)}%;"></div>
              <div class="rt-exp-gauge-spend" style="left: ${remainPct.toFixed(1)}%; width: ${spendPct.toFixed(1)}%;"></div>
            </div>
          </div>
        `;
      } else {
        const chargePct = Math.min(100, (hud.exp / Math.max(1, selCost1)) * 100);
        const lackExp = Math.max(0, selCost1 - hud.exp);
        expGaugeHtml = `
          <div class="rt-exp-gauge-wrap">
            <div class="rt-exp-gauge-head">
              <span style="color: #ff7b6b;">EXP不足: あと <strong>${formatNum(lackExp)} EXP</strong> (${chargePct.toFixed(0)}%)</span>
              <span style="color: var(--text-dim);">必要: ${formatNum(selCost1)} EXP</span>
            </div>
            <div class="rt-exp-gauge-track">
              <div class="rt-exp-gauge-lack" style="width: ${chargePct.toFixed(1)}%;"></div>
            </div>
          </div>
        `;
      }
    }

    this.root.innerHTML = `
      <div class="overlay-backdrop top-aligned">
        <div class="modal-panel wide-modal runtree-visual-modal">
          <div class="upgrade-header">
            <div>
              <div class="pixel-num" style="color: var(--cyan); font-size: 12px;">IN-RUN ELEMENTAL TREE // ${charDef.name}</div>
              <div style="font-size: 10px; color: var(--text-dim);">
                総Lv.${hud.runTreeTotalLv} · 次のランダムスキル抽選まであと <strong style="color: var(--gold);">${formatNum(remainRandomExp)} EXP</strong>
              </div>
            </div>
            <div style="display: flex; gap: 6px; align-items: center;">
              <div class="bit-badge" style="color: var(--lime);">EXP ${formatNum(hud.exp)}</div>
              ${
                totalPendingRolls > 0
                  ? `<button class="icon-btn" id="btn-rt-open-random" style="border-color: var(--gold); color: var(--gold);">★ ${hud.pendingBossRewards > 0 ? 'RELIC' : 'RANDOM'} (+${totalPendingRolls})</button>`
                  : ''
              }
            </div>
          </div>
          ${liveStripHtml}

          <div class="runtree-canvas-scroll">
            <div class="runtree-canvas-board">
              <svg class="tree-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
                ${svgPaths.join('')}
              </svg>
              <div class="runtree-core-hub" style="left: 50%; top: ${((corePos.y / H) * 100).toFixed(2)}%;">
                <span>${charDef.name} CORE</span>
                <span style="color: var(--lime);">EXP ${formatNum(hud.exp)}</span>
              </div>
              ${branchCaptionsHtml.join('')}
              ${nodeBtnsHtml}
            </div>
          </div>

          <div class="runtree-inspector" style="border-color: ${selStyle.border};">
            <div class="runtree-insp-top">
              <div>
                <span class="choice-tag" style="color: ${lineMeta[selNode.line].color};">${lineMeta[selNode.line].label} · TIER ${selNode.tier}${selNode.elementTag ? ` · ${selNode.elementTag}` : ''} · 適性 ${selApt.tag}</span>
                <div style="font-size: 13px; font-weight: 800; color: ${selStyle.border};">${selNode.name}</div>
              </div>
              <span class="upgrade-lv" style="color: ${selStyle.border};">LV ${selCurLv} (∞)</span>
            </div>
            <div class="runtree-stat-now">現在合計: ${selNode.formatTotal(selCurLv, selApt.mult)}</div>
            ${msBadgeHtml}
            <div class="runtree-stat-next">
              ${
                tutNeedPickAtk
                  ? `<span style="color: #ffe047; font-weight: 800;">👆 まずは上のツリーで光っている「基礎攻撃」ノードをタップしよう！</span>`
                  : selReqLocked
                    ? `<span style="color: #ff9f1c;">🔒 解放条件: ${selReqText}</span>`
                    : `<span style="color: var(--lime);">今回伸び幅: ${selNode.formatDelta(selCurLv, selApt.mult)} ▶ 次Lv合計: ${selNode.formatTotal(selCurLv + 1, selApt.mult)}</span>`
              }
            </div>
            ${expGaugeHtml}
            <div class="btn-row" style="margin-top: 6px; gap: 6px;">
              <button
                class="upgrade-buy-btn ${tutForceAtkBuy ? 'tut-highlight' : ''}"
                data-rt-buy-count="1"
                style="flex: 1.25; border-color: ${msBtn1.border}; color: ${msBtn1.color}; ${msBtn1.glow}"
                ${selCanBuy1 && !tutNeedPickAtk ? '' : 'disabled'}
              >
                ${selReqLocked ? '未解放' : `${tutForceAtkBuy ? '👆 ' : ''}${msBtn1.prefix}+1 (${formatNum(selCost1)})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-rt-buy-count="5"
                style="flex: 1.1; border-color: ${msBtn5.border}; color: ${msBtn5.color}; ${msBtn5.glow}"
                ${selReqLocked || tutNeedPickAtk || selBulk5.levelsToBuy < 2 ? 'disabled' : ''}
              >
                ${msBtn5.prefix}+${selBulk5.levelsToBuy > 1 ? selBulk5.levelsToBuy : 5} (${selBulk5.levelsToBuy > 1 ? formatNum(selBulk5.totalCost) : '-'})
              </button>
              <button
                class="upgrade-buy-btn"
                data-rt-buy-count="999"
                style="flex: 1.1; border-color: ${msBtnMax.border}; color: ${msBtnMax.color}; ${msBtnMax.glow}"
                ${selReqLocked || tutNeedPickAtk || selBulkMax.levelsToBuy === 0 ? 'disabled' : ''}
              >
                ${msBtnMax.prefix}+MAX (+${selBulkMax.levelsToBuy})
              </button>
              <button class="cyber-btn primary" id="btn-runtree-close" style="min-height: 36px; padding: 6px 12px;" ${hud.tutorialHighlight === 'tree_atk_buy' ? 'disabled' : ''}>
                ${tutNeedPickAtk ? '基礎攻撃を選択!' : hud.tutorialHighlight === 'tree_atk_buy' ? '基礎攻撃+1を押して!' : '▶ 戻る'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Restore scroll position (or center horizontally on first open) without visual jump!
    const scrollEl = this.root.querySelector('.runtree-canvas-scroll') as HTMLElement | null;
    if (scrollEl) {
      if (this.runTreeScrollLeft === null) {
        scrollEl.scrollLeft = Math.max(
          0,
          Math.round((scrollEl.scrollWidth - scrollEl.clientWidth) / 2)
        );
        scrollEl.scrollTop = 0;
        this.runTreeScrollLeft = scrollEl.scrollLeft;
        this.runTreeScrollTop = scrollEl.scrollTop;
      } else {
        scrollEl.scrollLeft = this.runTreeScrollLeft;
        scrollEl.scrollTop = this.runTreeScrollTop ?? 0;
      }
      scrollEl.addEventListener('scroll', () => {
        this.runTreeScrollLeft = scrollEl.scrollLeft;
        this.runTreeScrollTop = scrollEl.scrollTop;
      });
    }

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-runtree]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.selRuntree as RunTreeNodeId;
        if (hud.tutorialHighlight === 'tree_atk_buy' && !this.tutPickedAtkNode) {
          if (id !== 'rt_atk_base') return;
          this.tutPickedAtkNode = true;
        }
        this.selectedRunTreeNode = id;
        this.renderedKey = '';
        this.renderRunTree(hud);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-rt-buy-count]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cnt = Number(btn.dataset.rtBuyCount ?? '1');
        this.engine.upgradeRunTreeNode(selNode.id, cnt);
      });
    });
    this.root.querySelector('#btn-rt-open-random')?.addEventListener('click', () => {
      this.engine.closeRunTree();
      this.engine.openPendingProtocol();
    });
    this.root.querySelector('#btn-runtree-close')?.addEventListener('click', () => {
      this.engine.closeRunTree();
    });
  }

  private renderPauseMenu(hud: HudSnapshot, save: SaveData): void {
    const charDef = getCharacterDef(hud.characterId);
    const tree = save.charTrees[hud.characterId];
    const priName = getEquippedPrimaryName(charDef, tree);
    const s1 = getActiveSkill1Info(charDef, tree);
    const s2 = getActiveSkill2Info(charDef, tree);
    const s3 = getActiveSkill3Info(charDef, tree);
    const ls = hud.liveStats;

    const rarityOrder: Record<ProtocolRarity, number> = {
      boss: 6,
      epic: 5,
      rare: 4,
      exclusive: 3,
      uncommon: 2,
      common: 1
    };
    const activeProtocols = PROTOCOL_DEFS.filter((p) => (hud.protocolStacks[p.id] ?? 0) > 0).sort(
      (a, b) => rarityOrder[b.rarity] - rarityOrder[a.rarity]
    );

    const protocolsHtml =
      activeProtocols.length === 0
        ? `<div style="font-size: 11px; color: var(--text-dim); padding: 6px 0;">まだこのランで獲得したバフはありません</div>`
        : activeProtocols
            .map((p) => {
              const cnt = hud.protocolStacks[p.id] ?? 0;
              const st = this.getRarityStyle(p.rarity);
              return `
                <div class="pause-buff-row" style="border-left-color: ${st.border};">
                  <div class="pause-buff-head">
                    <span style="color: ${st.border}; font-weight: bold;">${p.name}</span>
                    <span class="pixel-num" style="font-size: 9px; color: ${st.tagColor};">x${cnt}</span>
                  </div>
                  <div style="font-size: 11px; color: var(--text-dim);">${p.description}</div>
                </div>
              `;
            })
            .join('');

    const charGear = save.equippedGearByChar[hud.characterId];
    const equippedGearRows = GEAR_SLOTS.map((slot) => {
      const uid = charGear[slot];
      const item = uid ? save.gearInventory.find((g) => g.uid === uid) : null;
      if (!item) return '';
      const st = GEAR_RARITY_STYLES[item.rarity];
      const trait = item.accessoryTrait ? ` / ${formatAccessoryTrait(item.accessoryTrait)}` : '';
      const cursed = item.cursedEffectId ? ` / ${CURSED_EFFECTS[item.cursedEffectId].title}` : '';
      return `
        <div class="pause-gear-chip" style="border-color: ${st.color}; color: ${st.color};">
          [${GEAR_SLOT_LABELS[slot].ja}] ${item.name} (${formatGearStatsSummary(item).join(', ')}${trait}${cursed})
        </div>
      `;
    })
      .filter(Boolean)
      .join('');

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel wide-modal">
          <div class="upgrade-header">
            <div>
              <div class="pixel-num" style="color: var(--cyan); font-size: 13px;">PAUSED // TACTICAL MENU</div>
              <div style="font-size: 11px; color: var(--text-dim);">
                ${charDef.name} ・ 深度 ${hud.depth}m ・ LV ${hud.level} ・ 撃破 ${ls?.kills ?? 0}体
              </div>
            </div>
            <div class="bit-badge">◆+${hud.runBits}${hud.runCores > 0 ? ` ★+${hud.runCores}` : ''}</div>
          </div>

          <div class="pause-section">
            <div class="pause-sec-title">CURRENT STATUS // 現在ステータス</div>
            <div class="pause-stat-grid">
              <div class="pause-stat-cell"><span>HP / 盾</span><strong>${formatNum(hud.hp)}/${formatNum(hud.maxHp)}${hud.shield > 0 ? ` (+${formatNum(hud.shield)})` : ''}</strong></div>
              <div class="pause-stat-cell"><span>実効ATK</span><strong>${ls ? formatNum(ls.attackDamage) : '-'}</strong></div>
              <div class="pause-stat-cell"><span>攻撃間隔</span><strong>${ls ? `${ls.fireInterval.toFixed(2)}s (${(1 / Math.max(0.05, ls.fireInterval)).toFixed(1)}/s)` : '-'}</strong></div>
              <div class="pause-stat-cell"><span>会心率 / 倍率</span><strong>${ls ? `${Math.round(ls.critChance * 100)}% / x${ls.critMult.toFixed(2)}` : '-'}</strong></div>
              <div class="pause-stat-cell"><span>スキル威力</span><strong>${ls ? `x${ls.skillPowerMult.toFixed(2)}` : '-'}</strong></div>
              <div class="pause-stat-cell"><span>被ダメ軽減</span><strong>${ls ? `${Math.round(ls.damageReduction * 100)}%` : '-'}</strong></div>
              <div class="pause-stat-cell"><span>CREDIT倍率</span><strong>${ls ? `x${ls.miningMult.toFixed(2)}` : '-'}</strong></div>
              <div class="pause-stat-cell"><span>装備ドロップ</span><strong>${hud.runGearDrops}個</strong></div>
            </div>
          </div>

          <div class="pause-section">
            <div class="pause-sec-title">SKILL SET & GEAR // スキルセット・装備</div>
            <div class="pause-skill-grid">
              <div class="pause-skill-cell"><span>通常攻撃</span><strong>${priName}</strong></div>
              <div class="pause-skill-cell"><span>スキル1 (CT ${hud.skill1MaxCd.toFixed(1)}s)</span><strong>${s1.name}</strong></div>
              <div class="pause-skill-cell"><span>スキル2 (CT ${hud.skill2MaxCd.toFixed(1)}s)</span><strong>${s2.name}</strong></div>
              <div class="pause-skill-cell"><span>スキル3 (CT ${hud.skill3MaxCd.toFixed(1)}s)</span><strong>${s3.name}</strong></div>
            </div>
            ${
              equippedGearRows
                ? `<div class="pause-gear-list">${equippedGearRows}</div>`
                : `<div style="font-size: 11px; color: var(--text-dim); margin-top: 4px;">装着中の装備なし</div>`
            }
          </div>

          <div class="pause-section">
            <div class="pause-sec-title">GAME SPEED // 倍速モード解放状況</div>
            <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 11px;">
              <span class="kit-chip" style="border-color: var(--lime); color: var(--lime);">1.0x 解放済</span>
              <span class="kit-chip" style="border-color: ${save.unlockedFeatures.speedX15 ? 'var(--lime)' : 'var(--text-dim)'}; color: ${save.unlockedFeatures.speedX15 ? 'var(--lime)' : 'var(--text-dim)'};">
                ${save.unlockedFeatures.speedX15 ? '✓ 1.5x 解放済' : '🔒 1.5x (1000m到達で無料)'}
              </span>
              ${
                save.unlockedFeatures.speedX20
                  ? `<span class="kit-chip" style="border-color: var(--cyan); color: var(--cyan);">✓ 2.0x 解放済</span>`
                  : `<button class="icon-btn" id="btn-unlock-spd20-core" style="border-color: #ff9f1c; color: #ffd8a8;" ${save.cores >= 40 ? '' : 'disabled'}>2.0x 解放 (★40 / 3000m無料)</button>
                     <button class="icon-btn" id="btn-unlock-spd20-plat" style="border-color: #7ef9ff; color: #7ef9ff;" ${save.platinum >= 12 ? '' : 'disabled'}>2.0x (❖12)</button>`
              }
              ${
                save.unlockedFeatures.speedX30
                  ? `<span class="kit-chip" style="border-color: #ff4d1a; color: #ff4d1a;">✓ 3.0x VIP解放済</span>`
                  : `<button class="icon-btn" id="btn-unlock-spd30-plat" style="border-color: #ff4d1a; color: #ff94c8;" ${save.platinum >= 30 ? '' : 'disabled'}>⚡ 3.0x 超高速解放 (❖30)</button>`
              }
            </div>
          </div>

          <div class="pause-section">
            <div class="pause-sec-title">ACTIVE BUFFS // 獲得中バフ詳細 (${activeProtocols.length}種)</div>
            <div class="pause-buff-list">${protocolsHtml}</div>
          </div>

          <div class="btn-row" style="margin-top: 10px;">
            <button class="cyber-btn primary" id="btn-pause-resume">▶ 戦闘に戻る</button>
            <button class="cyber-btn ghost" id="btn-pause-sound">SFX: ${save.soundEnabled ? 'ON' : 'OFF'}</button>
            <button class="cyber-btn ghost" id="btn-pause-vfx">VFX: ${save.vfxIntensity.toUpperCase()}</button>
            <button class="cyber-btn" id="btn-pause-retreat" style="border-color: var(--cyan); color: var(--cyan);">⟲ 途中帰還 (+25% CR)</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-pause-resume')?.addEventListener('click', () => {
      this.engine.resumeFromPause();
    });
    this.root.querySelector('#btn-pause-sound')?.addEventListener('click', () => {
      this.engine.toggleSound();
    });
    this.root.querySelector('#btn-pause-vfx')?.addEventListener('click', () => {
      this.engine.cycleVfxIntensity();
    });
    this.root.querySelector('#btn-unlock-spd20-core')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x20', 'cores');
    });
    this.root.querySelector('#btn-unlock-spd20-plat')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x20', 'platinum');
    });
    this.root.querySelector('#btn-unlock-spd30-plat')?.addEventListener('click', () => {
      this.engine.unlockSpeedTier('x30', 'platinum');
    });
    this.root.querySelector('#btn-pause-retreat')?.addEventListener('click', () => {
      if (window.confirm('ステージから安全に途中帰還しますか？（獲得CREDITに +25% ボーナスが付与されます！）')) {
        this.engine.retreatRun();
      }
    });
  }

  private renderGameOver(hud: HudSnapshot, save: SaveData): void {
    const run = hud.lastRun;
    if (!run) return;
    const isRetreat = Boolean(run.retreated);
    const runCharDef = getCharacterDef(run.characterId);
    const charBest = save.bestDepthByChar[run.characterId] ?? 0;

    const recordBadgesHtml =
      run.isNewBest || run.isNewCharBest
        ? `<div style="display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; margin: 6px 0 4px;">
            ${run.isNewBest ? `<span class="kit-chip" style="border-color: var(--cyan); color: var(--cyan); font-weight: bold;">★ アカウント最高記録更新！</span>` : ''}
            ${run.isNewCharBest ? `<span class="kit-chip" style="border-color: ${runCharDef.accent}; color: ${runCharDef.accent}; font-weight: bold;">★ ${runCharDef.name} 最高記録更新！</span>` : ''}
          </div>`
        : '';

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel ${isRetreat ? '' : 'danger'}">
          <div class="pixel-num" style="color: ${isRetreat ? 'var(--cyan)' : 'var(--danger)'}; font-size: 18px; text-align: center;">
            ${isRetreat ? 'SAFE RETREAT' : 'SIGNAL LOST'}
          </div>
          ${recordBadgesHtml}
          <div style="text-align: center; font-size: 13px; color: var(--text-dim); margin: 4px 0 12px;">
            ${
              isRetreat
                ? `安全に途中帰還しました！${run.retreatBonusBits && run.retreatBonusBits > 0 ? `（★帰還ボーナス +${formatNum(run.retreatBonusBits)} CREDIT 獲得！）` : ''}`
                : run.isNewBest || run.isNewCharBest
                  ? '自己ベスト深度を更新！獲得したCREDITと到達報酬でさらに強化しよう！'
                  : '強敵に敗北…！スキルツリーと共通強化でパワーアップしよう。'
            }
          </div>
          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">今回の到達</div>
              <div class="stat-card-val cyan">${run.depth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">CREDIT</div>
              <div class="stat-card-val gold">+${formatNum(run.bitsEarned)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">SPECIAL</div>
              <div class="stat-card-val" style="color: #ff9f1c;">+${run.coresEarned}</div>
            </div>
          </div>
          <div style="display: flex; justify-content: center; gap: 14px; font-size: 11px; color: var(--text-dim); margin-bottom: 8px;">
            <span>総合BEST: <strong class="pixel-num" style="color: var(--cyan);">${save.bestDepth}m</strong></span>
            <span>${runCharDef.name} BEST: <strong class="pixel-num" style="color: ${runCharDef.accent};">${charBest}m</strong></span>
          </div>
          <div style="text-align: center; margin-bottom: 14px; font-size: 13px;">
            所持: <span class="pixel-num" style="color: var(--gold);">◆ ${formatNum(save.bits)}</span> /
            <span class="pixel-num" style="color: #ff9f1c;">★ ${save.cores}</span>
          </div>
          <div class="btn-row">
            <button class="cyber-btn primary" id="btn-go-retry">RETRY DIVE</button>
            <button class="cyber-btn" id="btn-go-home" style="border-color: var(--cyan); color: var(--cyan);">⌂ HOMEへ戻る</button>
          </div>
          <div class="btn-row" style="margin-top: 8px;">
            <button class="cyber-btn magenta" id="btn-go-upgrades">CHARACTER</button>
            <button class="cyber-btn" id="btn-go-global">強化</button>
            <button class="cyber-btn" id="btn-go-store" style="border-color: #ff9f1c; color: #ff9f1c;">ストア</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-go-retry')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#btn-go-home')?.addEventListener('click', () => this.engine.openTitle());
    this.root.querySelector('#btn-go-upgrades')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-go-global')?.addEventListener('click', () => this.engine.openGlobalUpgrades());
    this.root.querySelector('#btn-go-store')?.addEventListener('click', () => this.engine.openStore());
  }

  private renderPlayingLayout(hud: HudSnapshot, save: SaveData): void {
    const charDef = getCharacterDef(hud.characterId);
    const tree = save.charTrees[hud.characterId];
    const s1 = getActiveSkill1Info(charDef, tree);
    const s2 = getActiveSkill2Info(charDef, tree);
    const s3 = getActiveSkill3Info(charDef, tree);

    this.root.innerHTML = `
      <div>
        <div class="hud-top">
          <div class="hud-box hud-left">
            <div class="bar-row">
              <span class="bar-label">HP</span>
              <div class="bar-track">
                <div class="bar-fill hp" id="hud-hp-fill" style="width: 100%"></div>
                <div class="bar-text" id="hud-hp-text">100/100</div>
              </div>
            </div>
            <div class="bar-row shield-bar-row">
              <span class="bar-label shield-bar-label">SHD</span>
              <div class="bar-track shield-track">
                <div class="bar-fill shield" id="hud-shield-fill" style="width: 0%"></div>
              </div>
            </div>
            <div class="bar-row shield-bar-row">
              <span class="bar-label shield-bar-label" style="color: #ffe047;">体幹</span>
              <div class="bar-track shield-track">
                <div class="bar-fill poise" id="hud-poise-fill" style="width: 100%"></div>
              </div>
            </div>
            <div class="bar-row">
              <span class="bar-label">EXP</span>
              <div class="bar-track">
                <div class="bar-fill exp" id="hud-exp-fill" style="width: 0%"></div>
                <div class="bar-text" id="hud-exp-text">LV 1</div>
              </div>
            </div>
          </div>

          <div class="hud-box hud-center">
            <div class="depth-value" id="hud-depth">0m</div>
            <div class="zone-label" id="hud-zone">LAYER 01</div>
            <div class="zone-label" id="hud-boss-dist" style="color: var(--gold);">BOSS 1000m</div>
          </div>

          <div class="hud-right">
            <div class="hud-box bit-badge" id="hud-bits">◆ 0</div>
            <div class="hud-mini-btns interactive">
              <button class="icon-btn" id="hud-retreat-btn">MENU</button>
            </div>
          </div>
        </div>

        <div class="boss-bar-wrap" id="hud-boss-wrap" style="display: none;">
          <div class="boss-name">
            <span id="hud-boss-name">GUARDIAN</span>
            <span id="hud-boss-hp">0/0</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill boss-fill" id="hud-boss-fill" style="width: 100%"></div>
          </div>
          <div class="bar-track boss-break-track">
            <div class="bar-fill boss-break-fill" id="hud-boss-break-fill" style="width: 100%"></div>
          </div>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="run-buffs interactive" id="hud-buffs" title="タップしてバフ詳細・ステータスを確認"></div>
        <div class="action-stack interactive">
          <div class="action-subbar">
            <button class="sub-action-btn levelup-ready" id="btn-levelup-open" style="display: none;">
              ★ RANDOM SKILL (+1)
            </button>
            <button class="sub-action-btn" id="btn-runtree-open" style="border-color: var(--cyan); color: var(--cyan);">
              ⚡ TREE (0)
            </button>
            <button class="sub-action-btn" id="btn-speed-toggle" style="border-color: var(--gold); color: var(--gold);">
              ⏩ 1.0x
            </button>
            <button class="sub-action-btn" id="btn-hold-toggle">
              ▶ ADVANCE
            </button>
          </div>
          <div class="action-controls">
            <button class="action-btn ${s1.colorClass}" id="btn-skill-1">
              <span class="action-btn-title">${s1.code}</span>
              <span class="action-btn-sub">${s1.sub}</span>
              <div class="action-cd-mask" id="skill1-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill1-cd"></div>
            </button>
            <button class="action-btn ${s2.colorClass}" id="btn-skill-2">
              <span class="action-btn-title">${s2.code}</span>
              <span class="action-btn-sub">${s2.sub}</span>
              <div class="action-cd-mask" id="skill2-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill2-cd"></div>
            </button>
            <button class="action-btn ${s3.colorClass}" id="btn-skill-3">
              <span class="action-btn-title">${s3.code}</span>
              <span class="action-btn-sub">${s3.sub}</span>
              <span class="action-charge-badge" id="skill3-charge-badge" style="display: none;"></span>
              <div class="action-cd-mask" id="skill3-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill3-cd"></div>
            </button>
          </div>
        </div>
      </div>
    `;

    this.hpFill = this.root.querySelector('#hud-hp-fill') as HTMLElement;
    this.hpText = this.root.querySelector('#hud-hp-text') as HTMLElement;
    this.shieldFill = this.root.querySelector('#hud-shield-fill') as HTMLElement;
    this.poiseFill = this.root.querySelector('#hud-poise-fill') as HTMLElement;
    this.expFill = this.root.querySelector('#hud-exp-fill') as HTMLElement;
    this.expText = this.root.querySelector('#hud-exp-text') as HTMLElement;
    this.depthVal = this.root.querySelector('#hud-depth') as HTMLElement;
    this.zoneLabel = this.root.querySelector('#hud-zone') as HTMLElement;
    this.bossDistLabel = this.root.querySelector('#hud-boss-dist') as HTMLElement;
    this.bitVal = this.root.querySelector('#hud-bits') as HTMLElement;
    this.bossWrap = this.root.querySelector('#hud-boss-wrap') as HTMLElement;
    this.bossName = this.root.querySelector('#hud-boss-name') as HTMLElement;
    this.bossHpText = this.root.querySelector('#hud-boss-hp') as HTMLElement;
    this.bossFill = this.root.querySelector('#hud-boss-fill') as HTMLElement;
    this.bossBreakFill = this.root.querySelector('#hud-boss-break-fill') as HTMLElement;
    this.buffsWrap = this.root.querySelector('#hud-buffs') as HTMLElement;
    this.runTreeBtn = this.root.querySelector('#btn-runtree-open') as HTMLButtonElement;
    this.levelUpBtn = this.root.querySelector('#btn-levelup-open') as HTMLButtonElement;
    this.speedBtn = this.root.querySelector('#btn-speed-toggle') as HTMLButtonElement;
    this.holdBtn = this.root.querySelector('#btn-hold-toggle') as HTMLButtonElement;

    this.skill1Btn = this.root.querySelector('#btn-skill-1') as HTMLButtonElement;
    this.skill1Mask = this.root.querySelector('#skill1-mask') as HTMLElement;
    this.skill1CdText = this.root.querySelector('#skill1-cd') as HTMLElement;
    this.skill2Btn = this.root.querySelector('#btn-skill-2') as HTMLButtonElement;
    this.skill2Mask = this.root.querySelector('#skill2-mask') as HTMLElement;
    this.skill2CdText = this.root.querySelector('#skill2-cd') as HTMLElement;
    this.skill3Btn = this.root.querySelector('#btn-skill-3') as HTMLButtonElement;
    this.skill3Mask = this.root.querySelector('#skill3-mask') as HTMLElement;
    this.skill3CdText = this.root.querySelector('#skill3-cd') as HTMLElement;
    this.skill3ChargeBadge = this.root.querySelector('#skill3-charge-badge') as HTMLElement;

    this.levelUpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.openPendingProtocol();
    });
    this.runTreeBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.openRunTree();
    });
    this.speedBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.cycleGameSpeed();
    });
    this.holdBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.toggleHoldMode();
    });
    this.skill1Btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSkill1();
    });
    this.skill2Btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSkill2();
    });
    this.skill3Btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSkill3();
    });
    this.root.querySelector('#hud-retreat-btn')?.addEventListener('click', () => this.engine.openPauseMenu());
    this.buffsWrap.addEventListener('click', () => this.engine.openPauseMenu());
  }

  private patchPlayingHud(hud: HudSnapshot, _save: SaveData): void {
    const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxHp)) * 100));
    const expPct = Math.max(
      0,
      Math.min(100, (hud.randomExp / Math.max(1, hud.randomExpToNext)) * 100)
    );

    if (this.hpFill) this.hpFill.style.width = `${hpPct}%`;
    if (this.hpText) {
      this.hpText.textContent =
        hud.shield > 0
          ? `${formatNum(hud.hp)}+${formatNum(hud.shield)}/${formatNum(hud.maxHp)}`
          : `${formatNum(hud.hp)}/${formatNum(hud.maxHp)}`;
    }
    if (this.shieldFill) this.shieldFill.style.width = `${shieldPct}%`;
    if (this.poiseFill) {
      const poisePct =
        hud.staggerTimer > 0
          ? Math.max(0, Math.min(100, (hud.staggerTimer / 2.0) * 100))
          : Math.max(0, Math.min(100, (hud.poise / Math.max(1, hud.maxPoise)) * 100));
      this.poiseFill.style.width = `${poisePct}%`;
      if (hud.staggerTimer > 0) {
        this.poiseFill.classList.add('is-staggered');
      } else {
        this.poiseFill.classList.remove('is-staggered');
      }
    }
    if (this.expFill) this.expFill.style.width = `${expPct}%`;
    if (this.expText) this.expText.textContent = `LV ${hud.level} // EXP ${formatNum(hud.exp)}`;
    if (this.depthVal) {
      this.depthVal.textContent = `${hud.depth}m`;
      this.depthVal.style.color = hud.biomeAccent;
    }
    if (this.zoneLabel) {
      this.zoneLabel.textContent = hud.inEncounter
        ? `⚔ 交戦中 (残り${hud.waveEnemiesLeft}体)`
        : hud.biomeName;
    }
    if (this.bossDistLabel) {
      const remain = Math.max(0, hud.nextBossDepth - hud.depth);
      const nextTag = hud.nextBossDepth % 10000 === 0 ? '★BOSS' : 'MID';
      this.bossDistLabel.textContent = hud.activeBoss
        ? 'BOSS ENGAGED'
        : `${nextTag} ${remain}m // ${hud.activeRouteName}`;
    }
    if (this.bitVal) {
      this.bitVal.textContent =
        hud.runCores > 0
          ? `◆+${formatNum(hud.runBits)} ★+${hud.runCores}`
          : `◆ +${formatNum(hud.runBits)}`;
    }

    if (this.levelUpBtn) {
      const totalRolls = hud.pendingBossRewards + hud.pendingLevelUps;
      if (totalRolls > 0) {
        this.levelUpBtn.style.display = 'inline-flex';
        this.levelUpBtn.textContent =
          hud.pendingBossRewards > 0
            ? `★ BOSS RELIC (+${totalRolls})`
            : `★ RANDOM (+${totalRolls})`;
      } else {
        this.levelUpBtn.style.display = 'none';
      }
    }
    if (this.runTreeBtn) {
      const canUpgradeAny = hud.exp >= hud.expToNext;
      this.runTreeBtn.textContent = canUpgradeAny
        ? `⚡ TREE! (${formatNum(hud.exp)})`
        : `⚡ TREE (${formatNum(hud.exp)})`;
      if (canUpgradeAny) {
        this.runTreeBtn.classList.add('levelup-ready');
      } else {
        this.runTreeBtn.classList.remove('levelup-ready');
      }
    }

    if (this.speedBtn) {
      const availCount = this.engine.getAvailableSpeeds().length;
      this.speedBtn.textContent =
        availCount <= 1 ? '⏩ 1.0x 🔒' : `⏩ ${hud.gameSpeed.toFixed(1)}x`;
      this.speedBtn.style.borderColor =
        hud.gameSpeed >= 3
          ? '#ff4d1a'
          : hud.gameSpeed >= 2
            ? '#d46bff'
            : hud.gameSpeed > 1
              ? '#ffe047'
              : 'rgba(255,255,255,0.28)';
      this.speedBtn.style.color =
        hud.gameSpeed >= 3
          ? '#ff4d1a'
          : hud.gameSpeed >= 2
            ? '#e8a6ff'
            : hud.gameSpeed > 1
              ? '#ffe047'
              : 'var(--text-dim)';
    }

    if (this.holdBtn) {
      if (hud.holdMode) {
        this.holdBtn.classList.add('hold-active');
        this.holdBtn.textContent = '■ HOLD (待機)';
      } else {
        this.holdBtn.classList.remove('hold-active');
        this.holdBtn.textContent = '▶ ADVANCE';
      }
    }

    if (this.bossWrap && this.bossName && this.bossHpText && this.bossFill) {
      if (hud.activeBoss) {
        this.bossWrap.style.display = 'block';
        this.bossName.textContent = hud.activeBoss.broken
          ? `${hud.activeBoss.name} [★ BREAK! 1.8x]`
          : hud.activeBoss.name;
        this.bossHpText.textContent = `${formatNum(hud.activeBoss.hp)}/${formatNum(hud.activeBoss.maxHp)}`;
        this.bossFill.style.width = `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%`;
        if (this.bossBreakFill && hud.activeBoss.maxBreak) {
          const pct = hud.activeBoss.broken
            ? 100
            : Math.max(
                0,
                Math.min(100, ((hud.activeBoss.breakGauge ?? 0) / hud.activeBoss.maxBreak) * 100)
              );
          this.bossBreakFill.style.width = `${pct}%`;
          this.bossBreakFill.style.background = hud.activeBoss.broken
            ? 'linear-gradient(90deg, #00f0ff, #ffe047)'
            : 'linear-gradient(90deg, #ff9f1c, #ffe047)';
        }
      } else {
        this.bossWrap.style.display = 'none';
      }
    }

    this.patchCooldown(this.skill1Btn, this.skill1Mask, this.skill1CdText, hud.skill1Cd, hud.skill1MaxCd);
    this.patchCooldown(this.skill2Btn, this.skill2Mask, this.skill2CdText, hud.skill2Cd, hud.skill2MaxCd);
    this.patchCooldown(
      this.skill3Btn,
      this.skill3Mask,
      this.skill3CdText,
      hud.skill3Cd,
      hud.skill3MaxCd,
      hud.skill3Charges,
      hud.skill3MaxCharges,
      this.skill3ChargeBadge
    );

    // Tutorial glowing button highlights!
    this.skill1Btn?.classList.toggle('tut-highlight', hud.tutorialHighlight === 'skill1');
    this.skill2Btn?.classList.toggle('tut-highlight', hud.tutorialHighlight === 'skill2');
    this.skill3Btn?.classList.toggle('tut-highlight', hud.tutorialHighlight === 'skill3');
    this.runTreeBtn?.classList.toggle('tut-highlight', hud.tutorialHighlight === 'tree');
    this.levelUpBtn?.classList.toggle('tut-highlight', hud.tutorialHighlight === 'random');

    if (this.buffsWrap) {
      const chips: string[] = [];
      if (hud.overclockBuff > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--gold); color: var(--gold);">JUST</span>`);
      }
      if (hud.skill3Active > 0 && hud.characterId === 'architect') {
        chips.push(`<span class="buff-chip" style="border-color: var(--gold); color: var(--gold);">GUARD ${hud.skill3Active.toFixed(1)}s</span>`);
      }
      if (hud.skill2Active > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--lime); color: var(--lime);">BUFF ${hud.skill2Active.toFixed(1)}s</span>`);
      }

      // Compact rarity count badges during combat (full details viewable in MENU!)
      const counts: Record<ProtocolRarity, number> = {
        common: 0,
        uncommon: 0,
        exclusive: 0,
        rare: 0,
        epic: 0,
        boss: 0
      };
      for (const def of PROTOCOL_DEFS) {
        const st = hud.protocolStacks[def.id] ?? 0;
        if (st > 0) counts[def.rarity] += st;
      }
      const rarityMeta: Array<{ key: ProtocolRarity; label: string }> = [
        { key: 'common', label: 'C' },
        { key: 'uncommon', label: 'U' },
        { key: 'exclusive', label: 'EX' },
        { key: 'rare', label: 'R' },
        { key: 'epic', label: 'EPIC' },
        { key: 'boss', label: 'BOSS' }
      ];
      for (const rm of rarityMeta) {
        if (counts[rm.key] > 0) {
          const col = this.getRarityStyle(rm.key).border;
          chips.push(
            `<span class="buff-chip rarity-count" style="border-color: ${col}; color: ${col};">${rm.label}:${counts[rm.key]}</span>`
          );
        }
      }

      const html = chips.join('');
      if (this.buffsWrap.innerHTML !== html) {
        this.buffsWrap.innerHTML = html;
      }
    }
  }

  private patchCooldown(
    btn?: HTMLButtonElement,
    mask?: HTMLElement,
    text?: HTMLElement,
    cd = 0,
    maxCd = 1,
    charges?: number,
    maxCharges?: number,
    chargeBadge?: HTMLElement
  ): void {
    if (!btn || !mask || !text) return;
    if (charges !== undefined && maxCharges !== undefined && maxCharges > 1) {
      // Stacked charge skill (e.g. Phantom 3-charge Parry)
      const isEmpty = charges <= 0;
      const recharging = charges < maxCharges && cd > 0.05;
      btn.disabled = isEmpty;
      mask.style.height = isEmpty
        ? `${Math.min(100, (cd / Math.max(0.1, maxCd)) * 100)}%`
        : '0%';
      text.textContent = isEmpty ? cd.toFixed(1) : '';
      if (chargeBadge) {
        chargeBadge.style.display = 'inline-flex';
        const squaresHtml = Array.from({ length: maxCharges }, (_, i) =>
          `<span class="charge-sq ${i < charges ? 'filled' : 'empty'}"></span>`
        ).join('');
        const nextHtml =
          recharging && !isEmpty
            ? `<span class="charge-cd-mini">${cd.toFixed(1)}s</span>`
            : '';
        const html = `${squaresHtml}${nextHtml}`;
        if (chargeBadge.innerHTML !== html) {
          chargeBadge.innerHTML = html;
        }
      }
      return;
    }

    if (chargeBadge) chargeBadge.style.display = 'none';
    const onCd = cd > 0.05;
    btn.disabled = onCd;
    mask.style.height = onCd ? `${Math.min(100, (cd / Math.max(0.1, maxCd)) * 100)}%` : '0%';
    text.textContent = onCd ? cd.toFixed(1) : '';
  }
}
