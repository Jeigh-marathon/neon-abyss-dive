import {
  CHARACTERS,
  CREDIT_NODES,
  calcCreditNodeBulk,
  getActiveSkill1Info,
  getActiveSkill3Info,
  getCharacterDef,
  getCreditNodeCost,
  getCreditNodeDef,
  getEquippedPrimaryName,
  getPowerupDef,
  getTotalTreeLevel,
  getVariantDef,
  isCreditNodeUnlocked,
  isPowerupNodeAvailable
} from '../game/characters';
import { PROTOCOL_DEFS, UPGRADE_DEFS, getUpgradeCost } from '../game/constants';
import type { GameEngine } from '../game/engine';
import { getCharacterSprites, getSpriteDataUrl } from '../game/sprites';
import type {
  CharacterId,
  CreditNodeId,
  GameMode,
  HudSnapshot,
  PowerupNodeId,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteId,
  SaveData,
  SlotKey,
  UpgradeId,
  VariantNodeId
} from '../game/types';

type SelectedTreeTarget =
  | { kind: 'core' }
  | { kind: 'credit'; id: CreditNodeId }
  | { kind: 'variant'; id: VariantNodeId }
  | { kind: 'powerup'; id: PowerupNodeId };

type UpgradeViewTab = 'visual_tree' | 'global';

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private renderedMode: GameMode | null = null;
  private renderedUpgradeKey = '';
  private activeTab: UpgradeViewTab = 'visual_tree';
  private viewingChar: CharacterId = 'striker';
  private selectedNode: SelectedTreeTarget = { kind: 'variant', id: 'top_v1' };

  // Cached playing HUD elements
  private hpFill?: HTMLElement;
  private hpText?: HTMLElement;
  private expFill?: HTMLElement;
  private expText?: HTMLElement;
  private depthVal?: HTMLElement;
  private zoneLabel?: HTMLElement;
  private bossDistLabel?: HTMLElement;
  private bitVal?: HTMLElement;
  private soundBtn?: HTMLButtonElement;
  private bossWrap?: HTMLElement;
  private bossName?: HTMLElement;
  private bossHpText?: HTMLElement;
  private bossFill?: HTMLElement;
  private buffsWrap?: HTMLElement;
  private levelUpBtn?: HTMLButtonElement;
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

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.viewingChar = engine.getSave().selectedChar;
  }

  public update(hud: HudSnapshot, save: SaveData): void {
    const modeChanged = this.renderedMode !== hud.mode;

    if (hud.mode === 'playing') {
      if (modeChanged) {
        this.renderPlayingLayout(hud, save);
        this.renderedMode = 'playing';
      }
      this.patchPlayingHud(hud, save);
      return;
    }

    if (hud.mode === 'title') {
      const key = `title_${save.bits}_${save.cores}_${save.bestDepth}_${save.totalRuns}_${save.soundEnabled}_${save.selectedChar}_${JSON.stringify(save.charTrees[save.selectedChar])}`;
      if (modeChanged || this.renderedUpgradeKey !== key) {
        this.renderedMode = 'title';
        this.renderedUpgradeKey = key;
        this.viewingChar = save.selectedChar;
        this.renderTitle(save);
      }
      return;
    }

    if (hud.mode === 'upgrades') {
      const selKey =
        this.selectedNode.kind === 'core'
          ? 'core'
          : `${this.selectedNode.kind}_${this.selectedNode.id}`;
      const key = `upg_${this.activeTab}_${this.viewingChar}_${selKey}_${save.selectedChar}_${save.bits}_${save.cores}_${JSON.stringify(save.unlockedChars)}_${JSON.stringify(save.charTrees)}_${JSON.stringify(save.upgrades)}`;
      if (modeChanged || this.renderedUpgradeKey !== key) {
        this.renderedMode = 'upgrades';
        this.renderedUpgradeKey = key;
        this.renderUpgrades(save);
      }
      return;
    }

    if (hud.mode === 'levelup') {
      if (modeChanged) {
        this.renderedMode = 'levelup';
        this.renderLevelUp(hud, false);
      }
      return;
    }

    if (hud.mode === 'boss_reward') {
      if (modeChanged) {
        this.renderedMode = 'boss_reward';
        this.renderLevelUp(hud, true);
      }
      return;
    }

    if (hud.mode === 'route') {
      if (modeChanged) {
        this.renderedMode = 'route';
        this.renderRouteChoice(hud);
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

  private renderTitle(save: SaveData): void {
    const charDef = getCharacterDef(save.selectedChar);
    const tree = save.charTrees[save.selectedChar];
    const totalLv = getTotalTreeLevel(tree);
    const spriteUrl = getSpriteDataUrl(getCharacterSprites(save.selectedChar).run1, 4);
    const priName = getEquippedPrimaryName(charDef, tree);
    const s1 = getActiveSkill1Info(charDef, tree);
    const s3 = getActiveSkill3Info(charDef, tree);

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel">
          <h1 class="title-logo">NEON ABYSS<br/>DIVE</h1>
          <div class="title-sub">戦略交戦・スキルつけかえ＆ツリー・ローグライト</div>

          <div class="selected-char-banner" style="border-color: ${charDef.accent}; flex-direction: column; align-items: stretch; gap: 6px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <img src="${spriteUrl}" alt="${charDef.name}" style="width: 40px; height: 40px; image-rendering: pixelated;" />
                <div>
                  <div class="pixel-num" style="font-size: 12px; color: ${charDef.accent};">
                    ${charDef.name}
                  </div>
                  <div style="font-size: 11px; color: var(--text-dim); margin-top: 2px;">
                    ${charDef.roleLabel}
                  </div>
                </div>
              </div>
              <div class="pixel-num" style="font-size: 9px; color: var(--lime); text-align: right;">
                LV ${totalLv}<br/>PWR ${tree.unlockedPowerups.length}/6
              </div>
            </div>
            <div class="char-kit-tags">
              <span class="kit-chip">通常: ${priName}</span>
              <span class="kit-chip">技1: ${s1.code}</span>
              <span class="kit-chip">技3: ${s3.code}</span>
            </div>
          </div>

          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">BEST DEPTH</div>
              <div class="stat-card-val cyan">${save.bestDepth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">CREDIT</div>
              <div class="stat-card-val gold">◆ ${save.bits}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">SPECIAL ITEM</div>
              <div class="stat-card-val" style="color: #ff9f1c;">★ ${save.cores}</div>
            </div>
          </div>

          <div class="btn-row">
            <button class="cyber-btn primary" id="btn-start-dive">DIVE START</button>
            <button class="cyber-btn magenta" id="btn-open-upgrades">CHAR &amp; SKILL TREE</button>
          </div>
          <div class="btn-row" style="margin-top: 10px;">
            <button class="cyber-btn ghost" id="btn-sound-toggle">SOUND: ${save.soundEnabled ? 'ON' : 'OFF'}</button>
          </div>
          <div class="hint-text">
            左ツリーで「①ピーキー高火力 / ②安定強スキル」を解放＆つけかえ、さらに2段階パワーアップ！<br/>
            初期装備のままでも右クレジット強化＋左パワーアップを鍛えれば深層までしっかり通用します。
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-start-dive')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#btn-open-upgrades')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-sound-toggle')?.addEventListener('click', () => this.engine.toggleSound());
  }

  private renderUpgrades(save: SaveData): void {
    const charDef = getCharacterDef(this.viewingChar);
    const isUnlocked = save.unlockedChars.includes(this.viewingChar);

    const charTabsHtml = CHARACTERS.map((c) => {
      const unlocked = save.unlockedChars.includes(c.id);
      const active = c.id === this.viewingChar;
      const equipped = c.id === save.selectedChar;
      return `
        <button
          class="char-tab-btn ${active ? 'active' : ''}"
          data-view-char="${c.id}"
          style="${active ? `border-color: ${c.accent}; color: ${c.accent};` : ''}"
        >
          <span>${c.name}${equipped ? ' ★' : ''}</span>
          <span style="font-size: 9px; opacity: 0.85;">${unlocked ? c.combatStyle.toUpperCase() : `🔒 ${c.unlockCost}`}</span>
        </button>
      `;
    }).join('');

    let bodyHtml = '';
    if (this.activeTab === 'visual_tree') {
      bodyHtml = `
        ${this.buildVisualTreeDiagramHtml(save)}
        ${this.buildNodeInspectorHtml(save)}
      `;
    } else {
      const cardsHtml = UPGRADE_DEFS.map((def) => {
        const lv = save.upgrades[def.id];
        const isMax = lv >= def.maxLevel;
        const cost = getUpgradeCost(def, lv);
        const canBuy = !isMax && save.bits >= cost;
        return `
          <div class="upgrade-item">
            <div>
              <div class="upgrade-top">
                <span class="upgrade-name">${def.name}</span>
                <span class="upgrade-lv">LV ${lv}/${def.maxLevel}</span>
              </div>
              <div class="upgrade-desc">${def.description}<br/><strong>${def.effectText(lv)}</strong></div>
            </div>
            <button
              class="upgrade-buy-btn"
              data-upgrade="${def.id}"
              ${canBuy ? '' : 'disabled'}
            >
              ${isMax ? 'MAXED' : `UPGRADE // ${cost} CREDIT`}
            </button>
          </div>
        `;
      }).join('');
      bodyHtml = `<div class="upgrade-grid">${cardsHtml}</div>`;
    }

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel gold wide-modal">
          <div class="upgrade-header">
            <div>
              <div class="pixel-num" style="color: var(--gold); font-size: 11px;">CHARACTER SKILL TREE</div>
              <div style="font-size: 11px; color: var(--text-dim);">左: ①ピーキー/②安定つけかえ＋2段強化 ／ 右: クレジット強化</div>
            </div>
            <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
              <div class="bit-badge">◆ ${save.bits}</div>
              <div class="bit-badge" style="color: #ff9f1c;">★ ${save.cores}</div>
            </div>
          </div>

          <div class="char-tabs-row">${charTabsHtml}</div>

          <div class="subtab-row">
            <button class="subtab-btn ${this.activeTab === 'visual_tree' ? 'active' : ''}" data-tab="visual_tree">
              ${charDef.name} スキルツリー ${!isUnlocked ? '(未解放)' : ''}
            </button>
            <button class="subtab-btn ${this.activeTab === 'global' ? 'active' : ''}" data-tab="global">
              共通ベース強化
            </button>
          </div>

          ${bodyHtml}

          <div class="btn-row" style="margin-top: 10px;">
            <button class="cyber-btn primary" id="btn-upg-dive">DIVE START (${getCharacterDef(save.selectedChar).name})</button>
            <button class="cyber-btn ghost" id="btn-upg-back">TITLE</button>
          </div>
          <div style="margin-top: 8px; display: flex; justify-content: space-between; align-items: center;">
            <button class="icon-btn" id="btn-test-grant" style="border-color: rgba(57,255,20,0.5); color: var(--lime);">
              [TEST: +5000◆ / +6★]
            </button>
            <button class="icon-btn" id="btn-reset-save" style="border-color: rgba(255,59,92,0.5); color: var(--danger);">
              RESET DATA
            </button>
          </div>
        </div>
      </div>
    `;

    this.bindUpgradeEvents(save);
  }

  private buildVisualTreeDiagramHtml(save: SaveData): string {
    const charDef = getCharacterDef(this.viewingChar);
    const tree = save.charTrees[this.viewingChar];
    const totalLv = getTotalTreeLevel(tree);
    const spriteUrl = getSpriteDataUrl(getCharacterSprites(this.viewingChar).run1, 4);

    // Virtual 820x310 board matching both user diagrams!
    // Center Core at (415, 155)
    // Left side (3 rows: Top=Primary, Mid=Skill1, Bot=Skill3):
    //   Core -> ForkR -> splits to Yellow(1) [y-23] & Yellow(2) [y+23] -> merges at MergeL -> Orange P1 -> Orange P2
    const W = 820;
    const H = 310;
    const centerX = 415;
    const centerY = 155;
    const rowY = [58, 155, 252];

    const forkRX = 318;
    const variantX = 252;
    const varOffsetY = 23;
    const mergeLX = 186;
    const pwr1X = 132;
    const pwr2X = 56;

    const rightForkX = 496;
    const rightColX = { 1: 566, 2: 668, 3: 760 };

    const svgLines: string[] = [];

    // Left yellow branches from center circle (x=370) -> fork -> diamond 1 & 2 -> orange merge -> P1 -> P2
    for (let r = 0; r < 3; r++) {
      const cy = rowY[r];
      const startY = r === 0 ? centerY - 26 : r === 2 ? centerY + 26 : centerY;
      // Core to fork
      svgLines.push(
        `<polyline points="372,${startY} 342,${cy} ${forkRX},${cy}" fill="none" stroke="#f7e018" stroke-width="2.6" />`
      );
      // Fork to Variant 1 (upper) and Variant 2 (lower)
      svgLines.push(
        `<polyline points="${forkRX},${cy} ${forkRX - 10},${cy - varOffsetY} ${variantX},${cy - varOffsetY}" fill="none" stroke="#f7e018" stroke-width="2.5" />`
      );
      svgLines.push(
        `<polyline points="${forkRX},${cy} ${forkRX - 10},${cy + varOffsetY} ${variantX},${cy + varOffsetY}" fill="none" stroke="#f7e018" stroke-width="2.5" />`
      );
      // Variant 1 & 2 merging left into MergeL -> P1 -> P2 (Orange lines!)
      svgLines.push(
        `<line x1="${variantX - 18}" y1="${cy - varOffsetY}" x2="${mergeLX}" y2="${cy}" stroke="#ff9f1c" stroke-width="2.5" />`
      );
      svgLines.push(
        `<line x1="${variantX - 18}" y1="${cy + varOffsetY}" x2="${mergeLX}" y2="${cy}" stroke="#ff9f1c" stroke-width="2.5" />`
      );
      svgLines.push(
        `<line x1="${mergeLX}" y1="${cy}" x2="${pwr1X}" y2="${cy}" stroke="#ff9f1c" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${pwr1X}" y1="${cy}" x2="${pwr2X}" y2="${cy}" stroke="#ff9f1c" stroke-width="2.8" />`
      );
    }

    // Right red trunk -> 3 rows (Red -> Blue -> Cyan)
    svgLines.push(
      `<line x1="460" y1="${centerY}" x2="${rightForkX}" y2="${centerY}" stroke="#ff3b3b" stroke-width="3" />`
    );
    for (let r = 0; r < 3; r++) {
      const cy = rowY[r];
      svgLines.push(
        `<polyline points="${rightForkX},${centerY} ${rightForkX + 20},${cy} ${rightColX[1]},${cy}" fill="none" stroke="#ff3b3b" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[1]}" y1="${cy}" x2="${rightColX[2]}" y2="${cy}" stroke="#2979ff" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[2]}" y1="${cy}" x2="${rightColX[3]}" y2="${cy}" stroke="#00f0ff" stroke-width="2.5" />`
      );
    }

    // Row slot labels
    const rowCaptions = [
      { y: rowY[0] - 42, text: '基本攻撃' },
      { y: rowY[1] - 42, text: 'スキル1' },
      { y: rowY[2] - 42, text: '回避/防御技' }
    ]
      .map(
        (rc) =>
          `<div class="tree-row-tag" style="left: ${((342 / W) * 100).toFixed(1)}%; top: ${((rc.y / H) * 100).toFixed(1)}%;">${rc.text}</div>`
      )
      .join('');

    // Left Variant 1 & 2 buttons (Yellow circles with red '1' / '2' matching sketch!)
    const variantBtnsHtml = charDef.variants
      .map((v) => {
        const y = rowY[v.row] + (v.variantNum === 1 ? -varOffsetY : varOffsetY);
        const xPct = ((variantX / W) * 100).toFixed(2);
        const yPct = ((y / H) * 100).toFixed(2);
        const unlocked = tree.unlockedVariants.includes(v.id);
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
            <span class="variant-sub">${equipped ? 'EQUIP' : unlocked ? 'OWN' : `★${v.coreCost}`}</span>
          </button>
        `;
      })
      .join('');

    // Far-left Powerup Tier 1 & Tier 2 buttons (Orange circles)
    const powerupBtnsHtml = charDef.powerups
      .map((p) => {
        const x = p.tier === 1 ? pwr1X : pwr2X;
        const y = rowY[p.row];
        const xPct = ((x / W) * 100).toFixed(2);
        const yPct = ((y / H) * 100).toFixed(2);
        const unlocked = tree.unlockedPowerups.includes(p.id);
        const avail = isPowerupNodeAvailable(tree, p);
        const isSelected =
          this.selectedNode.kind === 'powerup' && this.selectedNode.id === p.id;

        return `
          <button
            class="tree-node-circle special-orange ${p.tier === 2 ? 'tier2' : ''} ${unlocked ? 'is-active' : avail ? 'is-avail' : 'is-locked'} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-powerup="${p.id}"
            title="${p.name}"
          >
            <span class="node-code">${p.shortLabel}</span>
            <span class="node-lv">${unlocked ? 'MAX' : `★${p.coreCost}`}</span>
          </button>
        `;
      })
      .join('');

    // Right Credit Nodes (Red -> Blue -> Cyan)
    const creditBtnsHtml = CREDIT_NODES.map((cn) => {
      const xPct = ((rightColX[cn.col] / W) * 100).toFixed(2);
      const yPct = ((rowY[cn.row] / H) * 100).toFixed(2);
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
          <span class="node-lv">${avail ? `${lv}` : '🔒'}</span>
        </button>
      `;
    }).join('');

    const coreSelected = this.selectedNode.kind === 'core';
    const centerXPct = ((centerX / W) * 100).toFixed(2);
    const centerYPct = ((centerY / H) * 100).toFixed(2);

    return `
      <div class="tree-map-scroll">
        <div class="tree-map-board">
          <div class="tree-side-caption left">◀ 強化(橙) ＆ ①ピーキー/②安定つけかえ(黄)</div>
          <div class="tree-side-caption right">クレジット段階強化 (◆) ▶</div>
          <svg class="tree-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
            ${svgLines.join('')}
          </svg>
          ${rowCaptions}
          ${powerupBtnsHtml}
          ${variantBtnsHtml}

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

  private buildNodeInspectorHtml(save: SaveData): string {
    const charDef = getCharacterDef(this.viewingChar);
    const isCharUnlocked = save.unlockedChars.includes(this.viewingChar);
    const isEquipped = save.selectedChar === this.viewingChar;
    const tree = save.charTrees[this.viewingChar];

    if (!isCharUnlocked || this.selectedNode.kind === 'core') {
      const priName = getEquippedPrimaryName(charDef, tree);
      const s1 = getActiveSkill1Info(charDef, tree);
      const s3 = getActiveSkill3Info(charDef, tree);

      return `
        <div class="node-inspector" style="border-color: ${charDef.accent};">
          <div class="upgrade-top">
            <div>
              <span class="pixel-num" style="font-size: 13px; color: ${charDef.accent};">${charDef.name}</span>
              <span style="font-size: 12px; color: var(--text-dim); margin-left: 8px;">${charDef.roleLabel}</span>
            </div>
            <div>
              ${
                !isCharUnlocked
                  ? `<button class="upgrade-buy-btn" id="btn-unlock-char" style="padding: 6px 14px;" ${
                      save.bits >= charDef.unlockCost ? '' : 'disabled'
                    }>機体アンロック // ◆ ${charDef.unlockCost}</button>`
                  : isEquipped
                    ? `<span class="equipped-pill">出撃中</span>`
                    : `<button class="cyber-btn" id="btn-select-char" style="min-height: 32px; min-width: 110px; padding: 5px 10px; font-size: 12px;">この機体で出撃</button>`
              }
            </div>
          </div>
          <div class="upgrade-desc" style="margin: 4px 0;">${charDef.description}</div>
          <div class="char-kit-tags">
            <span class="kit-chip">基本攻撃: ${priName}</span>
            <span class="kit-chip">[技1] ${s1.code}: ${s1.sub}</span>
            <span class="kit-chip">[技2] ${charDef.skill2.code}: ${charDef.skill2.sub}</span>
            <span class="kit-chip" style="border-color: var(--gold);">[技3] ${s3.code}: ${s3.sub}</span>
          </div>
        </div>
      `;
    }

    if (this.selectedNode.kind === 'credit') {
      const def = getCreditNodeDef(this.selectedNode.id);
      const lv = tree.creditNodes[def.id] ?? 0;
      const isMax = lv >= def.maxLevel;
      const unlocked = isCreditNodeUnlocked(tree, def);
      const parentDef = def.parentId ? getCreditNodeDef(def.parentId) : null;

      const cost1 = getCreditNodeCost(def, lv);
      const bulk10 = calcCreditNodeBulk(def, lv, save.bits, 10);
      const bulkMax = calcCreditNodeBulk(def, lv, save.bits, def.maxLevel);

      const tierColor =
        def.tier === 'red' ? '#ff4d4d' : def.tier === 'blue' ? '#4dabf7' : '#00f0ff';

      return `
        <div class="node-inspector" style="border-color: ${tierColor};">
          <div class="upgrade-top">
            <span class="upgrade-name" style="color: ${tierColor};">${def.name}</span>
            <span class="upgrade-lv">LV ${lv} / ${def.maxLevel}</span>
          </div>
          <div class="tree-stat-line">${def.statText(lv)}</div>
          <div class="upgrade-desc">${def.description}</div>
          <div class="step-bonus-line">★ ステップ深化: ${def.stepBonusDesc}</div>
          ${
            !unlocked && parentDef
              ? `<div style="font-size: 12px; color: var(--danger); margin-top: 4px;">
                  🔒 解放条件: 「${parentDef.name}」を Lv.${def.reqParentLevel} 以上に強化
                </div>`
              : `<div class="bulk-btn-row" style="margin-top: 6px;">
                  <button
                    class="upgrade-buy-btn"
                    data-credit-buy="${def.id}"
                    data-buy-count="1"
                    ${isMax || save.bits < cost1 ? 'disabled' : ''}
                  >
                    ${isMax ? 'MAX' : `+1 (◆${cost1})`}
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
                    data-buy-count="250"
                    ${isMax || bulkMax.levelsToBuy === 0 ? 'disabled' : ''}
                  >
                    ${isMax ? 'MAX' : `+MAX (+${bulkMax.levelsToBuy})`}
                  </button>
                </div>`
          }
        </div>
      `;
    }

    if (this.selectedNode.kind === 'variant') {
      const vDef = getVariantDef(charDef, this.selectedNode.id);
      const unlocked = tree.unlockedVariants.includes(vDef.id);
      const curEquipped = tree.equippedVariants[vDef.slot];
      const isThisEquipped = curEquipped === vDef.variantNum;

      const defaultName =
        vDef.slot === 'top'
          ? charDef.primaryName
          : vDef.slot === 'mid'
            ? charDef.skill1.name
            : charDef.skill3.name;

      return `
        <div class="node-inspector" style="border-color: #f7e018;">
          <div class="upgrade-top">
            <div>
              <span class="choice-tag" style="color: #ff4d4d; font-size: 9px;">${vDef.styleTag}</span>
              <div class="upgrade-name" style="color: #f7e018; margin-top: 2px;">${vDef.name}</div>
            </div>
            <span class="upgrade-lv" style="color: ${isThisEquipped ? 'var(--lime)' : '#f7e018'};">
              ${isThisEquipped ? '★ 装着中' : unlocked ? '解放済み' : `★ ${vDef.coreCost} SPECIAL`}
            </span>
          </div>
          <div class="upgrade-desc">${vDef.description}</div>
          <div style="font-size: 11px; color: var(--text-dim);">
            同スロット初期装備: ${defaultName} ${curEquipped === 0 ? '(現在装着中)' : ''}
          </div>
          ${
            !unlocked
              ? `<button class="upgrade-buy-btn evo-buy" data-variant-unlock="${vDef.id}" style="margin-top: 6px; border-color: #f7e018; color: #f7e018;" ${
                  save.cores >= vDef.coreCost ? '' : 'disabled'
                }>
                  解放して装着する // ★ ${vDef.coreCost} SPECIAL ITEM
                </button>`
              : isThisEquipped
                ? `<button class="cyber-btn ghost" data-variant-equip="${vDef.slot}:0" style="margin-top: 6px; min-height: 36px; padding: 6px; font-size: 12px;">
                    ✓ 装着中（タップで外して「${defaultName}」に戻す）
                  </button>`
                : `<button class="cyber-btn primary" data-variant-equip="${vDef.slot}:${vDef.variantNum}" style="margin-top: 6px; min-height: 36px; padding: 6px; font-size: 12px;">
                    この装備につけかえる（装着）
                  </button>`
          }
        </div>
      `;
    }

    // Powerup Node Inspector (Far-left Orange Tier 1 & Tier 2)
    const pDef = getPowerupDef(charDef, this.selectedNode.id);
    const unlocked = tree.unlockedPowerups.includes(pDef.id);
    const avail = isPowerupNodeAvailable(tree, pDef);
    const parentPwr = pDef.parentId ? getPowerupDef(charDef, pDef.parentId) : null;

    return `
      <div class="node-inspector" style="border-color: #ff9f1c;">
        <div class="upgrade-top">
          <span class="upgrade-name" style="color: #ff9f1c;">${pDef.name}</span>
          <span class="upgrade-lv" style="color: ${unlocked ? 'var(--lime)' : '#ff9f1c'};">
            ${unlocked ? '★ 強化解放済み' : `★ ${pDef.coreCost} SPECIAL`}
          </span>
        </div>
        <div class="upgrade-desc">${pDef.description}</div>
        <div class="step-bonus-line" style="border-left-color: #ff9f1c; color: #ffd8a8;">
          ※ 初期装備・①ピーキー・②安定のどれを装着していても常に効果が適用されます！
        </div>
        ${
          unlocked
            ? `<div style="font-size: 12px; color: var(--lime); margin-top: 4px;">✓ パワーアップ常時発動中</div>`
            : !avail && parentPwr
              ? `<div style="font-size: 12px; color: var(--danger); margin-top: 4px;">
                  🔒 解放条件: 右隣のオレンジノード「${parentPwr.name}」を先に解放
                </div>`
              : `<button class="upgrade-buy-btn evo-buy" data-powerup-unlock="${pDef.id}" style="margin-top: 6px; border-color: #ff9f1c; color: #ffd8a8;" ${
                  save.cores >= pDef.coreCost ? '' : 'disabled'
                }>
                  スキルをパワーアップ // ★ ${pDef.coreCost} SPECIAL ITEM
                </button>`
        }
      </div>
    `;
  }

  private bindUpgradeEvents(save: SaveData): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-view-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.viewChar as CharacterId;
        this.viewingChar = cid;
        if (!save.unlockedChars.includes(cid)) {
          this.selectedNode = { kind: 'core' };
        }
        if (save.unlockedChars.includes(cid) && save.selectedChar !== cid) {
          this.engine.selectCharacter(cid);
        } else {
          this.renderedUpgradeKey = '';
          this.renderUpgrades(this.engine.getSave());
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as UpgradeViewTab;
        this.renderedUpgradeKey = '';
        this.renderUpgrades(this.engine.getSave());
      });
    });

    // Tree diagram selections
    this.root.querySelector('[data-sel-core]')?.addEventListener('click', () => {
      this.selectedNode = { kind: 'core' };
      this.renderedUpgradeKey = '';
      this.renderUpgrades(this.engine.getSave());
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-credit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'credit', id: btn.dataset.selCredit as CreditNodeId };
        this.renderedUpgradeKey = '';
        this.renderUpgrades(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-variant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'variant', id: btn.dataset.selVariant as VariantNodeId };
        this.renderedUpgradeKey = '';
        this.renderUpgrades(this.engine.getSave());
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-powerup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'powerup', id: btn.dataset.selPowerup as PowerupNodeId };
        this.renderedUpgradeKey = '';
        this.renderUpgrades(this.engine.getSave());
      });
    });

    // Inspector actions
    this.root.querySelector('#btn-unlock-char')?.addEventListener('click', () => {
      this.engine.unlockCharacter(this.viewingChar);
    });
    this.root.querySelector('#btn-select-char')?.addEventListener('click', () => {
      this.engine.selectCharacter(this.viewingChar);
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-credit-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nodeId = btn.dataset.creditBuy as CreditNodeId;
        const count = Number(btn.dataset.buyCount || '1');
        this.engine.upgradeCreditNode(this.viewingChar, nodeId, count);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-variant-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vId = btn.dataset.variantUnlock as VariantNodeId;
        this.engine.unlockVariant(this.viewingChar, vId);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-variant-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [slotStr, numStr] = (btn.dataset.variantEquip || 'top:0').split(':');
        this.engine.equipVariant(
          this.viewingChar,
          slotStr as SlotKey,
          Number(numStr) as 0 | 1 | 2
        );
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-powerup-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pId = btn.dataset.powerupUnlock as PowerupNodeId;
        this.engine.unlockPowerup(this.viewingChar, pId);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        this.engine.buyUpgrade(id);
      });
    });

    this.root.querySelector('#btn-test-grant')?.addEventListener('click', () => {
      this.engine.grantTestResources();
    });
    this.root.querySelector('#btn-upg-dive')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#btn-upg-back')?.addEventListener('click', () => this.engine.openTitle());
    this.root.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      if (window.confirm('セーブデータと全スキルツリーを初期化しますか？')) {
        this.engine.resetAllProgress();
      }
    });
  }

  private getRarityStyle(rarity: ProtocolRarity): { border: string; tagColor: string; glow: string } {
    switch (rarity) {
      case 'common':
        return { border: '#00f0ff', tagColor: '#00f0ff', glow: 'rgba(0,240,255,0.18)' };
      case 'uncommon':
        return { border: '#39ff14', tagColor: '#39ff14', glow: 'rgba(57,255,20,0.22)' };
      case 'exclusive':
        return { border: '#c77dff', tagColor: '#c77dff', glow: 'rgba(199,125,255,0.28)' };
      case 'rare':
        return { border: '#ff3b5c', tagColor: '#ff3b5c', glow: 'rgba(255,59,92,0.38)' };
      case 'boss':
        return { border: '#ffd43b', tagColor: '#ffd43b', glow: 'rgba(255,212,59,0.42)' };
    }
  }

  private renderChoiceCard(choice: ProtocolDef, curStacks: number): string {
    const st = this.getRarityStyle(choice.rarity);
    return `
      <button
        class="choice-card"
        data-protocol="${choice.id}"
        style="border-color: ${st.border}; box-shadow: 0 0 16px ${st.glow};"
      >
        <span class="choice-tag" style="color: ${st.tagColor};">[${choice.tag}] LV ${curStacks} → ${curStacks + 1}</span>
        <span class="choice-title" style="color: ${st.border};">${choice.name}</span>
        <span class="choice-desc">${choice.description}</span>
      </button>
    `;
  }

  private renderLevelUp(hud: HudSnapshot, isBossReward: boolean): void {
    const cardsHtml = hud.pendingChoices
      .map((choice) => this.renderChoiceCard(choice, hud.protocolStacks[choice.id] ?? 0))
      .join('');

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel ${isBossReward ? 'gold' : ''}">
          <div class="pixel-num" style="color: ${isBossReward ? 'var(--gold)' : 'var(--lime)'}; font-size: 13px; text-align: center;">
            ${isBossReward ? '★ GUARDIAN DEFEATED // BOSS RELIC ★' : `PROTOCOL ACQUISITION // LV ${hud.level}`}
          </div>
          <div class="hint-text" style="margin-top: 4px;">
            ${
              isBossReward
                ? 'ボス撃破ボーナス！特別なレリックスキルを1つ選択（特殊アイテム ★ も獲得！）'
                : '今回のダイブで稼働させる強化スキルを1つ選択（深層ほどRARE確率UP）'
            }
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
  }

  private renderRouteChoice(hud: HudSnapshot): void {
    const cardsHtml = hud.pendingRoutes
      .map(
        (route) => `
          <button class="choice-card" data-route="${route.id}" style="border-color: ${route.accent};">
            <span class="choice-tag" style="color: ${route.accent};">[${route.tag}]</span>
            <span class="choice-title">${route.name}</span>
            <span class="choice-desc">${route.description}</span>
          </button>
        `
      )
      .join('');

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel gold">
          <div class="pixel-num" style="color: var(--gold); font-size: 13px; text-align: center;">
            NEXT SECTOR BRANCH
          </div>
          <div class="hint-text" style="margin-top: 4px;">
            次の1000m区間（${hud.nextBossDepth}m ボスまで）の進行ルートを選択してください
          </div>
          <div class="choice-grid">${cardsHtml}</div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.route as RouteId;
        this.engine.selectRoute(id);
      });
    });
  }

  private renderGameOver(hud: HudSnapshot, save: SaveData): void {
    const run = hud.lastRun;
    if (!run) return;

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel danger">
          <div class="pixel-num" style="color: var(--danger); font-size: 18px; text-align: center;">
            SIGNAL LOST
          </div>
          <div style="text-align: center; font-size: 13px; color: var(--text-dim); margin: 4px 0 14px;">
            ${run.isNewBest ? '★ NEW RECORD DEPTH REACHED! ★' : '強敵に敗北…！スキルツリーと装備を整えて再挑戦しよう。'}
          </div>
          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">DEPTH</div>
              <div class="stat-card-val cyan">${run.depth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">CREDIT</div>
              <div class="stat-card-val gold">+${run.bitsEarned}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">SPECIAL</div>
              <div class="stat-card-val" style="color: #ff9f1c;">+${run.coresEarned}</div>
            </div>
          </div>
          <div style="text-align: center; margin-bottom: 14px; font-size: 13px;">
            所持: <span class="pixel-num" style="color: var(--gold);">◆ ${save.bits}</span> /
            <span class="pixel-num" style="color: #ff9f1c;">★ ${save.cores}</span>
          </div>
          <div class="btn-row">
            <button class="cyber-btn magenta" id="btn-go-upgrades">SKILL TREE 強化</button>
            <button class="cyber-btn primary" id="btn-go-retry">RETRY DIVE</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-go-upgrades')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-go-retry')?.addEventListener('click', () => this.engine.startRun());
  }

  private renderPlayingLayout(hud: HudSnapshot, save: SaveData): void {
    const charDef = getCharacterDef(hud.characterId);
    const tree = save.charTrees[hud.characterId];
    const s1 = getActiveSkill1Info(charDef, tree);
    const s2 = charDef.skill2;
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
              <button class="icon-btn" id="hud-sound-btn">${save.soundEnabled ? 'SFX:ON' : 'SFX:OFF'}</button>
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
        </div>
      </div>

      <div class="hud-bottom">
        <div class="run-buffs" id="hud-buffs"></div>
        <div class="action-stack interactive">
          <div class="action-subbar">
            <button class="sub-action-btn levelup-ready" id="btn-levelup-open" style="display: none;">
              ★ SKILL UP (+1)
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
              <div class="action-cd-mask" id="skill3-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill3-cd"></div>
            </button>
          </div>
        </div>
      </div>
    `;

    this.hpFill = this.root.querySelector('#hud-hp-fill') as HTMLElement;
    this.hpText = this.root.querySelector('#hud-hp-text') as HTMLElement;
    this.expFill = this.root.querySelector('#hud-exp-fill') as HTMLElement;
    this.expText = this.root.querySelector('#hud-exp-text') as HTMLElement;
    this.depthVal = this.root.querySelector('#hud-depth') as HTMLElement;
    this.zoneLabel = this.root.querySelector('#hud-zone') as HTMLElement;
    this.bossDistLabel = this.root.querySelector('#hud-boss-dist') as HTMLElement;
    this.bitVal = this.root.querySelector('#hud-bits') as HTMLElement;
    this.soundBtn = this.root.querySelector('#hud-sound-btn') as HTMLButtonElement;
    this.bossWrap = this.root.querySelector('#hud-boss-wrap') as HTMLElement;
    this.bossName = this.root.querySelector('#hud-boss-name') as HTMLElement;
    this.bossHpText = this.root.querySelector('#hud-boss-hp') as HTMLElement;
    this.bossFill = this.root.querySelector('#hud-boss-fill') as HTMLElement;
    this.buffsWrap = this.root.querySelector('#hud-buffs') as HTMLElement;
    this.levelUpBtn = this.root.querySelector('#btn-levelup-open') as HTMLButtonElement;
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

    this.levelUpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.openPendingProtocol();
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
    this.soundBtn.addEventListener('click', () => this.engine.toggleSound());
    this.root.querySelector('#hud-retreat-btn')?.addEventListener('click', () => this.engine.openTitle());
  }

  private patchPlayingHud(hud: HudSnapshot, save: SaveData): void {
    const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

    if (this.hpFill) this.hpFill.style.width = `${hpPct}%`;
    if (this.hpText) {
      this.hpText.textContent =
        hud.shield > 0 ? `${hud.hp}+${hud.shield}/${hud.maxHp}` : `${hud.hp}/${hud.maxHp}`;
    }
    if (this.expFill) this.expFill.style.width = `${expPct}%`;
    if (this.expText) this.expText.textContent = `LV ${hud.level}`;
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
      this.bossDistLabel.textContent = hud.activeBoss
        ? 'BOSS ENGAGED'
        : `BOSS ${remain}m // ${hud.activeRouteName}`;
    }
    if (this.bitVal) {
      this.bitVal.textContent =
        hud.runCores > 0 ? `◆+${hud.runBits} ★+${hud.runCores}` : `◆ +${hud.runBits}`;
    }

    if (this.levelUpBtn) {
      if (hud.pendingLevelUps > 0) {
        this.levelUpBtn.style.display = 'inline-flex';
        this.levelUpBtn.textContent = `★ SKILL UP (+${hud.pendingLevelUps})`;
      } else {
        this.levelUpBtn.style.display = 'none';
      }
    }

    if (this.holdBtn) {
      if (hud.holdMode) {
        this.holdBtn.classList.add('hold-active');
        this.holdBtn.textContent = `■ HOLD (THREAT ${hud.threatLevel.toFixed(1)})`;
      } else {
        this.holdBtn.classList.remove('hold-active');
        this.holdBtn.textContent =
          hud.threatLevel > 0.2 ? `▶ ADVANCE (T:${hud.threatLevel.toFixed(1)})` : '▶ ADVANCE';
      }
    }
    if (this.soundBtn) this.soundBtn.textContent = save.soundEnabled ? 'SFX:ON' : 'SFX:OFF';

    if (this.bossWrap && this.bossName && this.bossHpText && this.bossFill) {
      if (hud.activeBoss) {
        this.bossWrap.style.display = 'block';
        this.bossName.textContent = hud.activeBoss.name;
        this.bossHpText.textContent = `${hud.activeBoss.hp}/${hud.activeBoss.maxHp}`;
        this.bossFill.style.width = `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%`;
      } else {
        this.bossWrap.style.display = 'none';
      }
    }

    this.patchCooldown(this.skill1Btn, this.skill1Mask, this.skill1CdText, hud.skill1Cd, hud.skill1MaxCd);
    this.patchCooldown(this.skill2Btn, this.skill2Mask, this.skill2CdText, hud.skill2Cd, hud.skill2MaxCd);
    this.patchCooldown(this.skill3Btn, this.skill3Mask, this.skill3CdText, hud.skill3Cd, hud.skill3MaxCd);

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
      for (const def of PROTOCOL_DEFS) {
        const st = hud.protocolStacks[def.id] ?? 0;
        if (st > 0) {
          const col = this.getRarityStyle(def.rarity).border;
          chips.push(`<span class="buff-chip" style="border-color: ${col}; color: ${col};">${def.shortName} x${st}</span>`);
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
    maxCd = 1
  ): void {
    if (!btn || !mask || !text) return;
    const onCd = cd > 0.05;
    btn.disabled = onCd;
    mask.style.height = onCd ? `${Math.min(100, (cd / Math.max(0.1, maxCd)) * 100)}%` : '0%';
    text.textContent = onCd ? cd.toFixed(1) : '';
  }
}
