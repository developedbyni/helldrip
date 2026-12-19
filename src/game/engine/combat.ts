import { run, rank, active, jump, callout, burst } from './run';
import { fallen } from './rites';
import { hitSeal } from './pacts';
import { syncGameplay } from '../platform';
import { CLASSES, WEAPONS } from '../config';
import { stopMusic } from '../audio/music';
import { playSfx, playSplat } from '../audio/sfx';
import { drawHudPortrait } from '../art/roster';
import { angelSpr, spawnBloodSpray } from '../art/sprites';
import { fx, lv, rt, session, world } from '../state';
import type { DeathDrop, EnemyEntity, SkillMods } from '../types';
import { byId, fmtRunTime, modeTitle, runProgressLabel, showBanner, showToast, updateHud, updateWepPills } from '../ui/hud';
import { castRay, isWalkable, lookAtTile, openDoor } from '../world/level';
import { getMaxMag, resetSlotMachine } from './slotMachine';

let novaGuard = false;

export function getRank(id: string): number {
  return rt.skills[id] || 0;
}

export function getMods(): SkillMods {
  return {
    dmg: (run.blood>0 ? 2 : 1)*(1+0.4*rank('glass')) + (getRank('hs_dmg') + getRank('sw_dmg') + getRank('ns_dmg') + getRank('br_dmg')) * 0.14 + (rt.player.rampageTime > 0 ? 0.4 : 0),
    rel: 0.2*rank('haste') + (session.selectedClass === 'demon' ? 1.2 : 1) + (getRank('hs_rel') + getRank('br_rel') + getRank('sw_rel') + getRank('ns_rel')) * 0.18,
    fir: 1 + 0.15*rank('fury') + (run.blood>0?0.35:0) + (getRank('hs_fir') + getRank('ns_fir')) * 0.12 + (rt.player.deadeyeTime > 0 ? 0.55 : 0),
    crit: (getRank('hs_crit') + getRank('sw_crit') + getRank('ns_crit')) * 0.13 + (rt.player.deadeyeTime > 0 ? 1.0 : 0) + (rt.player.shadowBoost > 0 ? 0.5 : 0),
    spd: (session.selectedClass === 'djinn' ? 1.08 : 1) + (getRank('hs_spd') + getRank('sw_spd') + getRank('ns_spd')) * 0.08,
    dr: Math.max(0.5, 1 - (getRank('br_dr') + getRank('ns_dr')) * 0.1),
    coins: 1 + 0.35*rank('vow') + (getRank('hs_luck') + getRank('br_luck') + getRank('ns_luck')) * 0.2 + getRank('sw_coin') * 0.25,
    orbBonus: (getRank('hs_luck') + getRank('br_luck') + getRank('ns_luck')) * 0.045 + getRank('sw_orb') * 0.06,
    cdMult: Math.max(0.45, 1 - (getRank('hs_cd') + getRank('br_cd') + getRank('sw_cd') + getRank('ns_cd')) * 0.15),
  };
}

export function triggerJump(): void {
  jump();
}

export function switchWeapon(i: number): void {
  if (!rt.ownedWeps[i]) return;
  if (i!==rt.curWep && run.lastGun===rt.curWep && run.swap>0) rt.shootCd=0;
  rt.curWep = i;
  rt.reloadTimer = 0;
  updateWepPills();
  updateHud();
}

export function nextOwnedWeapon(): void {
  for (let s = 1; s <= 5; s++) {
    const n = (rt.curWep + s) % 5;
    if (rt.ownedWeps[n]) {
      switchWeapon(n);
      return;
    }
  }
}

export function startReload(): void {
  if (rt.gamePaused || rt.reloadTimer > 0) return;
  const maxM = getMaxMag(rt.curWep);
  if (rt.wepMag[rt.curWep] >= maxM || (!WEAPONS[rt.curWep].inf && rt.wepRes[rt.curWep] <= 0)) return;
  rt.reloadTimer = WEAPONS[rt.curWep].relTime / getMods().rel;
  rt.reloadStage = 1;
  playSfx('reload1');
}

