import { D_DATA } from '../config';
import { demon, fx, lv, rt, session, shadeHex } from '../state';
import type { DemonLook, PortraitReaction, SkinTone } from '../types';

const SW = 80;
const SH = 120;
const INK = '#181422';
const BRASS = '#bc8755';
const BRASS_LIGHT = '#f6d08b';
const SILVER = '#bbb6bd';
const BONE = '#f5eddb';
const LEATHER_DARK = '#443034';

let spriteCanvas: HTMLCanvasElement | null = null;
let g: CanvasRenderingContext2D | null = null;
const rampCache = new Map<string, string[]>();

function blend(a: string, b: string, v: number): string {
  const aa = parseInt(a.slice(1), 16);
  const bb = parseInt(b.slice(1), 16);
  return (
    '#' +
    [16, 8, 0]
      .map((k) =>
        Math.round(((aa >> k) & 255) * (1 - v) + ((bb >> k) & 255) * v)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function ramp(hex: string): string[] {
  let cached = rampCache.get(hex);
  if (!cached) {
    cached = [
      blend(hex, '#121020', 0.55),
      blend(hex, '#211c2c', 0.24),
      hex,
      blend(hex, '#bfa5ad', 0.29),
      blend(hex, '#ffe8c8', 0.52),
    ];
    rampCache.set(hex, cached);
  }
  return cached;
}

function box(x: number, y: number, w: number, h: number, c: string): void {
  g!.fillStyle = c;
  g!.fillRect(x, y, w, h);
}

function poly(c: string, points: number[]): void {
  let low = SH;
  let high = 0;
  for (let i = 1; i < points.length; i += 2) {
    low = Math.min(low, points[i]);
    high = Math.max(high, points[i]);
  }
  g!.fillStyle = c;
  for (let y = low; y < high; y++) {
    const hit: number[] = [];
    const row = y + 0.5;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const ya = points[i + 1];
      const yb = points[j + 1];
      if ((row >= ya && row < yb) || (row >= yb && row < ya)) {
        hit.push(points[i] + ((row - ya) / (yb - ya)) * (points[j] - points[i]));
      }
    }
    hit.sort((a, b) => a - b);
    for (let j = 0; j + 1 < hit.length; j += 2) {
      const left = Math.ceil(hit[j] - 0.5);
      g!.fillRect(left, y, Math.ceil(hit[j + 1] - 0.5) - left, 1);
    }
  }
}

function line(c: string, points: number[], thick = 1): void {
  for (let i = 2; i < points.length; i += 2) {
    const ax = points[i - 2];
    const ay = points[i - 1];
    const bx = points[i];
    const by = points[i + 1];
    const n = Math.max(Math.abs(ax - bx), Math.abs(ay - by));
    for (let j = 0; j <= n; j++) {
      const f = n ? j / n : 0;
      box(Math.round(ax + f * (bx - ax)), Math.round(ay + f * (by - ay)), thick, thick, c);
    }
  }
}

function stamp(x: number, y: number, rows: string[], colors: Record<string, string>): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const col = colors[row[i]];
      if (col) box(x + i, y + j, 1, 1, col);
    }
  });
}

const pin = (x: number, y: number, c: string) =>
  stamp(x, y, ['.g.', 'gag', '.s.'], { g: BRASS_LIGHT, a: c, s: BRASS });

function tassel(x: number, y: number, c: string[]): void {
  box(x, y, 4, 2, BRASS);
  line(c[1], [x + 1, y + 2, x - 1, y + 8], 2);
  line(c[3], [x + 2, y + 2, x + 3, y + 9]);
  box(x + 1, y + 1, 2, 1, BRASS_LIGHT);
}

function haloAndWings(D: DemonLook, t: number, A: string[]): void {
  const halo = ramp(D.haloCol);
  const flap = Math.sin(t * 2) > 0.5 ? 1 : 0;
  if (D.halo !== 4) {
    const ring = (x: number, y: number, w: number) => {
      line(halo[0], [x - w, y, x - w + 4, y - 2, x + w - 5, y - 3, x + w, y - 1, x + w - 2, y + 1, x - w + 5, y + 3, x - w, y], 2);
      line(halo[3], [x - w, y, x - w + 4, y - 2, x + w - 6, y - 3, x + w - 2, y - 2]);
    };
    ring(40, 7, 15);
    if (D.halo === 0) [27, 36, 46, 51].forEach((x, i) => line(halo[4], [x, 6, x + (i % 2 ? 1 : -1), 3 + (i % 3)]));
    if (D.halo === 1) {
      [29, 43, 51].forEach((x, i) => line(halo[2], [x, 9, x, 13 + i]));
      box(43, 16, 1, 2, halo[3]);
    }
    if (D.halo === 2) {
      for (let i = 0; i < 5; i++) {
        const x = 30 + i * 5;
        poly(halo[3], [x, 6, x + 1, 1 + (i % 2), x + 3, 5]);
      }
    }
    if (D.halo === 3) ring(40, 13, 12);
  }
  if (!D.wings) return;
  for (const dir of [-1, 1]) {
    g!.save();
    g!.translate(dir < 0 ? 31 : 50, 45 + flap);
    g!.scale(dir, 1);
    const kind = D.wings;
    if (kind === 1) {
      poly(INK, [0, 9, 3, -1, 10, -10, 14, -22, 18, -19, 19, -8, 24, -5, 26, 3, 26, 19, 21, 12, 17, 11, 13, 15, 10, 12, 5, 16, 1, 20]);
      poly('#5c2b40', [2, 8, 8, -3, 14, -16, 15, -9, 18, -5, 22, 0, 24, 11, 19, 6, 15, 7, 11, 10, 8, 8, 4, 13]);
      poly('#8a4052', [8, -2, 13, -13, 12, -6, 11, 2, 8, 6]);
      line('#a25562', [2, 8, 7, -1, 13, -12, 15, -20]);
      line('#442332', [13, -8, 17, 3, 19, 8], 2);
    } else if (kind === 2) {
      poly('#292637', [0, 12, 4, -1, 12, -8, 20, -19, 20, -10, 17, -5, 23, -9, 22, -3, 18, 2, 25, -1, 23, 5, 12, 14, 4, 17]);
      for (let f = 0; f < 6; f++) {
        const x = 4 + f * 2;
        const y = 5 - f * 2;
        poly(f % 2 ? '#d1c8c4' : '#a79eaa', [x, y, x + 6, y - 3, x + 13, y - 12, x + 11, y - 4, x + 4, y + 5, x, y + 7]);
        line('#f4e7ce', [x, y + 3, x + 3, y, x + 7, y - 3]);
      }
    } else if (kind === 3) {
      line('#3b3144', [1, 14, 6, -1, 14, -12, 17, -19], 3);
      line('#d2c5b5', [2, 13, 7, -1, 15, -12, 17, -17]);
      for (const [x, y, tx, ty] of [[7, 0, 11, 15], [10, -4, 18, 9], [15, -11, 24, 2]]) {
        line('#8d8291', [x, y, tx - 1, ty - 5, tx, ty], 2);
        box(x, y, 3, 2, BONE);
      }
    } else {
      for (let f = 0; f < 4; f++) {
        const x = 2 + f * 3;
        const y = 10 - f * 5;
        poly(A[2], [x, y + 9, x + 2, y, x + 10, y - 10, x + 8, y - 4, x + 12, y - 8, x + 10, y - 1, x + 3, y + 5]);
        line(A[4], [x + 2, y + 3, x + 4, y, x + 7, y - 2]);
      }
    }
    g!.restore();
  }
}

function tail(D: DemonLook, t: number, sk: SkinTone, A: string[]): void {
  if (D.tail === 3) return;
  const wave = Math.round(Math.sin(t * 2.2) * 2);
  const tipY = 53 + wave;
  const path = [47, 72, 53, 78, 62, 80, 68, 77, 70, 70, 69, 62, 71, tipY + 2];
  line(sk.sh2, path, D.tail === 2 ? 2 : 4);
  line(sk.base, path, D.tail === 2 ? 1 : 2);
  if (D.tail === 0) {
    poly(sk.sh2, [68, tipY + 4, 65, tipY + 2, 68, tipY - 1, 69, tipY - 5, 74, tipY - 8, 74, tipY, 72, tipY + 4]);
    line(sk.hi, [69, tipY - 1, 72, tipY - 5]);
  }
  if (D.tail === 1) [[55, 78], [61, 80], [67, 76], [69, 67]].forEach(([x, y]) => poly(BONE, [x, y, x + 4, y - 4, x + 3, y + 1]));
  if (D.tail === 2) line(A[3], [71, tipY + 1, 74, tipY - 3, 74, tipY - 8]);
}

const COAT_LENGTHS = [0, 28, 7, 10, 24, 26, 15, 11, 31, 6, 22, 10, 13];

