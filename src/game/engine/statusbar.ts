import { CLASSES, CPS, WEAPONS } from '../config';
import { rt, session, world } from '../state';
import { drawMapSymbols } from '../ui/hud';

const PIX_F: Record<string, number[]> = {
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [30, 1, 1, 14, 1, 1, 30], '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [14, 16, 30, 17, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8], '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 1, 14], '%': [25, 25, 2, 4, 8, 19, 19], '/': [1, 2, 2, 4, 8, 8, 16],
  '-': [0, 0, 0, 14, 0, 0, 0], '+': [0, 4, 4, 31, 4, 4, 0], '.': [0, 0, 0, 0, 0, 0, 4], ' ': [0, 0, 0, 0, 0, 0, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [28, 18, 17, 17, 17, 18, 28], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 17, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 17, 21, 27, 17], Y: [17, 17, 10, 4, 4, 4, 4], c: [0, 0, 14, 16, 16, 16, 14],
  s: [0, 0, 15, 16, 14, 1, 30],
};

function buildStbarBg(): void {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 44;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#252122';
  x.fillRect(0, 0, 320, 44);
  for (let y = 0; y < 44; y++) {
    for (let u = 0; u < 320; u++) {
      const h = ((u * 73) ^ (y * 151)) & 15;
      if (h < 3) {
        x.fillStyle = '#1b1819';
        x.fillRect(u, y, 1, 1);
      } else if (h === 15) {
        x.fillStyle = '#332d2d';
        x.fillRect(u, y, 1, 1);
      }
    }
  }
  x.fillStyle = '#0d0b0c'; x.fillRect(0, 0, 320, 1);
  x.fillStyle = '#5c524d'; x.fillRect(0, 1, 320, 1);
  x.fillStyle = '#3c3533'; x.fillRect(0, 2, 320, 1);
  x.fillStyle = '#110e0f'; x.fillRect(0, 43, 320, 1);

  const panel = (px: number, pw: number, brass: boolean) => {
    x.fillStyle = '#110e0f'; x.fillRect(px, 3, 1, 40);
    x.fillStyle = '#473f3d'; x.fillRect(px + 1, 3, 1, 40);
    x.fillStyle = '#0c0a0b'; x.fillRect(px + 4, 5, pw - 8, 26);
    x.fillStyle = brass ? '#7d5f30' : '#4a413e';
    x.fillRect(px + 4, 31, pw - 8, 1);
    x.fillRect(px + pw - 5, 5, 1, 26);
    x.fillStyle = '#181415'; x.fillRect(px + 5, 6, pw - 10, 24);
    [
      [px + 2, 3], [px + pw - 4, 3], [px + 2, 40], [px + pw - 4, 40],
    ].forEach(([rx, ry]) => {
      x.fillStyle = '#0e0b0c'; x.fillRect(rx, ry, 2, 2);
      x.fillStyle = brass ? '#b89048' : '#736862'; x.fillRect(rx, ry, 1, 1);
    });
  };
  panel(0, 54, false);
  panel(54, 54, false);
  x.fillStyle = '#110e0f'; x.fillRect(108, 3, 1, 40);
  x.fillStyle = '#544a45'; x.fillRect(109, 3, 35, 1);
  x.fillStyle = '#0b090a'; x.fillRect(111, 4, 30, 36);
  x.fillStyle = '#6e5633'; x.fillRect(111, 40, 30, 1); x.fillRect(141, 4, 1, 36);
  panel(144, 50, false);
  panel(194, 60, true);
  x.fillStyle = '#110e0f'; x.fillRect(254, 3, 1, 40);
  x.fillStyle = '#473f3d'; x.fillRect(255, 3, 1, 40);
  rt.stBarBg = c;
}

export function drawPixText(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  scale: number,
  col: string,
  align: 'left' | 'center' | 'right' = 'left',
): void {
  const s = String(str);
  const step = 6 * scale;
  const w = s.length * step - scale;
  let ox = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? Math.round(x - w) : Math.round(x);
  for (let i = 0; i < s.length; i++) {
    const glyph = PIX_F[s[i]] || PIX_F[s[i].toUpperCase()];
    if (glyph) {
      for (let r = 0; r < 7; r++) {
        const row = glyph[r];
        for (let b = 0; b < 5; b++) {
          if (row & (16 >> b)) {
            ctx.fillStyle = '#090708';
            ctx.fillRect(ox + b * scale + 1, y + r * scale + 1, scale, scale);
            ctx.fillStyle = col;
            ctx.fillRect(ox + b * scale, y + r * scale, scale, scale);
          }
        }
      }
    }
    ox += step;
  }
}