export function triggerInteract(): void {
  if (rt.gamePaused) return;
  const look = lookAtTile();
  if (look.d < 1.8 && look.t !== undefined && look.t >= 9 && look.t !== 13 && look.t !== 15 && look.t !== 16) {
    const d = lv.doors.find((door) => door.x === look.tx && door.y === look.ty);
    if (d && (d.st === 0 || d.st === 3)) {
      openDoor(d);
      playSfx('wall');
      if (d.id === 14) {
        lv.sec++;
        showToast('A SECRET IS REVEALED!');
      }
    }
    return;
  }

  if (session.selectedMode === 'escort' && rt.payload.down && Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) < 2.1) {
    rt.payload.down = false;
    rt.payload.hp = 60;
    rt.payload.ward = 50;
    rt.payload.quiet = 0;
    playSfx('buy');
    showBanner('PILGRIM REVIVED');
    return;
  }
  if (session.selectedMode === 'protect' && rt.relic.hp < rt.relic.maxHp && Math.hypot(rt.relic.x - rt.player.x, rt.relic.y - rt.player.y) < 1.9) {
    if (rt.player.coins < 60) {
      showToast('Repairs cost 60 coins');
      return;
    }
    rt.player.coins -= 60;
    rt.relic.hp = Math.min(rt.relic.maxHp, rt.relic.hp + 120);
    playSfx('buy');
    showToast('Convoy repaired');
    return;
  }
  if (!rt.nearStation) return;

  if (rt.nearStation.type === 'wep') {
    const w = WEAPONS[rt.nearStation.wepId ?? 0];
    if (!rt.ownedWeps[w.id]) {
      if (rt.player.coins < w.cost) {
        showToast('NOT ENOUGH COINS!');
        return;
      }
      rt.player.coins -= w.cost;
      rt.ownedWeps[w.id] = true;
      rt.wepMag[w.id] = getMaxMag(w.id);
      rt.wepRes[w.id] = w.mag * 4;
      playSfx('buy');
      switchWeapon(w.id);
      showBanner(`ACQUIRED ${w.name}!`);
    } else {
      if (rt.player.coins < w.ammoCost) {
        showToast('NOT ENOUGH COINS!');
        return;
      }
      rt.player.coins -= w.ammoCost;
      rt.wepRes[w.id] += w.mag * 3;
      playSfx('buy');
      showToast(`+${w.mag * 3} ${w.short} AMMO!`);
    }
  } else if (rt.nearStation.type === 'shrine') {
    if (rt.player.coins < 75) {
      showToast('NEED 75 COINS!');
      return;
    }
    rt.player.coins -= 75;
    rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + 45);
    rt.player.armor = Math.min(rt.player.maxArmor, rt.player.armor + 40);
    playSfx('buy');
    showToast('SHRINE BLESSING: +45 HP & +40 ARMOR!');
  }
  updateHud();
}

function triggerEnemyDeathFx(e: EnemyEntity, ang: number, over: boolean): void {
  const key = e.spr || e.type;
  const spr = angelSpr[key];
  const big = e.type === 'boss';
  const gib = !big && (over || rt.curWep === 4 || (rt.curWep === 1 && Math.random() < 0.5) || Math.random() < 0.1);
  fx.grin = 1.4;
  playSplat(gib || big);
  spawnBloodSpray(e, ang, gib || big ? 30 : 16, gib || big ? 5.5 : 3.2);
  if ((gib || big) && spr) {
    const C = big ? 5 : 4;
    const R = big ? 6 : 5;
    for (let gx = 0; gx < C; gx++) {
      for (let gy = 0; gy < R; gy++) {
        if (gy === 0 && (gx === 0 || gx === C - 1)) continue;
        const a = ang + (Math.random() - 0.5) * 2.4;
        fx.parts.push({
          k: 'c',
          img: spr[0],
          sx: (gx * 128) / C,
          sy: (gy * 160) / R,
          cw: 128 / C,
          ch: 160 / R,
          w: ((e.sz * 0.8) / C) * 1.05,
          h: (e.sz / R) * 1.05,
          x: e.x,
          y: e.y,
          z: (e.z || 0) + e.sz * (1 - gy / R) * 0.9,
          vx: Math.cos(a) * (1 + Math.random() * 3.5),
          vy: Math.sin(a) * (1 + Math.random() * 3.5),
          vz: 2 + Math.random() * 4.5,
          life: 22,
          bn: 0,
        });
      }
    }
  }
  fx.corpses.push({
    x: e.x,
    y: e.y,
    key,
    sz: e.sz,
    z0: e.z || 0,
    t: 0,
    dir: Math.random() < 0.5 ? -1 : 1,
    mode: gib ? 'gib' : 'fall',
    big,
  });
  const T = performance.now();
  fx.ks = T - fx.kt < 3200 ? fx.ks + 1 : 1;
  fx.kt = T;
  const nm = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'MULTI KILL', 'MASSACRE', 'RAMPAGE', 'UNHOLY!!'][Math.min(fx.ks, 7)];
  if (nm && !big) showToast(nm);
  if (big) {
    showBanner(`${e.name || 'ARCHANGEL'} IS SLAIN!`);
    fx.flash = 0.6;
  }
  fx.shake = Math.max(fx.shake, e.type === 'boss' ? 0.9 : 0.15);
}

