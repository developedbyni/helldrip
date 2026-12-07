import { WEAPONS } from '../config';
import { fx } from '../state';
import type { CorpseEntity, EnemyEntity, ParticleEntity } from '../types';

const TAU = Math.PI * 2;

let outlineScratch1: HTMLCanvasElement | null = null;
let outlineScratch2: HTMLCanvasElement | null = null;

export function outlineCanvas(src: HTMLCanvasElement, col: string): HTMLCanvasElement {
  if (!outlineScratch1) {
    outlineScratch1 = document.createElement('canvas');
    outlineScratch2 = document.createElement('canvas');
  }
  const w = src.width;
  const h = src.height;
  outlineScratch1.width = outlineScratch2!.width = w;
  outlineScratch1.height = outlineScratch2!.height = h;
  const t = outlineScratch1.getContext('2d')!;
  const o = outlineScratch2!.getContext('2d')!;
  t.clearRect(0, 0, w, h);
  t.globalCompositeOperation = 'source-over';
  t.drawImage(src, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = col;
  t.fillRect(0, 0, w, h);
  o.clearRect(0, 0, w, h);
  [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [1, 1], [-1, 1], [1, -1],
  ].forEach(([a, b]) => o.drawImage(outlineScratch1!, a, b));
  o.drawImage(src, 0, 0);
  return outlineScratch2!;
}

export const angelSpr: Record<string, HTMLCanvasElement[]> = {};
export const humanSpr: HTMLCanvasElement[] = [];
export let convoyImg: HTMLCanvasElement | null = null;
export let gunIcon: HTMLCanvasElement[] = [];
const coinFrames: HTMLCanvasElement[] = [];
const itemSprites: Record<string, HTMLCanvasElement> = {};

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function drawGun(x: CanvasRenderingContext2D, id: number, c: string): void {
  const R = (a: number, b: number, w: number, h: number, f: string) => {
    x.fillStyle = f;
    x.fillRect(a, b, w, h);
  };
  const M = '#2a2036';
  const H = '#4a3a5e';
  const K = '#120d18';
  const G = '#f5c542';
  const W = '#5e3b28';
  const W2 = '#7a5238';
  if (id === 0) {
    R(-52, -32, 40, 6, M); R(-52, -32, 40, 2, H); R(-54, -36, 4, 5, G); R(-14, -36, 22, 18, '#3a2e4a');
    R(-12, -34, 18, 5, H); R(-10, -30, 14, 10, c); R(-2, -42, 6, 8, K); R(-4, -18, 12, 10, M);
    R(-2, -10, 12, 22, W); R(-2, -10, 3, 22, W2); R(-24, -26, 8, 8, K);
  } else if (id === 1) {
    R(-56, -34, 50, 5, K); R(-56, -27, 50, 5, K); R(-56, -34, 50, 2, H); R(-58, -36, 4, 12, G);
    R(-22, -30, 26, 14, W); R(-22, -30, 26, 3, W2); R(-8, -34, 22, 18, M); R(-6, -32, 18, 4, H);
    R(-2, -26, 10, 6, c); R(-30, -22, 14, 10, W); R(-4, -14, 10, 24, W); R(10, -30, 14, 8, W);
  } else if (id === 2) {
    R(-40, -30, 30, 5, K); R(-44, -33, 6, 10, M); R(-12, -34, 40, 18, M); R(-12, -34, 40, 3, H);
    R(-4, -28, 22, 5, c); R(0, -16, 10, 32, K); R(0, -16, 10, 3, H); R(12, -16, 8, 8, M);
    R(24, -28, 8, 10, K); R(-6, -16, 8, 22, W);
  } else if (id === 3) {
    R(-66, -32, 34, 4, K); R(-70, -35, 8, 10, G); R(-34, -36, 52, 16, M); R(-34, -36, 52, 3, H);
    R(-26, -46, 26, 8, K); R(-24, -44, 22, 4, '#4dd2ff'); R(-30, -30, 34, 5, c); R(-4, -20, 10, 22, K);
    R(-6, -20, 4, 6, H); R(14, -34, 12, 26, W); R(10, -18, 8, 26, W);
  } else {
    R(-60, -38, 52, 20, '#3a2e4a'); R(-60, -38, 52, 4, H); R(-66, -42, 10, 28, M); R(-64, -40, 4, 24, c);
    R(-8, -40, 34, 16, M); R(-2, -34, 18, 6, c); R(-26, -46, 8, 8, G); R(-4, -24, 10, 34, W);
    R(18, -36, 10, 10, K);
    for (let i = 0; i < 4; i++) R(-52 + i * 10, -36, 3, 16, K);
  }
}

function buildInfectedAngels(): void {
  const mkFrames = (id: string, drawFn: (c: CanvasRenderingContext2D, frame: number) => void) => {
    angelSpr[id] = [0, 1, 2].map((frame) => {
      const c = makeCanvas(128, 160);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      drawFn(ctx, frame);
      if (frame === 2) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(255,238,220,0.8)';
        ctx.fillRect(0, 0, 128, 160);
      }
      return c;
    });
  };
  const p = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, q: string) => {
    c.fillStyle = q;
    c.fillRect(x | 0, y | 0, w | 0, h | 0);
  };

  mkFrames('cherub', (c, f) => {
    const wy = f === 1 ? -14 : 0;
    const fl = f === 1 ? -10 : 4;
    for (let i = 0; i < 4; i++) {
      const y = 34 + i * 11 + wy;
      p(c, 4 + i * 5, y + (i === 0 ? fl : 0), 42 - i * 4, 9, i % 2 ? '#e6dbc8' : '#cfc2ac');
      p(c, 6 + i * 5, y + 7 + (i === 0 ? fl : 0), 34 - i * 4, 2, '#7d6e62');
      p(c, 82 + i * 2, y + (i === 0 ? fl : 0), 42 - i * 4, 9, '#1b1416');
      p(c, 84 + i * 2, y + 2 + (i === 0 ? fl : 0), 30 - i * 4, 2, '#c72a28');
    }
    p(c, 54, 92, 6, 26, '#5c1015'); p(c, 64, 96, 8, 34, '#8a161b'); p(c, 74, 90, 5, 22, '#3d0c10');
    p(c, 66, 122, 4, 14, '#f06648');
    p(c, 42, 16 + wy, 36, 4, '#d8b263'); p(c, 74, 19 + wy, 14, 4, '#9a7230'); p(c, 58, 16 + wy, 5, 4, '#141012');
    p(c, 42, 34 + wy, 44, 40, '#ece2ce'); p(c, 46, 30 + wy, 36, 6, '#f6efe0');
    p(c, 48, 74 + wy, 32, 18, '#d4c6b0'); p(c, 42, 34 + wy, 5, 38, '#fff7e8');
    p(c, 81, 36 + wy, 5, 36, '#a89a88');
    p(c, 62, 34 + wy, 3, 14, '#24181a'); p(c, 65, 44 + wy, 4, 6, '#24181a');
    p(c, 48, 48 + wy, 12, 12, '#160d0f'); p(c, 68, 48 + wy, 12, 12, '#160d0f');
    const eye = f === 1 ? '#fff1b8' : '#f06648';
    p(c, 51, 51 + wy, 6, 6, eye); p(c, 71, 51 + wy, 6, 6, eye);
    p(c, 61, 61 + wy, 6, 8, '#160d0f');
    const jaw = f === 1 ? 6 : 0;
    p(c, 50, 74 + wy, 28, 7 + jaw, '#160d0f');
    for (let t = 0; t < 5; t++) {
      p(c, 51 + t * 5, 74 + wy, 3, 5, '#f1e7d2');
      p(c, 52 + t * 5, 79 + wy + jaw, 3, 4, '#d9cbb4');
    }
    if (f === 1) {
      p(c, 92, 54, 6, 34, '#d8b263');
      p(c, 93, 40, 4, 16, '#f06648');
    }
  });

  mkFrames('lancer', (c, f) => {
    const lunge = f === 1 ? -10 : 0;
    p(c, 16, 22, 24, 58, '#231e21'); p(c, 20, 26, 16, 46, '#3b3335');
    p(c, 88, 22, 24, 58, '#231e21'); p(c, 92, 26, 16, 46, '#3b3335');
    p(c, 48, 102, 11, 48, '#2b2628'); p(c, 69, 102, 11, 48, '#2b2628');
    p(c, 49, 106, 4, 38, '#5a504d'); p(c, 70, 106, 4, 38, '#5a504d');
    p(c, 46, 148, 15, 8, '#141113'); p(c, 67, 148, 15, 8, '#141113');
    p(c, 44, 48 + lunge, 40, 58, '#4a1719'); p(c, 58, 52 + lunge, 12, 56, '#7a1f1e');
    p(c, 42, 46 + lunge, 44, 32, '#cfc4b2'); p(c, 42, 46 + lunge, 44, 5, '#d8b263');
    p(c, 52, 56 + lunge, 24, 14, '#1b1416'); p(c, 56, 60 + lunge, 16, 4, f === 1 ? '#ff9364' : '#c92a24');
    p(c, 26, 42 + lunge, 20, 14, '#dcd1be'); p(c, 22, 38 + lunge, 10, 6, '#d8b263');
    p(c, 82, 42 + lunge, 20, 14, '#dcd1be'); p(c, 96, 38 + lunge, 10, 6, '#d8b263');
    p(c, 32, 56 + lunge, 9, 36, '#352f31'); p(c, 87, 56 + lunge, 9, 36, '#352f31');
    p(c, 50, 14 + lunge, 28, 32, '#d8cebc'); p(c, 54, 8 + lunge, 20, 8, '#ece3d3');
    p(c, 46, 6 + lunge, 6, 16, '#9e7c3e'); p(c, 76, 6 + lunge, 6, 16, '#9e7c3e');
    p(c, 52, 26 + lunge, 24, 6, '#140e10'); p(c, 56, 28 + lunge, 16, 3, f === 1 ? '#fff2b2' : '#f06648');
    const spY = f === 1 ? -14 : 0;
    p(c, 100, 14 + spY, 6, 142, '#5a4224'); p(c, 101, 14 + spY, 2, 142, '#9a743b');
    p(c, 92, 4 + spY, 22, 28, '#d8b263'); p(c, 97, 2 + spY, 12, 24, f === 1 ? '#fff4cc' : '#f06648');
    p(c, 94, 30 + spY, 18, 4, '#241c1e');
  });

  mkFrames('ophanim', (c, f) => {
    const cx = 64;
    const cy = 78;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + (f === 1 ? 0.25 : 0);
      const wx = cx + Math.cos(a) * 52;
      const wy = cy + Math.sin(a) * 52;
      p(c, wx - 8, wy - 5, 16, 10, k % 2 ? '#e6dbc8' : '#261f22');
      p(c, wx - 4, wy - 2, 8, 4, '#f06648');
    }
    c.strokeStyle = '#1b1517'; c.lineWidth = 18; c.beginPath(); c.arc(cx, cy, 48, 0, TAU); c.stroke();
    c.strokeStyle = '#c49844'; c.lineWidth = 10; c.beginPath(); c.arc(cx, cy, 48, 0, TAU); c.stroke();
    c.strokeStyle = '#f3d286'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 51, 0, TAU); c.stroke();
    c.save(); c.translate(cx, cy); c.rotate(f === 1 ? 0.65 : 0.35); c.scale(1, 0.56);
    c.strokeStyle = '#241c1e'; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.stroke();
    c.strokeStyle = '#a87d34'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 42, 0, TAU); c.stroke();
    c.restore();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + (f === 1 ? 0.2 : 0);
      const ex = cx + Math.cos(a) * 48;
      const ey = cy + Math.sin(a) * 48;
      p(c, ex - 7, ey - 5, 14, 10, '#160d0f');
      p(c, ex - 5, ey - 3, 10, 6, '#f6efe0');
      p(c, ex - 2, ey - 2, 4, 4, f === 1 ? '#ff2a3c' : '#c92228');
    }
    const r = f === 1 ? 22 : 16;
    p(c, cx - r, cy - r, r * 2, r * 2, f === 1 ? '#f06648' : '#7a191a');
    p(c, cx - (r - 4), cy - (r - 5), (r - 4) * 2, (r - 5) * 2, '#fff5e0');
    p(c, cx - 5, cy - 8, 10, 16, '#140c0d');
    p(c, cx - 2, cy - 5, 4, 10, f === 1 ? '#fff2a6' : '#f06648');
  });

  mkFrames('inquisitor', (c, f) => {
    const lev = f === 1 ? -6 : 0;
    for (let i = 0; i < 3; i++) {
      p(c, 12 + i * 5, 36 + i * 16 + lev, 32, 9, '#231a1f');
      p(c, 14 + i * 5, 39 + i * 16 + lev, 24, 2, '#91292c');
      p(c, 84 - i * 5, 36 + i * 16 + lev, 32, 9, '#231a1f');
      p(c, 88 - i * 5, 39 + i * 16 + lev, 24, 2, '#91292c');
    }
    p(c, 42, 48 + lev, 44, 84, '#241418'); p(c, 36, 78 + lev, 56, 56, '#1c1014');
    p(c, 58, 48 + lev, 12, 88, '#6e1e20'); p(c, 61, 52 + lev, 6, 80, '#d8b263');
    for (let x = 36; x < 92; x += 10) p(c, x, 132 + lev, 6, 10 + (x % 3) * 4, '#1a0e12');
    p(c, 46, 12 + lev, 36, 38, '#2b161b'); p(c, 54, 4 + lev, 20, 12, '#3c1e24');
    p(c, 62, 6 + lev, 4, 20, '#d8b263'); p(c, 50, 22 + lev, 28, 24, '#0d080a');
    p(c, 55, 30 + lev, 5, 4, f === 1 ? '#fff4b8' : '#f06648');
    p(c, 68, 30 + lev, 5, 4, f === 1 ? '#fff4b8' : '#f06648');
    p(c, 24, 52 + lev, 20, 9, '#2b161b');
    const cy = f === 1 ? 26 : 56;
    p(c, 22, cy, 3, 44, '#9e7a3a');
    p(c, 12, cy + 36, 22, 20, '#d8b263'); p(c, 15, cy + 40, 16, 12, '#1a0f12');
    p(c, 17, cy + 42, 12, 8, f === 1 ? '#fff2a8' : '#f06648');
    if (f === 1) {
      p(c, 10, cy + 20, 26, 18, 'rgba(240,102,72,0.75)');
      p(c, 16, cy + 24, 14, 10, '#fff5cc');
    }
  });

  mkFrames('boss', (c, f) => {
    const wy = f === 1 ? -8 : 0;
    for (let i = 0; i < 4; i++) {
      const y = 20 + i * 18 + wy;
      p(c, 2 + i * 4, y, 42 - i * 3, 12, i < 2 ? '#ede4d2' : '#261a1d');
      p(c, 4 + i * 4, y + 9, 36 - i * 3, 3, i < 2 ? '#b8a890' : '#c92824');
      p(c, 84 - i, y, 42 - i * 3, 12, i < 2 ? '#ede4d2' : '#261a1d');
      p(c, 86 - i, y + 9, 36 - i * 3, 3, i < 2 ? '#b8a890' : '#c92824');
    }
    p(c, 46, 102, 14, 50, '#2a2325'); p(c, 68, 102, 14, 50, '#2a2325');
    p(c, 58, 96, 12, 54, '#7d1b1d'); p(c, 62, 100, 4, 46, '#d8b263');
    p(c, 36, 44 + wy, 56, 56, '#e6dcc8'); p(c, 36, 44 + wy, 56, 6, '#d8b263');
    p(c, 22, 42 + wy, 18, 16, '#d8b263'); p(c, 88, 42 + wy, 18, 16, '#d8b263');
    p(c, 48, 56 + wy, 32, 24, '#180c0f');
    for (let r = 0; r < 3; r++) p(c, 51, 59 + wy + r * 7, 26, 4, f === 1 ? '#fff2b0' : '#f06648');
    p(c, 48, 16 + wy, 32, 28, '#ede4d2'); p(c, 50, 26 + wy, 28, 7, '#160c0e');
    p(c, 54, 28 + wy, 6, 4, '#ff3038'); p(c, 68, 28 + wy, 6, 4, '#ff3038');
    p(c, 42, 10 + wy, 44, 7, '#d8b263');
    [44, 54, 62, 72, 82].forEach((x, idx) => p(c, x, (idx === 2 ? 0 : 4) + wy, 4, idx === 2 ? 12 : 8, '#f5d482'));
    const sy = f === 1 ? -14 : 6;
    p(c, 104, 14 + sy, 14, 122, f === 1 ? '#ff7c4c' : '#d63024');
    p(c, 109, 18 + sy, 4, 112, '#fff5d1');
    p(c, 96, 118 + sy, 30, 7, '#d8b263');
  });
}