function coatBack(D: DemonLook, C: string[], L: string[], cls: string): void {
  if (!D.coat) return;
  const end = 66 + COAT_LENGTHS[D.coat];
  const corner = cls === 'vampire' ? 65 : 59;
  poly(INK, [28, 40, 41, 37, 53, 41, 56, 48, 54, 65, corner, end - 2, 55, end, 48, end - 6, 42, end - 2, 34, end - 6, 20, end - 1, 25, 71, 24, 54]);
  poly(C[1], [28, 43, 41, 40, 51, 42, 52, 63, corner - 2, end - 4, 54, end - 2, 47, end - 8, 40, end - 4, 32, end - 8, 22, end - 3, 28, 66]);
  poly(L[1], [29, 54, 36, 58, 35, 72, 26, end - 6, 23, end - 4, 27, 72]);
  poly(L[2], [49, 50, 52, 54, 51, 64, corner - 4, end - 7, 54, end - 4, 49, 77]);
  line(C[3], [48, 51, 49, 65, 53, 81]);
  line(C[0], [29, 63, 27, 77, 25, end - 5], 2);
  if (D.coat === 5) {
    for (let i = 0; i < 4; i++) {
      const x = 23 + i * 8;
      poly(C[1], [x, end - 8, x + 5, end - 7, x + 1, end + 3]);
    }
  }
  if (D.coat === 8) line(C[3], [49, 62, 51, 73, 55, end - 6]);
}

function leg(D: DemonLook, B: string[], sk: SkinTone, near: boolean): void {
  const hip = near ? 45 : 35;
  const knee = near ? 50 : 31;
  const foot = near ? 50 : 26;
  const wide = [1, 2, 3, 13].includes(D.bottom) ? 2 : 0;
  const cut = ({ 9: 73, 10: 83, 12: 88 } as Record<number, number>)[D.bottom] || 107;
  const expose = [5, 9, 10, 11, 12].includes(D.bottom);
  const width = near ? 5 : 4;
  const legs = [hip - width, 64, hip + width, 64, knee + width + 1, 83, knee + width, 89, foot + 4, 107, foot - 3, 109, knee - width - 1, 89, knee - width, 85, hip - width - 2, 76];
  poly(INK, legs);
  poly(expose ? sk.base : B[near ? 2 : 1], [hip - width + 1, 65, hip + width - 1, 65, knee + width, 84, knee + 3, 90, foot + 3, 106, foot - 2, 106, knee - width, 89, knee - width + 1, 84, hip - width, 76]);
  if (expose) {
    line(sk.sh1, [hip + width - 1, 72, knee + 3, 86, foot + 2, 104], 2);
    line(sk.hi, [knee - 2, 90, foot - 1, 99]);
    if (D.bottom === 5) {
      poly(B[1], [knee - 4, 89, knee + 4, 88, foot + 4, 105, foot - 3, 107]);
      line(B[4], [knee - 3, 90, knee + 3, 89]);
    }
  } else {
    const hems = D.bottom === 13 ? 4 : D.bottom === 0 || D.bottom === 1 ? 2 : 0;
    poly(B[near ? 2 : 1], [hip - width - wide, 65, hip + width, 65, knee + width + wide, 83, knee + width, 88, foot + 4 + hems, 104, foot - 3 - hems, 107, knee - width - wide, 88]);
    poly(B[near ? 3 : 2], [hip - width, 68, hip - width + 4, 67, knee + 1, 82, knee - 3, 86, knee - width - 1, 84]);
    poly(B[0], [knee, 87, knee + width, 85, foot + 3, 104, foot, 105, knee + 1, 94]);
    line(B[3], [knee - 3, 88, knee + 2, 87]);
    line(B[1], [knee - 3, 90, knee + 1, 91]);
    line(B[3], [foot - 2, 101, foot + 1, 95]);
    if (D.bottom === 2) for (let j = 0; j < 3; j++) line(B[3], [foot - 3, 99 + j * 2, foot + 3, 100 + j * 2]);
    if (D.bottom === 3 || D.bottom === 12) {
      poly(B[1], [hip, 74, hip + width + 1, 73, hip + width + 1, 79, hip + 1, 80]);
      line(B[4], [hip, 74, hip + width, 73]);
    }
    if (D.bottom === 4) [76, 83, 96].forEach((y) => line(BRASS, [knee - 3, y, knee + 4, y - 2]));
    if (D.bottom === 6) line(B[4], [hip + width, 69, knee + 4, 80, knee + 3, 89, foot + 2, 100]);
    if (D.bottom === 7) {
      line(sk.base, [knee - 2, 84, knee + 2, 83]);
      line(B[4], [knee - 3, 85, knee + 2, 84]);
    }
    if (D.bottom === 8) line(B[3], [hip + 1, 70, knee + 1, 83, foot, 101]);
    if (D.bottom === 13) poly(B[3], [foot + 2, 93, foot + 6, 102, foot + 2, 104]);
  }
  if ([10, 12].includes(D.bottom)) {
    poly(B[2], [hip - width, 66, hip + width, 66, knee + width, cut - 1, knee - width - 1, cut]);
    line(B[4], [knee - width, cut - 1, knee + width - 1, cut - 2]);
  }
}

function shoe(D: DemonLook, S: string[], sk: SkinTone, near: boolean): void {
  const fx = near ? 50 : 26;
  const fy = near ? 111 : 107;
  const type = D.shoes;
  const tall = [1, 4, 6, 7, 9].includes(type) ? 8 : type === 2 ? 4 : 0;
  const toe = near ? fx - 8 : fx - 9;
  const top = fy - 7 - tall;
  if (type === 5) {
    poly(INK, [fx - 4, fy - 7, fx + 3, fy - 8, fx + 5, fy - 1, fx + 5, fy + 2, toe, fy + 2, toe - 1, fy, fx - 5, fy - 3]);
    poly(sk.base, [fx - 3, fy - 7, fx + 2, fy - 7, fx + 3, fy, toe + 1, fy + 1, toe + 2, fy - 1, fx - 4, fy - 3]);
    line(BONE, [fx - 4, fy - 5, fx + 2, fy - 6], 2);
    line(BONE, [fx - 4, fy - 2, fx, fy - 3]);
    return;
  }
  if (type === 7) {
    poly(S[0], [fx - 4, 88, fx + 4, 87, fx + 4, fy - 5, fx - 3, fy - 3]);
    line(S[4], [fx - 3, 89, fx + 3, 88]);
  }
  poly(INK, [fx - 4, top, fx + 4, top - 1, fx + 4, fy - 4, fx + 6, fy - 1, fx + 5, fy + 3, toe, fy + 3, toe - 2, fy + 1, toe, fy - 2, fx - 4, fy - 4]);
  poly(S[2], [fx - 3, top + 1, fx + 3, top, fx + 2, fy - 3, fx + 4, fy, fx + 3, fy + 1, toe, fy + 1, toe + 1, fy - 1, fx - 3, fy - 4]);
  poly(S[3], [fx - 3, top + 1, fx - 1, top, fx - 2, fy - 5, toe + 2, fy - 1, toe, fy, fx - 5, fy - 4]);
  line(S[4], [toe + 1, fy, fx - 5, fy - 1, fx - 2, fy - 1]);
  line(S[0], [toe, fy + 2, fx + 4, fy + 1]);
  if (type === 0) {
    box(toe, fy + 3, fx + 5 - toe, 2, INK);
    line(S[3], [toe + 1, fy + 3, fx + 4, fy + 2]);
  }
  if (type === 1 || type === 2) for (let i = 0; i < 3; i++) line(type === 2 ? BONE : BRASS, [fx - 3, top + 2 + i * 2, fx, top + 1 + i * 2]);
  if (type === 3) {
    line(BONE, [toe, fy + 1, fx + 3, fy]);
    line(S[4], [fx - 4, fy - 4, fx, fy - 3, fx + 2, fy - 5]);
  }
  if (type === 4 || type === 9) {
    poly(type === 4 ? S[4] : SILVER, [fx - 4, top + 2, fx - 2, top - 3, fx + 1, top + 1, fx, fy - 5, fx - 2, fy - 3]);
    line(BRASS, [fx - 3, fy - 6, fx + 3, fy - 7]);
  }
  if (type === 6 || type === 7) {
    box(fx + 4, fy + 2, 2, 3, INK);
    box(fx + 3, fy + 4, 2, 1, BRASS);
    box(fx - 3, top + 3, 2, 4, S[4]);
  }
  if (type === 8) {
    box(fx - 5, fy - 3, 6, 2, BRASS);
    box(fx - 4, fy - 3, 2, 1, BRASS_LIGHT);
  }
}

function skirt(D: DemonLook, B: string[]): void {
  if (![5, 9, 11].includes(D.bottom)) return;
  const end = ({ 5: 83, 9: 76, 11: 98 } as Record<number, number>)[D.bottom];
  poly(INK, [30, 65, 47, 65, 51, 72, 56, end - 1, 47, end - 3, 41, end, 36, end - 2, 24, end, 27, 73]);
  poly(B[2], [31, 66, 46, 66, 50, 73, 54, end - 3, 47, end - 5, 40, end - 2, 36, end - 4, 26, end - 2, 29, 73]);
  for (let i = 0; i < 4; i++) {
    const x = 30 + i * 5;
    line(B[i % 2 ? 1 : 3], [x, 69, x + (i - 2) * 2, end - 4]);
  }
  if (D.bottom === 11) poly(B[0], [43, 78, 49, 94, 47, 98, 45, 86]);
  if (D.bottom === 9) line(B[4], [28, 74, 38, 74, 48, 72]);
}

