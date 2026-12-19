export const TEX_SZ = 128;
export const SKY_W = 1024;
export const SKY_H = 256;

export const wallTex32: Record<number, Uint32Array> = {};
export const floorTex32: Record<number, Uint32Array> = {};
export const ceilTex32: Record<number, Uint32Array> = {};
export let skyTex32: Uint32Array | null = null;

let seed = 1337;
let veinColor: string | null = null;
let bevel = true;

function rnd(): number {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function makeTex32(drawFn: (ctx: CanvasRenderingContext2D, size: number) => void): Uint32Array {
  const c = document.createElement('canvas');
  c.width = TEX_SZ;
  c.height = TEX_SZ;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, TEX_SZ);
  if (veinColor) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = veinColor;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      let x = rnd() * 128;
      let y = 0;
      ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (rnd() - 0.5) * 22;
        y += 16;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  veinColor = null;
  const id = ctx.getImageData(0, 0, TEX_SZ, TEX_SZ);
  const d = id.data;
  for (let by = 0; by < 128; by += 2) {
    for (let bx = 0; bx < 128; bx += 2) {
      const ex = bevel ? Math.min(bx, 126 - bx, by, 126 - by) : 99;
      const n = (((rnd() - 0.5) * 26) | 0) - (ex < 4 ? (4 - ex) * 5 : 0);
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const o = ((by + j) * 128 + bx + i) * 4;
          d[o] = Math.max(0, Math.min(255, d[o] + n));
          d[o + 1] = Math.max(0, Math.min(255, d[o + 1] + n));
          d[o + 2] = Math.max(0, Math.min(255, d[o + 2] + n));
        }
      }
    }
  }
  return new Uint32Array(id.data.buffer);
}

