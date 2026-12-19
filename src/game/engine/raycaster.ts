import { paintWorld, paintImpact } from '../art/rites';
import { run } from './run';
import { CPS, D_DATA, WEAPONS } from '../config';
import { drawHudPortrait } from '../art/roster';
import {
  convoyImg,
  drawCoinSprite,
  drawCorpseSprite,
  drawEnemySprite,
  drawItemIcon,
  drawItemSprite,
  drawParticleSprite,
  gunIcon,
  humanSpr,
} from '../art/sprites';
import { arena } from '../world/arenas';
import { arenaSky, ceilTex32, floorTex32, SKY_H, SKY_W, skyTex32, TEX_SZ, wallTex32 } from '../art/textures';
import { demon, fx, lv, rt, session, settings, shadeHex, world } from '../state';
import type { CorpseEntity, EnemyEntity, LevelItem, ParticleEntity, PickupEntity, ProjectileEntity, PylonEntity, StationEntity } from '../types';
import { shd } from '../world/maps';
import { getMods } from './combat';
import { renderAutomap, renderDoomStbar, renderRadar } from './statusbar';

const VMC: Record<string, string> = {
  M: '#262324', H: '#615855', K: '#110f10', G: '#d8b263', W: '#5c3c28',
  V: '#85583c', B: '#3a3335', S: '#b0a69a', L: '#67bfd4', R: '#f06648',
};

type VmPart = [string, number, number, number, number, number, number];

const VM: VmPart[][] = [
  [['G',0,-12,1.6,4.2,.74,.78],['M',0,-4,4.8,4.4,.26,.78],['H',0,-4,6.4,5.8,.70,.78],['K',0,-4,2.6,2.4,.78,.78],['H',0,-9.5,2.0,1.4,.28,.76],['B',0,0,8.8,9.2,.14,.38],['S',0,-8.5,1.2,1.0,.18,.36],['H',0,-2,10.4,9.6,.08,.28],['K',-7.4,-2,1.3,4.6,.08,.28],['K',7.4,-2,1.3,4.6,.08,.28],['K',0,-7,1.4,2.2,.08,.28],['C',0,-11,2.6,1.2,.1,.26],['K',0,-15.5,3.0,5.2,.02,.1],['H',0,-18.5,1.1,1.3,.02,.1],['B',0,0,8.5,8.2,0,.1],['V',1,15,6.5,13,0,.09],['W',-3.5,15,1.6,12,0,.09],['K',0,6,1.1,3.2,.02,.1],['F',1,14,8.2,6.2,0,.12]],
  [['G',0,-9.5,1.5,3.2,.78,.82],['K',-4.2,-4,3.8,3.6,.28,.82],['K',4.2,-4,3.8,3.6,.28,.82],['H',-4.2,-4,4.7,4.5,.76,.82],['H',4.2,-4,4.7,4.5,.76,.82],['H',0,-8.5,1.6,1.0,.28,.80],['W',0,3.5,9.2,5.8,.18,.56],['H',0,-1,9.6,.9,.18,.56],['G',0,3.5,9.8,6.4,.34,.36],['F',0,6.5,7.8,4.8,.34,.5],['B',0,-2,10.2,10,.06,.24],['C',0,-8.5,3.2,1.2,.07,.22],['K',-3.8,-13,1.8,3.4,.03,.09],['K',3.8,-13,1.8,3.4,.03,.09],['V',0,13,6.8,14,0,.1],['W',-3.8,13,1.6,13,0,.1],['F',0,13,8.5,6.2,0,.12]],
  [['K',0,-12,1.1,3.4,.38,.42],['K',0,-4,3.4,3.2,.4,.62],['H',0,-4,4.8,4.6,.56,.66],['K',0,-4,2.1,2.0,.66,.66],['K',-4,-4,.9,.9,.48,.58],['W',0,3,4.8,4.6,.26,.42],['F',0,5.5,6.2,4.2,.28,.42],['B',0,-3,7.8,8.0,.04,.44],['H',0,-10.5,2.6,1.2,.04,.44],['C',0,-6,7.6,1.0,.1,.36],['K',-7.8,-3,.8,3.6,.08,.3],['K',0,10.5,4.0,10.5,.14,.28],['H',0,1,4.2,.9,.14,.28],['K',0,-8.5,1.6,1.4,.05,.1],['V',1,13,5.6,11,0,.1],['W',-2.5,13,1.4,10,0,.1],['F',1,13,7.0,5.8,0,.12]],
  [['G',0,-4,4.4,4.2,.82,.88],['K',0,-4,2.2,2.1,.48,.86],['K',0,-9.5,1.1,4.8,.68,.72],['B',0,-2,7.0,6.8,.28,.62],['H',0,-9,3.8,1.0,.28,.62],['K',-4,-1,.9,3.4,.32,.58],['F',0,4.5,6.6,4.2,.34,.5],['M',0,-3,7.8,8.8,.06,.32],['K',0,-14.5,3.8,3.4,.12,.36],['H',0,-14.5,4.5,1.0,.2,.22],['H',0,-14.5,4.5,1.0,.3,.32],['L',0,-14.5,2.5,2.2,.115,.12],['H',0,-10,4.2,1.4,.14,.2],['C',0,-6,3.8,1.2,.08,.3],['K',1,9.5,3.8,8.5,.2,.3],['K',0,2,4.6,5.5,0,.07],['V',1,13,5.5,11,0,.1],['W',-2.5,13,1.4,10,0,.1],['F',1,13,6.8,5.8,0,.12]],
  [['C',0,-4,7.4,7.2,.78,.82],['K',0,-4,11.6,11.2,.76,.8],['G',0,-4,12.2,11.8,.68,.74],['B',0,-4,11.2,10.8,.28,.78],['G',0,-4,12.2,11.8,.48,.54],['H',0,-4,11.8,11.4,.28,.34],['K',-5,-4,.9,6.8,.4,.7],['K',5,-4,.9,6.8,.4,.7],['F',0,8.5,7.2,4.8,.34,.48],['M',0,-3,11.6,11,.04,.3],['L',0,-16.5,2.6,2.8,.16,.3],['H',0,-15,4.4,1.2,.14,.32],['C',0,-6,7.4,1.1,.06,.28],['K',0,-3,7.6,7.2,0,.04],['V',1,14,6.0,13,0,.1],['W',-3,14,1.4,12,0,.1],['F',1,14,7.4,6.2,0,.12]],
];