function buildHuman(): void {
  [0, 1, 2].forEach((f) => {
    const c = makeCanvas(128, 160);
    const x = c.getContext('2d')!;
    const R = (a: number, b: number, w: number, h: number, col: string) => {
      x.fillStyle = col;
      x.fillRect(a, b, w, h);
    };
    const sk = '#e8c4a0';
    const ss = '#c79a78';
    const lg = f === 2 ? 6 : 0;
    R(50, 104, 13, 46, '#4a3b52'); R(67, 104, 13, 46, '#4a3b52');
    R(48, 148 - lg, 17, 9, '#2a1d1d'); R(65, 148 + lg, 17, 9, '#2a1d1d');
    R(42, 56, 46, 52, '#7a6a58'); R(42, 56, 46, 6, '#5c4f40');
    R(42, 98, 46, 10, '#5c4f40'); R(56, 56, 3, 50, '#5c4f40');
    for (let i = 0; i < 5; i++) R(42 + i * 9, 106 + (i % 2) * 4, 8, 6, '#7a6a58');
    if (f === 1) {
      R(34, 26, 10, 34, sk); R(86, 26, 10, 34, sk); R(40, 16, 18, 12, sk); R(72, 16, 18, 12, sk);
    } else {
      R(32, 58, 10, 36, sk); R(88, 58, 10, 36, sk); R(44, 70, 14, 10, sk); R(72, 70, 14, 10, sk);
    }
    R(59, 48, 12, 10, ss); R(50, 20, 30, 30, sk); R(50, 20, 5, 30, '#f3d8bc');
    R(47, 14, 36, 10, '#5a3a22'); R(47, 18, 6, 16, '#5a3a22'); R(77, 18, 6, 16, '#5a3a22');
    R(56, 10, 8, 6, '#5a3a22'); R(70, 8, 8, 8, '#5a3a22');
    R(55, 31, 9, 9, '#fff'); R(68, 31, 9, 9, '#fff'); R(59, 34, 3, 4, '#222'); R(71, 34, 3, 4, '#222');
    R(54, 28, 11, 2, '#3a2412'); R(67, 26, 11, 2, '#3a2412');
    R(60, 43, 9, 7, '#3a0e0e'); R(61, 43, 7, 2, '#fff'); R(56, 40, 2, 8, '#7fd0ff'); R(75, 40, 2, 9, '#7fd0ff');
    const o = makeCanvas(128, 160);
    o.getContext('2d')!.drawImage(outlineCanvas(c, '#0a0508'), 0, 0);
    humanSpr[f] = o;
  });
}