function strap(x: number, y: number, endX: number, endY: number, A: string[]): void {
  line(INK, [x, y, endX, endY], 4);
  line(A[1], [x + 1, y, endX + 1, endY], 2);
  line(A[3], [x, y, endX, endY]);
}

function body(D: DemonLook, cls: string, T: string[], B: string[], sk: SkinTone): { left: number; right: number } {
  const femme = D.gender === 'female';
  const l = cls === 'oni' ? 25 : femme ? 30 : 28;
  const r = cls === 'oni' ? 56 : femme ? 49 : 52;
  poly(INK, [l, 42, 36, 37, 44, 36, r, 40, r + 2, 46, r - 2, 54, 46, 65, 48, 71, 31, 72, 29, 67, 31, 57, l - 2, 48]);
  poly(sk.base, [l + 1, 43, 36, 39, 44, 38, r - 1, 41, r, 47, 45, 63, 46, 68, 32, 70, 31, 65, 33, 57, l, 47]);
  poly(sk.sh1, [42, 38, r - 1, 41, r, 47, 44, 54, 43, 59, 45, 65, 40, 69, 36, 60, 38, 54]);
  poly(sk.hi, [l + 1, 44, 35, 41, 38, 42, 36, 48, 31, 49, l, 47]);
  if (!D.top) {
    line(sk.sh1, [32, 51, 36, 52, 42, 50]);
    line(sk.sh1, [37, 55, 36, 60]);
    line(sk.hi, [38, 55, 40, 55]);
  }
  const type = D.top;
  const end = ({ 2: 55, 4: 61, 5: 62, 10: 56, 11: 62, 12: 54 } as Record<number, number>)[type] || 66;
  if (type) {
    const start = type === 12 ? 48 : type === 11 ? 45 : 40;
    const loose = type === 4 ? 3 : 0;
    poly(T[1], [l - 1 - loose, start + 3, 35, start, 38, start + 2, 43, start - 2, r + loose, start + 1, r + loose, 48, 46, end - 1, 34, end + 2, 29 - loose, end, 31, 53, l - 1 - loose, 48]);
    poly(T[2], [l, start + 3, 34, start, 37, start + 3, 41, start, 47, start, 47, 48, 42, 54, 43, end - 1, 34, end, 31, end - 1, 33, 54, l, 48]);
    poly(T[3], [l + 1, start + 4, 34, start + 2, 36, start + 4, 34, 48, 30, 49, l, 48]);
    line(T[3], [32, end - 2, 36, end - 1, 41, end - 2]);
    line(T[0], [37, 49, 40, 50, 45, 48]);
    if (type === 2) {
      line(T[4], [34, 42, 34, 49]);
      line(T[4], [40, 42, 40, 48]);
      poly(T[1], [30, 39, 34, 37, 40, 39, 38, 43]);
    }
    if (type === 3) for (let y = 44; y < end; y += 3) for (let x = 33; x < 43; x += 3) box(x, y + (x % 2), 1, 1, sk.base);
    if (type === 4) stamp(34, 46, ['.xxx.', 'xx.xx', 'x.x.x', '.xxx.'], { x: D.liningCol });
    if (type === 5) {
      strap(31, 42, 44, 58, ramp(D.liningCol));
      line(BRASS, [31, 58, 42, 56]);
    }
    if (type === 6) for (let i = 0; i < 4; i++) line(T[3], [34 + i * 2, 44, 34 + i * 2, 57]);
    if (type === 7) {
      poly(T[1], [34, 37, 44, 36, 46, 41, 36, 43]);
      line(T[4], [34, 38, 42, 37]);
    }
    if (type === 8) line(T[4], [30, 42, 29, 47, 32, 51]);
    if (type === 9) {
      line(T[3], [37, 41, 37, 48]);
      [43, 46, 49].forEach((y) => box(38, y, 1, 1, BRASS));
    }
    if (type === 10) {
      line(T[3], [32, 47, 36, 40]);
      line(T[4], [38, 40, 43, 45]);
    }
    if (type === 11) for (let y = 47; y < end; y += 3) line(T[3], [32, y, 39, y + 1, 44, y - 1]);
    if (type === 12) line(T[4], [30, 49, 36, 50, 45, 47]);
  }
  if (D.holster !== 3) {
    poly(INK, [30, 64, 47, 62, 49, 66, 32, 69, 29, 68]);
    line('#69493d', [30, 65, 47, 63], 2);
    if (D.holster === 0) {
      for (const x of [28, 47]) {
        poly(INK, [x, 66, x + 4, 65, x + 5, 71, x + 2, 77, x, 76]);
        line('#946647', [x + 1, 67, x + 3, 68, x + 2, 74]);
        box(x + 1, 65, 3, 1, BRASS);
      }
      line(B[3], [28, 79, 35, 78]);
      line(B[3], [47, 78, 53, 77]);
    } else if (D.holster === 1) {
      for (let i = 0; i < 5; i++) box(31 + i * 3, 65 - Math.floor(i / 2), 1, 1, BRASS_LIGHT);
    } else {
      line(SILVER, [33, 68, 37, 71, 42, 70, 46, 66]);
      line(B[3], [36, 68, 39, 70, 45, 67]);
    }
    box(35, 64, 5, 3, BRASS);
    box(36, 65, 3, 1, INK);
  }
  return { left: l, right: r };
}

function chestDetail(D: DemonLook, T: string[]): void {
  if (D.top === 8) line(T[4], [32, 55, 33, 57, 35, 58]);
  if (!D.sigil) return;
  const marks: (string[] | null)[] = [
    null,
    ['.xxx.', 'xx.xx', 'x.x.x', '.xxx.'],
    ['x..x.', 'xx.x.', 'x..xx', '...x.'],
    ['..x.x', '.x.x.', 'x..x.', '..x..'],
    ['xx...', 'x.x..', '.xxx.', '..x.x', '...xx'],
  ];
  const m = marks[D.sigil];
  if (m) stamp(34, 55, m, { x: D.sigilCol });
}

function jacket(D: DemonLook, C: string[], L: string[], l: number, r: number): void {
  const a = D.coat;
  if (!a) return;
  const len = COAT_LENGTHS[a];
  const end = 60 + len;
  const wide = [3, 4, 10].includes(a) ? 3 : 0;
  poly(INK, [l - 1 - wide, 40, 33, 38, 36, 40, 33, 49, 33, 58, 31, end - 3, 25, end, 26, 67, 25, 50, l - 4 - wide, 48]);
  poly(C[2], [l - wide, 41, 32, 39, 34, 41, 31, 49, 31, 60, 30, end - 4, 27, end - 2, 28, 65, 26, 49, l - 2 - wide, 47]);
  poly(C[3], [l - wide, 41, 32, 39, 33, 41, 30, 45, l - 2 - wide, 47]);
  line(L[2], [32, 42, 30, 50, 30, 57, 28, end - 4]);
  poly(INK, [42, 39, r - 1, 38, r + 4 + wide, 42, r + 3 + wide, 48, 50, 56, 48, 64, 52, end - 1, 45, end - 5, 42, 66, 44, 55, 42, 47, 39, 43]);
  poly(C[1], [43, 40, r, 40, r + 2 + wide, 43, r + 1 + wide, 48, 49, 55, 47, 65, 50, end - 4, 46, end - 7, 44, 66, 46, 54, 43, 46, 41, 43]);
  poly(C[2], [43, 40, r, 40, r + 1, 43, r, 47, 48, 52, 46, 51, 42, 44]);
  poly(C[3], [44, 40, r - 1, 41, r - 1, 43, 46, 46, 43, 44]);
  line(L[2], [41, 42, 45, 49, 46, 54, 44, 66, 47, end - 7]);
  if (a === 1 || a === 8) {
    poly(C[4], [32, 38, 35, 39, 35, 42, 31, 47, 32, 42, 29, 42]);
    poly(C[3], [42, 39, 47, 38, 46, 43, 48, 44, 45, 48, 42, 44]);
  }
  if (a === 2) {
    line(SILVER, [42, 44, 46, 49, 45, 58]);
    box(46, 50, 1, 2, BRASS);
  }
  if (a === 3) {
    for (let i = 0; i < 3; i++) {
      box(l - 3 + i, 59, 1, 6, C[i % 2 ? 0 : 3]);
      box(r - 2 + i, 59, 1, 6, C[i % 2 ? 0 : 3]);
    }
  }
  if (a === 4) {
    box(r - 5, 51, 5, 5, C[0]);
    line(C[4], [r - 6, 51, r - 1, 50]);
  }
  if (a === 5) for (const x of [26, 29, 46, 49]) poly(C[1], [x, end - 6, x + 3, end - 4, x, end + 1]);
  if (a === 6) {
    for (let y = 47; y < end - 3; y += 4) {
      box(27, y, 4, 1, L[1]);
      box(46, y - 1, 3, 1, L[1]);
    }
    line(C[4], [29, 45, 28, end - 4]);
  }
  if (a === 7) {
    for (const [x, y] of [[29, 40], [32, 39], [43, 39], [46, 38], [49, 40]]) {
      poly('#dbcebc', [x - 2, y, x + 2, y - 1, x + 4, y + 1, x, y + 5]);
      box(x, y, 2, 1, BONE);
    }
  }
  if (a === 8) {
    [54, 59, 64].forEach((y) => box(46, y, 1, 1, BRASS_LIGHT));
    line(C[4], [48, 70, 50, end - 5]);
  }
  if (a === 9) for (const x of [30, 46]) for (let y = 43; y < end - 2; y += 3) box(x, y, 1, 2, BONE);
  if (a === 10) {
    poly(C[0], [28, 40, 37, 38, 44, 38, 53, 41, 55, 49, 49, 49, 43, 45, 36, 46, 29, 51, 24, 49]);
    poly(C[3], [28, 41, 36, 39, 43, 39, 52, 42, 52, 45, 44, 42, 37, 43, 28, 47]);
    line(L[2], [25, 48, 32, 44, 38, 44, 44, 43, 52, 47]);
  }
  if (a === 11) {
    line(BONE, [26, 62, 31, 61]);
    line(BRASS, [26, 64, 31, 63]);
  }
  if (a === 12) {
    poly(SILVER, [r - 4, 40, r + 1, 38, r + 6, 42, r + 5, 46, r, 46]);
    poly(C[3], [r - 3, 41, r + 1, 40, r + 4, 42, r + 3, 44, r, 44]);
  }
}

