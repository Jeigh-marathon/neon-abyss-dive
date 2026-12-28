export type SpriteId =
  | 'player_run1'
  | 'player_run2'
  | 'player_dash'
  | 'ally_drone'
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
  ally_drone: [
    '..cc..',
    '.cCCc.',
    'cCwwCc',
    '.cCCc.',
    '..mm..'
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
