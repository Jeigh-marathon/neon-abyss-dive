import {
  CHARACTERS,
  TREE_BRANCHES,
  calcBulkUpgrade,
  getCharacterDef,
  getCharacterEvolutions,
  getNextMilestone,
  getTreeBranchCost
} from '../game/characters';
import { PROTOCOL_DEFS, UPGRADE_DEFS, getUpgradeCost } from '../game/constants';
import type { GameEngine } from '../game/engine';
import type {
  CharacterId,
  EvolutionId,
  GameMode,
  HudSnapshot,
  ProtocolDef,
  ProtocolId,
  ProtocolRarity,
  RouteId,
  SaveData,
  TreeBranchId,
  UpgradeId
} from '../game/types';

type UpgradeTab = 'tree' | 'evo' | 'global';

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private renderedMode: GameMode | null = null;
  private renderedUpgradeKey = '';
  private activeTab: UpgradeTab = 'tree';
  private viewingChar: CharacterId = 'striker';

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
  private dashBtn?: HTMLButtonElement;
  private dashMask?: HTMLElement;
  private dashCdText?: HTMLElement;
  private skillABtn?: HTMLButtonElement;
  private skillAMask?: HTMLElement;
  private skillACdText?: HTMLElement;
  private skillBBtn?: HTMLButtonElement;
  private skillBMask?: HTMLElement;
  private skillBCdText?: HTMLElement;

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
      const key = `upg_${this.activeTab}_${this.viewingChar}_${save.selectedChar}_${save.bits}_${save.cores}_${JSON.stringify(save.unlockedChars)}_${JSON.stringify(save.charTrees)}_${JSON.stringify(save.upgrades)}`;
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
    const totalTreeLv =
      tree.branches.weapon + tree.branches.tactical + tree.branches.agility + tree.branches.chassis;

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel">
          <h1 class="title-logo">NEON ABYSS<br/>DIVE</h1>
          <div class="title-sub">無限横スクロール・スキルツリー・ローグライト</div>

          <div class="selected-char-banner" style="border-color: ${charDef.accent};">
            <div>
              <div class="pixel-num" style="font-size: 12px; color: ${charDef.accent};">
                DIVER // ${charDef.name}
              </div>
              <div style="font-size: 11px; color: var(--text-dim); margin-top: 2px;">
                ${charDef.title} (TREE LV ${totalTreeLv})
              </div>
            </div>
            <div class="pixel-num" style="font-size: 9px; color: var(--lime);">
              EVO ${tree.activeEvolutions.length}
            </div>
          </div>

          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">BEST DEPTH</div>
              <div class="stat-card-val cyan">${save.bestDepth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">CREDIT (BIT)</div>
              <div class="stat-card-val gold">◆ ${save.bits}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">ABYSS CORE</div>
              <div class="stat-card-val" style="color: #c77dff;">★ ${save.cores}</div>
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
            1000mごとにボス出現！撃破でレア素材「ABYSS CORE」とボス専用スキルを獲得。<br/>
            スキルツリー（最大Lv.500＋深化ステップ＋CORE特殊進化）でダイバーを極限強化せよ！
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
    const isSelected = save.selectedChar === this.viewingChar;
    const tree = save.charTrees[this.viewingChar];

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
          <span style="font-size: 9px; opacity: 0.8;">${unlocked ? 'READY' : `🔒 ${c.unlockCost}`}</span>
        </button>
      `;
    }).join('');

    const charSummaryHtml = `
      <div class="char-detail-box" style="border-color: ${charDef.accent};">
        <div class="char-detail-header">
          <div>
            <div class="pixel-num" style="font-size: 13px; color: ${charDef.accent};">${charDef.name}</div>
            <div style="font-size: 11px; color: var(--text-dim);">${charDef.title}</div>
          </div>
          <div>
            ${
              !isUnlocked
                ? `<button class="upgrade-buy-btn" id="btn-unlock-char" style="padding: 6px 12px;" ${
                    save.bits >= charDef.unlockCost ? '' : 'disabled'
                  }>UNLOCK // ${charDef.unlockCost} CREDIT</button>`
                : isSelected
                  ? `<span class="equipped-pill">EQUIPPED</span>`
                  : `<button class="cyber-btn" id="btn-select-char" style="min-height: 34px; min-width: 95px; padding: 6px 10px; font-size: 12px;">出撃機体にする</button>`
            }
          </div>
        </div>
        <div style="font-size: 12px; color: var(--text-main); line-height: 1.4; margin: 6px 0;">
          ${charDef.description}
        </div>
        <div class="char-kit-tags">
          <span class="kit-chip">通常: ${charDef.primaryName}</span>
          <span class="kit-chip">${charDef.skillA.code}: ${charDef.skillA.sub}</span>
          <span class="kit-chip">${charDef.skillB.code}: ${charDef.skillB.sub}</span>
        </div>
      </div>
    `;

    let bodyHtml = '';

    if (this.activeTab === 'tree') {
      const branchesHtml = TREE_BRANCHES.map((b) => {
        const lv = tree.branches[b.id] ?? 0;
        const isMax = lv >= b.maxLevel;
        const cost1 = getTreeBranchCost(lv);
        const bulk10 = calcBulkUpgrade(lv, b.maxLevel, save.bits, 10);
        const bulkMax = calcBulkUpgrade(lv, b.maxLevel, save.bits, 500);
        const nextMs = getNextMilestone(b, lv);

        const prevMsLv = b.milestones.filter((m) => m.level <= lv).pop()?.level ?? 0;
        const targetMsLv = nextMs ? nextMs.level : b.maxLevel;
        const segPct = nextMs
          ? Math.min(100, Math.round(((lv - prevMsLv) / Math.max(1, targetMsLv - prevMsLv)) * 100))
          : 100;

        const unlockedMilestones = b.milestones
          .map(
            (m) =>
              `<span class="ms-pip ${lv >= m.level ? 'reached' : ''}" title="Lv.${m.level} ${m.title}: ${m.description}">Lv${m.level}</span>`
          )
          .join('');

        return `
          <div class="tree-branch-card">
            <div class="upgrade-top">
              <span class="upgrade-name">${b.name}</span>
              <span class="upgrade-lv">LV ${lv} / ${b.maxLevel}</span>
            </div>
            <div class="tree-stat-line">${b.statSummary(lv)}</div>
            <div class="ms-pip-row">${unlockedMilestones}</div>
            <div class="ms-progress-box">
              <div class="ms-progress-bar" style="width: ${segPct}%"></div>
              <div class="ms-progress-text">
                ${
                  nextMs
                    ? `NEXT 深化 [Lv.${nextMs.level} ${nextMs.title}]: ${nextMs.description}`
                    : '★ 全ステップ深化コンプリート！'
                }
              </div>
            </div>
            <div class="bulk-btn-row">
              <button
                class="upgrade-buy-btn"
                data-tree-branch="${b.id}"
                data-tree-count="1"
                ${!isUnlocked || isMax || save.bits < cost1 ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+1 (${cost1})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-tree-branch="${b.id}"
                data-tree-count="10"
                ${!isUnlocked || isMax || bulk10.levelsToBuy === 0 ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+${bulk10.levelsToBuy || 10} (${bulk10.totalCost || '-'})`}
              </button>
              <button
                class="upgrade-buy-btn"
                data-tree-branch="${b.id}"
                data-tree-count="500"
                ${!isUnlocked || isMax || bulkMax.levelsToBuy === 0 ? 'disabled' : ''}
              >
                ${isMax ? 'MAX' : `+MAX (+${bulkMax.levelsToBuy})`}
              </button>
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `<div class="tree-grid">${branchesHtml}</div>`;
    } else if (this.activeTab === 'evo') {
      const evos = getCharacterEvolutions(this.viewingChar);
      const evoCards = evos
        .map((evo) => {
          const unlocked = tree.unlockedEvolutions.includes(evo.id);
          const active = tree.activeEvolutions.includes(evo.id);
          const branchDef = TREE_BRANCHES.find((b) => b.id === evo.reqBranch);
          const curBranchLv = tree.branches[evo.reqBranch] ?? 0;
          const reqMet = curBranchLv >= evo.reqLevel;
          const canUnlock = isUnlocked && !unlocked && reqMet && save.cores >= evo.coreCost;

          return `
            <div class="evo-card ${unlocked ? (active ? 'evo-active' : 'evo-unlocked') : ''}">
              <div class="upgrade-top">
                <span class="choice-tag" style="color: #c77dff;">[${evo.tag}]</span>
                <span class="upgrade-lv" style="color: ${unlocked ? (active ? 'var(--lime)' : 'var(--text-dim)') : '#c77dff'};">
                  ${unlocked ? (active ? 'BUILD: ON' : 'BUILD: OFF') : `★ ${evo.coreCost} CORE`}
                </span>
              </div>
              <div class="upgrade-name" style="color: var(--gold);">${evo.name}</div>
              <div class="upgrade-desc">${evo.description}</div>
              <div style="font-size: 11px; color: ${reqMet ? 'var(--lime)' : 'var(--danger)'};">
                条件: ${branchDef?.name ?? evo.reqBranch} Lv.${evo.reqLevel} (現在 Lv.${curBranchLv})
              </div>
              ${
                unlocked
                  ? `<button class="cyber-btn ${active ? 'primary' : 'ghost'}" data-evo-toggle="${evo.id}" style="min-height: 36px; padding: 6px; font-size: 12px;">
                      ${active ? '✓ 装備中（タップでOFF）' : 'OFF（タップで装備）'}
                    </button>`
                  : `<button class="upgrade-buy-btn evo-buy" data-evo-unlock="${evo.id}" ${canUnlock ? '' : 'disabled'}>
                      UNLOCK EVOLUTION // ★ ${evo.coreCost} CORE
                    </button>`
              }
            </div>
          `;
        })
        .join('');

      bodyHtml = `
        <div class="hint-text" style="margin: 0 0 8px; text-align: left;">
          ★ ABYSS CORE は 1000m ごとのボス撃破（確定）およびエリート敵（低確率）から獲得できます。解放した特殊進化はいつでもON/OFF切替可能です。
        </div>
        <div class="upgrade-grid">${evoCards}</div>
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
              <div class="pixel-num" style="color: var(--gold); font-size: 12px;">DIVER &amp; SKILL TREE</div>
            </div>
            <div style="display: flex; gap: 10px; align-items: center;">
              <div class="bit-badge">◆ ${save.bits}</div>
              <div class="bit-badge" style="color: #c77dff;">★ ${save.cores} CORE</div>
            </div>
          </div>

          <div class="char-tabs-row">${charTabsHtml}</div>
          ${charSummaryHtml}

          <div class="subtab-row">
            <button class="subtab-btn ${this.activeTab === 'tree' ? 'active' : ''}" data-tab="tree">
              CREDIT TREE (Lv.500)
            </button>
            <button class="subtab-btn ${this.activeTab === 'evo' ? 'active' : ''}" data-tab="evo">
              CORE 特殊進化 (${tree.unlockedEvolutions.length}/3)
            </button>
            <button class="subtab-btn ${this.activeTab === 'global' ? 'active' : ''}" data-tab="global">
              共通強化
            </button>
          </div>

          ${bodyHtml}

          <div class="btn-row" style="margin-top: 12px;">
            <button class="cyber-btn primary" id="btn-upg-dive">DIVE START (${getCharacterDef(save.selectedChar).name})</button>
            <button class="cyber-btn ghost" id="btn-upg-back">TITLE</button>
          </div>
          <div style="margin-top: 8px; text-align: right;">
            <button class="icon-btn" id="btn-reset-save" style="border-color: rgba(255,59,92,0.5); color: var(--danger);">RESET DATA</button>
          </div>
        </div>
      </div>
    `;

    // Character tabs
    this.root.querySelectorAll<HTMLButtonElement>('[data-view-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.viewChar as CharacterId;
        this.viewingChar = cid;
        if (save.unlockedChars.includes(cid) && save.selectedChar !== cid) {
          this.engine.selectCharacter(cid);
        } else {
          this.renderedUpgradeKey = '';
          this.renderUpgrades(this.engine.getSave());
        }
      });
    });

    this.root.querySelector('#btn-unlock-char')?.addEventListener('click', () => {
      this.engine.unlockCharacter(this.viewingChar);
    });
    this.root.querySelector('#btn-select-char')?.addEventListener('click', () => {
      this.engine.selectCharacter(this.viewingChar);
    });

    // Sub-tabs
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as UpgradeTab;
        this.renderedUpgradeKey = '';
        this.renderUpgrades(this.engine.getSave());
      });
    });

    // Tree bulk buttons
    this.root.querySelectorAll<HTMLButtonElement>('[data-tree-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const branch = btn.dataset.treeBranch as TreeBranchId;
        const count = Number(btn.dataset.treeCount || '1');
        this.engine.upgradeTreeBranch(this.viewingChar, branch, count);
      });
    });

    // Core evolutions
    this.root.querySelectorAll<HTMLButtonElement>('[data-evo-unlock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const evoId = btn.dataset.evoUnlock as EvolutionId;
        this.engine.unlockEvolution(this.viewingChar, evoId);
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-evo-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const evoId = btn.dataset.evoToggle as EvolutionId;
        this.engine.toggleEvolution(this.viewingChar, evoId);
      });
    });

    // Global upgrades
    this.root.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        this.engine.buyUpgrade(id);
      });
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
                ? 'ボス撃破ボーナス！特別なレリックスキルを1つ選択（ABYSS COREも獲得済み！）'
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
            ${run.isNewBest ? '★ NEW RECORD DEPTH REACHED! ★' : 'ダイブ終了。獲得クレジットとCOREでスキルツリーを強化しよう。'}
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
              <div class="stat-card-label">ABYSS CORE</div>
              <div class="stat-card-val" style="color: #c77dff;">+${run.coresEarned}</div>
            </div>
          </div>
          <div style="text-align: center; margin-bottom: 14px; font-size: 13px;">
            所持: <span class="pixel-num" style="color: var(--gold);">◆ ${save.bits}</span> /
            <span class="pixel-num" style="color: #c77dff;">★ ${save.cores} CORE</span>
          </div>
          <div class="btn-row">
            <button class="cyber-btn magenta" id="btn-go-upgrades">SKILL TREE</button>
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
            <button class="action-btn ${charDef.skillA.colorClass}" id="btn-skill-a">
              <span class="action-btn-title">${charDef.skillA.code}</span>
              <span class="action-btn-sub">${charDef.skillA.sub}</span>
              <div class="action-cd-mask" id="skilla-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skilla-cd"></div>
            </button>
            <button class="action-btn ${charDef.skillB.colorClass}" id="btn-skill-b">
              <span class="action-btn-title">${charDef.skillB.code}</span>
              <span class="action-btn-sub">${charDef.skillB.sub}</span>
              <div class="action-cd-mask" id="skillb-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="skillb-cd"></div>
            </button>
            <button class="action-btn dash" id="btn-dash">
              <span class="action-btn-title">PHASE</span>
              <span class="action-btn-sub">無敵回避</span>
              <div class="action-cd-mask" id="dash-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="dash-cd"></div>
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

    this.dashBtn = this.root.querySelector('#btn-dash') as HTMLButtonElement;
    this.dashMask = this.root.querySelector('#dash-mask') as HTMLElement;
    this.dashCdText = this.root.querySelector('#dash-cd') as HTMLElement;
    this.skillABtn = this.root.querySelector('#btn-skill-a') as HTMLButtonElement;
    this.skillAMask = this.root.querySelector('#skilla-mask') as HTMLElement;
    this.skillACdText = this.root.querySelector('#skilla-cd') as HTMLElement;
    this.skillBBtn = this.root.querySelector('#btn-skill-b') as HTMLButtonElement;
    this.skillBMask = this.root.querySelector('#skillb-mask') as HTMLElement;
    this.skillBCdText = this.root.querySelector('#skillb-cd') as HTMLElement;

    this.levelUpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.openPendingProtocol();
    });
    this.holdBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.toggleHoldMode();
    });
    this.dashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerDash();
    });
    this.skillABtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSkillA();
    });
    this.skillBBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSkillB();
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
    if (this.zoneLabel) this.zoneLabel.textContent = hud.biomeName;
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

    this.patchCooldown(this.dashBtn, this.dashMask, this.dashCdText, hud.dashCd, hud.dashMaxCd);
    this.patchCooldown(this.skillABtn, this.skillAMask, this.skillACdText, hud.skillACd, hud.skillAMaxCd);
    this.patchCooldown(this.skillBBtn, this.skillBMask, this.skillBCdText, hud.skillBCd, hud.skillBMaxCd);

    if (this.buffsWrap) {
      const chips: string[] = [];
      if (hud.overclockBuff > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--gold); color: var(--gold);">JUST</span>`);
      }
      if (hud.skillBActive > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--lime); color: var(--lime);">ACTIVE ${hud.skillBActive.toFixed(1)}s</span>`);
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
