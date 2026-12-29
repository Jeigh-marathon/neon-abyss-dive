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
ui.update(
  {
    mode: engine.getMode(),
    hp: 100,
    maxHp: 100,
    exp: 0,
    expToNext: 28,
    level: 1,
    depth: 0,
    nextBossDepth: 1000,
    biomeName: 'LAYER 01 // SURFACE GATE',
    biomeAccent: '#00f0ff',
    runBits: 0,
    totalBits: engine.getSave().bits,
    dashCd: 0,
    dashMaxCd: 2.4,
    empCd: 0,
    empMaxCd: 11,
    overdriveCd: 0,
    overdriveMaxCd: 14,
    overdriveActive: 0,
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
  engine.getSave()
);

window.addEventListener('resize', () => engine.resize());

// Keyboard shortcuts for desktop testing
window.addEventListener('keydown', (e) => {
  if (engine.getMode() !== 'playing') return;
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    e.preventDefault();
    engine.triggerDash();
  } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
    engine.triggerEmp();
  } else if (e.code === 'KeyE' || e.code === 'Digit2') {
    engine.triggerOverdrive();
  } else if (e.code === 'KeyF' || e.code === 'Digit3') {
    engine.openPendingProtocol();
  } else if (e.code === 'KeyH') {
    engine.toggleHoldMode();
  }
});

engine.startLoop();
