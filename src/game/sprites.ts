import type { CharacterId } from './types';

export type SpriteId =
  | 'player_run1'
  | 'player_run2'
  | 'player_dash'
  | 'phantom_run1'
  | 'phantom_run2'
  | 'phantom_dash'
  | 'architect_run1'
  | 'architect_run2'
  | 'architect_dash'
  | 'ally_drone'
  | 'ally_turret'
  | 'enemy_drone'
  | 'enemy_rusher'
  | 'enemy_turret'
  | 'enemy_shielder'
  | 'enemy_boss';

const PALETTE: Record<string, string> = {
  '.': 'transparent',
  c: '#00f0ff', // neon cyan
  C: '#9af9ff', // bright cyan
  m: '#ff2a85', // neon magenta
  M: '#ff8cc2', // light magenta
  y: '#ffd43b', // gold/yellow
  g: '#39ff14', // neon lime
  r: '#ff3b5c', // crimson
  w: '#ffffff', // white
  d: '#131b36', // dark armor
  s: '#2a3763', // slate blue
  b: '#090d1c', // near black
  p: '#8a2be2', // purple
  o: '#ff7b00'  // orange
};

const SPRITE_MAPS: Record<SpriteId, string[]> = {
  // STRIKER
  player_run1: [
    '....cccc....',
    '...cCCCCc...',
    '...cwwwwc...',
    '...cddddd...',
    '..mmssssmm..',
    '.m..sccs..c.',
    '....sccs.ccC',
    '....ssss..c.',
    '...ss..ss...',
    '..cc....ss..',
    '..c......cc.',
    '............'
  ],
  player_run2: [
    '....cccc....',
    '...cCCCCc...',
    '...cwwwwc...',
    '...cddddd...',
    '..mmssssmm..',
    '..m.sccs..c.',
    '....sccs.ccC',
    '....ssss..c.',
    '....ssss....',
    '...ss..cc...',
    '..cc....c...',
    '............'
  ],
  player_dash: [
    '.....cccc...',
    '..c.cCCCCc..',
    '.cc.cwwwwc..',
    '....cddddd..',
    '.cccmmssssm.',
    '....sccs..cC',
    '..ccssss.ccc',
    '....ss.ss...',
    '..cc....cc..',
    '............',
    '............',
    '............'
  ],

  // PHANTOM (Cyber ninja with magenta scarf & plasma blade)
  phantom_run1: [
    '....mmmm....',
    '..mmMMMMmm..',
    '.m..dwwdm...',
    'm...ddddd..w',
    '....dmmd..Mw',
    '...ddmmddMM.',
    '...dddddd...',
    '....dd.dd...',
    '...mm...dd..',
    '..m......mm.',
    '............',
    '............'
  ],
  phantom_run2: [
    '....mmmm....',
    '.mmmMMMMmm..',
    'm...dwwdm...',
    '....ddddd.Mw',
    '....dmmd.MM.',
    '...ddmmdd...',
    '...dddddd...',
    '....dddd....',
    '...dd..mm...',
    '..mm....m...',
    '............',
    '............'
  ],
  phantom_dash: [
    '..mmmmmmmm..',
    'mmm.MMMMmm.w',
    '....dwwdm.Mw',
    '..mmdddddMM.',
    '....ddmmdd..',
    '..mmdddddd..',
    '....mm..mm..',
    '............',
    '............',
    '............',
    '............',
    '............'
  ],

  // ARCHITECT (Heavy gold/lime engineer exosuit)
  architect_run1: [
    '...yyyyyy...',
    '..yyddddyy..',
    '..ydggggdy..',
    '.yyddddddyy.',
    '.yssyyyyssy.',
    '.yssyggyssyy',
    '..ssyyyyssgG',
    '..ssssssss..',
    '..yy....ss..',
    '.yy......yy.',
    '............',
    '............'
  ],
  architect_run2: [
    '...yyyyyy...',
    '..yyddddyy..',
    '..ydggggdy..',
    '.yyddddddyy.',
    '.yssyyyyssy.',
    '.yssyggyssyy',
    '..ssyyyyssg.',
    '...ssssss...',
    '...ss..yy...',
    '..yy....yy..',
    '............',
    '............'
  ],
  architect_dash: [
    '....yyyyyy..',
    '.gg.yyddddyy',
    'ggg.ydggggdy',
    '....yssyyyys',
    '.ggyssyggyss',
    '....ssssssss',
    '...yy....yy.',
    '............',
    '............',
    '............',
    '............',
    '............'
  ],

  ally_drone: [
    '..cc..',
    '.cCCc.',
    'cCwwCc',
    '.cCCc.',
    '..mm..'
  ],
  ally_turret: [
    '..yyyy....',
    '.yddddyccc',
    'yddggddwwc',
    '.yddddyccc',
    '..ssss....',
    '.syyyyss..'
  ],
  enemy_drone: [
    '...mm..mm...',
    '..mddmmddm..',
    '.mddddddddm.',
    'mdmmwwwwmmdm',
    'mddddrrddddm',
    '.mddddddddm.',
    '..mm....mm..',
    '.r........r.'
  ],
  enemy_rusher: [
    '.....rrrr...',
    '...rrddddr..',
    '..rdyyddddr.',
    'rrdyyyddddrr',
    '.rrddddddrr.',
    '...rroorr...',
    '....o..o....'
  ],
  enemy_turret: [
    '....pppp....',
    '..ppddddpp..',
    '.pddmmmmddp.',
    'mmddmwwmddp.',
    'mmddmmmmddp.',
    '.pddddddddp.',
    '..ssssssss..',
    '.sddssssdds.',
    'dddddddddddd'
  ],
  enemy_shielder: [
    '..cc..pppp..',
    '.cCc.pddddp.',
    'cCCcpddrrddp',
    'cCCcpddwwddp',
    'cCCcpddrrddp',
    'cCCcpddddddp',
    '.cCc.pddddp.',
    '..cc..pppp..'
  ],
  enemy_boss: [
    '......rrrrrrrr......',
    '....rrddddddddrr....',
    '...rddddyyyyddddr...',
    '..rdddppddddppdddr..',
    '.rddppddddddddppddr.',
    'rrddpddmmmmmmddpddrr',
    'rdddpdmwwwwwwmdpdddr',
    'rdddpdmmrrrrrmdpdddr',
    'rrddpddmmmmmmddpddrr',
    '.rddppddddddddppddr.',
    '..rdddppyyyyppdddr..',
    '..rrddddddddddddrr..',
    '...roor..rr..roor...',
    '....oo...yy...oo....'
  ]
};

