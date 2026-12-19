import { currentArena, layArena } from './arenas';
import { buildWeatheredWalls } from '../art/textures';
import { fx, lv, world } from '../state';
import type { GameMode } from '../types';

export function shd(c: number, k: number): number {
  return (255 << 24) | ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | (((c & 255) * k) | 0);
}

function floorPattern(W: number, H: number, mode: GameMode): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - W / 2;
      const dy = y + 0.5 - H / 2;
      const r = Math.hypot(dx, dy);
      let f = ((x >> 1) + (y >> 1)) % 2 ? 1 : 2;
      if (mode === 'escort') {
        f = y >= 10 && y <= 17 ? ((x >> 2) % 2 ? 2 : 1) : f;
        if (y >= 12 && y <= 15) f = 2;
        if (y < 3 || y > H - 4) f = 1;
      } else {
        if (Math.abs(dx) < 2 || Math.abs(dy) < 2) f = 2;
        if (r < 3) f = 1;
        else if (r < 4.2) f = 2;
        else if (Math.abs(r - 7) < 0.7) f = 2;
        if (x < 2 || y < 2 || x > W - 3 || y > H - 3) f = 1;
      }
      world.floorMap[y][x] = f;
    }
  }
}

function perimeter(W: number, H: number): void {
  const t = (i: number) => (i % 6 === 0 ? 2 : i % 6 === 3 ? 7 : (i >> 1) % 2 ? 3 : 4);
  for (let i = 0; i < W; i++) world.wallMap[0][i] = world.wallMap[H - 1][i] = t(i);
  for (let i = 0; i < H; i++) world.wallMap[i][0] = world.wallMap[i][W - 1] = t(i);
  [
    [1, 1],
    [W - 2, 1],
    [1, H - 2],
    [W - 2, H - 2],
  ].forEach(([x, y]) => {
    world.wallMap[y][x] = 8;
  });
}

function extras(mode: GameMode, W: number, H: number): void {
  const put = (x: number, y: number, t: number) => {
    if (world.wallMap[y] && world.wallMap[y][x] === 0) world.wallMap[y][x] = t;
  };
  if (mode !== 'escort') {
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if ((x <= 2 || y <= 2 || x >= W - 3 || y >= H - 3) && world.wallMap[y][x] === 0) {
          world.ceilMap[y][x] = 1;
        }
      }
    }
  }
  if (mode === 'protect') {
    for (let y = 12; y < 24; y++) {
      for (let x = 12; x < 24; x++) {
        if (world.wallMap[y][x] === 0) world.ceilMap[y][x] = 1;
      }
    }
    [
      [8, 8], [27, 8], [8, 27], [27, 27],
      [8, 17], [27, 18], [17, 8], [18, 27],
    ].forEach(([x, y], k) => put(x, y, k % 2 ? 8 : 2));
  } else {
    for (let x = 18; x < 42; x += 3) {
      put(x, 10, 6);
      put(x, 17, 6);
    }
    for (let x = 17; x < 28; x += 3) {
      put(x, 3, 2);
      put(x, 24, 2);
    }
  }
}

export function bakeSectorLights(W: number, H: number): void {
  world.lightW = W;
  world.lightH = H;
  world.lightMap = new Float32Array(W * H);
  world.flickerMap = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let L = world.ceilMap[y][x] > 0 ? 0.36 : 0.78;
      if (((x >> 2) + (y >> 2)) & 1) L *= 0.92;
      let flick = 0;
      for (const p of world.props) {
        const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (d < 5.0) {
          const add = 1 - d / 5.0;
          L += add * add * 0.62;
          if (d < 3.8) flick = 1;
        }
      }
      for (const st of world.stations) {
        const d = Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y);
        if (d < 3.4) L += (1 - d / 3.4) * 0.36;
      }
      world.lightMap[y * W + x] = Math.min(1.18, Math.max(0.24, L));
      world.flickerMap[y * W + x] = flick;
    }
  }
}

