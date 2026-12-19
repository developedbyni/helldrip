import { WEAPONS } from '../config';
import { playSfx } from '../audio/sfx';
import { fx, lv, rt, session, world } from '../state';
import type { DoorState } from '../types';
import { showToast } from '../ui/hud';

export function isWalkable(x: number, y: number, r = 0.26): boolean {
  const W = world.wallMap[0]?.length || 1;
  for (const [a, b] of [
    [-r, -r],
    [r, r],
    [r, -r],
    [-r, r],
  ]) {
    const X = Math.floor(x + a);
    const Y = Math.floor(y + b);
    const t = world.wallMap[Y]?.[X];
    if (t !== 0) {
      if (t !== undefined && t >= 9 && t !== 13 && t !== 15 && t !== 16 && world.dO[Y * W + X] > 0.7) continue;
      return false;
    }
  }
  return true;
}

export function castRay(ox: number, oy: number, ang: number): { dist: number; hit: number; side: number } {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  let mx = Math.floor(ox);
  let my = Math.floor(oy);
  const ddx = Math.abs(1 / (dx || 1e-6));
  const ddy = Math.abs(1 / (dy || 1e-6));
  let stepX: number;
  let stepY: number;
  let sideX: number;
  let sideY: number;
  if (dx < 0) {
    stepX = -1;
    sideX = (ox - mx) * ddx;
  } else {
    stepX = 1;
    sideX = (mx + 1 - ox) * ddx;
  }
  if (dy < 0) {
    stepY = -1;
    sideY = (oy - my) * ddy;
  } else {
    stepY = 1;
    sideY = (my + 1 - oy) * ddy;
  }
  let hit = 0;
  let side = 0;
  let st = 0;
  const H = world.wallMap.length;
  const W = world.wallMap[0].length;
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
    if (my < 0 || my >= H || mx < 0 || mx >= W) {
      hit = 1;
      break;
    }
    if (world.wallMap[my][mx] > 0) hit = world.wallMap[my][mx];
  }
  const dist = side === 0 ? sideX - ddx : sideY - ddy;
  return { dist: Math.max(0.05, dist), hit: hit || 1, side };
}

export function bfs(tx: number, ty: number): Int16Array {
  const closedDoors = lv.doors.filter((d) => d.id !== 14 && world.wallMap[d.y][d.x] !== 0);
  closedDoors.forEach((d) => {
    world.wallMap[d.y][d.x] = 0;
  });

  const W = world.wallMap[0].length;
  const H = world.wallMap.length;
  const d = new Int16Array(W * H).fill(-1);
  const q: number[] = [];
  const sx = Math.floor(tx);
  const sy = Math.floor(ty);
  if (sx >= 0 && sy >= 0 && sx < W && sy < H) {
    d[sy * W + sx] = 0;
    q.push(sx, sy);
    for (let i = 0; i < q.length; i += 2) {
      const x = q[i];
      const y = q[i + 1];
      const c = d[y * W + x];
      for (const [a, b] of [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ]) {
        const nx = x + a;
        const ny = y + b;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || d[ny * W + nx] >= 0 || world.wallMap[ny][nx] > 0) continue;
        if (a && b && (world.wallMap[y][nx] > 0 || world.wallMap[ny][x] > 0)) continue;
        d[ny * W + nx] = c + 1;
        q.push(nx, ny);
      }
    }
  }

  closedDoors.forEach((door) => {
    world.wallMap[door.y][door.x] = door.id;
  });
  return d;
}

export function findFreeTile(minD = 6): { x: number; y: number } {
  const W = world.wallMap[0].length;
  const H = world.wallMap.length;
  for (let i = 0; i < 60; i++) {
    const x = 1.5 + Math.random() * (W - 3);
    const y = 1.5 + Math.random() * (H - 3);
    if (world.wallMap[Math.floor(y)][Math.floor(x)] === 0 && Math.hypot(x - rt.player.x, y - rt.player.y) > minD) {
      return { x, y };
    }
  }
  return { x: 3.5, y: 3.5 };
}

export function findSpawn(): { x: number; y: number } {
  const W = world.wallMap[0].length;
  const H = world.wallMap.length;
  if(session.selectedMode==='survival'){
    const p=rt.player;
    const field=rt.flowP;
    let best=null, score=Infinity;
    for(let i=0;i<42;i++){
      const angle=p.angle+(i<15?(Math.random()-.5)*1.45:Math.random()*Math.PI*2);
      const d=5+Math.random()*6;
      const x=p.x+Math.cos(angle)*d,y=p.y+Math.sin(angle)*d;
      if(!isWalkable(x,y,.36)||rt.enemies.some(e=>Math.hypot(e.x-x,e.y-y)<1.25))continue;
      const path=field?.[Math.floor(y)*W+Math.floor(x)]??d;
      if(path<0 || path>15) continue;
      const cover=castRay(p.x,p.y,angle).dist<d;
      const value=path*.65+Math.abs(d-7)+(cover?0:i<15?1:3);
      if(value<score){ best={x,y};score=value; }
    }
    if(best)return best;
  }
  let best: { x: number; y: number } | null = null;
  for (let i = 0; i < 40; i++) {
    const x = 1.5 + Math.random() * (W - 3);
    const y = 1.5 + Math.random() * (H - 3);
    if (!isWalkable(x, y, 0.3)) continue;
    const d = Math.hypot(x - rt.player.x, y - rt.player.y);
    if (d < 8 || d > 18) continue;
    const ba = Math.atan2(y - rt.player.y, x - rt.player.x);
    let a = ba - rt.player.angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    if (!(Math.abs(a) < 0.75 && castRay(rt.player.x, rt.player.y, ba).dist > d)) return { x, y };
    best = best || { x, y };
  }
  return best || findFreeTile(7);
}