function mantles(cls: string, D: DemonLook, A: string[], l: number, r: number): void {
  const v = D.regalia || 0;
  if (cls === 'oni') {
    const side = (x: number, far: boolean) => {
      const rows = far && v === 2 ? 2 : 4;
      for (let k = 0; k < rows; k++) {
        const y = 40 + k * 2;
        poly(INK, [x - (k % 2), y, x + 7, y - 2, x + 10, y, x + 9, y + 3, x, y + 4]);
        line(A[1], [x + 1, y + 1, x + 7, y - 1, x + 8, y], 2);
        line(A[3], [x + 1, y + 1, x + 6, y - 1]);
        box(x + 3, y + 1, 1, 2, BRASS_LIGHT);
        box(x + 6, y, 1, 2, BRASS);
      }
    };
    side(l - 4, true);
    side(r - 2, false);
    if (v === 0) {
      for (let k = 0; k < 3; k++) {
        line(A[1], [31, 65 + k * 3, 36, 66 + k * 3], 2);
        line(A[3], [31, 65 + k * 3, 36, 66 + k * 3]);
      }
    }
    if (v === 2) {
      for (let i = 0; i < 9; i++) {
        const x = l + 2 + i * 2;
        const y = 42 + Math.round(Math.sin((i / 8) * Math.PI) * 4);
        box(x, y, 3, 2, i % 2 ? BONE : A[2]);
      }
      tassel(r - 3, 47, A);
    }
  } else if (cls === 'vampire') {
    const width = v === 1 ? 5 : 0;
    for (const side of [-1, 1]) {
      g!.save();
      g!.translate(side < 0 ? 34 : 45, 40);
      g!.scale(side, 1);
      poly(INK, [0, 1, 4, -7, 11 + width, -15, 10 + width, -7, 14 + width, -4, 9, 1, 6, 6, 2, 5]);
      poly(A[1], [1, 1, 7, -8, 10 + width, -12, 8 + width, -6, 12 + width, -4, 7, 1, 5, 4]);
      line(A[3], [1, 1, 6, -6, 10 + width, -12]);
      if (v === 1) line(A[0], [8, -5, 9, 0]);
      g!.restore();
    }
    line(BRASS, [32, 41, 38, 47, 48, 41]);
    pin(37, 46, D.accent || D.liningCol);
    if (v === 0) line(A[3], [38, 49, 37, 53, 38, 55]);
    if (v === 2) for (let i = 0; i < 7; i++) box(32 + i * 2, 43 + Math.round(Math.sin((i / 6) * Math.PI) * 3), 1, 2, BONE);
  } else if (cls === 'djinn') {
    line(BRASS, [l + 1, 41, 36, 44, 40, 45, 45, 43, r - 1, 39], 2);
    line(BRASS_LIGHT, [l + 2, 41, 36, 43, 40, 44]);
    pin(38, 44, D.accent || D.liningCol);
    if (v === 0) {
      line(BRASS, [46, 62, 49, 68]);
      stamp(47, 67, ['..bb..', '..gg..', '.baa.b', 'bllagb', 'baas..', '.bb...'], { a: A[2], l: A[4], g: BRASS_LIGHT, b: BRASS, s: A[0] });
    }
    if (v === 1) {
      for (let i = 0; i < 3; i++) {
        for (const x of [l - 1, r - 2]) {
          line(BRASS, [x, 41 + i * 2, x + 6, 40 + i * 2], 2);
          box(x + 1, 41 + i * 2, 2, 1, BRASS_LIGHT);
          box(x + 4, 40 + i * 2, 1, 1, A[2]);
        }
      }
    }
    if (v === 2) {
      stamp(36, 48, ['g..g..g', '.gblbg.', '..lal..', 'glawalg', '..lal..', '.gblbg.', 'g..g..g'], { g: BRASS, b: A[1], a: A[2], l: A[4], w: BONE });
    }
  } else {
    const strapLeft = l + 2;
    strap(strapLeft, 42, 46, 63, ramp('#76503e'));
    for (let i = 0; i < 6; i++) {
      const x = strapLeft + Math.round(((46 - strapLeft) * i) / 7);
      const y = 44 + i * 3;
      stamp(x - 1, y, ['.gk', 'gbk', 'bs.'], { g: BRASS_LIGHT, b: BRASS, k: INK, s: LEATHER_DARK });
    }
    if (v === 0) stamp(r - 9, 41, ['..g..', 'gbabg', '.bab.', '.b.b.'], { g: BRASS_LIGHT, b: BRASS, a: A[2] });
    if (v === 1) {
      poly(INK, [40, 39, 47, 37, r + 4, 40, r + 6, 45, r, 49, 45, 46, 39, 43]);
      poly('#68404b', [41, 40, 47, 38, r + 3, 41, r + 4, 44, r, 47, 45, 44]);
      line(A[3], [41, 41, 46, 44, r, 46, r + 3, 44]);
      pin(r - 2, 42, A[1]);
      box(42, 61, 6, 3, BRASS);
      box(43, 62, 4, 1, INK);
    }
    if (v === 2) {
      poly(A[1], [30, 38, 37, 40, 47, 37, 48, 40, 40, 43, 34, 48, 32, 43]);
      line(A[3], [31, 39, 36, 41, 44, 39]);
    }
  }
}

const HAIR_SPECS: [number, number, number, number, number][] = [
  [5, 5, 7, 9, 0], [4, 6, 9, 7, 1], [4, 4, 6, 13, 2], [6, 4, 5, 3, 3],
  [4, 5, 11, 13, 4], [3, 1, 2, 2, 5], [4, 3, 3, 4, 6], [4, 5, 4, 4, 7],
  [5, 3, 4, 10, 8], [4, 4, 11, 22, 9], [4, 6, 7, 8, 10], [8, 4, 3, 2, 11],
  [1, 0, 1, 0, 12], [3, 3, 2, 1, 13], [4, 5, 3, 2, 14], [5, 3, 4, 4, 15],
];

function hairBack(D: DemonLook, H: string[], tip: string): void {
  const h = HAIR_SPECS[D.hair] || HAIR_SPECS[0];
  const rear = h[3];
  const type = D.hair;
  if (rear > 2) {
    poly(INK, [39, 21, 48, 18, 53, 22, 54, 28, 52, 30 + rear, 48, 28 + rear, 46, 33 + rear, 40, 30 + rear, 38, 29]);
    poly(H[1], [41, 23, 48, 20, 52, 23, 52, 28, 51, 28 + rear, 48, 26 + rear, 46, 30 + rear, 42, 29 + rear]);
    line(H[3], [49, 24, 50, 29, 48, 28 + rear]);
    line(tip, [46, 29 + rear, 48, 26 + rear, 49, 27 + rear]);
  }
  if (type === 6 || type === 7) {
    const xs = type === 6 ? [49] : [34, 50];
    for (const x of xs) {
      const dx = x < 40 ? -1 : 1;
      poly(INK, [x - 2, 20, x + 3, 16, x + dx * 7, 18, x + dx * 8, 23, x + dx * 6, 34, x + dx * 7, 38, x + dx * 3, 36, x + dx * 2, 28]);
      line(H[2], [x, 19, x + dx * 4, 18, x + dx * 6, 22, x + dx * 4, 32], 3);
      line(tip, [x + dx * 4, 33, x + dx * 6, 35]);
      box(x, 19, 2, 2, BRASS_LIGHT);
    }
  }
  if (type === 8) {
    for (let i = 0; i < 4; i++) {
      const x = 44 + i * 2;
      for (let j = 0; j < 5; j++) box(x + (j % 2), 26 + (i % 2) + j * 2, 2, 3, j % 2 ? H[1] : H[3]);
      box(x, 36 + (i % 2), 2, 2, tip);
    }
  }
}