export function damageEnemy(e: EnemyEntity, dmg: number, ang: number, isCrit = false): void {
  const was = e.hp > 0;
  const mh = e.maxHp;
  if (!was) return;

  e.taunt = 3;
  e.hp -= dmg;
  e.pain = 0.14;
  rt.hitMarker = 0.12;
  if (isCrit) rt.critMarker = 0.16;
  playSfx(isCrit ? 'crit' : 'hit');
  const kx = e.x + Math.cos(ang) * 0.14;
  const ky = e.y + Math.sin(ang) * 0.14;
  if (isWalkable(kx, e.y, 0.25)) e.x = kx;
  if (isWalkable(e.x, ky, 0.25)) e.y = ky;

  if (e.hp <= 0) {
    const idx = rt.enemies.indexOf(e);
    if (idx >= 0) rt.enemies.splice(idx, 1);
    rt.player.kills++;
    fallen(e);
    playSfx('kill');
    if (e.type === 'boss') rt.hitStop = Math.max(rt.hitStop, 0.048);
    else if (rt.curWep === 1 || rt.curWep === 4 || isCrit) rt.hitStop = Math.max(rt.hitStop, 0.024);

    const ls = (session.selectedClass === 'vampire' ? 3 : 0) + getRank('br_ls') * 4 + getRank('ns_ls') * 3;
    if (ls > 0) rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + ls);
    if (getRank('br_arm') > 0) rt.player.armor = Math.min(rt.player.maxArmor, rt.player.armor + getRank('br_arm') * 5);
    if (getRank('br_nova') > 0 && !novaGuard) {
      novaGuard = true;
      for (const o of rt.enemies.slice()) {
        if (Math.hypot(o.x - e.x, o.y - e.y) < 2.6) damageEnemy(o, 25 * getRank('br_nova'), 0);
      }
      novaGuard = false;
    }

    rt.pickups.push({ x: e.x, y: e.y, type: 'coin', val: Math.round(e.coins * getMods().coins) });
    if (e.type === 'boss' || Math.random() < (session.selectedDiff === 'easy' ? 0.35 : 0.2)) {
      rt.pickups.push({ x: e.x - 0.2, y: e.y, type: 'hp' });
    }
    if (e === rt.bossEntity) {
      rt.bossEntity = null;
      const bar = byId('bossBar');
      if (bar) bar.style.display = 'none';
      if (session.selectedMode === 'escort') {
        rt.payload.bossDead = true;
        rt.payload.state = 'moving';
        showBanner('PATH CLEAR · REACH EXTRACTION');
      }
    }
  }

  lv.gibs.length = 0;
  if (e.hp > 0) {
    spawnBloodSpray(e, ang || 0, isCrit ? 8 : 4, 2.4);
  } else {
    triggerEnemyDeathFx(e, ang || Math.atan2(e.y - rt.player.y, e.x - rt.player.x), dmg >= mh * 0.6);
  }
}