export function openDoor(d: DoorState): void {
  const prevState = d.st;
  if (d.st !== 0 && d.st !== 3) return;
  d.st = 1;
  lv.doors.forEach((n) => {
    if (n !== d && n.id === d.id && Math.abs(n.x - d.x) + Math.abs(n.y - d.y) === 1 && (n.st === 0 || n.st === 3)) {
      n.st = 1;
    }
  });
  if (prevState !== d.st && d.st === 1) {
    fx.shake = Math.max(fx.shake, 0.2);
    playSfx('wall');
  }
}

export function lookAtTile(): { d: number; tx: number; ty: number; t: number | undefined } {
  const a = rt.player.angle;
  const r = castRay(rt.player.x, rt.player.y, a);
  const tx = Math.floor(rt.player.x + Math.cos(a) * (r.dist + 0.02));
  const ty = Math.floor(rt.player.y + Math.sin(a) * (r.dist + 0.02));
  return { d: r.dist, tx, ty, t: world.wallMap[ty]?.[tx] };
}

export function updateLevelOverlay(dt: number): void {
  const W = world.wallMap[0].length;
  lv.t += dt;
  for (const d of lv.doors) {
    const i = d.y * W + d.x;
    if (d.st === 0 || d.st === 3) {
      if (d.id !== 14 && rt.enemies.some((e) => Math.hypot(e.x - d.x - 0.5, e.y - d.y - 0.5) < 1.5)) openDoor(d);
    }
    if (d.st === 1) {
      d.o += dt * 1.7;
      if (d.o >= 1) {
        d.o = 1;
        d.st = 2;
        d.t = 4.5;
        world.wallMap[d.y][d.x] = 0;
      }
    } else if (d.st === 2) {
      d.t -= dt;
      const near =
        Math.hypot(rt.player.x - d.x - 0.5, rt.player.y - d.y - 0.5) < 1.1 ||
        rt.enemies.some((e) => Math.hypot(e.x - d.x - 0.5, e.y - d.y - 0.5) < 1.1);
      if (near) d.t = 1;
      else if (d.t <= 0) {
        d.st = 3;
        world.wallMap[d.y][d.x] = d.id;
      }
    } else if (d.st === 3) {
      d.o -= dt * 1.7;
      if (d.o <= 0) {
        d.o = 0;
        d.st = 0;
      }
    }
    world.dO[i] = d.o;
  }

  const ft = lv.fH[Math.floor(rt.player.y)]?.[Math.floor(rt.player.x)] || 0;
  rt.player.fz += (ft - rt.player.fz) * Math.min(1, 9 * dt);
  if (rt.player.hp < lv.lastHp - 1) lv.pain = 0.7;
  lv.lastHp = rt.player.hp;
  lv.pain -= dt;
  lv.grin -= dt;

  for (const it of lv.items) {
    if (it.got || Math.hypot(it.x - rt.player.x, it.y - rt.player.y) > 0.7) continue;
    let ok = true;
    let m = '';
    if (it.t === 'h') {
      ok = rt.player.hp < rt.player.maxHp;
      rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + 25);
      m = 'MEDKIT';
    } else if (it.t === 'H') {
      ok = rt.player.hp < rt.player.maxHp;
      rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + 50);
      m = 'LARGE MEDKIT';
    } else if (it.t === 'a') {
      ok = rt.player.armor < rt.player.maxArmor;
      rt.player.armor = Math.min(rt.player.maxArmor, rt.player.armor + 50);
      m = 'ARMOR';
      lv.grin = 0.8;
    } else {
      for (let i = 1; i < 5; i++) rt.wepRes[i] += WEAPONS[i].mag;
      m = 'AMMO';
    }
    if (ok) {
      it.got = 1;
      playSfx('coin');
      showToast('PICKED UP ' + m);
    }
  }

  for (let k = -18; k <= 18; k++) {
    const a = rt.player.angle + k * 0.026;
    const r = castRay(rt.player.x, rt.player.y, a);
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let d = 0; d <= r.dist + 0.05; d += 0.45) {
      const x = Math.floor(rt.player.x + c * d);
      const y = Math.floor(rt.player.y + s * d);
      if (lv.seen[y]) lv.seen[y][x] = 1;
    }
  }

  const l = lookAtTile();
  const ip = document.getElementById('interactPrompt');
  if (ip && l.d < 1.8 && l.t !== undefined && l.t >= 9 && l.t !== 13 && l.t !== 15 && l.t !== 16) {
    ip.textContent = '[E] OPEN GATE';
    ip.style.display = 'block';
  }
}