function buildConvoy(): void {
  const c = makeCanvas(256, 128);
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  const R = (a: number, b: number, w: number, h: number, f: string) => {
    x.fillStyle = f;
    x.fillRect(a | 0, b | 0, w | 0, h | 0);
  };
  const wheel = (cx: number, cy: number, r: number) => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      R(cx + Math.cos(a) * (r + 2) - 2, cy + Math.sin(a) * (r + 2) - 2, 4, 4, '#6e655e');
    }
    x.fillStyle = '#141112'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.strokeStyle = '#4e4642'; x.lineWidth = 4; x.stroke();
    x.strokeStyle = '#8e6d39'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, r - 3, 0, TAU); x.stroke();
    x.strokeStyle = '#3b3330'; x.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); x.stroke();
    }
    R(cx - 4, cy - 4, 8, 8, '#7a5c2e'); R(cx - 2, cy - 2, 4, 4, '#c49b4e');
  };
  R(150, 96, 24, 5, '#463f3d'); R(154, 97, 16, 2, '#736862');
  R(168, 68, 74, 34, '#262121'); R(168, 68, 74, 4, '#594e4a'); R(168, 98, 74, 4, '#141112');
  R(174, 50, 28, 18, '#4a1d19'); R(174, 50, 28, 3, '#7d2f28'); R(178, 54, 20, 4, '#241010');
  R(206, 54, 30, 14, '#3a2d1d'); R(206, 54, 30, 3, '#7a5c2e');
  for (let i = 0; i < 6; i++) R(172 + i * 12, 74, 2, 2, '#9c783c');
  wheel(190, 106, 15); wheel(224, 106, 15);
  R(14, 62, 142, 42, '#282324'); R(14, 62, 142, 5, '#59504c'); R(14, 98, 142, 6, '#151213');
  for (let i = 0; i < 6; i++) {
    R(18 + i * 23, 68, 20, 28, i % 2 ? '#322b2c' : '#2c2627');
    R(18 + i * 23, 68, 20, 2, '#4a413f');
    R(20 + i * 23, 71, 2, 2, '#8e6d39'); R(34 + i * 23, 71, 2, 2, '#8e6d39');
    R(20 + i * 23, 92, 2, 2, '#8e6d39'); R(34 + i * 23, 92, 2, 2, '#8e6d39');
  }
  for (let i = 0; i < 8; i++) {
    R(20 + i * 16, 56, 6, 6, '#48403e');
    R(22 + i * 16, 51, 2, 5, '#8c817a');
  }
  R(50, 22, 68, 40, '#141112'); R(54, 26, 60, 32, '#2d1310'); R(62, 30, 44, 26, '#7a2016');
  R(70, 34, 28, 18, '#e6582c'); R(76, 38, 16, 10, '#f5c26b'); R(81, 41, 6, 4, '#fff4cc');
  for (let i = 0; i < 5; i++) {
    R(50 + i * 16, 20, 4, 42, '#5e524d');
    R(51 + i * 16, 20, 1, 42, '#91837b');
  }
  R(46, 18, 76, 5, '#4c4340'); R(46, 18, 76, 2, '#8e6d39');
  R(2, 64, 14, 22, '#cfc3ae'); R(2, 64, 14, 3, '#ede3cf');
  R(4, 70, 4, 5, '#120d0e'); R(10, 70, 4, 5, '#120d0e'); R(6, 72, 2, 2, '#f06648'); R(12, 72, 2, 2, '#f06648');
  R(6, 80, 6, 4, '#120d0e');
  R(136, 38, 5, 24, '#4c4340'); R(132, 30, 13, 10, '#2b221c'); R(135, 32, 7, 6, '#f0743a'); R(137, 34, 3, 3, '#fff0b8');
  for (let i = 0; i < 240; i++) {
    R(14 + ((i * 37) % 224), 52 + ((i * 19) % 50), 2, 2, i % 3 ? 'rgba(0,0,0,0.28)' : 'rgba(230,215,190,0.08)');
  }
  wheel(46, 106, 18); wheel(120, 106, 18);
  convoyImg = makeCanvas(256, 128);
  convoyImg.getContext('2d')!.drawImage(outlineCanvas(c, '#0b0809'), 0, 0);
}