function horns(D: DemonLook, cls: string): void {
  if (D.horns === 7) return;
  const H = ramp(D_DATA.hornColors[D.hornCol] || '#c8b9a2');
  for (const side of [-1, 1]) {
    const x = side < 0 ? 34 : 47;
    g!.save();
    g!.translate(x, 21);
    g!.scale(side, 1);
    let shape: number[];
    let edge: number[];
    let tip: number[];
    switch (D.horns) {
      case 1:
        shape = [-2, 1, 1, -4, 3, -9, 5, -11, 5, -5, 3, 1];
        edge = [0, -1, 3, -6, 4, -9];
        tip = [3, -6, 4, -9];
        break;
      case 2:
        shape = [-2, 1, 0, -5, 4, -9, 9, -9, 12, -6, 12, -2, 9, 2, 6, 1, 6, -3, 8, -4, 8, -1, 10, -4, 8, -6, 5, -6, 3, 0];
        edge = [0, -1, 3, -6, 6, -8, 9, -8, 11, -5, 10, -2];
        tip = [7, 0, 7, -2];
        break;
      case 3:
        shape = [-1, 0, -2, -5, 0, -4, 2, -12, 4, -7, 6, -9, 5, -2, 2, 1];
        edge = [0, -2, 2, -8, 3, -9];
        tip = [2, -10, 2, -8];
        break;
      case 4:
        if (side > 0) {
          shape = [-2, 0, 0, -5, 4, -4, 3, 0];
          edge = [0, -4, 3, -4];
          tip = [0, -4, 2, -4];
        } else {
          shape = [-2, 1, -1, -3, 5, -6, 10, -10, 13, -14, 12, -8, 8, -3, 3, 1];
          edge = [0, -2, 5, -5, 9, -8, 12, -12];
          tip = [9, -8, 12, -12];
        }
        break;
      case 0:
        shape = [-2, 1, -1, -3, 5, -6, 10, -10, 13, -14, 12, -8, 8, -3, 3, 1];
        edge = [0, -2, 5, -5, 9, -8, 12, -12];
        tip = [9, -8, 12, -12];
        break;
      case 5:
        shape = [-2, 1, -1, -6, 1, -13, 3, -18, 4, -10, 3, -3, 2, 1];
        edge = [0, -1, 1, -9, 3, -15];
        tip = [2, -12, 3, -16];
        break;
      default:
        shape = [-2, 0, 0, -3, 6, -3, 12, -6, 16, -12, 16, -7, 13, -2, 8, 1, 3, 2];
        edge = [1, -2, 7, -2, 12, -5, 15, -9];
        tip = [13, -6, 15, -9];
    }
    poly(INK, shape);
    line(H[2], edge, 2);
    line(H[4], tip);
    box(0, -1, 3, 2, H[1]);
    if (cls === 'demon' && D.regalia === 1) {
      line(BRASS, [1, -3, 3, -1]);
      box(1, -3, 1, 1, BRASS_LIGHT);
    }
    g!.restore();
  }
  if (D.horns === 3) {
    poly(INK, [38, 19, 40, 9, 42, 17, 45, 13, 44, 20]);
    line(H[3], [39, 18, 40, 12]);
  }
}

function hairFront(D: DemonLook, H: string[], tip: string): void {
  const type = D.hair;
  const h = HAIR_SPECS[type] || HAIR_SPECS[0];
  const y = 19 - h[0];
  const fringe = h[1];
  poly(INK, [31, 22, 31, 19, 35, y + 1, 40, y - 1, 48, y, 52, y + 4, 53, 24, 51, 28, 49, 27, 47, 24, 43, 22, 38, 23, 34, 25, 33, 23]);
  poly(H[2], [32, 21, 35, y + 2, 40, y, 47, y + 1, 51, y + 4, 51, 24, 49, 25, 46, 22, 42, 21, 36, 23, 34, 22]);
  poly(H[3], [33, 20, 36, y + 2, 41, y, 45, y + 1, 40, y + 3, 37, 20]);
  if (fringe) {
    const sections = type === 4 ? [1, 4, 1] : type === 14 ? [6, 3, 1] : type === 2 ? [1, 1, 4] : [fringe, Math.max(1, fringe - 2), 2];
    sections.forEach((length, i) => {
      const x = 32 + i * 4;
      poly(H[i === 0 ? 3 : 2], [x, 19, x + 5, 18, x + 4, 21, x - 1, 21 + length, x + 1, 21]);
      box(x, 20 + length, 1, 1, tip);
    });
  }
  if ([0, 1, 3, 10, 11, 14].includes(type)) {
    for (let i = 0; i < (type === 11 ? 6 : 3); i++) {
      const x = 34 + i * 3;
      const y0 = y + (i % 2);
      const hh = type === 11 || type === 3 ? 5 : 2;
      poly(i % 2 ? H[2] : H[3], [x - 2, y0 + 4, x + 2, y0 - hh, x + 3, y0 + 2, x + 6, y0, x + 2, y0 + 5]);
    }
  }
  if ([4, 9, 10].includes(type)) {
    line(H[1], [48, 21, 50, 23, 49, 24 + h[2]], 3);
    line(H[3], [48, 21, 49, 25, 48, 22 + h[2]]);
    box(49, 23 + h[2], 2, 2, tip);
  } else if (type === 8 || type === 15) {
    for (let i = 0; i < 7; i++) {
      const x = 32 + i * 3;
      const yy = 19 - (i < 4 ? i : 6 - i);
      box(x, yy, 4, 3, H[1]);
      line(H[3], [x, yy + 1, x + 2, yy]);
      if (i % 2) box(x + 1, yy + 2, 2, 1, tip);
    }
  } else if (type === 12) {
    for (let i = 0; i < 5; i++) box(35 + i * 3, 18 + (i % 2), 1, 1, H[4]);
    box(47, 21, 2, 1, tip);
  } else if (type === 5 || type === 13) {
    line(H[4], [34, 19, 39, 16, 46, 16]);
    line(tip, [47, 19, 50, 20]);
  } else {
    poly(H[1], [47, 20, 52, 21, 52, (27 + h[2] / 2) | 0, 49, 25, 48, 27, 48, 23]);
    box(50, 25, 1, 2, tip);
  }
}

