import './style.css';
import { GameEngine } from './game/engine';
import { AppUI } from './ui/AppUI';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Required DOM containers (#game-canvas, #ui-root) not found.');
}

let ui: AppUI | null = null;
const engine = new GameEngine(canvas, (snapshot, save) => {
  ui?.update(snapshot, save);
});
ui = new AppUI(uiRoot, engine);
const initSave = engine.getSave();
ui.update(
  {
    mode: engine.getMode(),
    characterId: initSave.selectedChar,
    hp: 115,
    maxHp: 115,
    shield: 0,
    poise: 100,
    maxPoise: 100,
    staggerTimer: 0,
    exp: 0,
    expToNext: 28,
    level: 1,
    depth: 0,
    nextBossDepth: 1000,
    biomeName: 'LAYER 01 // SURFACE GATE',
    biomeAccent: '#00f0ff',
    inEncounter: false,
    waveEnemiesLeft: 0,
    primaryChargeRatio: 0,
    runBits: 0,
    runCores: 0,
    runGearDrops: 0,
    totalBits: initSave.bits,
    totalCores: initSave.cores,
    skill1Cd: 0,
    skill1MaxCd: 11.0,
    skill2Cd: 0,
    skill2MaxCd: 13.5,
    skill3Cd: 0,
    skill3MaxCd: 2.6,
    skill2Active: 0,
    skill3Active: 0,
    overclockBuff: 0,
    holdMode: false,
    gameSpeed: 1,
    threatLevel: 0,
    pendingLevelUps: 0,
    pendingBossRewards: 0,
    randomExp: 0,
    randomExpToNext: 650,
    runTreeLevels: {},
    runTreeTotalLv: 0,
    nextRandomSkillAtLv: 10,
    routeTransitionTimer: 0,
    routeSelectTimer: 0,
    selectedRouteDraft: 'standard',
    tutorialHighlight: 'none',
    activeRouteName: 'STANDARD',
    activeBoss: null,
    protocolStacks: {},
    pendingChoices: [],
    pendingRoutes: [],
    lastRun: null
  },
  initSave
);

window.addEventListener('resize', () => engine.resize());

// Keyboard shortcuts for desktop testing
window.addEventListener('keydown', (e) => {
  if (engine.getMode() !== 'playing') return;
  if (e.code === 'KeyQ' || e.code === 'Digit1') {
    engine.triggerSkill1();
  } else if (e.code === 'KeyE' || e.code === 'Digit2') {
    engine.triggerSkill2();
  } else if (
    e.code === 'Space' ||
    e.code === 'ShiftLeft' ||
    e.code === 'ShiftRight' ||
    e.code === 'Digit3'
  ) {
    e.preventDefault();
    engine.triggerSkill3();
  } else if (e.code === 'KeyF' || e.code === 'Digit4') {
    engine.openPendingProtocol();
  } else if (e.code === 'KeyH') {
    engine.toggleHoldMode();
  }
});

engine.startLoop();