function buildPickupsAndCoins(): void {
  coinFrames.length = 0;
  for (let i = 0; i < 8; i++) {
    const c = makeCanvas(32, 32);
    const x = c.getContext('2d')!;
    const a = Math.abs(Math.cos((i / 8) * Math.PI));
    const hw = Math.max(2, a * 13);
    x.fillStyle = 'rgba(255,200,60,.2)'; x.beginPath(); x.arc(16, 16, 15, 0, TAU); x.fill();
    x.fillStyle = '#6a3e04'; x.beginPath(); x.ellipse(16 + 2 * (1 - a), 16.5, hw + 1 + 2 * (1 - a), 13.5, 0, 0, TAU); x.fill();
    const g = x.createLinearGradient(16 - hw, 5, 16 + hw, 27);
    g.addColorStop(0, '#fff3a8'); g.addColorStop(0.5, '#f5c542'); g.addColorStop(1, '#b8780c');
    x.fillStyle = g; x.beginPath(); x.ellipse(16, 16, hw, 13, 0, 0, TAU); x.fill();
    x.strokeStyle = '#8a5a08'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(16, 16, Math.max(1, hw - 2.5), 10.5, 0, 0, TAU); x.stroke();
    if (hw > 6) {
      x.fillStyle = '#8f0a21'; x.beginPath(); x.moveTo(16, 9); x.lineTo(16 + hw * 0.4, 16); x.lineTo(16, 23); x.lineTo(16 - hw * 0.4, 16); x.fill();
      x.fillStyle = '#ff8096'; x.fillRect(15, 12, 2, 2);
    }
    if (i < 2) {
      x.fillStyle = '#fff'; x.fillRect(23, 6, 1, 6); x.fillRect(21, 8, 5, 1);
    }
    coinFrames.push(c);
  }

  const mk = (k: string, f: (P: (a: number, b: number, w: number, h: number, q: string) => void) => void) => {
    const c = makeCanvas(32, 32);
    const x = c.getContext('2d')!;
    const P = (a: number, b: number, w: number, h: number, q: string) => {
      x.fillStyle = q;
      x.fillRect(a, b, w, h);
    };
    x.fillStyle = 'rgba(255,255,255,.08)';
    x.beginPath();
    x.arc(16, 18, 15, 0, TAU);
    x.fill();
    f(P);
    itemSprites[k] = c;
  };
  const vial = (P: (a: number, b: number, w: number, h: number, q: string) => void) => {
    P(10, 12, 12, 15, '#e8dcc8'); P(11, 13, 10, 13, '#c01230'); P(11, 13, 10, 3, '#ff6a80');
    P(13, 6, 6, 7, '#e8dcc8'); P(14, 7, 4, 5, '#a07a7a'); P(12, 3, 8, 4, '#946610');
    P(13, 3, 6, 1, '#f5c542'); P(12, 16, 2, 8, '#ff9aa8');
  };
  mk('h', vial);
  mk('hp', vial);
  mk('H', (P) => {
    P(7, 6, 18, 9, '#f5c542'); P(8, 7, 16, 3, '#fff3a8'); P(9, 15, 14, 2, '#946610');
    P(14, 17, 4, 7, '#d99b1c'); P(9, 24, 14, 4, '#f5c542'); P(9, 27, 14, 1, '#7a4b06');
    P(14, 9, 4, 4, '#e6193c'); P(15, 10, 2, 2, '#ff8096');
  });
  mk('a', (P) => {
    P(6, 4, 20, 18, '#f5c542'); P(8, 6, 16, 14, '#5a2a8a'); P(10, 22, 12, 3, '#f5c542');
    P(13, 25, 6, 3, '#f5c542'); P(14, 9, 4, 8, '#4dd2ff'); P(12, 12, 8, 2, '#4dd2ff');
    P(9, 7, 3, 10, '#7a4ab0');
  });
  mk('m', (P) => {
    P(7, 14, 6, 13, '#b84dff'); P(8, 12, 4, 3, '#b84dff'); P(14, 5, 7, 22, '#c97dff');
    P(15, 3, 5, 3, '#c97dff'); P(22, 12, 5, 15, '#8a2fe0'); P(16, 8, 2, 14, '#f0d0ff');
    P(9, 16, 1, 8, '#e6b8ff');
  });
}