export function fireWeapon(): void {
  if (rt.shootCd > 0 || rt.reloadTimer > 0 || rt.gamePaused) return;
  const w = WEAPONS[rt.curWep];
  const mods = getMods();
  if (rt.wepMag[rt.curWep] <= 0) {
    startReload();
    return;
  }
  const swap = run.swap>0 && run.lastGun!==rt.curWep;
  if (swap) {
    mods.dmg *= rank('pair') ? 3 : 1.65;
    callout('QUICK DRAW');
    playSfx('parry');
    run.swap=0;
  }
  rt.wepMag[rt.curWep]--;
  rt.shootCd = w.rate / mods.fir;
  rt.muzzleFlash = 0.095;
  rt.wepKick = rt.curWep === 1 || rt.curWep === 4 ? 24 : 11;
  rt.recoilPitch = Math.min(0.14, rt.recoilPitch + (w.kick || 0.022));
  fx.shake = Math.max(fx.shake, rt.curWep === 4 ? 0.34 : rt.curWep === 1 ? 0.22 : rt.curWep === 0 ? 0.09 : 0.05);
  if (rt.curWep < 4) {
    rt.shells.push({
      x: 0.64,
      y: 0.68,
      vx: 0.28 + Math.random() * 0.22,
      vy: -0.45 - Math.random() * 0.25,
      life: 0.42,
      col: rt.curWep === 1 ? '#d93c32' : '#e6be6a',
    });
    if (rt.shells.length > 14) rt.shells.shift();
  }
  rt.portraitReact = 'shoot';
  rt.portraitTimer = 0.25;
  playSfx(w.sfx);

  if (w.proj) {
    rt.projectiles.push({
      x: rt.player.x + Math.cos(rt.player.angle) * 0.4,
      y: rt.player.y + Math.sin(rt.player.angle) * 0.4,
      z: 0.5 + rt.player.z,
      vx: Math.cos(rt.player.angle) * 10.5,
      vy: Math.sin(rt.player.angle) * 10.5,
      vz: rt.player.pitch * 5.2,
      fromPlayer: true,
      rocket: true,
      dmg: w.dmg * mods.dmg,
      col: run.blood>0 ? '#ff4627' : w.col,
    });
    if (rt.wepMag[rt.curWep] === 0) startReload();
    updateHud();
    return;
  }

  const camZ = 0.5 + rt.player.z + rt.player.fz - run.lift;
  // A submerged hit or a shot aimed down into a channel grounds the whole discharge.
  if(session.selectedMode==='survival' && run.shock<=0){
    const player=rt.player;
    const floorDist=player.pitch<-.03?camZ/(-player.pitch*.65):Infinity;
    const maxD=Math.min(w.range,castRay(player.x,player.y,player.angle).dist);
    const wet=(x:number,y:number)=>world.floorMap[Math.floor(y)]?.[Math.floor(x)]===5;
    let d=floorDist;
    for (const e of rt.enemies){
      const dx=e.x-player.x,dy=e.y-player.y;
      const along=dx*Math.cos(player.angle)+dy*Math.sin(player.angle);
      if(along>0&&along<d && wet(e.x,e.y) && Math.abs(dx*Math.sin(player.angle)-dy*Math.cos(player.angle))<.58)d=along;
    }
    const x=player.x+d*Math.cos(player.angle),y=player.y+d*Math.sin(player.angle);
    if(d<maxD&&wet(x,y)){
      run.shock=1.1;
      burst({x,y},'#75fff1');playSfx('thunder');callout('SHORT CIRCUIT');
      for(const e of rt.enemies.slice())if(wet(e.x,e.y)&&Math.hypot(e.x-x,e.y-y)<11){
        run.bolts.push({x:e.x,y:e.y,t:-.01,r:.5,holy:false});
        damageEnemy(e,92,player.angle);
      }
    }
  }
  for (let p = 0; p < w.pellets; p++) {
    const ang = rt.player.angle + (Math.random() - 0.5) * w.spread;
    const ray = castRay(rt.player.x, rt.player.y, ang);
    const wallDist = Math.min(w.range, ray.dist);
    for (let i = rt.pylons.length - 1; i >= 0; i--) {
      const py = rt.pylons[i];
      const dist = Math.hypot(py.x - rt.player.x, py.y - rt.player.y);
      if (dist < wallDist) {
        let diff = Math.atan2(py.y - rt.player.y, py.x - rt.player.x) - ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.45 / dist) {
          py.hp -= w.dmg * mods.dmg;
          rt.hitMarker = 0.12;
          playSfx('hit');
          if (py.hp <= 0) {
            rt.pylons.splice(i, 1);
            playSfx('explode');
            showBanner('SEAL PYLON SHATTERED!');
          }
        }
      }
    }
    let bestE: EnemyEntity | null = null;
    let bestD = wallDist;
    const pierced: EnemyEntity[] = [];
    for (const e of rt.enemies) {
      const dist = Math.hypot(e.x - rt.player.x, e.y - rt.player.y);
      if (dist > wallDist || (run.blood<=0 && dist>bestD)) continue;
      let diff = Math.atan2(e.y - rt.player.y, e.x - rt.player.x) - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const aimZ = camZ + rt.player.pitch * 0.65 * dist;
      if (Math.abs(diff) < (0.5 * e.sz) / Math.max(0.4, dist) && Math.abs(aimZ - (e.z + e.sz * 0.45)) < e.sz * 0.72) {
        if (run.blood>0) pierced.push(e);
        if (dist<=bestD) {
          bestD = dist;
          bestE = e;
        }
      }
    }
    if (bestE) {
      run.lastGun=rt.curWep;
      run.swap=1.6;
      const isCrit = Math.random() < mods.crit;
      const bossMult = bestE.type === 'boss' ? 1 + getRank('hs_exec') * 0.2 : 1;
      damageEnemy(bestE, w.dmg * mods.dmg * bossMult * (isCrit ? 1.8 : 1), ang, isCrit);
      for (const other of pierced) {
        if (other!==bestE) damageEnemy(other, w.dmg*mods.dmg*0.7, ang);
      }
    } else if (wallDist < w.range - 0.1) {
      if(ray.hit===16) hitSeal(rt.player.x+Math.cos(ang)*(wallDist+0.01),rt.player.y+Math.sin(ang)*(wallDist+0.01),w.dmg*mods.dmg);
      const hx = rt.player.x + Math.cos(ang) * Math.max(0.2, wallDist - 0.06);
      const hy = rt.player.y + Math.sin(ang) * Math.max(0.2, wallDist - 0.06);
      const hz = Math.max(0.12, Math.min(0.92, camZ + rt.player.pitch * 0.65 * wallDist));
      const spCount = rt.curWep === 1 ? 2 : 4;
      for (let k = 0; k < spCount; k++) {
        const sa = ang + Math.PI + (Math.random() - 0.5) * 1.9;
        fx.parts.push({
          k: 'd',
          x: hx,
          y: hy,
          z: hz,
          vx: Math.cos(sa) * (0.9 + Math.random() * 1.8),
          vy: Math.sin(sa) * (0.9 + Math.random() * 1.8),
          vz: 0.6 + Math.random() * 1.8,
          life: 0.38,
          sz: 0.48,
          col: k === 0 ? '#fff0b8' : k === 1 ? '#f06648' : '#7b716c',
        });
      }
      if (p === 0) playSfx('spark');
    }
  }
  if (rt.wepMag[rt.curWep] === 0) startReload();
  updateHud();
}

