const CANVAS_W = 800;
const CANVAS_H = 600;
const PIXEL_SCALE = 3;

const PALETTE = {
  0:  null,
  1:  '#4fc3f7',  // player body cyan
  2:  '#ffffff',  // highlights / eyes
  3:  '#1565c0',  // player shadow / outline
  4:  '#90a4ae',  // gun grey
  5:  '#546e7a',  // gun dark
  6:  '#e53935',  // walker red
  7:  '#b71c1c',  // walker dark
  8:  '#ff6f00',  // chaser orange
  9:  '#e65100',  // chaser dark
  10: '#7b1fa2',  // tank purple
  11: '#4a148c',  // tank dark
  12: '#d50000',  // boss red
  13: '#7f0000',  // boss dark
  14: '#ffff00',  // player bullet
  15: '#ff4444',  // enemy bullet
  16: '#00e676',  // health green
  17: '#ffd600',  // gold / score
  18: '#ff1744',  // heart / damage
  19: '#e0e0e0',  // light grey
};

// 8-wide x 10-tall player sprite — 2 walk frames
// Rows: head, body, legs
const PLAYER_FRAMES = [
  [ // frame 0 — standing
    [0,0,1,1,1,1,0,0],
    [0,1,2,1,1,2,1,0],
    [0,1,1,1,1,1,1,0],
    [0,3,1,1,1,1,3,0],
    [0,0,1,3,3,1,0,0],
    [3,1,1,0,0,1,1,3],
    [3,1,0,0,0,0,1,3],
    [0,1,0,0,0,0,1,0],
    [0,3,1,0,0,1,3,0],
    [0,0,3,0,0,3,0,0],
  ],
  [ // frame 1 — stride
    [0,0,1,1,1,1,0,0],
    [0,1,2,1,1,2,1,0],
    [0,1,1,1,1,1,1,0],
    [0,3,1,1,1,1,3,0],
    [0,0,1,3,3,1,0,0],
    [0,3,1,0,0,1,3,0],
    [3,1,0,0,0,0,1,3],
    [3,1,0,0,0,0,3,0],
    [0,1,3,0,0,0,0,0],
    [0,0,0,0,0,0,0,0],
  ],
];

// Gun overlay — drawn on top, rotated to aim angle (pointing right)
const GUN_SPRITE = [
  [0,0,5,5,5,5],
  [0,4,4,4,4,4],
  [0,4,4,4,4,4],
  [0,0,5,5,5,5],
];

// 8x8 walker
const WALKER_FRAMES = [
  [
    [0,0,6,6,6,6,0,0],
    [0,6,2,6,6,2,6,0],
    [0,6,6,6,6,6,6,0],
    [0,7,6,6,6,6,7,0],
    [0,0,6,7,7,6,0,0],
    [0,7,6,6,6,6,7,0],
    [0,6,7,0,0,7,6,0],
    [0,0,7,0,0,7,0,0],
  ],
  [
    [0,0,6,6,6,6,0,0],
    [0,6,2,6,6,2,6,0],
    [0,6,6,6,6,6,6,0],
    [0,7,6,6,6,6,7,0],
    [0,0,6,7,7,6,0,0],
    [0,6,7,6,6,7,0,0],
    [7,6,0,0,0,0,6,7],
    [0,7,0,0,0,0,7,0],
  ],
];

// 6x6 chaser — smaller, sleek
const CHASER_FRAMES = [
  [
    [0,8,8,8,8,0],
    [8,2,8,8,2,8],
    [8,8,8,8,8,8],
    [9,8,9,9,8,9],
    [0,8,0,0,8,0],
    [0,9,0,0,9,0],
  ],
  [
    [0,8,8,8,8,0],
    [8,2,8,8,2,8],
    [8,8,8,8,8,8],
    [9,8,9,9,8,9],
    [0,9,8,8,0,0],
    [0,0,0,0,9,0],
  ],
];

// 10x10 tank — beefy
const TANK_FRAMES = [
  [
    [0,11,10,10,10,10,11,0,0,0],
    [11,10,10,10,10,10,10,11,0,0],
    [11,10,2,10,10,2,10,11,4,4],
    [11,10,10,10,10,10,10,11,4,5],
    [11,10,11,10,10,11,10,11,4,4],
    [11,10,10,10,10,10,10,11,0,0],
    [0,11,10,10,10,10,11,0,0,0],
    [0,11,10,11,11,10,11,0,0,0],
    [0,0,11,10,10,11,0,0,0,0],
    [0,0,0,11,11,0,0,0,0,0],
  ],
  [
    [0,11,10,10,10,10,11,0,0,0],
    [11,10,10,10,10,10,10,11,0,0],
    [11,10,2,10,10,2,10,11,4,4],
    [11,10,10,10,10,10,10,11,4,5],
    [11,10,11,10,10,11,10,11,4,4],
    [11,10,10,10,10,10,10,11,0,0],
    [0,11,10,10,10,10,11,0,0,0],
    [0,11,11,10,10,11,11,0,0,0],
    [0,11,10,11,11,10,11,0,0,0],
    [0,0,11,10,10,11,0,0,0,0],
  ],
];