export function buildAllSprites(): void {
  buildInfectedAngels();
  buildHuman();
  buildConvoy();
  buildPickupsAndCoins();
  gunIcon = WEAPONS.map((w) => {
    const c = makeCanvas(110, 70);
    const x = c.getContext('2d')!;
    x.translate(80, 46);
    drawGun(x, w.id, w.col);
    return c;
  });
}

export function ensureBossVariant(key: string, col: string | null): void {
  if (angelSpr[key] || !col || !angelSpr.boss) return;
  angelSpr[key] = angelSpr.boss.map((c) => {
    const n = makeCanvas(128, 160);
    const x = n.getContext('2d')!;
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = col;
    x.fillRect(0, 0, 128, 160);
    return n;
  });
}

export function getBloodySprite(k: string): HTMLCanvasElement {
  if (!fx.bl[k]) {
    const c = makeCanvas(128, 160);
    const x = c.getContext('2d')!;
    x.drawImage(angelSpr[k][0], 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(60,0,10,.5)';
    x.fillRect(0, 0, 128, 160);
    x.fillStyle = '#b0102a';
    for (let i = 0; i < 40; i++) {
      x.fillRect((20 + Math.random() * 88) | 0, (30 + Math.random() * 110) | 0, (3 + Math.random() * 10) | 0, (3 + Math.random() * 8) | 0);
    }
    fx.bl[k] = c;
  }
  return fx.bl[k];
}

export function drawItemIcon(
  g: CanvasRenderingContext2D,
  k: string,
  sx: number,
  sy: number,
  S: number,
  bob: number,
): void {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(sx - S * 0.3, sy - 1, S * 0.6, Math.max(1, S * 0.08));
  g.drawImage(itemSprites[k] || itemSprites.h, sx - S / 2, sy - S + bob, S, S);
}

export function drawCoinSprite(
  g: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  r: number,
  t: number,
  bob: number,
  ref: { x: number },
): void {
  const f = Math.floor(((((t * 0.35 + ref.x * 3.1) % 1) + 1) % 1) * 8) % 8;
  const S = r * 3.4;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(sx - r, sy - 1, r * 2, Math.max(1, r * 0.3));
  g.drawImage(coinFrames[f], sx - S / 2, sy - S + bob - r * 0.3, S, S);
}

export function drawItemSprite(
  g: CanvasRenderingContext2D,
  itemKey: string,
  itemX: number,
  sx: number,
  sy: number,
  sc: number,
  t: number,
): void {
  const S = sc * 0.45;
  const b = Math.sin(t + itemX * 3) * S * 0.06;
  const gl = g.createRadialGradient(sx, sy - S * 0.5, 1, sx, sy - S * 0.5, S * 0.7);
  gl.addColorStop(0, 'rgba(255,220,120,.35)');
  gl.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = gl;
  g.fillRect(sx - S * 0.8, sy - S * 1.3, S * 1.6, S * 1.6);
  drawItemIcon(g, itemKey, sx, sy, S, b);
}

export function drawCorpseSprite(
  g: CanvasRenderingContext2D,
  c: CorpseEntity,
  sx: number,
  sy: number,
  sc: number,
): void {
  const sh = Math.floor(sc * c.sz);
  const sw = Math.floor(sh * 0.8);
  const pl = sw * (0.15 + 0.5 * Math.min(1, c.t / 2.5));
  const al = c.t > 30 ? Math.max(0, 1 - (c.t - 30) / 6) : 1;
  g.globalAlpha = al;
  g.fillStyle = 'rgba(70,4,12,.92)';
  g.beginPath(); g.ellipse(sx, sy - 1, pl, Math.max(1, pl * 0.26), 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(130,8,24,.85)';
  g.beginPath(); g.ellipse(sx, sy - 1, pl * 0.6, Math.max(1, pl * 0.15), 0, 0, TAU); g.fill();
  if (c.mode === 'fall') {
    const p = Math.min(1, c.t / 0.75);
    const e = p * p * (3 - 2 * p);
    const hh = sh * (1 - 0.84 * e) + 2;
    const ww = sw * (1 + 0.45 * e);
    g.save();
    g.translate(sx, sy);
    g.rotate(c.dir * Math.sin(p * Math.PI) * 0.4);
    g.drawImage(c.t < 0.08 ? angelSpr[c.key][2] : getBloodySprite(c.key), -ww / 2, -hh, ww, hh);
    g.restore();
  }
  g.globalAlpha = 1;
}

export function drawParticleSprite(
  g: CanvasRenderingContext2D,
  p: ParticleEntity,
  sx: number,
  sy: number,
  sc: number,
): void {
  if (p.k === 'd') {
    const r = Math.max(1, Math.floor(sc * 0.04 * (p.sz || 1)));
    g.globalAlpha = p.rest ? Math.min(1, p.life / 3) : 1;
    g.fillStyle = p.col || '#b0102a';
    if (p.rest) g.fillRect(sx - r * 2, sy - 1, r * 4, Math.max(1, r));
    else g.fillRect(sx - r, sy - r, r * 2, r * 2);
  } else if (p.img) {
    const dw = Math.max(2, sc * (p.w || 0.2));
    const dh = Math.max(2, sc * (p.h || 0.2));
    g.globalAlpha = Math.min(1, p.life / 3);
    if (p.rest) {
      g.drawImage(p.img, p.sx || 0, p.sy || 0, p.cw || 32, p.ch || 32, sx - dw / 2, sy - dh * 0.45, dw, dh * 0.45);
      g.fillStyle = 'rgba(90,0,12,.5)';
      g.fillRect(sx - dw / 2, sy - dh * 0.45, dw, dh * 0.45);
    } else {
      g.drawImage(p.img, p.sx || 0, p.sy || 0, p.cw || 32, p.ch || 32, sx - dw / 2, sy - dh / 2, dw, dh);
    }
  }
  g.globalAlpha = 1;
}

export function drawEnemySprite(
  g: CanvasRenderingContext2D,
  e: EnemyEntity,
  f: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
): void {
  const t = performance.now() / 1000;
  const ph = e.x * 1.7 + e.y * 0.9;
  const mv = (e._m = (e._m || 0) * 0.85 + (Math.hypot(e.x - (e._px ?? e.x), e.y - (e._py ?? e.y)) > 0.0008 ? 0.15 : 0));
  e._px = e.x;
  e._py = e.y;
  const s0 = Math.sin(t * 9 + ph);
  const bob = Math.abs(s0) * sh * 0.04 * mv;
  const hov = e.z > 0.3 ? Math.sin(t * 2.2 + ph) * sh * 0.03 : 0;
  const age = Math.min(1, (e.age || 0) / 0.7);
  const spr = angelSpr[e.spr || e.type][f];
  let rot = s0 * 0.05 * mv;
  let kx = 1;
  let ky = 1;
  if (f === 1) {
    ky = 1.07;
    kx = 1.1;
    rot -= 0.1;
  }
  if (f === 2) rot += (Math.random() - 0.5) * 0.08;
  const dh = sh * ky * (0.75 + 0.25 * age);
  g.save();
  g.globalAlpha = age;
  g.translate(sx + (f === 2 ? (Math.random() - 0.5) * 3 : 0), sy - bob - hov);
  g.rotate(rot);
  if (e.enr) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 10);
    g.drawImage(spr, -sw * kx * 0.58, -dh * 1.07, sw * kx * 1.16, dh * 1.07);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = age;
  }
  g.drawImage(spr, (-sw * kx) / 2, -dh, sw * kx, dh);
  g.restore();
}

export function spawnBloodSpray(e: EnemyEntity, ang: number, n: number, sp: number): void {
  for (let i = 0; i < n; i++) {
    const a = ang + (Math.random() - 0.5) * (n > 12 ? TAU * 0.5 : 1.1);
    const v = sp * (0.4 + Math.random());
    fx.parts.push({
      k: 'd',
      x: e.x,
      y: e.y,
      z: (e.z || 0) + e.sz * (0.35 + Math.random() * 0.5),
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: Math.random() * 2.8 + 0.4,
      life: 8 + Math.random() * 4,
      sz: 0.6 + Math.random() * 1.2,
      col: Math.random() < 0.7 ? '#b0102a' : '#5a0612',
    });
  }
}

export function spawnPickupBurst(x: number, y: number, z: number, col: string): void {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * TAU;
    const v = 0.6 + Math.random() * 1.2;
    fx.parts.push({
      k: 'd',
      x,
      y,
      z,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: 1.5 + Math.random() * 2,
      life: 1,
      sz: 0.6,
      col,
    });
  }
}