export function rocketExplode(x: number, y: number, dmg: number): void {
  for (let i = rt.pylons.length - 1; i >= 0; i--) {
    const py = rt.pylons[i];
    const d = Math.hypot(py.x - x, py.y - y);
    if (d >= 3.2) continue;
    py.hp -= dmg * (1 - d / 3.4);
    if (py.hp <= 0) {
      rt.pylons.splice(i, 1);
      showBanner('SEAL PYLON SHATTERED!');
    }
  }
  playSfx('explode');
  for (const e of rt.enemies.slice()) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < 3.2) damageEnemy(e, dmg * (1 - d / 3.4), Math.atan2(e.y - y, e.x - x));
  }
  fx.shake = Math.max(fx.shake, 0.45);
}

export function useClassAbility(): void {
  if (!rt.gameRunning || rt.gamePaused || rt.player.abilCd > 0) return;
  const info = CLASSES[session.selectedClass];
  rt.player.abilCd = info.cooldown;
  playSfx('abil');
  if (session.selectedClass === 'demon') {
    rt.wepMag[rt.curWep] = getMaxMag(rt.curWep);
    rt.reloadTimer = 0;
    rt.player.deadeyeTime = 4;
  }
  if (session.selectedClass === 'vampire' || session.selectedClass === 'oni') {
    const vamp = session.selectedClass === 'vampire';
    const range = vamp ? 6.5 : 5;
    let drained = 0;
    for (const e of rt.enemies.slice()) {
      const dx = e.x - rt.player.x;
      const dy = e.y - rt.player.y;
      const a = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy);
      if (d > range || castRay(rt.player.x, rt.player.y, a).dist + 0.06 < d) continue;
      if (vamp) {
        drained += Math.min(30, e.hp) * 0.4;
        damageEnemy(e, 30, a);
      } else {
        damageEnemy(e, 22, a);
        e.pain = 0.65;
        e.cd = Math.max(e.cd, 2);
        e.windup = 0;
      }
    }
    if (vamp) rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + drained);
    else rt.player.armor = Math.min(rt.player.maxArmor, rt.player.armor + 28);
  }
  if (session.selectedClass === 'djinn') rt.player.dashTime = 2.2;
  const af = byId('abilFlash');
  if (af) {
    af.style.setProperty('--ac', info.accent);
    af.classList.remove('pop');
    void af.offsetWidth;
    af.classList.add('pop');
  }
  showToast(info.power.toUpperCase());
  updateHud();
}