// 14x14 boss — imposing
const BOSS_FRAMES = [
  [
    [0,0,13,12,12,12,12,12,12,13,0,0,0,0],
    [0,13,12,12,12,12,12,12,12,12,13,0,0,0],
    [13,12,12,2,12,12,12,12,2,12,12,13,0,0],
    [13,12,12,12,12,12,12,12,12,12,12,13,4,4],
    [13,12,13,12,12,12,12,12,12,13,12,13,4,5],
    [13,12,12,12,12,12,12,12,12,12,12,13,4,4],
    [13,12,12,12,12,12,12,12,12,12,12,13,0,0],
    [0,13,12,12,13,12,12,13,12,12,13,0,0,0],
    [0,0,13,12,12,12,12,12,12,13,0,0,0,0],
    [0,0,13,12,13,12,12,13,12,13,0,0,0,0],
    [0,0,0,13,12,12,12,12,13,0,0,0,0,0],
    [0,0,0,13,12,12,12,12,13,0,0,0,0,0],
    [0,0,13,12,0,13,13,0,12,13,0,0,0,0],
    [0,0,0,13,0,0,0,0,13,0,0,0,0,0],
  ],
  [
    [0,0,13,12,12,12,12,12,12,13,0,0,0,0],
    [0,13,12,12,12,12,12,12,12,12,13,0,0,0],
    [13,12,12,2,12,12,12,12,2,12,12,13,0,0],
    [13,12,12,12,12,12,12,12,12,12,12,13,4,4],
    [13,12,13,12,12,12,12,12,12,13,12,13,4,5],
    [13,12,12,12,12,12,12,12,12,12,12,13,4,4],
    [13,12,12,12,12,12,12,12,12,12,12,13,0,0],
    [0,13,12,12,13,12,12,13,12,12,13,0,0,0],
    [0,0,13,12,12,12,12,12,12,13,0,0,0,0],
    [0,0,0,13,12,12,12,12,13,0,0,0,0,0],
    [0,0,13,12,0,13,13,0,12,13,0,0,0,0],
    [0,0,13,12,13,0,0,13,12,13,0,0,0,0],
    [0,0,0,13,0,12,12,0,13,0,0,0,0,0],
    [0,0,0,0,13,0,0,13,0,0,0,0,0,0],
  ],
];

// 3x3 pixel heart for HUD
const HEART_SPRITE = [
  [0,18,0,18,0],
  [18,18,18,18,18],
  [18,18,18,18,18],
  [0,18,18,18,0],
  [0,0,18,0,0],
];

const ENEMY_STATS = {
  walker: { speed: 80,  hp: 30,  radius: 14, damage: 15, score: 10, color: 6,  shootInterval: null },
  chaser: { speed: 150, hp: 15,  radius: 10, damage: 10, score: 15, color: 8,  shootInterval: null },
  tank:   { speed: 50,  hp: 100, radius: 18, damage: 20, score: 25, color: 10, shootInterval: 2.5  },
  boss:   { speed: 70,  hp: 800, radius: 40, damage: 30, score: 200,color: 12, shootInterval: 1.0  },
};

const LEVELS = [
  {
    name: 'SECTOR 1',
    background: '#060612',
    enemySpeedMod: 1.0,
    waves: [
      { enemies: [{ type:'walker', count:5  }], spawnDelay: 1.5 },
      { enemies: [{ type:'walker', count:8  }], spawnDelay: 1.2 },
    ],
  },
  {
    name: 'SECTOR 2',
    background: '#060a06',
    enemySpeedMod: 1.05,
    waves: [
      { enemies: [{ type:'walker', count:5 }, { type:'chaser', count:2 }], spawnDelay: 1.2 },
      { enemies: [{ type:'chaser', count:8 }],                             spawnDelay: 1.0 },
      { enemies: [{ type:'walker', count:6 }, { type:'chaser', count:4 }], spawnDelay: 0.9 },
    ],
  },
  {
    name: 'SECTOR 3',
    background: '#0a0606',
    enemySpeedMod: 1.1,
    waves: [
      { enemies: [{ type:'walker', count:6 }, { type:'tank', count:2 }],                    spawnDelay: 1.1 },
      { enemies: [{ type:'chaser', count:5 }, { type:'tank', count:3 }],                    spawnDelay: 1.0 },
      { enemies: [{ type:'walker', count:4 }, { type:'chaser', count:4 }, { type:'tank', count:2 }], spawnDelay: 0.8 },
    ],
  },
  {
    name: 'SECTOR 4',
    background: '#0a0808',
    enemySpeedMod: 1.2,
    waves: [
      { enemies: [{ type:'chaser', count:10 }, { type:'tank', count:4 }],   spawnDelay: 0.7 },
      { enemies: [{ type:'walker', count:12 }, { type:'chaser', count:6 }], spawnDelay: 0.6 },
      { enemies: [{ type:'tank', count:6 },    { type:'chaser', count:8 }], spawnDelay: 0.5 },
    ],
  },
  {
    name: 'SECTOR 5',
    background: '#120006',
    enemySpeedMod: 1.15,
    waves: [
      { enemies: [{ type:'walker', count:8 }, { type:'chaser', count:5 }], spawnDelay: 0.8 },
      { enemies: [{ type:'tank', count:5 },   { type:'chaser', count:5 }], spawnDelay: 0.6 },
      { enemies: [{ type:'boss', count:1 }],                               spawnDelay: 0, isBossWave: true },
    ],
  },
];