export function renderDoomStbar(): void {
  const cv = document.getElementById('doomHudCanvas') as HTMLCanvasElement | null;
  if (!cv) return;
  if (!rt.stBarBg) buildStbarBg();
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(rt.stBarBg!, 0, 0);

  const w = WEAPONS[rt.curWep];
  const magTxt = String(rt.wepMag[rt.curWep] ?? 0);
  const resTxt = w.inf ? 'INF' : String(rt.wepRes[rt.curWep] ?? 0);
  drawPixText(ctx, magTxt, 27, 8, 2, rt.wepMag[rt.curWep] <= 1 ? '#f0463c' : '#f1e7d2', 'center');
  drawPixText(ctx, `${w.short}/${resTxt}`, 27, 23, 1, '#a69888', 'center');
  drawPixText(ctx, 'AMMO', 27, 34, 1, '#8c8078', 'center');

  const hpV = Math.max(0, Math.ceil(rt.player.hp || 0));
  const hpCol = hpV <= 25 ? '#ff3b30' : hpV <= 55 ? '#f08648' : '#e64234';
  drawPixText(ctx, String(hpV), 81, 11, 2, hpCol, 'center');
  drawPixText(ctx, 'HEALTH', 81, 34, 1, '#8c8078', 'center');

  const faceSrc = document.getElementById('hudPortraitCanvas') as HTMLCanvasElement | null;
  if (faceSrc) ctx.drawImage(faceSrc, 112, 5, 28, 34);

  const arV = Math.max(0, Math.ceil(rt.player.armor || 0));
  drawPixText(ctx, String(arV), 169, 11, 2, arV > 0 ? '#67bfd4' : '#5e5854', 'center');
  drawPixText(ctx, 'ARMOR', 169, 34, 1, '#8c8078', 'center');

  const cVal = Math.floor(rt.player.coins || 0);
  if (rt.stCoinPulse > 0) {
    ctx.fillStyle = rt.stCoinDeltaCol === '#f06648' ? 'rgba(240,66,52,0.32)' : 'rgba(247,210,121,0.28)';
    ctx.fillRect(199, 6, 50, 24);
    rt.stCoinPulse = Math.max(0, rt.stCoinPulse - 0.05);
  }
  ctx.fillStyle = '#855c1d'; ctx.fillRect(201, 14, 7, 9);
  ctx.fillStyle = '#f5cb6e'; ctx.fillRect(202, 15, 5, 7);
  ctx.fillStyle = '#fff3c4'; ctx.fillRect(203, 16, 2, 3);
  const cScale = cVal >= 1000 ? 1 : 2;
  drawPixText(ctx, String(cVal), 247, cScale === 2 ? 11 : 15, cScale, '#f7d279', 'right');
  drawPixText(
    ctx,
    rt.stCoinPulse > 0.15 ? rt.stCoinDeltaTxt : 'COINS',
    224,
    34,
    1,
    rt.stCoinPulse > 0.15 ? rt.stCoinDeltaCol : '#c9a662',
    'center',
  );

  for (let i = 0; i < 5; i++) {
    const bx = 255 + i * 13;
    const owned = rt.ownedWeps[i];
    const act = rt.curWep === i;
    ctx.fillStyle = act ? '#5c2019' : owned ? '#2c2625' : '#161314';
    ctx.fillRect(bx, 4, 12, 15);
    ctx.fillStyle = act ? '#f06648' : owned ? '#6b6058' : '#2e2929';
    ctx.fillRect(bx, 4, 12, 1); ctx.fillRect(bx, 4, 1, 15);
    ctx.fillStyle = '#0c0a0b'; ctx.fillRect(bx, 18, 12, 1); ctx.fillRect(bx + 11, 4, 1, 15);
    drawPixText(ctx, String(i + 1), bx + 6, 8, 1, act ? '#fff0c8' : owned ? '#d4c9b8' : '#4a4340', 'center');
  }

  const role = CLASSES[session.selectedClass];
  const abReady = (rt.player.abilCd || 0) <= 0;
  const abPct = Math.max(0, Math.min(1, 1 - (rt.player.abilCd || 0) / role.cooldown));
  ctx.fillStyle = '#141112'; ctx.fillRect(255, 22, 32, 18);
  ctx.fillStyle = abReady ? '#3a221c' : '#241e1e'; ctx.fillRect(256, 23, Math.round(30 * abPct), 16);
  ctx.fillStyle = abReady ? '#f06648' : '#4a413e'; ctx.fillRect(255, 22, 32, 1);
  drawPixText(ctx, abReady ? 'Q RDY' : `Q ${Math.ceil(rt.player.abilCd)}s`, 271, 28, 1, abReady ? '#fff0c8' : '#8c8078', 'center');

  const canSlot = !rt.rewardSpin && cVal >= 60;
  ctx.fillStyle = rt.rewardSpin ? '#3a2a14' : canSlot ? '#2e2414' : '#141112';
  ctx.fillRect(289, 22, 29, 18);
  ctx.fillStyle = rt.rewardSpin ? '#f7d279' : canSlot ? '#d8b263' : '#4a413e';
  ctx.fillRect(289, 22, 29, 1);
  drawPixText(ctx, rt.rewardSpin ? 'ROLL' : 'G 60', 304, 28, 1, canSlot || rt.rewardSpin ? '#f7d279' : '#665e59', 'center');
}

