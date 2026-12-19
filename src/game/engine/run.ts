import { WEAPONS } from '../config';
import { rt, fx } from '../state';
import { playSfx } from '../audio/sfx';
import type { EnemyEntity } from '../types';

export type Point = { x: number; y: number };
export const gifts = ['Double jump', 'Boomerang', 'Ammo on hit', 'Backup', 'Lightning', 'Fury'];
export const giftTips = ['Jump again in the air', 'Reap throws a returning blade', 'Damage refills your gun', 'A fallen angel fights for you', 'Reap calls lightning', 'Press X to trade 8 HP for fury'];
export type Drop = Point & { gift: number; life: number; source: EnemyEntity };
export type Bolt = Point & { t: number; holy: boolean; r: number };
export type Blade = Point & { a: number; age: number; back: boolean; hit: Set<EnemyEntity> };
export type Echo = Point & { enemy: EnemyEntity; cd: number; target?: Point };
export const distance = (a: Point, b: Point) => Math.hypot(b.x-a.x,b.y-a.y);
export const bearing = (a: Point, b: Point) => Math.atan2(b.y-a.y,b.x-a.x);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface SlotState {
  phase:'ready'|'spin'|'paid';
  face:number[];
  time:number;
  stops:number;
  tick:number;
  title:string;
  detail:string;
  match:number;
}
function freshRun() {
  return {
    slots:null as SlotState|null, shock:0, marked:null as EnemyEntity|null, deadline:0, pursuit:0,
    slide: 0, slideCd: 0, lift: 0, hop: 0, queue: 0, airJump: true,
    reap: 0, swing: 0, confirm: 0, combo: 0, longest: 0, chain: 0, flash: '', feedback: 0,
    lastGun: -1, swap: 0, blood: 0, nextEvent: 10, lastEvent: '', event: '', eventTime: 0, thunder: 0,
    drops: [] as Drop[], bolts: [] as Bolt[], blades: [] as Blade[], echo: null as Echo | null,
    times: gifts.map(() => 0), ranks: {} as Record<string, number>, offers: [] as string[],
    waiting: false, scorched: new WeakMap<EnemyEntity,number>(), wallHits: new Map<number,number>(), lastGift: -1, serial: 0, gust: 0,
    trail: [] as (Point & { life: number; start: Point })[],
  };
}
export const run = freshRun();
export function resetRun(): void {
  Object.assign(run, freshRun());
  document.getElementById('payday')?.setAttribute('hidden','');
  document.getElementById('bargain')?.setAttribute('hidden','');
  for (const id of ['combatLine','chainLine','omen','gifts','strikeCue']) {
    const node = document.getElementById(id);
    if (node) node.textContent = '';
  }
}
export const rank = (key: string) => run.ranks[key] || 0;
export const active = (i: number) => run.times[i] > 0;
export const playing = () => rt.gameRunning && !rt.gamePaused && !rt.deathSeq.active;
export function callout(label: string): void {
  run.flash = label;
  run.feedback = 1.15;
}
export function burst(at: Point, color: string, count = 12): void {
  for (let i=0; i<count; i++) {
    const a = i * 2.4;
    const speed = 0.6 + Math.random()*2.5;
    fx.parts.push({ k:'d', x:at.x, y:at.y, z:0.36, vx:Math.cos(a)*speed, vy:Math.sin(a)*speed,
      vz:Math.random()*3, life:0.15+Math.random()*0.32, col:i%4 ? color : '#fff3cc', sz:0.75 });
  }
}

export function slide(): void {
  const p = rt.player;
  if (!playing() || run.slideCd > 0 || p.z > 0.02 || p.vz > 0) return;
  const dx = +!!rt.keys.KeyW - +!!rt.keys.KeyS - rt.joyVec.y;
  const dy = +!!rt.keys.KeyD - +!!rt.keys.KeyA + rt.joyVec.x;
  const a = p.angle + (Math.hypot(dx,dy)>0.1 ? Math.atan2(dy,dx) : 0);
  const speed = Math.max(8, Math.hypot(p.vx,p.vy));
  p.vx = Math.cos(a)*speed;
  p.vy = Math.sin(a)*speed;
  run.slide = 0.48;
  run.slideCd = rank('skate') ? 0.675 : 1.35;
  if (rank('skate')) {
    const w=rt.curWep;
    if (rt.wepRes[w]>0 && rt.wepMag[w]<WEAPONS[w].mag) {
      rt.wepMag[w]++;
      rt.wepRes[w]--;
    }
  }
  playSfx('slide');
}

export function jump(): void {
  if (!playing()) return;
  const p = rt.player;
  if (p.z > 0.01 || p.vz > 0) {
    if (active(0) && run.airJump && p.vz <= 0.1) {
      p.vz = 2.45;
      run.airJump = false;
      playSfx('wings');
      burst(p,'#96edff');
    } else run.queue = 0.145;
    return;
  }
  const speed = Math.hypot(p.vx,p.vy);
  if ((run.hop > 0 || run.slide > 0) && speed > 2.5) {
    const factor = Math.min(9.4/speed,1.14);
    p.vx *= factor; p.vy *= factor;
  }
  run.queue = run.slide = run.hop = 0;
  p.vz = 2.94;
  playSfx('jump');
}

export function move(dt: number, speedMod: number): void {
  const p = rt.player;
  const keys = rt.keys;
  run.queue -= dt;
  run.hop -= dt;
  run.slideCd = Math.max(0,run.slideCd-dt);
  run.slide = Math.max(0,run.slide-dt);
  if (p.z > 0 || p.vz !== 0) {
    p.z += p.vz*dt - 5.2*dt*dt;
    p.vz -= 10.4*dt;
    // Keep the eye below the ceiling of a single-storey sector.
    if (p.z > 0.465) { p.z = 0.465; p.vz = Math.min(0,p.vz); }
    if (p.z <= 0) {
      p.z = p.vz = 0;
      run.airJump = true;
      run.hop = 0.115;
      run.lift = 0.085;
      if (run.queue > 0) jump();
    }
  }
  const forward = +!!keys.KeyW - +!!keys.KeyS - rt.joyVec.y;
  const side = +!!keys.KeyD - +!!keys.KeyA + rt.joyVec.x;
  const len = Math.hypot(forward,side);
  const speed = (p.dashTime>0 ? 8.6 : keys.ShiftLeft || keys.ShiftRight || rt.joySprint ? 5.45 : 3.85)*speedMod;
  const ux = (Math.cos(p.angle)*forward-Math.sin(p.angle)*side)/Math.max(1,len);
  const uy = (Math.sin(p.angle)*forward+Math.cos(p.angle)*side)/Math.max(1,len);
  if (run.slide > 0) {
    const friction = Math.exp(-0.88*dt);
    p.vx *= friction; p.vy *= friction;
  } else if (p.z>0 || p.vz>0 || run.hop>0 && len>0) {
    const along = p.vx*ux+p.vy*uy;
    const gain = Math.max(0,Math.min(speed-along,dt*22));
    const max = Math.min(1,9.4/Math.max(0.01,Math.hypot(p.vx+gain*ux,p.vy+gain*uy)));
    p.vx = (p.vx+gain*ux)*max;
    p.vy = (p.vy+gain*uy)*max;
  } else {
    const k=1-Math.exp(-dt*20);
    p.vx += (ux*speed-p.vx)*k;
    p.vy += (uy*speed-p.vy)*k;
  }
  run.lift += ((run.slide>0 ? 0.18 : 0)-run.lift)*(1-Math.exp(-dt*19));
}