export function damageHuman(amount: number): void {
  if (rt.payload.down || !rt.gameRunning) return;
  rt.payload.quiet = 0;
  const ward = Math.min(rt.payload.ward, amount);
  rt.payload.ward -= ward;
  rt.payload.hp = Math.max(0, rt.payload.hp - amount + ward);
  if (rt.payload.hp === 0) {
    rt.payload.down = true;
    showBanner('PILGRIM DOWN');
    showToast('Reach the pilgrim and press E to revive.');
  }
}

export function populateEndLedger(win: boolean, title: string, desc: string): void {
  const modal = byId('endModal');
  if (!modal) return;
  modal.classList.toggle('victory', Boolean(win));
  const setText = (id: string, text: string) => {
    const el = byId(id);
    if (el) el.textContent = text;
  };
  setText('deathKicker', win ? 'MISSION COMPLETE' : 'SIGNAL LOST');
  setText('endTitle', title);
  setText('endDesc', desc);
  setText('dStatMode', modeTitle(session.selectedMode).toUpperCase());
  setText('dStatWave', runProgressLabel());
  setText('dStatKills', String(rt.player.kills || 0));
  setText('dStatTime', fmtRunTime(rt.runElapsed));
  setText('endStats', `${CLASSES[session.selectedClass].name} · ${session.selectedDiff.toUpperCase()} · ${rt.player.coins || 0} COINS · BEST CHAIN ${run.longest}`);
  setText('retryBtnLabel', win ? 'Play again' : 'Try again');
}

export function resetDeathVisuals(): void {
  rt.deathSeq.active = false;
  rt.deathSeq.t = 0;
  rt.deathSeq.shownLedger = false;
  rt.deathSeq.drops = [];
  const canvas = byId<HTMLCanvasElement>('gameCanvas');
  if (canvas) {
    canvas.style.transform = '';
    canvas.style.filter = '';
  }
  const drip = byId<HTMLCanvasElement>('deathDripCanvas');
  if (drip) {
    drip.classList.remove('active');
    drip.getContext('2d')?.clearRect(0, 0, drip.width, drip.height);
  }
  const flash = byId('deathFlash');
  if (flash) flash.style.opacity = '0';
  const hud = byId('hudLayer');
  if (hud) hud.classList.remove('dying');
  ['abilityKey', 'slotKey', 'mapKey', 'supplyGuide', 'humanVitals', 'stbarWrap'].forEach((id) => {
    byId(id)?.classList.remove('dying');
  });
  byId('endModal')?.classList.remove('active', 'reveal-ledger', 'victory');
}