function face(D: DemonLook, cls: string, sk: SkinTone, H: string[], A: string[]): void {
  const ex = D.eye;
  const ec = D_DATA.eyeColors[D.eyeColor];
  const far = D.eye2 >= 0 ? D_DATA.eyeColors[D.eye2] : ec;
  poly(INK, [34, 37, 33, 32, 31, 31, 31, 28, 33, 25, 32, 22, 35, 18, 44, 17, 49, 19, 51, 24, 50, 29, 47, 33, 44, 36, 43, 40, 37, 41]);
  poly(sk.sh1, [35, 35, 34, 31, 32, 30, 33, 28, 34, 27, 34, 22, 37, 19, 44, 19, 48, 21, 49, 25, 47, 31, 43, 35, 42, 39, 38, 40]);
  poly(sk.base, [34, 23, 38, 20, 43, 20, 46, 22, 45, 25, 44, 29, 41, 33, 39, 35, 35, 34, 35, 31, 32, 30, 35, 28]);
  poly(sk.hi, [35, 23, 38, 21, 42, 21, 43, 22, 39, 23, 35, 25]);
  poly(sk.hi, [39, 29, 42, 27, 44, 27, 42, 30, 40, 31, 37, 31]);
  if (D.ears) {
    const length = [2, 4, 7, 6][D.ears];
    const x = 47;
    poly(sk.sh2, [x, 26, x + length, 22, x + length - 1, 26, x + 2, 30, x, 30]);
    line(D.ears === 3 ? A[2] : sk.hi, [x + 1, 26, x + length - 1, 23]);
    if (D.ears === 3) line(sk.base, [50, 27, 53, 26]);
  } else {
    box(47, 26, 3, 3, sk.base);
    box(48, 27, 1, 1, sk.hi);
  }
  line(sk.sh2, [33, 27, 36, 27]);
  line(INK, [39, 27, 43, 26]);
  box(34, 27, 2, 1, far);
  box(39, 27, 3, 1, ec);
  box(39, 27, 1, 1, BONE);
  const brow =
    [
      [33, 25, 35, 25, 39, 25, 43, 24],
      [34, 24, 36, 25, 39, 24, 43, 23],
      [33, 25, 36, 26, 39, 26, 44, 24],
      [33, 25, 36, 25, 39, 25, 43, 25],
      [33, 24, 36, 26, 38, 26, 43, 23],
      [33, 26, 35, 25, 39, 25, 44, 24],
    ][ex] || [33, 25, 35, 25, 39, 25, 43, 24];
  line(H[0], brow.slice(0, 4));
  line(H[0], brow.slice(4));
  if (D.gender === 'female') box(43, 25, 2, 1, INK);
  box(35, 28, 1, 2, sk.hi);
  box(34, 30, 2, 1, sk.sh2);
  const lip = D_DATA.lipCols[D.lip] || sk.sh2;
  line(lip, [35, 32, 38, 32, ex === 1 ? 40 : 39, ex === 1 ? 31 : 32]);
  if (ex === 2) {
    box(35, 32, 5, 2, INK);
    box(35, 32, 4, 1, BONE);
  }
  const fd = D.faceDetail;
  if (fd === 1) {
    line('#a55b63', [41, 24, 40, 28, 38, 30]);
    box(35, 29, 3, 1, '#ac6365');
  }
  if (fd === 2) {
    box(34, 29, 5, 2, '#ccbbad');
    box(35, 29, 2, 1, BONE);
  }
  if (fd === 3) {
    line(A[2], [39, 29, 40, 30, 42, 28]);
    box(34, 28, 1, 1, A[4]);
  }
  if (fd === 4 || cls === 'vampire') {
    box(35, 32, 1, 2, BONE);
    box(39, 32, 1, 1, BONE);
  }
  if (fd === 5) {
    box(48, 28, 1, 2, BRASS_LIGHT);
    box(42, 24, 1, 1, SILVER);
    box(35, 30, 1, 1, SILVER);
  }
  if (fd === 6) line(ec, [41, 28, 41, 31, 40, 32]);
  if (fd === 7) {
    line(BONE, [40, 29, 45, 27]);
    box(34, 27, 2, 1, BONE);
    box(37, 22, 1, 3, BONE);
  }
  if (fd === 8) {
    line(A[2], [44, 29, 42, 30, 43, 32, 41, 34]);
    box(42, 30, 1, 1, A[4]);
  }
  if (D.shades === 1) {
    line('#1b3947', [32, 26, 44, 25], 3);
    line('#62d6d9', [32, 26, 43, 25]);
    box(39, 26, 3, 1, '#c4f0e9');
  }
  if (D.shades === 2) {
    box(33, 26, 3, 2, '#b8374f');
    box(38, 26, 5, 2, '#ba384a');
    box(36, 26, 2, 1, INK);
    box(39, 26, 2, 1, '#f88480');
  }
  if (cls === 'oni') {
    if (D.regalia === 1) {
      poly(INK, [32, 31, 35, 30, 37, 32, 42, 30, 45, 29, 45, 33, 40, 36, 35, 35]);
      poly(A[2], [34, 31, 37, 33, 41, 31, 44, 30, 43, 33, 39, 35, 36, 34]);
      box(37, 33, 4, 1, INK);
    }
    line(BONE, [33, 31, 33, 29]);
    line(BONE, [41, 32, 43, 29]);
    box(42, 30, 1, 2, BRASS);
  }
  hairFront(D, H, D_DATA.hairColors[D.hairTip] || H[3]);
  if (cls === 'djinn' && D.regalia === 1) {
    line(BRASS, [32, 23, 39, 22, 46, 20]);
    pin(36, 21, A[3]);
  }
  if (cls === 'vampire' && D.regalia === 2) {
    box(48, 28, 2, 2, BRASS);
    line(A[2], [48, 30, 48, 33]);
  }
}

function arm(D: DemonLook, sk: SkinTone, C: string[], T: string[], A: string[], cls: string, side: number, pose: number): void {
  const bare = !D.coat && [0, 5, 6, 8, 10, 12].includes(D.top);
  const isNear = side === 1;
  const far = cls === 'oni' ? 25 : 29;
  const sx = isNear ? (cls === 'oni' ? 54 : D.gender === 'female' ? 49 : 51) : far;
  const elbowX = sx + (isNear ? 4 : -4);
  const elbowY = isNear ? 54 : 51;
  const handX = isNear ? (pose === 1 ? 41 : pose === 2 ? 37 : 48) : pose === 2 ? 17 : pose === 1 ? 25 : 22;
  const handY = isNear ? (pose === 1 ? 52 : pose === 2 ? 57 : 65) : pose === 2 ? 47 : pose === 1 ? 58 : 65;
  const cloth = bare ? [sk.sh2, sk.sh1, sk.base, sk.hi, sk.hi] : D.coat ? C : T;
  poly(INK, [sx - 4, 42, sx, 40, sx + 3, 42, elbowX + 3, elbowY - 1, elbowX + 2, elbowY + 4, handX + 3, handY + 2, handX - 3, handY + 1, elbowX - 3, elbowY, sx - 4, 49]);
  poly(cloth[1], [sx - 3, 43, sx, 41, sx + 2, 43, elbowX + 2, elbowY, elbowX + 1, elbowY + 3, handX + 1, handY, handX - 2, handY - 1, elbowX - 2, elbowY, sx - 2, 48]);
  poly(cloth[2], [sx - 3, 43, sx, 42, sx + 2, 44, elbowX, elbowY, elbowX - 2, elbowY - 1, sx - 2, 47]);
  line(cloth[3], [sx - 3, 44, sx - 2, 43, sx + 1, 42]);
  line(cloth[3], [elbowX - 2, elbowY + 1, elbowX, elbowY, elbowX + 2, elbowY]);
  line(cloth[2], [elbowX, elbowY + 3, handX - 1, handY - 2], 2);
  if (isNear && cls === 'oni') {
    poly(INK, [sx - 5, 41, sx - 1, 38, sx + 4, 38, sx + 7, 42, sx + 8, 46, sx + 3, 49, sx - 3, 47]);
    for (let i = 0; i < 3; i++) {
      line(i === 0 ? A[3] : A[2], [sx - 3, 41 + i * 2, sx + 2, 40 + i * 2, sx + 5, 41 + i * 2], 2);
      box(sx, 41 + i * 2, 1, 1, BRASS_LIGHT);
    }
  }
  if (isNear && cls === 'demon') {
    line(BRASS, [sx - 3, 43, sx, 42, sx + 2, 42]);
    box(sx + 1, 44, 1, 1, BRASS_LIGHT);
  }
  const glove = D.gloves === 1 ? ramp('#c2b9ae') : D.gloves === 0 ? ramp('#403743') : [sk.sh2, sk.sh1, sk.base, sk.hi, sk.hi];
  poly(INK, [handX - 3, handY - 3, handX, handY - 5, handX + 3, handY - 2, handX + 3, handY + 2, handX + 1, handY + 4, handX - 3, handY + 2]);
  poly(glove[2], [handX - 2, handY - 2, handX, handY - 4, handX + 2, handY - 2, handX + 2, handY + 1, handX, handY + 3, handX - 2, handY + 1]);
  line(glove[4], [handX - 2, handY, handX, handY - 1, handX + 1, handY - 1]);
  if (D.gloves === 0) {
    box(handX - 2, handY + 1, 3, 1, sk.base);
    box(handX, handY + 2, 2, 1, sk.hi);
  }
  if (D.gloves === 1) {
    line(glove[0], [handX - 2, handY - 2, handX + 2, handY - 3]);
    line(glove[0], [handX - 1, handY + 1, handX + 2, handY]);
  }
  if (cls === 'djinn') {
    box(handX - 2, handY - 5, 5, 2, BRASS);
    box(handX, handY - 5, 2, 1, BRASS_LIGHT);
    const x = handX + (isNear ? 4 : -6);
    poly(A[2], [x, handY + 2, x - 2, handY - 2, x + 1, handY - 6, x, handY - 10, x + 3, handY - 8, x + 4, handY - 12, x + 5, handY - 6, x + 2, handY - 3, x + 3, handY]);
    line(A[4], [x, handY - 1, x + 1, handY - 4, x + 2, handY - 6]);
  }
  if (!isNear && cls === 'demon') {
    g!.save();
    g!.translate(handX, handY);
    if (pose !== 2) g!.transform(0, -1, 1, 0, 0, 0);
    stamp(
      -14,
      -4,
      [
        '...g.......k....',
        'kkkgggggggkk....',
        'kllllllbbsbbk...',
        'kssssssggksbk...',
        '..bbb..kkk.aek..',
        '.........kkaek..',
        '..........kekk..',
      ],
      { k: INK, l: SILVER, s: '#514854', g: BRASS_LIGHT, b: BRASS, e: sk.base, a: '#734e41' },
    );
    g!.restore();
  }
}

function motes(D: DemonLook, t: number, cls: string, A: string[]): void {
  if (!D.aura) return;
  const n = D.aura === 2 ? 11 : 5;
  for (let i = 0; i < n; i++) {
    const u = (i * 0.279 + t * 0.12) % 1;
    const sgn = i % 2 ? 1 : -1;
    const x = Math.round(40 + sgn * (22 + (i % 3) * 4 + Math.sin(u * 6 + i) * 3));
    const y = Math.round(90 - u * 66);
    if (cls === 'djinn' && D.aura === 2) {
      poly(A[1], [x, y + 3, x - 1, y, x + 2, y - 2, x + 2, y - 5, x + 4, y - 3, x + 3, y, x + 1, y + 2]);
      box(x + 1, y, 1, 1, A[4]);
    } else if (cls === 'vampire' && D.aura === 2 && i % 3 === 0) {
      stamp(x - 2, y, ['a...a', '.ala.', '..s..'], { a: A[2], l: A[3], s: A[1] });
    } else {
      box(x, y, 1, 2, A[2]);
      if (i % 3 === 0 && D.aura === 2) {
        box(x - 1, y, 3, 1, A[3]);
        box(x, y, 1, 1, A[4]);
      }
    }
  }
}