const VMTIP = [0.78, 0.82, 0.66, 0.88, 0.82];

function drawViewmodel(
  gCtx: CanvasRenderingContext2D,
  W: number,
  H: number,
  relY: number,
  tilt: number,
  bobX: number,
  bobY: number,
): void {
  const u = H / 145;
  const vx = W / 2;
  const vy = H / 2;
  const g = rt.curWep;
  const col = WEAPONS[g].col;
  const k = Math.min(1, rt.wepKick / 22);
  const ox = (g === 1 || g === 4 ? 10 : 18) * u + bobX * 0.55;
  const oy = 58 * u + bobY * 0.5 + relY * 0.92 + k * 7 * u;
  const P = (X: number, Y: number, d: number): [number, number] => {
    const sc = 1 - 0.78 * d + k * 0.08;
    return [vx + (ox + X * u) * sc, vy + (oy + (Y + k * 6) * u) * sc];
  };
  const poly = (pts: [number, number][], f: string) => {
    gCtx.fillStyle = f;
    gCtx.beginPath();
    pts.forEach((p, i) => (i ? gCtx.lineTo(p[0], p[1]) : gCtx.moveTo(p[0], p[1])));
    gCtx.closePath();
    gCtx.fill();
  };
  const glove = demon.gloves === 1 ? '#d4c9b8' : demon.gloves === 2 ? D_DATA.skins[demon.skin].base : '#262124';
  gCtx.save();
  gCtx.translate(vx + ox, vy + oy);
  gCtx.rotate(tilt - k * 0.045);
  gCtx.translate(-(vx + ox), -(vy + oy));

  const fx0 = vx + ox - 8 * u;
  const fy0 = vy + oy + 14 * u;
  gCtx.fillStyle = '#1b1718'; gCtx.fillRect(fx0, fy0, 26 * u, H);
  gCtx.fillStyle = '#2e2729'; gCtx.fillRect(fx0 + 2 * u, fy0, 18 * u, H);
  gCtx.fillStyle = '#4a403e'; gCtx.fillRect(fx0 + 4 * u, fy0, 5 * u, H);
  gCtx.fillStyle = '#8e6d39'; gCtx.fillRect(fx0 - 1 * u, fy0, 28 * u, 3 * u);

  for (const [t, x, y, w, h, d0, d1] of VM[g]) {
    const c = t === 'C' ? col : t === 'F' ? glove : VMC[t];
    const L = P(x - w, y - h, d0);
    const R = P(x + w, y - h, d0);
    const Lb = P(x - w, y + h, d0);
    const Rb = P(x + w, y + h, d0);
    const L1 = P(x - w, y - h, d1);
    const R1 = P(x + w, y - h, d1);
    const Lb1 = P(x - w, y + h, d1);
    poly([L, R, R1, L1], shadeHex(c, 36));
    poly([L, Lb, Lb1, L1], shadeHex(c, -28));
    poly([L, R, Rb, Lb], c);
    gCtx.fillStyle = 'rgba(255,245,220,.18)';
    gCtx.fillRect(L[0], L[1], Math.max(1, R[0] - L[0]), 1);
  }

  if (rt.muzzleFlash > 0) {
    const t = P(0, -5, VMTIP[g]);
    const r = (g === 1 || g === 4 ? 17 : 12) * u;
    gCtx.fillStyle = 'rgba(240,86,44,0.45)'; gCtx.fillRect(t[0] - r * 1.4, t[1] - r * 1.4, r * 2.8, r * 2.8);
    gCtx.fillStyle = '#f06648';
    gCtx.fillRect(t[0] - r * 1.9, t[1] - r * 0.22, r * 3.8, r * 0.44);
    gCtx.fillRect(t[0] - r * 0.22, t[1] - r * 1.9, r * 0.44, r * 3.8);
    gCtx.fillRect(t[0] - r, t[1] - r, r * 2, r * 2);
    gCtx.fillStyle = '#f7d279'; gCtx.fillRect(t[0] - r * 0.65, t[1] - r * 0.65, r * 1.3, r * 1.3);
    gCtx.fillStyle = '#fff8dc'; gCtx.fillRect(t[0] - r * 0.35, t[1] - r * 0.35, r * 0.7, r * 0.7);
  }
  gCtx.restore();
}