export function generateMaps(mode: GameMode): void {
  const W = mode === 'survival' ? currentArena().w : mode === 'escort' ? 44 : 36;
  const H = mode === 'survival' ? currentArena().h : mode === 'escort' ? 28 : 36;
  world.wallMap = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? ((x + y) % 5 === 0 ? 4 : 3) : 0)),
  );
  world.floorMap = Array.from({ length: H }, (_, y) =>
    Array.from({ length: W }, (_, x) => (x + y < (W + H) * 0.48 ? 2 : 1)),
  );
  world.ceilMap = Array.from({ length: H }, () => Array.from({ length: W }, () => 0));
  world.stations = [];
  floorPattern(W, H, mode);
  perimeter(W, H);

  if (mode === 'protect') {
    for (let i = 11; i <= 24; i++) {
      world.wallMap[11][i] = 3;
      world.wallMap[24][i] = 3;
      world.wallMap[i][11] = 2;
      world.wallMap[i][24] = 1;
    }
    [17, 18].forEach((i) => {
      world.wallMap[11][i] = 0;
      world.wallMap[24][i] = 0;
      world.wallMap[i][11] = 7;
      world.wallMap[i][24] = 7;
    });
    [
      [5, 5, 2], [30, 5, 8], [5, 30, 8], [30, 30, 6], [17, 5, 4], [18, 30, 4],
    ].forEach(([x, y, t]) => {
      world.wallMap[y][x] = t;
    });
    world.stations.push(
      { x: 14, y: 14, type: 'wep', wepId: 1 },
      { x: 21, y: 14, type: 'wep', wepId: 2 },
      { x: 14, y: 21, type: 'wep', wepId: 3 },
      { x: 21, y: 21, type: 'wep', wepId: 4 },
      { x: 17.5, y: 21.5, type: 'shrine' },
    );
  } else if (mode === 'escort') {
    for (let x = 1; x < 16; x++) {
      for (let y = 1; y < 8; y++) {
        world.wallMap[y][x] = 2;
        world.ceilMap[y][x] = 1;
      }
      for (let y = 20; y < 27; y++) {
        world.wallMap[y][x] = 1;
        world.ceilMap[y][x] = 1;
      }
    }
    for (let y = 1; y < 27; y++) world.wallMap[y][28] = y >= 12 && y <= 15 ? 0 : 3;
    [
      [6, 10, 2], [6, 17, 8], [12, 10, 6], [12, 17, 5],
      [21, 6, 2], [21, 21, 8], [35, 7, 3], [35, 20, 3],
    ].forEach(([x, y, t]) => {
      world.wallMap[y][x] = t;
    });
    for (let y = 11; y <= 16; y++) world.wallMap[y][43] = 4;
    world.stations.push(
      { x: 8, y: 11.5, type: 'wep', wepId: 1 },
      { x: 15, y: 16.5, type: 'wep', wepId: 2 },
      { x: 23, y: 10.5, type: 'wep', wepId: 3 },
      { x: 31, y: 17.5, type: 'wep', wepId: 4 },
      { x: 19, y: 14, type: 'shrine' },
    );
  }

  if (mode !== 'survival') extras(mode, W, H);
  const wl = (x: number, y: number, t: number) => {
    if (world.wallMap[y][x] === 0) world.wallMap[y][x] = t;
  };
  let rawProps: [number, number][];
  if (mode === 'survival') {
    rawProps=layArena();
  } else if (mode === 'protect') {
    rawProps = [
      [12.5, 12.5], [23.5, 12.5], [12.5, 23.5], [23.5, 23.5],
      [9, 9], [27, 9], [9, 27], [27, 27],
    ];
  } else {
    [
      [24, 11], [24, 16], [33, 11], [33, 16],
    ].forEach(([x, y], k) => wl(x, y, k % 2 ? 6 : 5));
    rawProps = [];
    [19, 25, 31, 37].forEach((x) => {
      rawProps.push([x, 9.3], [x, 18.7]);
    });
  }
  world.props = rawProps.map(([x, y]) => ({ x, y }));
  bakeSectorLights(W, H);

  lv.fH = world.wallMap.map((row) => row.map(() => 0));
  lv.seen = world.wallMap.map((row) => row.map(() => 0));
  lv.stair = {};
  lv.doors = [];
  const itemTypes: Array<'a' | 'm' | 'h' | 'H'> = ['a', 'm', 'h', 'H'];
  lv.items = world.stations
    .filter((st) => st.type === 'wep')
    .map((st, i) => ({ x: st.x + 0.35, y: st.y + 0.35, t: itemTypes[i % 4], got: 0 }));
  lv.sec = 0;
  lv.gibs = [];
  lv.decor = [];
  world.dO = new Float32Array(W * H);

  if (!fx.td) {
    fx.td = 1;
    buildWeatheredWalls();
  }
}