export function drawRosterSprite(
  canvas: HTMLCanvasElement | null,
  look: DemonLook,
  classId: string,
  t = 0,
  pose = 0,
): void {
  if (!canvas || !look) return;
  if (!spriteCanvas) {
    spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = SW;
    spriteCanvas.height = SH;
    g = spriteCanvas.getContext('2d')!;
  }
  g!.setTransform(1, 0, 0, 1, 0, 0);
  g!.clearRect(0, 0, SW, SH);
  g!.imageSmoothingEnabled = false;

  const D = look;
  const cls = classId === 'gunslinger' ? 'demon' : classId;
  const sk = D_DATA.skins[D.skin] || D_DATA.skins[0];
  const C = ramp(D.coatCol);
  const L = ramp(D.liningCol);
  const T = ramp(D.topCol);
  const B = ramp(D.botCol);
  const S = ramp(D.shoeCol);
  const H = ramp(D_DATA.hairColors[D.hairColor]);
  const A = ramp(D.accent || D.liningCol);
  const p = Math.abs(Math.trunc(pose)) % 3;
  const bob = Math.sin(t * 2.7) > 0.68 ? 1 : 0;

  motes(D, t, cls, A);
  haloAndWings(D, t, A);
  tail(D, t, sk, A);
  coatBack(D, C, L, cls);
  leg(D, B, sk, false);
  shoe(D, S, sk, false);
  leg(D, B, sk, true);
  shoe(D, S, sk, true);
  skirt(D, B);
  g!.save();
  g!.translate(0, bob);
  arm(D, sk, C, T, A, cls, -1, p);
  const bodyWidth = body(D, cls, T, B, sk);
  jacket(D, C, L, bodyWidth.left, bodyWidth.right);
  hairBack(D, H, D_DATA.hairColors[D.hairTip]);
  horns(D, cls);
  mantles(cls, D, A, bodyWidth.left, bodyWidth.right);
  chestDetail(D, T);
  arm(D, sk, C, T, A, cls, 1, p);
  face(D, cls, sk, H, A);
  g!.restore();

  const out = canvas.getContext('2d');
  if (!out) return;
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.clearRect(0, 0, canvas.width, canvas.height);
  out.imageSmoothingEnabled = false;
  out.drawImage(spriteCanvas, 0, 0, SW, SH, 0, 0, canvas.width, canvas.height);
  out.restore();
}

export function drawHiBitDemon(canvas: HTMLCanvasElement | null, t: number, look: DemonLook = demon): void {
  drawRosterSprite(canvas, look, session.selectedClass, t, session.demonPose);
}

function drawBasePortrait(canvas: HTMLCanvasElement, react: PortraitReaction, lookDir: number): void {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const D = demon;
  const F = D.gender === 'female';
  const sk = D_DATA.skins[D.skin];
  const EX = D.eye;
  const H0 = D.hair;
  const hc = D_DATA.hairColors[D.hairColor];
  const hs = shadeHex(hc, -30);
  const hh = shadeHex(hc, 34);
  const tc = D_DATA.hairColors[D.hairTip];
  const ec = D_DATA.eyeColors[D.eyeColor];
  const ec2 = D.eye2 >= 0 ? D_DATA.eyeColors[D.eye2] : ec;

  const grad = ctx.createRadialGradient(28, 24, 4, 28, 28, 40);
  grad.addColorStop(0, shadeHex(D.sigilCol || '#f5c542', -150));
  grad.addColorStop(1, '#0c0510');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 56, 56);

  const P = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const long = [0, 1, 2, 4, 7, 8, 9, 10, 14].includes(H0);
  if (D.halo !== 4) {
    const k = D.haloCol;
    P(15, 2, 26, 2, k);
    P(13, 3, 2, 2, k);
    P(41, 3, 2, 2, k);
    if (D.halo === 0) {
      P(20, 0, 2, 2, k);
      P(28, 0, 2, 3, k);
      P(35, 0, 2, 2, k);
    }
    if (D.halo === 1) {
      P(18, 5, 1, 4, k);
      P(37, 5, 1, 3, k);
    }
    if (D.halo === 2) for (let i = 0; i < 5; i++) P(16 + i * 6, 0, 2, 2, k);
    if (D.halo === 3) P(15, 5, 26, 1, k);
  }
  if (long) {
    const L = H0 === 9 ? 44 : H0 === 8 ? 38 : H0 === 10 || H0 === 14 ? 30 : 34;
    P(9, 10, 38, L - 4, hs);
    P(9, L + 4, 38, 3, tc);
  }
  if (H0 === 7) {
    P(5, 16, 7, 30, hc);
    P(44, 16, 7, 30, hc);
    P(5, 44, 7, 3, tc);
    P(44, 44, 7, 3, tc);
  }
  if (H0 === 6) {
    P(42, 10, 7, 26, hc);
    P(42, 34, 7, 3, tc);
  }
  if (D.horns !== 7) {
    const hn = D_DATA.hornColors[D.hornCol];
    const Hn = D.horns;
    if (Hn === 3) {
      for (let k = -2; k <= 2; k++) {
        const h = 4 + (2 - Math.abs(k)) * 2;
        P(28 + k * 5 - 1, 12 - h, 3, h, hn);
      }
    } else {
      [-1, 1].forEach((d) => {
        const bx = d < 0 ? 13 : 39;
        if (Hn === 0) for (let i = 0; i < 8; i++) P(bx + d * i * 0.9, 12 - i, 3, 3, hn);
        else if (Hn === 1) for (let i = 0; i < 4; i++) P(bx + d * (i >> 1), 12 - i * 2, 3, 3, hn);
        else if (Hn === 2) {
          for (let i = 0; i < 6; i++) P(bx + d * (i + Math.sin(i) * 2), 12 - i * 1.2, 3, 3, hn);
          P(bx + d * 8, 3, 3, 3, hn);
        } else if (Hn === 4) {
          if (d < 0) for (let i = 0; i < 8; i++) P(bx - i * 0.9, 12 - i, 3, 3, hn);
          else P(bx, 9, 3, 4, hn);
        } else if (Hn === 5) for (let i = 0; i < 12; i++) P(bx + d * (i >> 3), 12 - i, 3, 2, hn);
        else for (let i = 0; i < 8; i++) P(bx + d * Math.min(i, 5), 12 - (i > 5 ? i * 1.1 : i * 0.3), 3, 3, hn);
      });
    }
  }
  const cc = D.coat === 0 ? D.topCol : D.coatCol;
  P(23, 36, 10, 9, sk.sh1);
  P(8, 46, 40, 10, cc);
  P(11, 42, 34, 6, cc);
  if (D.coat === 5 || D.coat === 10) P(2, 45, 52, 11, cc);
  if (D.coat === 12) {
    P(4, 41, 9, 6, '#8a95a8');
    P(43, 41, 9, 6, '#8a95a8');
  }
  if (D.coat === 4) P(14, 40, 28, 6, cc);
  if (D.coat !== 0) {
    P(22, 44, 12, 12, D.topCol);
    P(20, 44, 2, 12, D.liningCol);
    P(34, 44, 2, 12, D.liningCol);
  }
  const hw = F ? 26 : 28;
  const hx = 28 - hw / 2;
  P(hx, 12, hw, 26, sk.base);
  P(hx + 2, 14, 5, 18, sk.hi);
  P(hx + hw - 4, 16, 4, 20, sk.sh1);
  P(hx + 3, 36, hw - 6, 3, sk.sh1);
  if (D.ears > 0) {
    [-1, 1].forEach((d) => {
      const e0 = d < 0 ? hx : hx + hw;
      const col = D.ears === 3 ? ec : sk.base;
      for (let i = 0; i < (D.ears === 2 ? 5 : 3); i++) {
        P(e0 + d * (i * 2 + 1) - (d < 0 ? 3 : 0), 23 - i * (D.ears === 2 ? 1 : 2), 3, 3, col);
      }
    });
  }
  [18, 32].forEach((x, k) => {
    const col = k ? ec2 : ec;
    if (react === 'hurt') {
      P(x, 23, 6, 2, '#120816');
      P(x + 1, 25, 4, 1, '#c01020');
      return;
    }
    P(x, 22, 6, 5, '#160d1c');
    P(x + 2 + lookDir, 23, 3, 3, col);
    P(x + 2 + lookDir, 23, 1, 1, '#fff');
    if (EX === 0 || EX === 2) P(x, 21, 6, 1, '#0d0612');
    else if (EX === 1) P(x, k ? 19 : 21, 6, 1, '#0d0612');
    else if (EX === 3) P(x, 22, 6, 2, sk.sh1);
    else if (EX === 4) P(x + (k ? 0 : 2), 20, 4, 2, '#0d0612');
    else {
      P(x, 26, 6, 1, sk.sh2);
      P(x + (k ? 5 : -1), 24, 2, 2, '#0d0612');
    }
    if (F && EX !== 5) P(x + (k ? 5 : -1), 23, 1, 2, '#0d0612');
  });
  const fd = D.faceDetail;
  if (fd === 1) {
    P(22, 30, 12, 1, '#c94938');
    P(35, 24, 1, 8, '#c94938');
  } else if (fd === 2) P(23, 29, 10, 3, '#e3dccf');
  else if (fd === 3) {
    P(19, 29, 3, 1, ec);
    P(35, 29, 3, 1, ec);
    P(20, 31, 1, 2, ec);
    P(36, 31, 1, 2, ec);
  } else if (fd === 5) {
    P(19, 20, 1, 2, '#d8e0eb');
    P(37, 20, 1, 2, '#d8e0eb');
    P(hx - 1, 27, 2, 3, '#d8e0eb');
    P(hx + hw - 1, 27, 2, 3, '#d8e0eb');
  } else if (fd === 6) {
    P(19, 28, 1, 6, ec);
    P(37, 28, 1, 6, ec);
  } else if (fd === 7) {
    P(17, 25, 8, 1, '#e8e0d8');
    P(31, 25, 8, 1, '#e8e0d8');
    P(27, 12, 2, 8, '#e8e0d8');
  } else if (fd === 8) {
    P(36, 28, 1, 2, '#ff6b2b');
    P(37, 30, 2, 1, '#ffb347');
    P(35, 32, 1, 3, '#ff6b2b');
  }
  const lc = D.lip > 0 ? D_DATA.lipCols[D.lip] : F || EX === 5 ? '#a8203e' : sk.sh2;
  if (react === 'hurt') P(23, 33, 10, 4, '#e6193c');
  else if (react === 'shoot' || EX === 2) {
    P(23, 32, 10, 5, '#2b0812');
    P(24, 32, 8, 2, '#fff');
  } else if (EX === 1) {
    P(24, 33, 6, 2, lc);
    P(30, 32, 2, 1, lc);
  } else P(24, 33, 8, 2, lc);
  if (fd === 4 && react !== 'hurt') {
    P(24, 35, 1, 2, '#fff');
    P(31, 35, 1, 2, '#fff');
  }
  if (D.shades === 1) {
    P(15, 22, 26, 5, '#4dd2ff');
    P(15, 22, 26, 1, '#c8f2ff');
  } else if (D.shades === 2) {
    P(17, 22, 8, 5, '#e6193c');
    P(31, 22, 8, 5, '#e6193c');
    P(25, 23, 6, 1, '#14101a');
  }
  const cap = H0 === 12 ? 3 : [5, 6, 13].includes(H0) ? 7 : 9;
  P(12, 15 - cap, 32, cap, hc);
  P(14, 16 - cap, 28, 2, hh);
  if (H0 === 3 || H0 === 11) {
    for (let k = -3; k <= 3; k++) {
      const h = (H0 === 11 ? 9 : 6) - Math.abs(k);
      P(28 + k * 4 - 2, 15 - cap - h, 4, h, k % 2 ? hc : hs);
      P(28 + k * 4 - 2, 15 - cap - h, 4, 2, tc);
    }
  } else if (long) {
    for (let i = -14; i <= 10; i += 5) {
      const len = 6 + ((Math.abs(i) * 3) % 7);
      P(28 + i, 13, 4, len, i % 2 ? hs : hc);
      P(28 + i, 11 + len, 4, 2, tc);
    }
    if (H0 === 2) {
      P(12, 13, 3, 12, hc);
      P(41, 13, 3, 12, hc);
    }
    if (H0 === 4) {
      P(12, 13, 3, 26, hc);
      P(41, 13, 3, 26, hc);
    }
  } else if (H0 === 13) P(22, 15 - cap, 2, 5, hs);
  else if (H0 === 15) for (let k = 0; k < 7; k++) P(14 + k * 4, 6 + (k % 2) * 2, 4, 4, k % 2 ? tc : hh);
  if (H0 === 6) P(41, 6, 6, 4, tc);
}

