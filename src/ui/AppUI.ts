import { PROTOCOL_DEFS, UPGRADE_DEFS, getUpgradeCost } from '../game/constants';
import type { GameEngine } from '../game/engine';
import type { GameMode, HudSnapshot, ProtocolId, RouteId, SaveData, UpgradeId } from '../game/types';

export class AppUI {
  private root: HTMLElement;
  private engine: GameEngine;
  private renderedMode: GameMode | null = null;
  private renderedUpgradeKey = '';

  // Cached playing HUD elements for zero-flicker updates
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
  private empBtn?: HTMLButtonElement;
  private empMask?: HTMLElement;
  private empCdText?: HTMLElement;
  private odBtn?: HTMLButtonElement;
  private odMask?: HTMLElement;
  private odCdText?: HTMLElement;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
  }

  public update(hud: HudSnapshot, save: SaveData): void {
    const modeChanged = this.renderedMode !== hud.mode;

    if (hud.mode === 'playing') {
      if (modeChanged) {
        this.renderPlayingLayout(save);
        this.renderedMode = 'playing';
      }
      this.patchPlayingHud(hud, save);
      return;
    }

    if (hud.mode === 'title') {
      const key = `title_${save.bits}_${save.bestDepth}_${save.totalRuns}_${save.soundEnabled}`;
      if (modeChanged || this.renderedUpgradeKey !== key) {
        this.renderedMode = 'title';
        this.renderedUpgradeKey = key;
        this.renderTitle(save);
      }
      return;
    }

    if (hud.mode === 'upgrades') {
      const key = `upg_${save.bits}_${JSON.stringify(save.upgrades)}`;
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
        this.renderLevelUp(hud);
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
    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel">
          <h1 class="title-logo">NEON ABYSS<br/>DIVE</h1>
          <div class="title-sub">無限横スクロール・オートバトル・ローグライト</div>
          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">BEST DEPTH</div>
              <div class="stat-card-val cyan">${save.bestDepth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">OWNED BIT</div>
              <div class="stat-card-val gold">${save.bits}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">TOTAL DIVES</div>
              <div class="stat-card-val">${save.totalRuns}</div>
            </div>
          </div>
          <div class="btn-row">
            <button class="cyber-btn primary" id="btn-start-dive">DIVE START</button>
            <button class="cyber-btn magenta" id="btn-open-upgrades">UPGRADE (${save.bits} BIT)</button>
          </div>
          <div class="btn-row" style="margin-top: 10px;">
            <button class="cyber-btn ghost" id="btn-sound-toggle">SOUND: ${save.soundEnabled ? 'ON' : 'OFF'}</button>
          </div>
          <div class="hint-text">
            移動＆通常攻撃はオート。敵の攻撃に合わせて「PHASE」で回避（ジャスト回避で火力UP）！<br/>
            死亡すると0mからやり直しだが、獲得したBITで恒久強化して深層を目指せ。
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-start-dive')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#btn-open-upgrades')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-sound-toggle')?.addEventListener('click', () => this.engine.toggleSound());
  }

  private renderUpgrades(save: SaveData): void {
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
            ${isMax ? 'MAXED' : `UPGRADE // ${cost} BIT`}
          </button>
        </div>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel gold">
          <div class="upgrade-header">
            <div>
              <div class="pixel-num" style="color: var(--gold); font-size: 13px;">UPGRADE TERMINAL</div>
              <div style="font-size: 12px; color: var(--text-dim);">恒久強化（死亡しても維持）</div>
            </div>
            <div class="bit-badge">◆ ${save.bits} BIT</div>
          </div>
          <div class="upgrade-grid">${cardsHtml}</div>
          <div class="btn-row">
            <button class="cyber-btn primary" id="btn-upg-dive">DIVE START</button>
            <button class="cyber-btn ghost" id="btn-upg-back">TITLE</button>
          </div>
          <div style="margin-top: 10px; text-align: right;">
            <button class="icon-btn" id="btn-reset-save" style="border-color: rgba(255,59,92,0.5); color: var(--danger);">RESET DATA</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade as UpgradeId;
        this.engine.buyUpgrade(id);
      });
    });

    this.root.querySelector('#btn-upg-dive')?.addEventListener('click', () => this.engine.startRun());
    this.root.querySelector('#btn-upg-back')?.addEventListener('click', () => this.engine.openTitle());
    this.root.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      if (window.confirm('セーブデータと恒久強化をすべて初期化しますか？')) {
        this.engine.resetAllProgress();
      }
    });
  }

  private renderLevelUp(hud: HudSnapshot): void {
    const cardsHtml = hud.pendingChoices
      .map((choice) => {
        const cur = hud.protocolStacks[choice.id] ?? 0;
        return `
          <button class="choice-card" data-protocol="${choice.id}">
            <span class="choice-tag">[${choice.tag}] LV ${cur} → ${cur + 1}</span>
            <span class="choice-title">${choice.name}</span>
            <span class="choice-desc">${choice.description}</span>
          </button>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="overlay-backdrop">
        <div class="modal-panel">
          <div class="pixel-num" style="color: var(--lime); font-size: 13px; text-align: center;">
            PROTOCOL LEVEL UP // LV ${hud.level}
          </div>
          <div class="hint-text" style="margin-top: 4px;">今回のダイブ限定で適用するプロトコルを1つ選択</div>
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
            GUARDIAN CLEARED // NEXT SECTOR BRANCH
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
            ${run.isNewBest ? '★ NEW RECORD DEPTH REACHED! ★' : 'ダイブ終了。獲得したBITで機体を強化しよう。'}
          </div>
          <div class="stats-strip">
            <div class="stat-card">
              <div class="stat-card-label">DEPTH</div>
              <div class="stat-card-val cyan">${run.depth}m</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">EARNED BIT</div>
              <div class="stat-card-val gold">+${run.bitsEarned}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-label">KILLS / BOSS</div>
              <div class="stat-card-val">${run.kills} / ${run.bossKills}</div>
            </div>
          </div>
          <div style="text-align: center; margin-bottom: 14px; font-size: 13px;">
            所持BIT合計: <span class="pixel-num" style="color: var(--gold);">${save.bits} BIT</span>
            （自己ベスト: <span class="pixel-num" style="color: var(--cyan);">${save.bestDepth}m</span>）
          </div>
          <div class="btn-row">
            <button class="cyber-btn magenta" id="btn-go-upgrades">UPGRADE (${save.bits} BIT)</button>
            <button class="cyber-btn primary" id="btn-go-retry">RETRY DIVE</button>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-go-upgrades')?.addEventListener('click', () => this.engine.openUpgrades());
    this.root.querySelector('#btn-go-retry')?.addEventListener('click', () => this.engine.startRun());
  }

  private renderPlayingLayout(save: SaveData): void {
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
            <button class="action-btn skill-emp" id="btn-emp">
              <span class="action-btn-title">EMP</span>
              <span class="action-btn-sub">弾消去+全体</span>
              <div class="action-cd-mask" id="emp-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="emp-cd"></div>
            </button>
            <button class="action-btn skill-overdrive" id="btn-od">
              <span class="action-btn-title">DRIVE</span>
              <span class="action-btn-sub">連射2倍</span>
              <div class="action-cd-mask" id="od-mask" style="height: 0%"></div>
              <div class="action-cd-text" id="od-cd"></div>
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
    this.empBtn = this.root.querySelector('#btn-emp') as HTMLButtonElement;
    this.empMask = this.root.querySelector('#emp-mask') as HTMLElement;
    this.empCdText = this.root.querySelector('#emp-cd') as HTMLElement;
    this.odBtn = this.root.querySelector('#btn-od') as HTMLButtonElement;
    this.odMask = this.root.querySelector('#od-mask') as HTMLElement;
    this.odCdText = this.root.querySelector('#od-cd') as HTMLElement;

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
    this.empBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerEmp();
    });
    this.odBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerOverdrive();
    });
    this.soundBtn.addEventListener('click', () => this.engine.toggleSound());
    this.root.querySelector('#hud-retreat-btn')?.addEventListener('click', () => this.engine.openTitle());
  }

  private patchPlayingHud(hud: HudSnapshot, save: SaveData): void {
    const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

    if (this.hpFill) this.hpFill.style.width = `${hpPct}%`;
    if (this.hpText) this.hpText.textContent = `${hud.hp}/${hud.maxHp}`;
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
    if (this.bitVal) this.bitVal.textContent = `◆ +${hud.runBits}`;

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
        this.holdBtn.textContent = hud.threatLevel > 0.2
          ? `▶ ADVANCE (T:${hud.threatLevel.toFixed(1)})`
          : '▶ ADVANCE';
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
    this.patchCooldown(this.empBtn, this.empMask, this.empCdText, hud.empCd, hud.empMaxCd);
    this.patchCooldown(this.odBtn, this.odMask, this.odCdText, hud.overdriveCd, hud.overdriveMaxCd);

    if (this.buffsWrap) {
      const chips: string[] = [];
      if (hud.overclockBuff > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--gold); color: var(--gold);">JUST +50%</span>`);
      }
      if (hud.overdriveActive > 0) {
        chips.push(`<span class="buff-chip" style="border-color: var(--lime); color: var(--lime);">DRIVE ${hud.overdriveActive.toFixed(1)}s</span>`);
      }
      for (const def of PROTOCOL_DEFS) {
        const st = hud.protocolStacks[def.id] ?? 0;
        if (st > 0) {
          chips.push(`<span class="buff-chip">${def.shortName} x${st}</span>`);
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