export function renderRadar(): void {
  const c = document.getElementById('radarCanvas') as HTMLCanvasElement | null;
  if (!c) return;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#121012';
  ctx.fillRect(0, 0, 102, 102);
  const cw = 102 / world.wallMap[0].length;
  const ch = 102 / world.wallMap.length;
  for (let y = 0; y < world.wallMap.length; y++) {
    for (let x = 0; x < world.wallMap[0].length; x++) {
      if (world.wallMap[y][x] > 0) {
        ctx.fillStyle = world.wallMap[y][x] === 7 ? '#d8b263' : world.wallMap[y][x] === 2 ? '#7a6f67' : '#3d3534';
        ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
  }
  const px = rt.player.x * cw;
  const py = rt.player.y * ch;
  const a = rt.player.angle;
  ctx.fillStyle = 'rgba(241,231,210,0.13)';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 19, a - 0.52, a + 0.52); ctx.closePath(); ctx.fill();
  drawMapSymbols(ctx, 0, 0, cw, ch, false);
  for (const p of rt.pickups) {
    ctx.fillStyle = p.type === 'orb' ? '#f06648' : '#eab973';
    ctx.fillRect(p.x * cw - 1, p.y * ch - 1, 2, 2);
  }
  ctx.fillStyle = '#f06648';
  for (const e of rt.enemies) ctx.fillRect(e.x * cw - 1.5, e.y * ch - 1.5, 3, 3);
  if (session.selectedMode === 'escort') {
    CPS.forEach((cp, i) => {
      ctx.fillStyle = i < rt.payload.cp ? '#83d9a3' : '#eab973';
      ctx.fillRect(cp.x * cw - 2, 12.2 * ch - 2, 4, 4);
    });
    ctx.fillStyle = '#67bfd4';
    ctx.fillRect(rt.payload.x * cw - 2, rt.payload.y * ch - 2, 4, 4);
  }
  ctx.fillStyle = '#f1e7d2';
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(a) * 4.5, py + Math.sin(a) * 4.5);
  ctx.lineTo(px + Math.cos(a + 2.45) * 3.5, py + Math.sin(a + 2.45) * 3.5);
  ctx.lineTo(px + Math.cos(a - 2.45) * 3.5, py + Math.sin(a - 2.45) * 3.5);
  ctx.closePath();
  ctx.fill();
}

export function renderAutomap(c: CanvasRenderingContext2D, W: number, H: number, bh: number): void {
  const mw = world.wallMap[0].length;
  const mh = world.wallMap.length;
  const topSafe = Math.max(26, Math.round(H * 0.17));
  const botSafe = Math.max(14, Math.round(H * 0.055));
  const availH = Math.max(40, H - bh - topSafe - botSafe);
  const s = Math.max(2, Math.floor(Math.min((W - 28) / mw, availH / mh)));
  const ox = Math.floor((W - s * mw) / 2);
  const oy = topSafe + Math.floor((availH - s * mh) / 2);

  c.fillStyle = 'rgba(16,14,15,.94)';
  c.fillRect(0, 0, W, H - bh);
  c.strokeStyle = '#4c423f';
  c.lineWidth = 1;
  c.strokeRect(ox - 2, oy - 2, s * mw + 4, s * mh + 4);
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const t = world.wallMap[y][x];
      c.fillStyle = t === 7 ? '#d8b263' : t >= 9 ? '#eab973' : t === 2 ? '#6b615c' : t > 0 ? '#483e3c' : '#1a1718';
      c.fillRect(ox + x * s, oy + y * s, s, s);
    }
  }
  c.fillStyle = '#f06648';
  for (const e of rt.enemies) c.fillRect(ox + e.x * s - 1.5, oy + e.y * s - 1.5, 3, 3);
  drawMapSymbols(c, ox, oy, s, s, true);

  const px = ox + rt.player.x * s;
  const py = oy + rt.player.y * s;
  const a = rt.player.angle;
  c.fillStyle = 'rgba(241,231,210,0.16)';
  c.beginPath(); c.moveTo(px, py); c.arc(px, py, s * 5, a - 0.5, a + 0.5); c.closePath(); c.fill();
  c.fillStyle = '#f1e7d2';
  c.beginPath();
  c.moveTo(px + Math.cos(a) * s * 1.5, py + Math.sin(a) * s * 1.5);
  c.lineTo(px + Math.cos(a + 2.5) * s, py + Math.sin(a + 2.5) * s);
  c.lineTo(px + Math.cos(a - 2.5) * s, py + Math.sin(a - 2.5) * s);
  c.closePath();
  c.fill();

  const fs = Math.max(8, Math.round(H * 0.03));
  const ly = H - bh - fs - 4;
  c.fillStyle = 'rgba(16,14,15,.9)';
  c.fillRect(0, ly - 3, W, fs + 7);
  c.font = `bold ${fs}px monospace`;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillStyle = '#f1e7d2';
  c.fillText('AUTOMAP  [M]', 6, ly);
  c.textAlign = 'right';
  c.fillStyle = '#b3ada4';
  c.fillText('GOLD: WEAPONS  ·  CYAN: SHRINE  ·  RED: ANGELS', W - 6, ly);
}