export function drawHudPortrait(
  canvas: HTMLCanvasElement | null,
  react: PortraitReaction = 'normal',
  lookDir = 0,
): void {
  if (!canvas) return;
  if (canvas.id !== 'hudPortraitCanvas' || !rt.gameRunning) {
    drawBasePortrait(canvas, react, lookDir);
    return;
  }
  const t = performance.now() / 1000;
  const hpf = rt.player.hp / rt.player.maxHp;
  let near = 99;
  for (const e of rt.enemies) near = Math.min(near, Math.hypot(e.x - rt.player.x, e.y - rt.player.y));
  let m: 'calm' | 'dead' | 'hurt' | 'grin' | 'scared' | 'rage' | 'angry' = 'calm';
  if (rt.player.hp <= 0) m = 'dead';
  else if (react === 'hurt') m = 'hurt';
  else if (fx.grin > 0 || lv.grin > 0) m = 'grin';
  else if (hpf < 0.3) m = 'scared';
  else if (react === 'shoot') m = 'rage';
  else if (near < 5 || hpf < 0.6) m = 'angry';

  const lk = m === 'calm' || m === 'angry' ? [0, -1, 0, 1, 0, 0][Math.floor(t / 1.1) % 6] : lookDir;
  drawBasePortrait(canvas, m === 'hurt' ? 'hurt' : 'normal', lk);

  const x = canvas.getContext('2d')!;
  const P = (a: number, b: number, w: number, h: number, c: string) => {
    x.fillStyle = c;
    x.fillRect(a, b, w, h);
  };
  const D = demon;
  const sk = D_DATA.skins[D.skin];
  const K = '#0d0612';
  const eyes = !D.shades;
  const blink = t % 4.3 < 0.12 && (m === 'calm' || m === 'angry');
  const mouth = () => P(21, 30, 14, 7, sk.base);

  if (eyes && blink) {
    P(16, 20, 26, 8, sk.base);
    P(18, 25, 6, 1, K);
    P(32, 25, 6, 1, K);
  }
  if (m === 'angry' || m === 'rage' || m === 'grin') {
    P(16, 19, 4, 2, K);
    P(19, 20, 5, 2, K);
    P(32, 20, 5, 2, K);
    P(36, 19, 4, 2, K);
  }
  if (m === 'rage') {
    mouth();
    P(22, 32, 12, 5, '#2b0812');
    P(23, 32, 10, 2, '#fff');
    P(23, 35, 10, 1, '#c01020');
  }
  if (m === 'grin') {
    if (eyes) {
      P(17, 25, 8, 2, sk.base);
      P(31, 25, 8, 2, sk.base);
    }
    mouth();
    P(21, 31, 1, 1, K);
    P(34, 31, 1, 1, K);
    P(22, 32, 12, 4, '#2b0812');
    P(23, 32, 10, 2, '#fff');
    P(24, 34, 8, 1, '#e6193c');
  }
  if (m === 'scared') {
    if (eyes) {
      P(17, 20, 8, 8, '#fff');
      P(31, 20, 8, 8, '#fff');
      P(20 + lk, 23, 2, 3, '#160d1c');
      P(34 + lk, 23, 2, 3, '#160d1c');
    }
    P(16, 18, 3, 1, K);
    P(19, 17, 3, 1, K);
    P(22, 16, 3, 1, K);
    P(31, 16, 3, 1, K);
    P(34, 17, 3, 1, K);
    P(37, 18, 3, 1, K);
    mouth();
    P(26, 33, 4, 4, '#2b0812');
    P(27, 34, 2, 2, '#7a0a1a');
    if (Math.floor(t * 3) % 2) P(13, 17, 2, 4, '#7fe7ff');
    P(42, 21, 2, 3, '#7fe7ff');
  }
  if (m === 'dead') {
    [18, 32].forEach((a) => {
      P(a, 22, 2, 2, K);
      P(a + 4, 22, 2, 2, K);
      P(a + 2, 24, 2, 2, K);
      P(a, 26, 2, 1, K);
      P(a + 4, 26, 2, 1, K);
    });
    mouth();
    P(24, 33, 8, 4, '#2b0812');
  }
  if (hpf < 0.75) P(26, 15, 2, 6, '#a00c20');
  if (hpf < 0.5) {
    P(15, 27, 2, 8, '#a00c20');
    P(40, 25, 2, 6, '#a00c20');
    P(20, 38, 2, 3, '#a00c20');
  }
  if (hpf < 0.3) {
    P(34, 14, 3, 9, '#7a0a18');
    P(22, 28, 4, 2, '#a00c20');
  }
}

export function drawHandPreview(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#120818';
  ctx.fillRect(0, 0, 64, 56);
  ctx.fillStyle = demon.coat === 0 ? demon.topCol : demon.coatCol;
  ctx.fillRect(36, 30, 26, 26);
  ctx.fillStyle = demon.liningCol;
  ctx.fillRect(34, 30, 4, 26);
  ctx.fillStyle = demon.gloves === 1 ? '#e3dccf' : demon.gloves === 2 ? D_DATA.skins[demon.skin].base : '#14101a';
  ctx.fillRect(22, 22, 18, 18);
  ctx.fillStyle = '#2d2638';
  ctx.fillRect(6, 14, 26, 14);
  ctx.fillStyle = '#e6193c';
  ctx.fillRect(10, 18, 12, 4);
}
