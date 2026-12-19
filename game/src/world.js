// Deterministic archipelago: islands, coastal towns, mountains, runways,
// aid-drop villages, rescue sites and enemy bases, all in metres.

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const ISLAND_DEFS = [
  { name: 'Tern Bay',      x: 0,     y: 0,     r: 620, peak: 90 },
  { name: 'Coral Shoals',  x: 1500,  y: -700,  r: 430, peak: 35 },
  { name: 'Kite Island',   x: -1400, y: -900,  r: 520, peak: 150 },
  { name: 'Raincap Isle',  x: 900,   y: 1300,  r: 560, peak: 210 },
  { name: 'Gullspine',     x: -1700, y: 700,   r: 470, peak: 120 },
  { name: 'Amber Atoll',   x: 2300,  y: 500,   r: 520, peak: 25 },
  { name: 'Port Saffron',  x: -600,  y: -1900, r: 700, peak: 80 },
  { name: 'Cyclone Cay',   x: 1900,  y: -1800, r: 480, peak: 60 },
  { name: 'Ember Rock',    x: -2300, y: -400,  r: 500, peak: 260 },
  { name: 'Violet Ridge',  x: 300,   y: 2300,  r: 640, peak: 300 },
  { name: 'Sunspire',      x: -1200, y: 2000,  r: 540, peak: 190 },
  { name: 'Crown Island',  x: 1500,  y: 2100,  r: 760, peak: 240 },
];

export function buildWorld(seed = 7) {
  const rand = rng(seed);
  const islands = ISLAND_DEFS.map((d, idx) => {
    const pts = [];
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = d.r * (0.78 + rand() * 0.38);
      pts.push({ x: d.x + Math.cos(a) * rr, y: d.y + Math.sin(a) * rr * 0.82 });
    }
    const town = [];
    const houses = 26 + Math.floor(rand() * 30);
    for (let i = 0; i < houses; i++) {
      const a = rand() * Math.PI * 2, rr = d.r * (0.25 + rand() * 0.5);
      town.push({ x: d.x + Math.cos(a) * rr, y: d.y + Math.sin(a) * rr * 0.8,
                  w: 14 + rand() * 22, h: 10 + rand() * 34,
                  c: ['#fff3e0', '#ffe0b2', '#ffccbc', '#d7ccc8', '#fff8e1', '#f8bbd0'][Math.floor(rand() * 6)] });
    }
    const trees = [];
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2, rr = d.r * (0.15 + rand() * 0.68);
      trees.push({ x: d.x + Math.cos(a) * rr, y: d.y + Math.sin(a) * rr * 0.8, s: 6 + rand() * 9 });
    }
    const heading = rand() * Math.PI;
    return {
      ...d, idx, pts, town, trees,
      runway: { x: d.x + d.r * 0.18, y: d.y - d.r * 0.28, heading, len: 420, wid: 34 },
      mountain: { x: d.x - d.r * 0.25, y: d.y + d.r * 0.22, r: d.r * 0.42, h: d.peak },
      lighthouse: idx % 3 === 0 ? { x: d.x + d.r * 0.72, y: d.y + d.r * 0.3 } : null,
    };
  });

  // Aid villages (drop zones), rescue sites and enemy bases per island.
  const villages = [], rescues = [], bases = [];
  islands.forEach((isl, i) => {
    for (let k = 0; k < 4; k++) {
      const a = rand() * Math.PI * 2, rr = isl.r * (0.35 + rand() * 0.4);
      villages.push({ x: isl.x + Math.cos(a) * rr, y: isl.y + Math.sin(a) * rr * 0.8,
                      island: i, r: 85, name: isl.name + ' village ' + (k + 1) });
    }
    for (let k = 0; k < 3; k++) {
      const onWater = k !== 2;
      const a = rand() * Math.PI * 2, rr = isl.r * (onWater ? 1.25 + rand() * 0.5 : 0.55);
      rescues.push({ x: isl.x + Math.cos(a) * rr, y: isl.y + Math.sin(a) * rr * 0.85,
                     island: i, water: onWater, name: onWater ? 'Stranded boat' : 'Hill camp' });
    }
    const bx = isl.x - isl.r * 0.45, by = isl.y - isl.r * 0.35;
    const targets = [];
    for (let k = 0; k < 6; k++) {
      targets.push({ x: bx + (rand() - 0.5) * 260, y: by + (rand() - 0.5) * 200,
                     kind: k % 3 === 2 ? 'sam' : (k % 3 === 1 ? 'depot' : 'hut'),
                     hp: k % 3 === 2 ? 2 : 1, alive: true });
    }
    bases.push({ x: bx, y: by, island: i, targets });
  });

  const clouds = [];
  for (let i = 0; i < 130; i++) {
    clouds.push({ x: (rand() - 0.5) * 7000, y: (rand() - 0.5) * 7000,
                  z: 320 + rand() * 420, s: 90 + rand() * 190, drift: 2 + rand() * 5 });
  }
  const boats = [];
  for (let i = 0; i < 26; i++) {
    boats.push({ x: (rand() - 0.5) * 6000, y: (rand() - 0.5) * 6000,
                 heading: rand() * Math.PI * 2, speed: 3 + rand() * 5,
                 c: ['#e63946', '#2a9d8f', '#f4a261', '#457b9d'][i % 4] });
  }
  return { islands, villages, rescues, bases, clouds, boats, size: 7600 };
}

export function islandAt(world, x, y) {
  for (const isl of world.islands) {
    const dx = x - isl.x, dy = (y - isl.y) / 0.82;
    if (dx * dx + dy * dy < isl.r * isl.r * 0.72) return isl;
  }
  return null;
}

export function groundHeight(world, x, y) {
  let h = 0;
  for (const isl of world.islands) {
    const m = isl.mountain;
    const d = Math.hypot(x - m.x, y - m.y);
    if (d < m.r) h = Math.max(h, m.h * (1 - d / m.r));
    const di = Math.hypot(x - isl.x, (y - isl.y) / 0.82);
    if (di < isl.r) h = Math.max(h, 6 * (1 - di / isl.r));
  }
  return h;
}