export function triggerDeathSequence(title: string, desc: string, isConvoy: boolean): void {
  if (!rt.gameRunning || rt.deathSeq.active) return;
  try {
    drawHudPortrait(byId<HTMLCanvasElement>('hudPortraitCanvas'), 'hurt', 0);
  } catch {
    // Ignore portrait draw errors on teardown
  }
  rt.gameRunning = false;
  syncGameplay();
  rt.gamePaused = false;
  rt.keys = {};
  rt.fireHeld = false;
  rt.isDragLook = false;
  stopMusic();
  if (document.pointerLockElement) document.exitPointerLock();
  playSfx('death');
  fx.shake = 0.95;
  rt.dmgFlash = 0;
  byId('settingsModal')?.classList.remove('active');
  const bossBar = byId('bossBar');
  if (bossBar) bossBar.style.display = 'none';
  const ip = byId('interactPrompt');
  if (ip) ip.style.display = 'none';
  const lh = byId('lockHint');
  if (lh) lh.style.display = 'none';
  byId('touchLayer')?.classList.remove('active');
  resetSlotMachine();
  ['L', 'R', 'B'].forEach((k) => {
    const el = byId(`hitDir${k}`);
    if (el) el.style.opacity = '0';
  });
  byId('hudLayer')?.classList.add('dying');
  ['abilityKey', 'slotKey', 'mapKey', 'supplyGuide', 'humanVitals', 'stbarWrap'].forEach((id) => {
    byId(id)?.classList.add('dying');
  });

  const drops: DeathDrop[] = [];
  for (let i = 0; i < 80; i++) {
    const base = Math.sin(i * 0.27) * 0.14 + Math.cos(i * 0.61) * 0.1;
    drops.push({
      delay: Math.max(0, 0.22 + base + Math.random() * 0.42),
      speed: 0.72 + Math.random() * 0.68,
      tail: 6 + Math.floor(Math.random() * 14),
    });
  }
  rt.deathSeq = {
    active: true,
    t: 0,
    dur: 2.35,
    tiltDir: Math.random() < 0.5 ? -1 : 1,
    startZ: rt.player.z || 0,
    startPitch: rt.player.pitch || 0,
    title,
    cause: desc,
    isConvoy: Boolean(isConvoy),
    shownLedger: false,
    drops,
  };
  populateEndLedger(false, title, desc);
  byId('deathDripCanvas')?.classList.add('active');
  const flash = byId('deathFlash');
  if (flash) flash.style.opacity = '0.92';
  rt.lastTime = performance.now();
}

export function updateDeathSequence(dt: number): void {
  rt.deathSeq.t += dt;
  const t = rt.deathSeq.t;
  const slowDt = dt * 0.16;

  fx.shake = Math.max(0, fx.shake - dt * 1.45);
  for (const p of fx.parts) {
    if (p.rest) continue;
    p.vz -= 9.5 * slowDt;
    p.x += p.vx * slowDt;
    p.y += p.vy * slowDt;
    p.z = Math.max(0, p.z + p.vz * slowDt);
    if (p.z <= 0) {
      p.rest = 1;
      p.vx = p.vy = p.vz = 0;
    }
  }
  for (const c of fx.corpses) c.t += slowDt;
  for (const e of rt.enemies) {
    if (e.pain > 0) e.pain = Math.max(0, e.pain - slowDt);
  }

  const fallP = Math.min(1, t / 0.88);
  const easeFall = 1 - Math.pow(1 - fallP, 3);
  const bounce = fallP > 0.68 && fallP < 1 ? Math.sin(((fallP - 0.68) / 0.32) * Math.PI) * 0.045 : 0;
  rt.player.z = rt.deathSeq.startZ + (-0.36 - rt.deathSeq.startZ) * easeFall + bounce;
  const pitchP = Math.min(1, t / 1.15);
  rt.player.pitch = rt.deathSeq.startPitch + (0.34 - rt.deathSeq.startPitch) * (1 - Math.pow(1 - pitchP, 2));
  rt.player.angle += rt.deathSeq.tiltDir * 0.18 * Math.max(0, 1 - t / 1.4) * dt;

  const flash = byId('deathFlash');
  if (flash) flash.style.opacity = String(Math.max(0, 0.92 * (1 - t / 0.38)));

  const gradP = Math.min(1, t / 1.2);
  const gameCanvas = byId<HTMLCanvasElement>('gameCanvas');
  if (gameCanvas) {
    gameCanvas.style.filter = `saturate(${(1 - 0.72 * gradP).toFixed(2)}) contrast(${(1 + 0.28 * gradP).toFixed(2)}) brightness(${(1 - 0.44 * gradP).toFixed(2)})`;
  }

  const drip = byId<HTMLCanvasElement>('deathDripCanvas');
  if (drip) {
    const ctx = drip.getContext('2d')!;
    const W = drip.width;
    const H = drip.height;
    ctx.clearRect(0, 0, W, H);
    const colW = 2;
    for (let i = 0; i < rt.deathSeq.drops.length; i++) {
      const d = rt.deathSeq.drops[i];
      const prog = Math.max(0, Math.min(1.15, (t - d.delay) * d.speed));
      if (prog <= 0) continue;
      const yEnd = Math.min(H, Math.floor(prog * H * 1.05));
      const x = i * colW;
      ctx.fillStyle = 'rgba(16, 8, 10, 0.90)';
      ctx.fillRect(x, 0, colW, Math.max(0, yEnd - d.tail));
      ctx.fillStyle = 'rgba(98, 16, 22, 0.92)';
      ctx.fillRect(x, Math.max(0, yEnd - d.tail), colW, Math.min(yEnd, d.tail - 2));
      if (yEnd < H) {
        ctx.fillStyle = '#f06648';
        ctx.fillRect(x, Math.max(0, yEnd - 2), colW, 2);
      }
    }
  }

  const modal = byId('endModal');
  if (modal) {
    if (t >= 0.95 && !modal.classList.contains('active')) modal.classList.add('active');
    if (t >= 1.65 && !rt.deathSeq.shownLedger) {
      rt.deathSeq.shownLedger = true;
      modal.classList.add('reveal-ledger');
    }
  }
  if (t >= 2.8) rt.deathSeq.active = false;
}