interface RenderSprite {
  x: number;
  y: number;
  z: number;
  k: string;
  dist: number;
  ref?: unknown;
}

export function renderGame(): void {
  const gameCanvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  if (!gameCanvas || !rt.frameImg || !rt.frameBuf32 || !skyTex32) return;
  const gCtx = gameCanvas.getContext('2d')!;
  const W = gameCanvas.width;
  const H = gameCanvas.height;
  const effPitch = rt.player.pitch + (rt.deathSeq.active ? 0 : rt.recoilPitch);
  const horizon = Math.floor(H * 0.5 + effPitch * H * 0.65);
  const camZ = 0.5 + rt.player.z + (rt.player.fz || 0) - run.lift;
  const fov = ((settings.fovDeg || 60) * Math.PI) / 180 + (rt.player.dashTime > 0 ? 0.14 : 0) + (rt.player.fovK || 0);
  const dirX = Math.cos(rt.player.angle);
  const dirY = Math.sin(rt.player.angle);
  const plnX = -dirY * Math.tan(fov * 0.5);
  const plnY = dirX * Math.tan(fov * 0.5);
  const rdx0 = dirX - plnX;
  const rdy0 = dirY - plnY;
  const rdx1 = dirX + plnX;
  const rdy1 = dirY + plnY;
  const mapW = world.wallMap[0].length;
  const mapH = world.wallMap.length;
  const sky=session.selectedMode==='survival'?arenaSky(arena.id):skyTex32;
  const skyOffX = Math.floor((((rt.player.angle / (Math.PI * 2)) % 1) + 1) * SKY_W) % SKY_W;
  const flashPower = rt.muzzleFlash > 0 ? Math.min(1, rt.muzzleFlash / 0.08) * 0.56 : 0;
  const flickWave = Math.sin(performance.now() * 0.011) * 0.065 + Math.sin(performance.now() * 0.029) * 0.035;
  const frameBuf32 = rt.frameBuf32;

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    if (y < horizon) {
      const p = horizon - y;
      const rowDist = ((1.0 - camZ) * H) / (p || 1);
      const cFog = Math.max(0.18, 1 - rowDist * 0.052);
      const cFlash = flashPower * Math.max(0, 1 - rowDist * 0.14);
      const stepX = (rowDist * (rdx1 - rdx0)) / W;
      const stepY = (rowDist * (rdy1 - rdy0)) / W;
      let fxPos = rt.player.x + rowDist * rdx0;
      let fyPos = rt.player.y + rowDist * rdy0;
      const sy = Math.max(0, Math.min(SKY_H - 1, Math.floor(((y - horizon + H * 0.85) / (H * 0.95)) * SKY_H))) * SKY_W;
      for (let x = 0; x < W; x++) {
        const cx = fxPos | 0;
        const cy = fyPos | 0;
        if (cy >= 0 && cy < mapH && cx >= 0 && cx < mapW && world.ceilMap[cy][cx] > 0) {
          const li = cy * world.lightW + cx;
          const sec = (world.lightMap[li] || 0.6) + (world.flickerMap[li] ? flickWave : 0);
          const ck = Math.min(1.08, cFog * sec + cFlash);
          frameBuf32[rowOff + x] = shd(
            ceilTex32[1][((((fyPos - cy) * TEX_SZ) & 127) << 7) + (((fxPos - cx) * TEX_SZ) & 127)],
            ck,
          );
        } else {
          frameBuf32[rowOff + x] = sky[sy + ((skyOffX + (((x * 256) / W) | 0)) & 1023)];
        }
        fxPos += stepX;
        fyPos += stepY;
      }
    } else {
      const p = y - horizon;
      const rowDist = (camZ * H) / (p || 1);
      const fFog = Math.max(0.18, 1 - rowDist * 0.05);
      const fFlash = flashPower * Math.max(0, 1 - rowDist * 0.14);
      const stepX = (rowDist * (rdx1 - rdx0)) / W;
      const stepY = (rowDist * (rdy1 - rdy0)) / W;
      let fxPos = rt.player.x + rowDist * rdx0;
      let fyPos = rt.player.y + rowDist * rdy0;
      for (let x = 0; x < W; x++) {
        const cx = fxPos | 0;
        const cy = fyPos | 0;
        const inM = cy >= 0 && cy < mapH && cx >= 0 && cx < mapW;
        const ft = inM ? world.floorMap[cy][cx] : 1;
        const li = inM ? cy * world.lightW + cx : 0;
        const sec = inM ? (world.lightMap[li] || 0.7) + (world.flickerMap[li] ? flickWave : 0) : 0.6;
        const fk = Math.min(1.08, fFog * sec + fFlash);
        frameBuf32[rowOff + x] = shd(
          floorTex32[ft][((((fyPos - cy) * TEX_SZ) & 127) << 7) + (((fxPos - cx) * TEX_SZ) & 127)],
          fk,
        );
        fxPos += stepX;
        fyPos += stepY;
      }
    }
  }

  const zBuf = (rt.zB = new Float32Array(W));
  for (let x = 0; x < W; x++) {
    const camX = (2 * x) / W - 1;
    const rdx = dirX + plnX * camX;
    const rdy = dirY + plnY * camX;
    let mx = rt.player.x | 0;
    let my = rt.player.y | 0;
    const ddx = Math.abs(1 / (rdx || 1e-6));
    const ddy = Math.abs(1 / (rdy || 1e-6));
    let stepX: number;
    let stepY: number;
    let sideX: number;
    let sideY: number;
    if (rdx < 0) {
      stepX = -1;
      sideX = (rt.player.x - mx) * ddx;
    } else {
      stepX = 1;
      sideX = (mx + 1 - rt.player.x) * ddx;
    }
    if (rdy < 0) {
      stepY = -1;
      sideY = (rt.player.y - my) * ddy;
    } else {
      stepY = 1;
      sideY = (my + 1 - rt.player.y) * ddy;
    }
    let hit = 0;
    let side = 0;
    let st = 0;
    while (hit === 0 && st < 52) {
      st++;
      if (sideX < sideY) {
        sideX += ddx;
        mx += stepX;
        side = 0;
      } else {
        sideY += ddy;
        my += stepY;
        side = 1;
      }
      if (my < 0 || my >= mapH || mx < 0 || mx >= mapW) {
        hit = 1;
        break;
      }
      if (world.wallMap[my][mx] > 0) hit = world.wallMap[my][mx];
    }
    const perp = Math.max(0.08, side === 0 ? sideX - ddx : sideY - ddy);
    zBuf[x] = perp;
    const wallH = H / perp;
    const yStart = Math.max(0, Math.floor(horizon - wallH * (1 - camZ)));
    let yEnd = Math.min(H - 1, Math.floor(horizon + wallH * camZ));
    let dOfs = 0;
    if ((hit >= 9 && hit < 13) || hit === 14) {
      const o = world.dO[my * mapW + mx] || 0;
      if (o > 0) {
        dOfs = o * wallH;
        yEnd = Math.min(yEnd, Math.floor(horizon + wallH * camZ - dOfs));
      }
    }
    const wallX = side === 0 ? rt.player.y + perp * rdy : rt.player.x + perp * rdx;
    const tx = Math.floor((wallX - Math.floor(wallX)) * TEX_SZ) & 127;
    const tex = wallTex32[hit] || wallTex32[1];
    const step = TEX_SZ / wallH;
    let texPos = (yStart - (horizon - wallH * (1 - camZ) - dOfs)) * step;
    const lx = side === 0 ? mx - stepX : mx;
    const ly = side === 1 ? my - stepY : my;
    const wLi = ly >= 0 && ly < world.lightH && lx >= 0 && lx < world.lightW ? ly * world.lightW + lx : 0;
    const wSec = (world.lightMap[wLi] || 0.72) + (world.flickerMap[wLi] ? flickWave : 0);
    const dim = Math.min(
      1.06,
      (side === 1 ? 0.78 : 1.0) * Math.max(0.18, 1 - perp * 0.048) * wSec + flashPower * Math.max(0, 1 - perp * 0.13),
    );
    for (let y = yStart; y <= yEnd; y++) {
      const ty = (texPos | 0) & 127;
      texPos += step;
      let col = tex[(ty << 7) + tx];
      if ((hit===17 || hit===21 || hit===16) && ((col>>8)&255)>114) {
        frameBuf32[y*W+x]=col;continue;
      }
      if (dim < 1) {
        col = (255 << 24) | ((((col >> 16) & 255) * dim) << 16) | ((((col >> 8) & 255) * dim) << 8) | (((col & 255) * dim) | 0);
      }
      frameBuf32[y * W + x] = col;
    }
    if (dOfs > 0 && yEnd > 1 && yEnd < H - 2) {
      frameBuf32[yEnd * W + x] = 0xff42c5f5;
      frameBuf32[(yEnd + 1) * W + x] = 0xff2a6cd9;
    }
  }
  gCtx.putImageData(rt.frameImg, 0, 0);

  const sprites: RenderSprite[] = [];
  rt.enemies.forEach((e) => sprites.push({ x: e.x, y: e.y, z: e.z, k: 'e', ref: e, dist: 0 }));
  rt.projectiles.forEach((p) => sprites.push({ x: p.x, y: p.y, z: p.z, k: 'pr', ref: p, dist: 0 }));
  rt.pickups.forEach((p) => sprites.push({ x: p.x, y: p.y, z: 0.15, k: 'pk', ref: p, dist: 0 }));
  world.stations.forEach((s) => sprites.push({ x: s.x, y: s.y, z: 0.0, k: 'st', ref: s, dist: 0 }));
  rt.pylons.forEach((p) => sprites.push({ x: p.x, y: p.y, z: p.z, k: 'py', ref: p, dist: 0 }));
  if (session.selectedMode === 'protect') sprites.push({ x: rt.relic.x, y: rt.relic.y, z: 0, k: 'relic', dist: 0 });
  if (session.selectedMode === 'escort') {
    sprites.push({ x: rt.payload.x, y: rt.payload.y, z: 0, k: 'payload', dist: 0 });
    CPS.forEach((c, i) => sprites.push({ x: c.x, y: 12.2, z: 0, k: 'cp', ref: i, dist: 0 }));
  }
  world.props.forEach((p) => sprites.push({ x: p.x, y: p.y, z: 0, k: 'pp', ref: p, dist: 0 }));
  for (const c of fx.corpses) sprites.push({ x: c.x, y: c.y, z: c.z0 * Math.max(0, 1 - c.t * 2.2), k: 'cp2', ref: c, dist: 0 });
  for (const p of fx.parts) sprites.push({ x: p.x, y: p.y, z: p.z, k: 'pt', ref: p, dist: 0 });
  for (const it of lv.items) {
    if (!it.got) sprites.push({ x: it.x, y: it.y, z: 0, k: 'it2', ref: it, dist: 0 });
  }

  sprites.forEach((s) => {
    s.dist = Math.hypot(s.x - rt.player.x, s.y - rt.player.y);
  });
  sprites.sort((a, b) => b.dist - a.dist);
  const nowS = performance.now() * 0.004;

  for (const s of sprites) {
    let ang = Math.atan2(s.y - rt.player.y, s.x - rt.player.x) - rt.player.angle;
    while (ang > Math.PI) ang -= Math.PI * 2;
    while (ang < -Math.PI) ang += Math.PI * 2;
    if (Math.abs(ang) > fov * 0.72 || s.dist < 0.25) continue;
    const pd = Math.max(0.1, s.dist * Math.cos(ang));
    const scrX = Math.floor((0.5 + Math.tan(ang) / (2 * Math.tan(fov * 0.5))) * W);
    if (scrX >= 0 && scrX < W && pd > zBuf[scrX]) continue;
    const sc = H / pd;
    const scrY = Math.floor(horizon + (camZ - (s.z || 0)) * sc);

    if (s.k === 'cp2') {
      drawCorpseSprite(gCtx, s.ref as CorpseEntity, scrX, scrY, sc);
    } else if (s.k === 'pt') {
      drawParticleSprite(gCtx, s.ref as ParticleEntity, scrX, scrY, sc);
    } else if (s.k === 'it2') {
      const it = s.ref as LevelItem;
      drawItemSprite(gCtx, it.t, s.x, scrX, scrY, sc, nowS);
    } else if (s.k === 'e') {
      const e = s.ref as EnemyEntity;
      const f = e.pain > 0 ? 2 : e.windup > 0 || (e.chargeTime ?? 0)>0 ? 1 : 0;
      const sh = Math.floor(sc * e.sz);
      const sw = Math.floor(sh * 0.8);
      drawEnemySprite(gCtx, e, f, scrX, scrY, sw, sh);
    } else if (s.k === 'pk') {
      const pk = s.ref as PickupEntity;
      const r = Math.max(3, Math.floor(sc * 0.13));
      const bob = Math.floor(Math.sin(nowS + s.x) * 3);
      if (pk.type === 'coin') {
        drawCoinSprite(gCtx, scrX, scrY, r, nowS, bob, pk);
      } else if (pk.type === 'orb') {
        gCtx.fillStyle = 'rgba(234,185,115,0.22)'; gCtx.fillRect(scrX - (r >> 1), 0, r, scrY);
        gCtx.fillStyle = '#eab973'; gCtx.fillRect(scrX - r, scrY - r * 2 + bob, r * 2, r * 2);
        gCtx.fillStyle = '#fff3d1'; gCtx.fillRect(scrX - (r >> 1), scrY - Math.floor(r * 1.5) + bob, r, r);
      } else {
        drawItemIcon(gCtx, 'hp', scrX, scrY, r * 3.4, bob);
      }
    } else if (s.k === 'st') {
      const stRef = s.ref as StationEntity;
      const r = Math.max(6, Math.floor(sc * 0.24));
      gCtx.fillStyle = '#241f20'; gCtx.fillRect(scrX - r, scrY - r, r * 2, r);
      gCtx.fillStyle = '#b89248'; gCtx.fillRect(scrX - r, scrY - r, r * 2, 2);
      if (stRef.type === 'shrine') {
        gCtx.fillStyle = '#4dd2ff'; gCtx.fillRect(scrX - (r >> 1), scrY - r * 2, r, r);
        gCtx.fillStyle = '#fff'; gCtx.fillRect(scrX - (r >> 2), scrY - r * 2 + 2, r >> 1, r >> 1);
      } else {
        const wid = stRef.wepId ?? 0;
        const gw = r * 3.6;
        const gh = gw * 0.636;
        gCtx.fillStyle = WEAPONS[wid].col + '33';
        gCtx.fillRect(scrX - gw / 2, scrY - r - gh, gw, gh + r);
        gCtx.drawImage(gunIcon[wid], scrX - gw / 2, scrY - r - gh, gw, gh);
      }
    } else if (s.k === 'pr') {
      const pr = s.ref as ProjectileEntity;
      const r = Math.max(3, Math.floor(sc * 0.12));
      const glow=pr.col || '#eab973';
      gCtx.save();
      gCtx.translate(scrX,scrY);
      gCtx.rotate(nowS*1.5);
      gCtx.fillStyle=glow+'44';gCtx.fillRect(-1.35*r,-1.35*r,2.7*r,2.7*r);
      gCtx.fillStyle=glow;gCtx.fillRect(-r,-r,r*2,r*2);
      gCtx.fillStyle='#fff9c8';gCtx.fillRect(-r/3,-r,2*r/3,2*r);gCtx.fillRect(-r,-r/3,r*2,2*r/3);
      gCtx.restore();
    } else if (s.k === 'py') {
      const py = s.ref as PylonEntity;
      const g = gCtx;
      const gy = horizon + camZ * sc;
      const w = Math.max(8, sc * 0.42);
      const h = sc * 1.45;
      const hp = Math.max(0, py.hp / 150);
      const pu = 0.5 + 0.5 * Math.sin(nowS * 2);
      const gl = g.createRadialGradient(scrX, gy - h * 0.55, 2, scrX, gy - h * 0.55, h * 0.75);
      gl.addColorStop(0, `rgba(77,210,255,${0.35 + 0.2 * pu})`);
      gl.addColorStop(1, 'rgba(77,210,255,0)');
      g.fillStyle = gl; g.fillRect(scrX - h * 0.8, gy - h * 1.4, h * 1.6, h * 1.6);
      g.fillStyle = '#2a1a38'; g.fillRect(scrX - w * 0.75, gy - h * 0.08, w * 1.5, h * 0.08);
      g.fillStyle = '#d4a84a'; g.fillRect(scrX - w * 0.75, gy - h * 0.08, w * 1.5, Math.max(1, h * 0.012));
      g.beginPath(); g.moveTo(scrX - w * 0.5, gy - h * 0.08); g.lineTo(scrX - w * 0.28, gy - h * 0.8); g.lineTo(scrX, gy - h); g.lineTo(scrX + w * 0.28, gy - h * 0.8); g.lineTo(scrX + w * 0.5, gy - h * 0.08); g.closePath();
      g.fillStyle = '#3b2a52'; g.fill(); g.lineWidth = Math.max(1, w * 0.06); g.strokeStyle = '#d4a84a'; g.stroke();
      g.beginPath(); g.moveTo(scrX, gy - h); g.lineTo(scrX + w * 0.28, gy - h * 0.8); g.lineTo(scrX + w * 0.5, gy - h * 0.08); g.lineTo(scrX, gy - h * 0.08); g.closePath(); g.fillStyle = 'rgba(120,90,160,.5)'; g.fill();
      g.fillStyle = `rgba(77,210,255,${0.7 + 0.3 * pu})`;
      g.beginPath(); g.moveTo(scrX, gy - h * 0.72); g.lineTo(scrX + w * 0.16, gy - h * 0.5); g.lineTo(scrX, gy - h * 0.28); g.lineTo(scrX - w * 0.16, gy - h * 0.5); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.fillRect(scrX - w * 0.03, gy - h * 0.55, w * 0.06, h * 0.1);
      const bw = Math.max(24, w * 1.6);
      g.fillStyle = '#000'; g.fillRect(scrX - bw / 2 - 1, gy - h - 12, bw + 2, 7);
      g.fillStyle = '#4dd2ff'; g.fillRect(scrX - bw / 2, gy - h - 11, bw * hp, 5);
      g.font = `bold ${Math.max(8, Math.floor(sc * 0.1))}px monospace`;
      g.textAlign = 'center'; g.fillStyle = '#f5c542'; g.fillText('SEAL PYLON', scrX, gy - h - 16);
    } else if (s.k === 'relic' && convoyImg) {
      const sw = Math.floor(sc * 2.4);
      const sh = sw / 2;
      const bw = sw * 0.56;
      const hp = Math.max(0, rt.relic.hp / rt.relic.maxHp);
      gCtx.drawImage(convoyImg, scrX - sw / 2, scrY - sh, sw, sh);
      if (hp < 1 && scrY-sh > H*0.36) {
        gCtx.fillStyle = '#141010'; gCtx.fillRect(scrX - bw / 2 - 2, scrY - sh - 10, bw + 4, 8);
        gCtx.fillStyle = '#6b5539'; gCtx.fillRect(scrX - bw / 2 - 1, scrY - sh - 9, bw + 2, 6);
        gCtx.fillStyle = '#1f1616'; gCtx.fillRect(scrX - bw / 2, scrY - sh - 8, bw, 4);
        gCtx.fillStyle = hp > 0.35 ? '#d89b48' : '#d9382c'; gCtx.fillRect(scrX - bw / 2, scrY - sh - 8, bw * hp, 4);
      }
    } else if (s.k === 'cp') {
      const cpIdx = s.ref as number;
      const got = cpIdx < rt.payload.cp;
      const col = got ? '#5cff8d' : '#f5c542';
      const r = Math.max(3, Math.floor(sc * 0.06));
      const sh = Math.floor(sc * 1.1);
      gCtx.fillStyle = got ? 'rgba(92,255,141,.22)' : 'rgba(245,197,66,.25)'; gCtx.fillRect(scrX - r * 2, 0, r * 4, scrY);
      gCtx.fillStyle = '#d8d0c0'; gCtx.fillRect(scrX - (r >> 1), scrY - sh, r, sh);
      gCtx.fillStyle = col; gCtx.fillRect(scrX, scrY - sh, r * 5, r * 3.5);
      gCtx.fillStyle = '#000'; gCtx.fillRect(scrX + r, scrY - sh + r, r * 2, r);
    } else if (s.k === 'payload') {
      let nE = 99;
      for (const e of rt.enemies) nE = Math.min(nE, Math.hypot(e.x - rt.payload.x, e.y - rt.payload.y));
      const mv = rt.payload.state === 'moving' && Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) < 3.4;
      const f = nE < 8 ? 1 : mv ? 2 : 0;
      const sh = Math.floor(sc * 0.95);
      const sw = Math.floor(sh * 0.8);
      const tm = performance.now();
      const tr = Math.round(Math.sin(tm * 0.05) * (f === 1 ? 3 : 1.5));
      const hop = f === 2 ? Math.abs(Math.sin(tm * 0.012)) * sh * 0.05 : 0;
      gCtx.drawImage(humanSpr[f], scrX - (sw >> 1) + tr, scrY - sh * (rt.payload.down ? 0.55 : 1) - hop, sw, sh * (rt.payload.down ? 0.55 : 1));
    } else if (s.k === 'pp') {
      const r = Math.max(4, Math.floor(sc * 0.1));
      const fl = Math.sin(nowS * 3.8 + s.x * 2.7 + s.y) * r * 0.35;
      const wingCol =
        session.selectedMode === 'survival'
          ? s.x < 18 && s.y < 18
            ? ['#e8c670', '#fff3c4', 'rgba(232,198,112,.14)']
            : s.x >= 18 && s.y < 18
              ? ['#f06648', '#ffd59a', 'rgba(240,102,72,.16)']
              : s.x < 18
                ? ['#d4262c', '#ff9a7a', 'rgba(212,38,44,.15)']
                : ['#67bfd4', '#d2f6ff', 'rgba(103,191,212,.14)']
          : ['#f06648', '#ffd88c', 'rgba(240,102,72,.15)'];
      gCtx.fillStyle = wingCol[2]; gCtx.fillRect(scrX - r * 3.2, scrY - r * 9.2 + fl * 0.4, r * 6.4, r * 6.4);
      gCtx.fillStyle = '#1f1a1c'; gCtx.fillRect(scrX - r * 0.25, scrY - r * 5, r * 0.5, r * 5); gCtx.fillRect(scrX - r, scrY - r * 0.6, r * 2, r * 0.6);
      gCtx.fillStyle = '#9f7836'; gCtx.fillRect(scrX - r * 1.2, scrY - r * 5.4, r * 2.4, r * 0.9);
      gCtx.fillStyle = wingCol[0]; gCtx.fillRect(scrX - r * 0.8, scrY - r * 7.1 + fl, r * 1.6, r * 1.9 - fl * 0.5);
      gCtx.fillStyle = wingCol[1]; gCtx.fillRect(scrX - r * 0.4, scrY - r * 6.6 + fl, r * 0.8, r * 1.2);
    }
  }

  paintWorld(gCtx,W,H,camZ,horizon,fov,zBuf);
  const spd = Math.hypot(rt.player.vx, rt.player.vy);
  const bobX = spd > 0.3 ? Math.floor(Math.sin(performance.now() * 0.009) * 5) : 0;
  const bobY = spd > 0.3 ? Math.floor(Math.abs(Math.cos(performance.now() * 0.009)) * 5) : 0;
  let relY = 0;
  let relTilt = 0;
  if (rt.reloadTimer > 0) {
    const p = 1 - rt.reloadTimer / (WEAPONS[rt.curWep].relTime / getMods().rel);
    relY = Math.floor(Math.sin(p * Math.PI) * 38);
    relTilt = Math.sin(p * Math.PI * 2) * 0.28;
  }

  if (!rt.deathSeq.active) {
    drawViewmodel(
      gCtx,
      W,
      H - Math.round(H * 0.165),
      relY + Math.round(rt.swayY * 0.55),
      relTilt - run.lift*1.45 + run.swing*0.85,
      bobX + Math.round(rt.swayX * 0.65),
      bobY,
    );
    for (const sh of rt.shells) {
      const sx = Math.round(sh.x * W);
      const sy = Math.round(sh.y * H);
      gCtx.fillStyle = '#140f0c'; gCtx.fillRect(sx - 1, sy - 1, 5, 3);
      gCtx.fillStyle = sh.col; gCtx.fillRect(sx, sy, 3, 2);
    }
    const cx = W >> 1;
    const cy = H >> 1;
    const gap = rt.hitMarker > 0 ? 3 : 2;
    gCtx.fillStyle = rt.critMarker > 0 ? '#f06648' : rt.hitMarker > 0 ? '#eab973' : 'rgba(241,231,210,0.85)';
    gCtx.fillRect(cx - 3 - gap, cy, 3, 1); gCtx.fillRect(cx + 1 + gap, cy, 3, 1);
    gCtx.fillRect(cx, cy - 3 - gap, 1, 3); gCtx.fillRect(cx, cy + 1 + gap, 1, 3);
    if (rt.hitMarker > 0) {
      gCtx.fillStyle = rt.critMarker > 0 ? '#f06648' : '#f1e7d2';
      gCtx.fillRect(cx - 4, cy - 4, 2, 2); gCtx.fillRect(cx + 3, cy - 4, 2, 2);
      gCtx.fillRect(cx - 4, cy + 3, 2, 2); gCtx.fillRect(cx + 3, cy + 3, 2, 2);
    }
    if (rt.dmgFlash > 0) {
      gCtx.fillStyle = `rgba(215,28,38,${rt.dmgFlash * 1.15})`;
      gCtx.fillRect(0, 0, W, H);
    }
    paintImpact(gCtx,W,H);
    renderRadar();
    drawHudPortrait(document.getElementById('hudPortraitCanvas') as HTMLCanvasElement | null, rt.portraitReact, rt.portraitLook);
    renderDoomStbar();
  }

  // Automap & level decor overlays
  const bh = Math.round(H * 0.17);
  const hz = Math.floor(H * 0.5 + rt.player.pitch * H * 0.65);
  const pr = (x: number, y: number) => {
    const dx = x - rt.player.x;
    const dy = y - rt.player.y;
    let a = Math.atan2(dy, dx) - rt.player.angle;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    if (Math.abs(a) > fov / 2 + 0.3) return null;
    const p = Math.hypot(dx, dy) * Math.cos(a);
    if (p < 0.25) return null;
    const sx = Math.round((W / 2) * (1 + Math.tan(a) / Math.tan(fov / 2)));
    return sx < 0 || sx >= W || zBuf[sx] < p ? null : { sx, s: H / p };
  };
  for (const d of lv.decor) {
    const q = pr(d.x, d.y);
    if (!q) continue;
    const yc = hz - q.s * (1 - camZ);
    const s = q.s;
    gCtx.fillStyle = '#946610'; gCtx.fillRect(q.sx - 1, yc, 2, s * 0.14);
    gCtx.fillStyle = '#f5c542'; gCtx.fillRect(q.sx - s * 0.22, yc + s * 0.14, s * 0.44, s * 0.05);
    [-0.17, 0, 0.17].forEach((o, i) => {
      gCtx.fillStyle = i === 1 ? '#ffd24a' : '#ff7a1c';
      gCtx.fillRect(q.sx + s * o - s * 0.03, yc + s * 0.05, s * 0.06, s * 0.09);
    });
  }
  if (lv.map) renderAutomap(gCtx, W, H, bh);

  if (fx.flash > 0) {
    gCtx.fillStyle = `rgba(255,230,200,${fx.flash * 0.7})`;
    gCtx.fillRect(0, 0, W, H);
  }

  const sx = fx.shake > 0 ? (Math.random() - 0.5) * fx.shake * 16 : 0;
  const sy = fx.shake > 0 ? (Math.random() - 0.5) * fx.shake * 16 : 0;
  if (rt.deathSeq.active) {
    const p = Math.min(1, rt.deathSeq.t / 1.05);
    const ease = 1 - Math.pow(1 - p, 3);
    const roll = (rt.deathSeq.tiltDir * 8.5 * ease).toFixed(2);
    const scVal = (1 + 0.25 * ease).toFixed(3);
    gameCanvas.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${scVal}) rotate(${roll}deg)`;
    const vg = gCtx.createRadialGradient(W / 2, H / 2, H * 0.18, W / 2, H / 2, H * 0.82);
    vg.addColorStop(0, `rgba(120,10,16,${(0.12 + 0.18 * ease).toFixed(2)})`);
    vg.addColorStop(1, `rgba(18,4,6,${(0.55 + 0.35 * ease).toFixed(2)})`);
    gCtx.fillStyle = vg;
    gCtx.fillRect(0, 0, W, H);
  } else {
    gameCanvas.style.transform = fx.shake > 0 ? `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)` : '';
    const hp = rt.player.hp / rt.player.maxHp;
    if (hp < 0.35 && hp > 0) {
      const a = (0.25 + 0.2 * Math.max(0, Math.sin(performance.now() * 0.008 * (1.5 - hp)))) * (1 - hp);
      const v = gCtx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
      v.addColorStop(0, 'rgba(160,0,20,0)');
      v.addColorStop(1, `rgba(160,0,20,${a * 2})`);
      gCtx.fillStyle = v;
      gCtx.fillRect(0, 0, W, H);
    }
  }
}