function buildCeilingAndSky(): void {
  bevel = false;
  veinColor = null;
  ceilTex32[1] = makeTex32((ctx, s) => {
    ctx.fillStyle = '#1b1819';
    ctx.fillRect(0, 0, s, s);
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        const x = a * 64;
        const y = b * 64;
        ctx.fillStyle = (a + b) % 2 ? '#231f20' : '#1f1b1c';
        ctx.fillRect(x + 4, y + 4, 56, 56);
        ctx.fillStyle = '#2d2828';
        ctx.fillRect(x + 4, y + 4, 56, 2);
        ctx.fillRect(x + 4, y + 4, 2, 56);
        ctx.fillStyle = '#110e0f';
        ctx.fillRect(x + 4, y + 58, 56, 2);
        ctx.fillRect(x + 58, y + 4, 2, 56);
        ctx.fillStyle = '#151213';
        ctx.fillRect(x + 16, y + 16, 32, 32);
        ctx.fillStyle = '#2a2423';
        ctx.fillRect(x + 18, y + 18, 28, 28);
        [
          [9, 9], [51, 9], [9, 51], [51, 51],
        ].forEach(([u, v]) => {
          ctx.fillStyle = '#6e5633';
          ctx.fillRect(x + u, y + v, 3, 3);
        });
      }
    }
    ctx.fillStyle = '#131011';
    ctx.fillRect(0, 61, s, 6);
    ctx.fillRect(61, 0, 6, s);
    ctx.fillStyle = '#38312f';
    ctx.fillRect(0, 62, s, 1);
    ctx.fillRect(62, 0, 1, s);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i & 1 ? 'rgba(0,0,0,0.22)' : 'rgba(220,205,190,0.05)';
      ctx.fillRect((rnd() * s) | 0, (rnd() * s) | 0, 2, 2);
    }
  });

  const sc = document.createElement('canvas');
  sc.width = SKY_W;
  sc.height = SKY_H;
  const sctx = sc.getContext('2d')!;
  sctx.imageSmoothingEnabled = false;
  const skyPal = [
    [14, 10, 12], [26, 15, 16], [44, 19, 19], [72, 26, 22],
    [112, 38, 26], [158, 64, 34], [204, 106, 48],
  ];
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const simg = sctx.createImageData(SKY_W, SKY_H);
  const sd = simg.data;
  for (let y = 0; y < SKY_H; y++) {
    const ny = y / (SKY_H - 1);
    for (let x = 0; x < SKY_W; x++) {
      const ang = (x / SKY_W) * Math.PI * 2;
      const cloud =
        Math.sin(ang * 3 + ny * 4) * 0.24 +
        Math.sin(ang * 7 - ny * 6) * 0.14 +
        Math.cos(ang * 13 + ny * 9) * 0.08;
      const t = Math.max(0, Math.min(0.999, Math.pow(ny, 1.35) + cloud * (1 - ny * 0.45) * 0.32)) * (skyPal.length - 1);
      const idx = t | 0;
      const frac = t - idx;
      const th = (bayer[y & 3][x & 3] + 0.5) / 16;
      const c = skyPal[Math.min(skyPal.length - 1, idx + (frac > th ? 1 : 0))];
      const o = (y * SKY_W + x) * 4;
      sd[o] = c[0];
      sd[o + 1] = c[1];
      sd[o + 2] = c[2];
      sd[o + 3] = 255;
    }
  }
  sctx.putImageData(simg, 0, 0);

  const mx = 520;
  const my = 84;
  sctx.fillStyle = 'rgba(218,84,46,0.22)';
  sctx.beginPath();
  sctx.arc(mx, my, 44, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = '#d9532f';
  sctx.beginPath();
  sctx.arc(mx, my, 27, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = '#181012';
  sctx.beginPath();
  sctx.arc(mx + 4, my - 2, 23, 0, Math.PI * 2);
  sctx.fill();

  const ridge = (baseY: number, amp: number, freq: number, col: string, spireChance: number) => {
    sctx.fillStyle = col;
    for (let x = 0; x < SKY_W; x += 4) {
      const a = (x / SKY_W) * Math.PI * 2;
      const h = Math.abs(
        Math.sin(a * freq + 0.4) * amp +
          Math.sin(a * (freq * 2 + 1) + 1.7) * (amp * 0.45) +
          Math.cos(a * (freq * 4 - 1)) * (amp * 0.2),
      );
      const y = (baseY - h) | 0;
      sctx.fillRect(x, y, 4, SKY_H - y);
      if (spireChance > 0 && (x * 13 + freq * 7) % 97 < spireChance) {
        const sh = 18 + ((x * 7) % 34);
        sctx.fillRect(x - 2, y - sh, 8, sh + 6);
        sctx.fillRect(x, y - sh - 14, 4, 14);
        sctx.fillRect(x + 1, y - sh - 22, 2, 8);
      }
    }
  };
  ridge(196, 54, 4, '#2c1718', 0);
  ridge(208, 42, 6, '#1b1113', 10);
  ridge(224, 28, 9, '#100c0d', 14);
  for (let i = 0; i < 36; i++) {
    const wx = (i * 29 + 17) % SKY_W;
    const wy = 198 + ((i * 11) % 28);
    sctx.fillStyle = i % 3 ? '#d8833e' : '#f0b868';
    sctx.fillRect(wx, wy, 2, 4);
  }
  skyTex32 = new Uint32Array(sctx.getImageData(0, 0, SKY_W, SKY_H).data.buffer);
}

export function buildWeatheredWalls(): void {
  bevel = false;
  veinColor = null;
  const R = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, q: string) => {
    c.fillStyle = q;
    c.fillRect(x, y, w, h);
  };
  const pk = (a: string[]) => a[(rnd() * a.length) | 0];
  const DK = ['#231f20', '#292425', '#1f1b1c', '#262122'];
  const MD = ['#3c3532', '#443c38', '#37302d', '#403834'];
  const GO = '#9f7836';
  const GH = '#d8b263';

  const bricks = (c: CanvasRenderingContext2D, s: number, pal: string[], hi: string) => {
    R(c, 0, 0, s, s, '#100d0e');
    for (let y = 0, r = 0; y < s; y += 16, r++) {
      const o = r % 2 ? 16 : 0;
      for (let x = -32; x < s + 32; x += 32) {
        const X = x + o;
        R(c, X + 1, y + 1, 30, 14, pk(pal));
        R(c, X + 1, y + 1, 30, 2, hi);
        R(c, X + 1, y + 1, 2, 14, hi);
        R(c, X + 1, y + 13, 30, 2, 'rgba(0,0,0,.42)');
        if (rnd() < 0.34) R(c, X + 4 + ((rnd() * 18) | 0), y + 5 + ((rnd() * 6) | 0), 5 + ((rnd() * 6) | 0), 2, 'rgba(0,0,0,.35)');
      }
    }
  };
  const band = (c: CanvasRenderingContext2D, y: number) => {
    R(c, 0, y, 128, 7, '#5c431f');
    R(c, 0, y, 128, 2, GH);
    R(c, 0, y + 5, 128, 2, '#2f210e');
  };
  const arch = (c: CanvasRenderingContext2D, x0: number, x1: number, yt: number, yb: number) => {
    const r = (x1 - x0) / 2;
    c.beginPath();
    c.moveTo(x0, yb);
    c.lineTo(x0, yt + r);
    c.arc(x0 + r, yt + r, r, Math.PI, 0);
    c.lineTo(x1, yb);
    c.closePath();
  };

  wallTex32[1] = makeTex32((c, s) => {
    bricks(c, s, DK, '#3b3435');
    for (let i = 0; i < 7; i++) R(c, (rnd() * s) | 0, ((rnd() * 8) | 0) * 16 - 1, 3, 2, '#a83b22');
  });
  wallTex32[16] = makeTex32((c,s)=>{
    bricks(c,s,DK,'#472a22');
    band(c,8); band(c,112);
    c.lineJoin='bevel';
    for (const [w,color] of [[11,'#1b0809'],[6,'#a92612'],[3,'#ffb44c'],[1,'#fff5bf']] as const) {
      c.strokeStyle=color; c.lineWidth=w;
      c.beginPath();
      c.moveTo(64,22); c.lineTo(93,64); c.lineTo(64,105); c.lineTo(35,64); c.closePath();
      c.moveTo(27,0); c.lineTo(52,29); c.lineTo(48,41); c.lineTo(71,57); c.lineTo(54,73); c.lineTo(76,92); c.lineTo(72,105); c.lineTo(96,128);
      c.moveTo(0,83); c.lineTo(27,72); c.lineTo(40,76); c.lineTo(55,67);
      c.moveTo(128,28); c.lineTo(89,52); c.lineTo(77,47); c.lineTo(66,57);
      c.stroke();
    }
  });
  wallTex32[2] = makeTex32((c, s) => {
    bricks(c, s, MD, '#5e534d');
    band(c, 57);
    band(c, 121);
  });
  wallTex32[3] = makeTex32((c, s) => {
    bricks(c, s, DK, '#3b3435');
    c.lineJoin = 'round';
    (
      [
        [7, '#0b0909'],
        [3, '#9c221a'],
        [1, '#f07c4c'],
      ] as [number, string][]
    ).forEach(([w, q]) => {
      c.strokeStyle = q;
      c.lineWidth = w;
      c.beginPath();
      let x = 64;
      let y = 0;
      c.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        x += (rnd() - 0.5) * 20;
        y += 16;
        c.lineTo(x, y);
      }
      c.stroke();
    });
  });
  wallTex32[4] = makeTex32((c, s) => {
    bricks(c, s, DK, '#3b3435');
    c.save();
    arch(c, 30, 98, 12, 124);
    c.clip();
    const cl = ['#9e1d20', '#c9532b', '#d8b263', '#522026', '#783228', '#b53d28'];
    for (let gy = 0; gy < 10; gy++) {
      for (let gx = 0; gx < 6; gx++) {
        R(c, 24 + gx * 12, 10 + gy * 12, 12, 12, cl[(gx * 5 + gy * 3 + (gx >> 1)) % 6]);
        R(c, 26 + gx * 12, 12 + gy * 12, 4, 4, 'rgba(255,235,205,.24)');
      }
    }
    c.fillStyle = '#100c0d';
    for (let i = 0; i <= 6; i++) c.fillRect(23 + i * 12, 0, 3, s);
    for (let j = 0; j <= 10; j++) c.fillRect(0, 9 + j * 12, s, 3);
    R(c, 62, 10, 4, 120, '#100c0d');
    const g = c.createRadialGradient(64, 70, 4, 64, 70, 56);
    g.addColorStop(0, 'rgba(255,230,190,.3)');
    g.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    c.restore();
    c.strokeStyle = GO;
    c.lineWidth = 4;
    arch(c, 30, 98, 12, 124);
    c.stroke();
  });

  const skull = (c: CanvasRenderingContext2D, x: number, y: number) => {
    R(c, x + 14, y, 36, 30, '#e6dac6');
    R(c, x + 20, y + 28, 24, 12, '#d4c7b0');
    R(c, x + 20, y + 12, 9, 9, '#100b0d');
    R(c, x + 35, y + 12, 9, 9, '#100b0d');
    R(c, x + 24, y + 15, 3, 3, '#f06648');
    R(c, x + 39, y + 15, 3, 3, '#f06648');
    R(c, x + 30, y + 24, 4, 6, '#100b0d');
    for (let i = 0; i < 4; i++) R(c, x + 23 + i * 5, y + 33, 2, 7, '#100b0d');
    R(c, x + 14, y, 36, 3, '#f5ede0');
  };
  wallTex32[5] = makeTex32((c, s) => {
    bricks(c, s, DK, '#3b3435');
    R(c, 28, 12, 72, 104, '#141011');
    c.strokeStyle = GO;
    c.lineWidth = 4;
    c.strokeRect(28, 12, 72, 104);
    skull(c, 32, 30);
    R(c, 40, 82, 48, 5, '#d4c7b0');
    R(c, 40, 92, 48, 5, '#d4c7b0');
  });
  wallTex32[6] = makeTex32((c, s) => {
    bricks(c, s, MD, '#5e534d');
    c.fillStyle = '#b88e42';
    [0, 1].forEach((m) => {
      c.save();
      if (m) {
        c.translate(128, 0);
        c.scale(-1, 1);
      }
      c.beginPath();
      c.moveTo(60, 70);
      c.lineTo(14, 36);
      c.lineTo(22, 58);
      c.lineTo(10, 66);
      c.lineTo(26, 80);
      c.lineTo(20, 94);
      c.lineTo(60, 88);
      c.fill();
      c.strokeStyle = '#5e461d';
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    });
    c.strokeStyle = GH;
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(64, 30, 15, 5, 0, 0, 6.3);
    c.stroke();
    c.fillStyle = '#911c1d';
    c.beginPath();
    c.moveTo(64, 60);
    c.lineTo(72, 74);
    c.lineTo(64, 88);
    c.lineTo(56, 74);
    c.fill();
  });
  wallTex32[7] = makeTex32((c, s) => {
    R(c, 0, 0, s, s, '#261910');
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        const x = a * 64;
        const y = b * 64;
        R(c, x + 2, y + 2, 60, 60, '#593f24');
        R(c, x + 2, y + 2, 60, 3, '#8e6a3c');
        R(c, x + 2, y + 58, 60, 4, '#2f1f10');
        [
          [8, 8], [52, 8], [8, 52], [52, 52],
        ].forEach(([u, v]) => R(c, x + u, y + v, 4, 4, '#c49844'));
      }
    }
    R(c, 62, 0, 4, s, '#140c06');
  });
  wallTex32[8] = makeTex32((c, s) => {
    const g = c.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, '#171415');
    g.addColorStop(0.35, '#3d3635');
    g.addColorStop(0.6, '#2d2727');
    g.addColorStop(1, '#131011');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    for (let x = 8; x < s; x += 16) R(c, x, 0, 2, s, 'rgba(0,0,0,.4)');
    band(c, 0);
    band(c, 121);
    R(c, 61, 14, 6, 100, '#59120e');
    R(c, 63, 14, 2, 100, '#f06648');
  });

  const door = (col: string) =>
    makeTex32((c, s) => {
      R(c, 0, 0, s, s, '#120f10');
      for (let x = 4; x < s; x += 16) {
        R(c, x, 0, 8, s, '#383132');
        R(c, x, 0, 3, s, '#5e5352');
        R(c, x + 6, 0, 2, s, '#1a1617');
      }
      [14, 60, 106].forEach((y) => {
        R(c, 0, y, s, 10, '#8c6b32');
        R(c, 0, y, s, 2, GH);
        R(c, 0, y + 8, s, 2, '#473314');
        for (let x = 8; x < s; x += 24) R(c, x, y + 3, 4, 4, '#261a0a');
      });
      c.fillStyle = '#b38942';
      c.beginPath();
      c.arc(64, 64, 17, 0, 6.3);
      c.fill();
      c.fillStyle = '#4a3616';
      c.beginPath();
      c.arc(64, 64, 12, 0, 6.3);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(64, 54);
      c.lineTo(71, 64);
      c.lineTo(64, 74);
      c.lineTo(57, 64);
      c.fill();
    });

  wallTex32[9] = door('#f06648');
  wallTex32[10] = door('#f06648');
  wallTex32[11] = door('#67bfd4');
  wallTex32[12] = door('#d8b263');
  wallTex32[13] = door('#83d9a3');

  const flag = (c: CanvasRenderingContext2D, s: number, pal: string[], hi: string) => {
    R(c, 0, 0, s, s, '#0d0b0c');
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        const x = a * 64;
        const y = b * 64;
        R(c, x + 2, y + 2, 60, 60, pk(pal));
        R(c, x + 2, y + 2, 60, 2, hi);
        R(c, x + 2, y + 2, 2, 60, hi);
        R(c, x + 2, y + 60, 60, 2, 'rgba(0,0,0,.45)');
        R(c, x + 60, y + 2, 2, 60, 'rgba(0,0,0,.45)');
        for (let k = 0; k < 22; k++) {
          R(
            c,
            x + 4 + ((rnd() * 52) | 0),
            y + 4 + ((rnd() * 52) | 0),
            2 + ((rnd() * 6) | 0),
            1 + ((rnd() * 3) | 0),
            k % 3 ? 'rgba(0,0,0,.22)' : 'rgba(215,198,178,.06)',
          );
        }
      }
    }
  };
  floorTex32[1] = makeTex32((c, s) => {
    flag(c, s, ['#312c2d', '#363031', '#2c2728'], '#484041');
  });
  floorTex32[2] = makeTex32((c, s) => {
    flag(c, s, ['#433b38', '#49403c', '#3d3533'], '#5f534e');
    c.fillStyle = '#806952';
    c.fillRect(6, 5, 14, 2);
    c.fillRect(6, 5, 2, 9);
    c.fillStyle = '#2b2423';
    c.fillRect(67, 63, 38, 2);
  });

  const weather = (arr: Uint32Array | undefined, drip: boolean) => {
    if (!arr) return;
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const i = (y << 7) + x;
        const v = arr[i];
        let r = v & 255;
        let g = (v >> 8) & 255;
        let b = (v >> 16) & 255;
        const n = (((x * 374761393 + y * 668265263) ^ (x * 1274126177)) >>> 24) & 31;
        let d = (n - 15) * 0.65;
        if (drip) {
          const colS = ((x * 9176 + 13) & 15) < 4 ? Math.max(0, 1 - y / 92) : 0;
          const baseS = y > 98 ? ((y - 98) / 30) * 22 : 0;
          const topS = y < 14 ? ((14 - y) / 14) * 16 : 0;
          d -= colS * 12 + baseS + topS;
        }
        r = Math.max(0, Math.min(255, (r + d) | 0));
        g = Math.max(0, Math.min(255, (g + d) | 0));
        b = Math.max(0, Math.min(255, (b + d) | 0));
        arr[i] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
  };
  for (const k of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) weather(wallTex32[k], true);
  weather(floorTex32[1], false);
  weather(floorTex32[2], false);
  wallTex32[14] = wallTex32[2];
  wallTex32[15] = wallTex32[5];
}

export function buildAllTextures(): void {
  buildCeilingAndSky();
  buildWeatheredWalls();
}