export function endGame(win: boolean, title: string, desc: string): void {
  if (!rt.gameRunning) return;
  rt.gameRunning = false;
  syncGameplay();
  rt.gamePaused = false;
  stopMusic();
  if (document.pointerLockElement) document.exitPointerLock();
  if (win) playSfx('victory');
  const bossBar = byId('bossBar');
  if (bossBar) bossBar.style.display = 'none';
  const ip = byId('interactPrompt');
  if (ip) ip.style.display = 'none';
  byId('touchLayer')?.classList.remove('active');
  resetSlotMachine();
  populateEndLedger(win, title, desc);
  byId('endModal')?.classList.add('active', 'reveal-ledger');
}

export function damagePlayer(amt: number, sourceName?: string, srcX?: number, srcY?: number): void {
  if (rt.deathSeq.active || !rt.gameRunning || rt.player.dashTime > 0) return;
  if (sourceName) rt.lastKiller = sourceName;
  if (typeof srcX === 'number' && typeof srcY === 'number') {
    let rel = Math.atan2(srcY - rt.player.y, srcX - rt.player.x) - rt.player.angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    rt.hitDirSide = Math.abs(rel) > 2.15 ? 'B' : rel < -0.25 ? 'L' : rel > 0.25 ? 'R' : 'B';
    rt.hitDirTimer = 0.45;
  }
  if(active(2)) {
    const w=rt.curWep;
    rt.wepMag[w]=getMaxMag(w);
    rt.reloadTimer=0;
    if(w) rt.wepRes[w]+=WEAPONS[w].mag;
    amt*=0.5;
    callout('GRACE  /  AMMO RESTORED');
  }
  const scaled = amt * getMods().dr * (1+0.25*rank('glass'));
  let rem = scaled;
  if (rt.player.armor > 0) {
    const a = Math.min(rt.player.armor, rem * 0.6);
    rt.player.armor -= a;
    rem -= a;
  }
  rt.player.hp -= rem;
  rt.dmgFlash = 0.25;
  rt.portraitReact = 'hurt';
  rt.portraitTimer = 0.45;
  if (rt.player.hp <= 0) {
    rt.player.hp = 0;
    const killer = rt.lastKiller || 'the fallen host';
    const where =
      session.selectedMode === 'escort'
        ? `${Math.min(100, Math.floor(((rt.payload.x - 4.5) / (rt.payload.targetX - 4.5)) * 100))}% into the escort`
        : `Wave ${rt.wave}`;
    triggerDeathSequence('YOU FELL', `Slain by ${killer} on ${where}.`, false);
  } else {
    playSfx('hurt');
    fx.shake = Math.max(fx.shake, Math.min(0.5, 0.12 + amt / 60));
  }
}

export function damageRelic(amt: number, sourceName?: string): void {
  if (rt.deathSeq.active || !rt.gameRunning) return;
  rt.relic.hp -= amt;
  if (rt.relic.hp <= 0) {
    rt.relic.hp = 0;
    const killer = sourceName || 'the fallen host';
    triggerDeathSequence('CONVOY LOST', `The Hellfire Convoy fell to ${killer} on Wave ${rt.wave}.`, true);
  }
}
