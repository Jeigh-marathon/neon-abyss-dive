import {
  CHARACTERS,
  CREDIT_NODES,
  calcCreditNodeBulk,
  getCharacterDef,
  getCreditNodeCost,
  getCreditNodeDef,
  getTotalTreeLevel,
  isCreditNodeUnlocked,
  isSpecialNodeUnlocked
} from '../game/characters';
import { PROTOCOL_DEFS, UPGRADE_DEFS, getUpgradeCost } from '../game/constants';
import type { GameEngine } from '../game/engine';
import { getCharacterSprites, getSpriteDataUrl } from '../game/sprites';
import type {
  CharacterId,
  CreditNodeId,
  GameMode,
  HudSnapshot,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteId,
  SaveData,
  SpecialNodeId,
  UpgradeId
} from '../game/types';

type SelectedTreeTarget =
  | { kind: 'core' }
  | { kind: 'credit'; id: CreditNodeId }
  | { kind: 'special'; id: SpecialNodeId };

type UpgradeViewTab = 'visual_tree' | 'global';

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private renderedMode: GameMode | null = null;
  private renderedUpgradeKey = '';
  private activeTab: UpgradeViewTab = 'visual_tree';
  private viewingChar: CharacterId = 'striker';
  private selectedNode: SelectedTreeTarget = { kind: 'credit', id: 'atk_1' };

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
      const key = `title_${save.bits}_${save.cores}_${save.bestDepth}_${save.totalRuns}_${save.soundEnabled}_${save.selectedChar}`;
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

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel">
          <h1 class="title-logo">NEON ABYSS<br/>DIVE</h1>
          <div class="title-sub">戦略交戦・スキルツリー・ローグライト</div>

          <div class="selected-char-banner" style="border-color: ${charDef.accent};">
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
              LV ${totalLv}<br/>SP ${tree.activeSpecials.length}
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
            敵ウェーブを殲滅して前進！敵の赤い予兆を見て「回避 / パリィ / ダメカ」スキルを合わせよう。<br/>
            深層突破にはスキルツリー（右: クレジット強化 / 左: 特殊アイテム進化）の育成が不可欠！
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
              <div style="font-size: 11px; color: var(--text-dim);">左: 特殊アイテム進化 ／ 右: クレジット強化 (計1500段階)</div>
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

          <div class="btn-row" style="margin-top: 12px;">
            <button class="cyber-btn primary" id="btn-upg-dive">DIVE START (${getCharacterDef(save.selectedChar).name})</button>
            <button class="cyber-btn ghost" id="btn-upg-back">TITLE</button>
          </div>
          <div style="margin-top: 8px; display: flex; justify-content: space-between; align-items: center;">
            <button class="icon-btn" id="btn-test-grant" style="border-color: rgba(57,255,20,0.5); color: var(--lime);">
              [TEST: +5000◆ / +5★]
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

    // Coordinates in a 700x260 virtual board matching the user's hand-drawn diagram!
    const rowY = [48, 130, 212];
    const leftColX = { 1: 185, 2: 72 }; // col 1: inner yellow, col 2: outer orange
    const rightColX = { 1: 492, 2: 584, 3: 654 }; // col 1: red, col 2: blue, col 3: cyan
    const centerX = 340;
    const centerY = 130;

    // Build SVG connector lines matching the sketch colors
    const svgLines: string[] = [];

    // Left trunk (yellow) from center circle left edge (292) to branch fork (238), then 3 rows
    svgLines.push(
      `<line x1="292" y1="${centerY}" x2="238" y2="${centerY}" stroke="#f7e018" stroke-width="3" />`
    );
    for (let r = 0; r < 3; r++) {
      const y = rowY[r];
      svgLines.push(
        `<polyline points="238,${centerY} 222,${y} ${leftColX[1]},${y}" fill="none" stroke="#f7e018" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${leftColX[1]}" y1="${y}" x2="${leftColX[2]}" y2="${y}" stroke="#ff9f1c" stroke-width="2.8" />`
      );
    }

    // Right trunk (red) from center circle right edge (388) to branch fork (435), then 3 rows
    svgLines.push(
      `<line x1="388" y1="${centerY}" x2="435" y2="${centerY}" stroke="#ff3b3b" stroke-width="3" />`
    );
    for (let r = 0; r < 3; r++) {
      const y = rowY[r];
      svgLines.push(
        `<polyline points="435,${centerY} 454,${y} ${rightColX[1]},${y}" fill="none" stroke="#ff3b3b" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[1]}" y1="${y}" x2="${rightColX[2]}" y2="${y}" stroke="#2979ff" stroke-width="2.8" />`
      );
      svgLines.push(
        `<line x1="${rightColX[2]}" y1="${y}" x2="${rightColX[3]}" y2="${y}" stroke="#00f0ff" stroke-width="2.5" />`
      );
    }

    // Left Special Nodes (Yellow -> Orange)
    const specialBtnsHtml = charDef.specialNodes
      .map((sp) => {
        const xPct = ((leftColX[sp.col] / 700) * 100).toFixed(2);
        const yPct = ((rowY[sp.row] / 260) * 100).toFixed(2);
        const unlocked = tree.unlockedSpecials.includes(sp.id);
        const active = tree.activeSpecials.includes(sp.id);
        const avail = isSpecialNodeUnlocked(tree, sp);
        const isSelected =
          this.selectedNode.kind === 'special' && this.selectedNode.id === sp.id;

        return `
          <button
            class="tree-node-circle special-${sp.tier} ${unlocked ? (active ? 'is-active' : 'is-off') : avail ? 'is-avail' : 'is-locked'} ${isSelected ? 'is-selected' : ''}"
            style="left: ${xPct}%; top: ${yPct}%;"
            data-sel-special="${sp.id}"
            title="${sp.name}"
          >
            <span class="node-code">${sp.shortLabel}</span>
            <span class="node-lv">${unlocked ? (active ? 'ON' : 'OFF') : `★${sp.coreCost}`}</span>
          </button>
        `;
      })
      .join('');

    // Right Credit Nodes (Red -> Blue -> Cyan)
    const creditBtnsHtml = CREDIT_NODES.map((cn) => {
      const xPct = ((rightColX[cn.col] / 700) * 100).toFixed(2);
      const yPct = ((rowY[cn.row] / 260) * 100).toFixed(2);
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
    const centerXPct = ((centerX / 700) * 100).toFixed(2);
    const centerYPct = ((centerY / 260) * 100).toFixed(2);

    return `
      <div class="tree-map-scroll">
        <div class="tree-map-board">
          <div class="tree-side-caption left">◀ 特殊アイテム進化 (★)</div>
          <div class="tree-side-caption right">クレジット強化 (◆) ▶</div>
          <svg class="tree-svg" viewBox="0 0 700 260" preserveAspectRatio="none">
            ${svgLines.join('')}
          </svg>

          ${specialBtnsHtml}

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

    // If character is locked or center core is selected, show character unlock/info panel
    if (!isCharUnlocked || this.selectedNode.kind === 'core') {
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
          <div class="upgrade-desc" style="margin: 6px 0;">${charDef.description}</div>
          <div class="char-kit-tags">
            <span class="kit-chip">通常: ${charDef.primaryName}</span>
            <span class="kit-chip">[1] ${charDef.skill1.code}: ${charDef.skill1.sub}</span>
            <span class="kit-chip">[2] ${charDef.skill2.code}: ${charDef.skill2.sub}</span>
            <span class="kit-chip" style="border-color: var(--gold);">[3] ${charDef.skill3.code}: ${charDef.skill3.sub}</span>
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

    // Special node inspector (Left Yellow / Orange nodes)
    const selectedSpId = this.selectedNode.kind === 'special' ? this.selectedNode.id : 'sp_top_1';
    const spDef =
      charDef.specialNodes.find((s) => s.id === selectedSpId) ?? charDef.specialNodes[0];
    const unlocked = tree.unlockedSpecials.includes(spDef.id);
    const active = tree.activeSpecials.includes(spDef.id);
    const parentUnlocked = isSpecialNodeUnlocked(tree, spDef);
    const parentSp = spDef.parentId
      ? charDef.specialNodes.find((s) => s.id === spDef.parentId)
      : null;
    const spColor = spDef.tier === 'yellow' ? '#f7e018' : '#ff9f1c';

    return `
      <div class="node-inspector" style="border-color: ${spColor};">
        <div class="upgrade-top">
          <span class="upgrade-name" style="color: ${spColor};">${spDef.name}</span>
          <span class="upgrade-lv" style="color: ${unlocked ? (active ? 'var(--lime)' : 'var(--text-dim)') : spColor};">
            ${unlocked ? (active ? 'BUILD: ON' : 'BUILD: OFF') : `★ ${spDef.coreCost} SPECIAL`}
          </span>
        </div>
        <div class="upgrade-desc">${spDef.description}</div>
        ${
          unlocked
            ? `<button class="cyber-btn ${active ? 'primary' : 'ghost'}" data-special-toggle="${spDef.id}" style="margin-top: 6px; min-height: 36px; padding: 6px; font-size: 12px;">
                ${active ? '✓ 特殊ビルド適用中（タップでOFF）' : 'OFF（タップでビルド有効化）'}
              </button>`
            : !parentUnlocked && parentSp
              ? `<div style="font-size: 12px; color: var(--danger); margin-top: 6px;">
                  🔒 解放条件: 手前の黄色ノード「${parentSp.name}」を先に解放
                </div>`
              : `<button class="upgrade-buy-btn evo-buy" data-special-unlock="${spDef.id}" style="margin-top: 6px;" ${
                  save.cores >= spDef.coreCost ? '' : 'disabled'
                }>
                  特殊進化を解放 // ★ ${spDef.coreCost} SPECIAL ITEM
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

    // Visual tree node selection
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

    this.root.querySelectorAll<HTMLButtonElement>('[data-sel-special]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedNode = { kind: 'special', id: btn.dataset.selSpecial as SpecialNodeId };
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

    this.root.querySelectorAll<HTMLButtonElement>('[data-special-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const spId = btn.dataset.specialUnlock as SpecialNodeId;
        this.engine.unlockSpecialNode(this.viewingChar, spId);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-special-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const spId = btn.dataset.specialToggle as SpecialNodeId;
        this.engine.toggleSpecialNode(this.viewingChar, spId);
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
                ? 'ボス撃破ボーナス！特別なレリックスキルを1つ選択（特殊アイテム ★CORE も獲得！）'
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
            ${run.isNewBest ? '★ NEW RECORD DEPTH REACHED! ★' : '強敵に敗北…！スキルツリーを強化して再挑戦しよう。'}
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
            <button class="action-btn ${charDef.skill1.colorClass}" id="btn-skill-1">
              <span class="action-btn-title">${charDef.skill1.code}</span>
              <span class="action-btn-sub">${charDef.skill1.sub}</span>
              <div class="action-cd-mask" id="skill1-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill1-cd"></div>
            </button>
            <button class="action-btn ${charDef.skill2.colorClass}" id="btn-skill-2">
              <span class="action-btn-title">${charDef.skill2.code}</span>
              <span class="action-btn-sub">${charDef.skill2.sub}</span>
              <div class="action-cd-mask" id="skill2-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skill2-cd"></div>
            </button>
            <button class="action-btn ${charDef.skill3.colorClass}" id="btn-skill-3">
              <span class="action-btn-title">${charDef.skill3.code}</span>
              <span class="action-btn-sub">${charDef.skill3.sub}</span>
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
