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
    hp: 100,
    maxHp: 100,
    shield: 0,
    exp: 0,
    expToNext: 28,
    level: 1,
    depth: 0,
    nextBossDepth: 1000,
    biomeName: 'LAYER 01 // SURFACE GATE',
    biomeAccent: '#00f0ff',
    runBits: 0,
    runCores: 0,
    totalBits: initSave.bits,
    totalCores: initSave.cores,
    dashCd: 0,
    dashMaxCd: 2.3,
    skillACd: 0,
    skillAMaxCd: 10.5,
    skillBCd: 0,
    skillBMaxCd: 13.5,
    skillBActive: 0,
    overclockBuff: 0,
    holdMode: false,
    threatLevel: 0,
    pendingLevelUps: 0,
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
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    e.preventDefault();
    engine.triggerDash();
  } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
    engine.triggerSkillA();
  } else if (e.code === 'KeyE' || e.code === 'Digit2') {
    engine.triggerSkillB();
  } else if (e.code === 'KeyF' || e.code === 'Digit3') {
    engine.openPendingProtocol();
  } else if (e.code === 'KeyH') {
    engine.toggleHoldMode();
  }
});

engine.startLoop();