export function getCharacterSprites(charId: CharacterId): {
  run1: SpriteId;
  run2: SpriteId;
  dash: SpriteId;
} {
  if (charId === 'phantom') {
    return { run1: 'phantom_run1', run2: 'phantom_run2', dash: 'phantom_dash' };
  }
  if (charId === 'architect') {
    return { run1: 'architect_run1', run2: 'architect_run2', dash: 'architect_dash' };
  }
  return { run1: 'player_run1', run2: 'player_run2', dash: 'player_dash' };
}

const cache = new Map<string, HTMLCanvasElement>();

function buildCanvas(id: SpriteId, flashWhite: boolean): HTMLCanvasElement {
  const rows = SPRITE_MAPS[id];
  const h = rows.length;
  const w = rows[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = flashWhite ? '#ffffff' : (PALETTE[ch] ?? '#ffffff');
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  x: number,
  y: number,
  scale: number,
  options?: { flashWhite?: boolean; alpha?: number }
): void {
  const flash = Boolean(options?.flashWhite);
  const key = `${id}_${flash ? 'w' : 'n'}`;
  let sprite = cache.get(key);
  if (!sprite) {
    sprite = buildCanvas(id, flash);
    cache.set(key, sprite);
  }

  const prevAlpha = ctx.globalAlpha;
  if (options?.alpha !== undefined) {
    ctx.globalAlpha = options.alpha;
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sprite,
    Math.round(x - (sprite.width * scale) / 2),
    Math.round(y - (sprite.height * scale) / 2),
    Math.round(sprite.width * scale),
    Math.round(sprite.height * scale)
  );
  ctx.globalAlpha = prevAlpha;
}

const dataUrlCache = new Map<string, string>();

export function getSpriteDataUrl(id: SpriteId, scale = 4): string {
  const key = `${id}_${scale}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;

  const base = buildCanvas(id, false);
  const out = document.createElement('canvas');
  out.width = base.width * scale;
  out.height = base.height * scale;
  const octx = out.getContext('2d');
  if (octx) {
    octx.imageSmoothingEnabled = false;
    octx.drawImage(base, 0, 0, out.width, out.height);
  }
  const url = out.toDataURL();
  dataUrlCache.set(key, url);
  return url;
}
