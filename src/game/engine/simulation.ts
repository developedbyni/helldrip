import { arena, currentArena, rotateArena } from '../world/arenas';
import { openSlots, rollFrame } from './payday';
import { run, move, resetRun } from './run';
import { tickRites, counterStrike } from './rites';
import { openPact, laySeals, hitSeal } from './pacts';
import { onCrazyGames, syncControls, syncGameplay } from '../platform';
import { BOSS_VARIANTS, CPS, DIFFS, RES_LIST, WEAPONS } from '../config';
import { autoTrack, menuMusicStop, setTrack, startMusic } from '../audio/music';
import { initAudio, playSfx } from '../audio/sfx';
import { ensureBossVariant, spawnPickupBurst } from '../art/sprites';
import { createInitialPayload, fx, lv, rt, session, settings, world } from '../state';
import type { EnemyEntity, EnemyType } from '../types';
import { byId, enemyDisplayName, showBanner, showToast, updateHud, updateWepPills } from '../ui/hud';
import { bfs, castRay, findFreeTile, findSpawn, isWalkable, updateLevelOverlay } from '../world/level';
import { generateMaps } from '../world/maps';
import {
  damageHuman,
  damagePlayer,
  damageRelic,
  endGame,
  fireWeapon,
  getMods,
  resetDeathVisuals,
  rocketExplode,
  switchWeapon,
  updateDeathSequence,
} from './combat';
import { renderGame } from './raycaster';
import { getMaxMag, resetSlotMachine, startRewardSpin, updateRewardSpin } from './slotMachine';

const TAU = Math.PI * 2;

export function resizeGameCanvas(): void {
  const gameCanvas = byId<HTMLCanvasElement>('gameCanvas');
  if (!gameCanvas) return;
  const gCtx = gameCanvas.getContext('2d')!;
  const r = RES_LIST[settings.resIdx];
  gameCanvas.width = r.w;
  gameCanvas.height = r.h;
  rt.frameImg = gCtx.createImageData(r.w, r.h);
  rt.frameBuf32 = new Uint32Array(rt.frameImg.data.buffer);
}

export function spawnAngel(type: EnemyType, pos?: { x: number; y: number }): void {
  const p = pos || findSpawn();
  const df = DIFFS[session.selectedDiff];
  const ws = 1 + (rt.wave - 1) * 0.06;
  const statsMap: Record<EnemyType, { hp: number; spd: number; dmg: number; range: number; rate: number; coins: number; sz: number; z: number }> = {
    cherub: { hp: 52, spd: 1.55, dmg: 9, range: 1.9, rate: 1.25, coins: 22, sz: 0.78, z: 0.35 },
    lancer: { hp: 105, spd: 1.25, dmg: 14, range: 2.3, rate: 1.55, coins: 35, sz: 1.0, z: 0.0 },
    ophanim: { hp: 95, spd: 1.05, dmg: 14, range: 11, rate: 2.0, coins: 45, sz: 0.9, z: 0.75 },
    inquisitor: { hp: 135, spd: 1.0, dmg: 16, range: 10, rate: 2.1, coins: 55, sz: 1.05, z: 0.2 },
    boss: { hp: 1100, spd: 1.18, dmg: 24, range: 12, rate: 1.45, coins: 260, sz: 1.5, z: 0.05 },
  };
  const st = statsMap[type];
  const e: EnemyEntity = {
    type,
    wing: run.serial++ % 2 ? -1 : 1,
    x: p.x,
    y: p.y,
    hp: st.hp * df.eHp * ws,
    maxHp: st.hp * df.eHp * ws,
    spd: st.spd * df.eSpd * (1 + Math.min(0.26, (rt.wave - 1) * 0.012)),
    dmg: st.dmg * df.eDmg * (1 + 0.045 * Math.log2(Math.max(1, rt.wave))),
    range: st.range,
    rate: st.rate / (df.eRate * (1 + Math.min(0.42, (rt.wave - 1) * 0.013))),
    coins: Math.round(st.coins * df.coins),
    sz: st.sz,
    z: st.z,
    cd: 1.0 + Math.random() * 0.6,
    windup: 0,
    pain: 0,
    age: 0,
  };
  if (session.selectedMode === 'escort') e.huntsHuman = ++rt.payload.spawnSerial % 3 !== 0;
  rt.enemies.push(e);

  if (type === 'boss') {
    rt.bossEntity = e;
    const bar = byId('bossBar');
    if (bar) bar.style.display = 'block';
    playSfx('boss');
    if (session.selectedMode === 'survival') {
      if (fx.mini) {
        fx.mini = 0;
        e.name = 'ELITE SERAPH';
        e.abil = 'dash';
        e.hp = e.maxHp = e.maxHp * 0.5;
        e.sz *= 0.85;
        ensureBossVariant('mini', 'rgba(0,210,170,.5)');
        e.spr = 'mini';
        rt.bossEntity = e;
        showBanner('MINIBOSS');
        return;
      }
      const i = (Math.floor(rt.wave / 6) - 1 + 4) % 4;
      const b = BOSS_VARIANTS[i];
      e.name = b[0];
      e.abil = b[1];
      e.hp = e.maxHp = e.maxHp * (1 + 0.3 * i);
      ensureBossVariant(`b${i}`, b[2]);
      if (b[2]) e.spr = `b${i}`;
      showBanner(`${b[0]} DESCENDS!`);
    } else {
      showBanner('ARCHANGEL MALAKIEL DESCENDS!');
    }
  }
}

export function startWave(w: number): void {
  rt.wave = w;
  if(session.selectedMode==='survival'){
    const round=(w-1)%arena.rounds;
    const entry=round===0;
    if(w>1&&entry){
      rotateArena();
      generateMaps('survival');
      Object.assign(rt.player,{x:currentArena().w/2,y:currentArena().h/2,angle:-Math.PI/2,
        z:0,vz:0,fz:0,vx:0,vy:0,pitch:0,dashTime:0});
      rt.pickups=[];rt.projectiles=[];rt.shells=[];
      rt.flowT=0;rt.flowP=null;rt.nearStation=null;
      fx.parts=[];fx.corpses=[];lv.map=false;
      run.wallHits.clear();run.trail=[];run.blades=[];run.drops=[];run.bolts=[];
      if(run.echo)Object.assign(run.echo,{x:rt.player.x,y:rt.player.y});
    }
    const p=rt.player;
    const pattern=(arena.id+Math.floor((w-1)/9))%3;
    const line:EnemyType[][]=[
      ['cherub','lancer','cherub','ophanim','cherub','lancer'],
      ['lancer','cherub','ophanim','lancer','cherub','cherub'],
      ['cherub','ophanim','cherub','inquisitor','cherub','lancer'],
    ];
    const n=Math.min(56,7+w*2+DIFFS[session.selectedDiff].elites);
    rt.spawnQueue=Array.from({length:n},(_,k)=>{
      const pack=line[(pattern+(round===1?1:0))%3];
      if(round===1&&k%4===0) return 'lancer';
      if(w>3&&k%6===4)return 'inquisitor';
      return pack[k%pack.length];
    });
    if(round===2) {
      fx.mini=w%6===0?0:1;
      rt.spawnQueue.splice(3,0,'boss');
    }
    if(entry){
      const formation=[0,-.29,.29];
      for(const [i,off] of formation.entries()){
        const a=p.angle+off;
        const d=i===0?5.1:4.15;
        const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
        if(!isWalkable(x,y,.3)||castRay(p.x,p.y,a).dist<d) continue;
        rt.spawnQueue.shift();
        spawnAngel(i===0?'ophanim':i===1?'cherub':'lancer',{x,y});
      }
    }
    rt.spawnTimer=entry?.85:.06;
    run.pursuit=0;run.deadline=0;run.marked=null;
    run.event='';run.eventTime=0;run.nextEvent=6+Math.random()*3;
    if(session.gm)setTrack(autoTrack());
    showBanner(entry?currentArena().tip.toUpperCase():round===1?'RUSH':'BOSS WAVE');
    lv.items=lv.items.filter(i=>!i.tmp);
    for(const t of ['h','m','a'] as const) {
      const spot=findSpawn();
      lv.items.push({...spot,t,got:0,tmp:1});
    }
    return;
  }
  laySeals(w);
  showBanner(`WAVE ${w} STARTED`);
  if (session.gm) setTrack(autoTrack());
  const df = DIFFS[session.selectedDiff];
  const n = Math.min(120, 4 + w * 2 + df.elites);
  rt.spawnQueue = [];
  rt.spawnTimer = 0;
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    rt.spawnQueue.push(
      w >= 3 && r < 0.22
        ? 'ophanim'
        : w >= 3 && r < 0.42
          ? 'inquisitor'
          : w >= 2 && r < 0.7
            ? 'lancer'
            : 'cherub',
    );
  }
  if(w===1) {
    // Let players see the first threat and learn to return its shot.
    const p=rt.player;
    const a=session.selectedMode==='protect'? Math.PI/2 : -Math.PI*0.46;
    p.angle=a;
    for(const [j,offset] of [0,-0.26,0.31].entries()) {
      const d=j===0?5.3:4.15;
      const x=p.x+Math.cos(a+offset)*d, y=p.y+Math.sin(a+offset)*d;
      if(isWalkable(x,y,0.3) && castRay(p.x,p.y,a+offset).dist>d) {
        rt.spawnQueue.shift();
        spawnAngel(j===0?'ophanim':'cherub',{x,y});
      }
    }
    rt.spawnTimer=1.4;
  } else {
    rt.spawnQueue[0]='lancer';
    rt.spawnQueue[1]=Math.random()<0.5?'ophanim':'inquisitor';
  }
  if (w % 4 === 0) rt.spawnQueue.push('boss');


  lv.items = lv.items.filter((i) => !i.tmp);
  lv.items.forEach((i) => {
    i.got = 0;
  });
  for (const t of ['h', 'm', 'a'] as const) {
    const p = findFreeTile(3);
    lv.items.push({ x: p.x, y: p.y, t, got: 0, tmp: 1 });
  }
  lv.items = lv.items.filter((i) => !i.tmp || !i.got);
}

export function spawnEscortPack(n: number): void {
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    const t: EnemyType = r < 0.25 ? 'ophanim' : r < 0.55 ? 'lancer' : 'cherub';
    let p: { x: number; y: number } | null = null;
    for (let k = 0; k < 12 && !p; k++) {
      const x = Math.min(41, rt.payload.x + 6 + Math.random() * 7);
      const y = 9 + Math.random() * 10;
      if (isWalkable(x, y, 0.3)) p = { x, y };
    }
    spawnAngel(t, p || findSpawn());
  }
}

function stepEnemy(e: EnemyEntity, dx: number, dy: number, dist: number, dt: number, fl: Int16Array | null): void {
  let ux = dx / (dist || 1);
  let uy = dy / (dist || 1);
  if (fl && castRay(e.x, e.y, Math.atan2(dy, dx)).dist < dist - 0.3) {
    const W = world.wallMap[0].length;
    const cx = Math.floor(e.x);
    const cy = Math.floor(e.y);
    let best = fl[cy * W + cx];
    let bx = -1;
    let by = -1;
    if (best > 0) {
      for (const [a, b] of [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ]) {
        const nx = cx + a;
        const ny = cy + b;
        if (nx < 0 || ny < 0 || nx >= W || ny >= world.wallMap.length) continue;
        if (a && b && (world.wallMap[cy][nx] > 0 || world.wallMap[ny][cx] > 0)) continue;
        const v = fl[ny * W + nx];
        if (v >= 0 && v < best) {
          best = v;
          bx = nx;
          by = ny;
        }
      }
    }
    if (bx >= 0) {
      const tx = bx + 0.5 - e.x;
      const ty = by + 0.5 - e.y;
      const l = Math.hypot(tx, ty) || 1;
      ux = tx / l;
      uy = ty / l;
    }
  }
  // Paired hunters peel away from the pack on opposite sides.
  if ((e.type==='cherub' || e.type==='lancer') && dist>2.3 && dist<10 &&
      castRay(e.x,e.y,Math.atan2(dy,dx)).dist>=dist) {
    const lead=(e.wing??1)*(run.event==='Crossfire'?1.45:0.72);
    ux-=dy/dist*lead;
    uy+=dx/dist*lead;
  }
  for (const o of rt.enemies) {
    if (o === e) continue;
    const ox = e.x - o.x;
    const oy = e.y - o.y;
    const d = Math.hypot(ox, oy);
    if (d < 0.7 && d > 0.001) {
      ux += (ox / d) * (0.7 - d) * 1.6;
      uy += (oy / d) * (0.7 - d) * 1.6;
    }
  }
  const l = Math.hypot(ux, uy) || 1;
  ux /= l;
  uy /= l;
  for (const a of [0, 0.7, -0.7, 1.4, -1.4]) {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const vx = ux * c - uy * sn;
    const vy = ux * sn + uy * c;
    const nx = e.x + vx * e.spd * dt;
    const ny = e.y + vy * e.spd * dt;
    if (isWalkable(nx, ny, 0.25)) {
      e.x = nx;
      e.y = ny;
      return;
    }
    if (isWalkable(nx, e.y, 0.25)) {
      e.x = nx;
      return;
    }
    if (isWalkable(e.x, ny, 0.25)) {
      e.y = ny;
      return;
    }
  }
}

export function updateGame(dt: number): void {
  if (rt.rewardSpin) updateRewardSpin(dt);
  if (session.selectedMode === 'escort') {
    rt.payload.quiet += dt;
    if (!rt.payload.down && rt.payload.quiet > 4 && Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) < 3.4) {
      rt.payload.ward = Math.min(60, rt.payload.ward + dt * 6);
    }
  }
  const mods = getMods();
  if (rt.shootCd > 0) rt.shootCd -= dt;
  if (rt.muzzleFlash > 0) rt.muzzleFlash -= dt;
  if (rt.wepKick > 0) rt.wepKick = Math.max(0, rt.wepKick - dt * 110);
  if (rt.dmgFlash > 0) rt.dmgFlash -= dt;
  if (rt.hitMarker > 0) rt.hitMarker -= dt;
  if (rt.critMarker > 0) rt.critMarker -= dt;
  if (rt.recoilPitch > 0) rt.recoilPitch = Math.max(0, rt.recoilPitch - dt * 0.42);
  rt.swayX *= Math.max(0, 1 - dt * 10);
  rt.swayY *= Math.max(0, 1 - dt * 10);

  for (let i = rt.shells.length - 1; i >= 0; i--) {
    const sh = rt.shells[i];
    sh.life -= dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.vy += 2.3 * dt;
    if (sh.life <= 0) rt.shells.splice(i, 1);
  }
  if (rt.hitDirTimer > 0) {
    rt.hitDirTimer = Math.max(0, rt.hitDirTimer - dt);
    const a = (rt.hitDirTimer / 0.45).toFixed(2);
    (['L', 'R', 'B'] as const).forEach((k) => {
      const el = byId(`hitDir${k}`);
      if (el) el.style.opacity = k === rt.hitDirSide ? a : '0';
    });
  }

  if (rt.player.abilCd > 0) rt.player.abilCd = Math.max(0, rt.player.abilCd - dt);
  if (rt.player.deadeyeTime > 0) rt.player.deadeyeTime -= dt;
  if (rt.player.rampageTime > 0) rt.player.rampageTime -= dt;
  if (rt.player.dashTime > 0) rt.player.dashTime -= dt;
  if (rt.player.shadowBoost > 0) rt.player.shadowBoost -= dt;
  if (rt.portraitTimer > 0) {
    rt.portraitTimer -= dt;
    if (rt.portraitTimer <= 0) rt.portraitReact = 'normal';
  }
  rt.portraitLook = Math.round(Math.sin(performance.now() * 0.0012));

  if (rt.reloadTimer > 0) {
    const total = WEAPONS[rt.curWep].relTime / mods.rel;
    rt.reloadTimer -= dt;
    const prog = 1 - Math.max(0, rt.reloadTimer / total);
    if (prog > 0.45 && rt.reloadStage === 1) {
      rt.reloadStage = 2;
      playSfx('reload2');
    }
    if (prog > 0.8 && rt.reloadStage === 2) {
      rt.reloadStage = 3;
      playSfx('reload3');
    }
    if (rt.reloadTimer <= 0) {
      rt.reloadTimer = 0;
      rt.reloadStage = 0;
      const maxM = getMaxMag(rt.curWep);
      if (WEAPONS[rt.curWep].inf) {
        rt.wepMag[rt.curWep] = maxM;
      } else {
        const need = maxM - rt.wepMag[rt.curWep];
        const take = Math.min(need, rt.wepRes[rt.curWep]);
        rt.wepMag[rt.curWep] += take;
        rt.wepRes[rt.curWep] -= take;
      }
    }
  }

  tickRites(dt);
  if (!rt.gameRunning) return;
  if (rt.fireHeld) fireWeapon();

  if (rt.keys['ArrowLeft']) rt.player.angle -= 2.2 * dt;
  if (rt.keys['ArrowRight']) rt.player.angle += 2.2 * dt;
  if (rt.keys['ArrowUp']) rt.player.pitch = Math.min(0.85, rt.player.pitch + 1.4 * dt);
  if (rt.keys['ArrowDown']) rt.player.pitch = Math.max(-0.85, rt.player.pitch - 1.4 * dt);

  const rail=world.floorMap[Math.floor(rt.player.y)]?.[Math.floor(rt.player.x)]===4;
  move(dt,mods.spd*(rail?1.68:1));
  const grounded=rt.player.z<=0.01;
  const nx = rt.player.x + rt.player.vx * dt;
  const ny = rt.player.y + rt.player.vy * dt;
  if (isWalkable(nx, rt.player.y)) rt.player.x = nx;
  else rt.player.vx = 0;
  if (isWalkable(rt.player.x, ny)) rt.player.y = ny;
  else rt.player.vy = 0;

  const spNow = Math.hypot(rt.player.vx, rt.player.vy);
  rt.player.bobT = (rt.player.bobT || 0) + dt * spNow * 2.6;
  rt.player.bob = grounded ? Math.sin(rt.player.bobT) * Math.min(1, spNow / 3) * 0.014 : (rt.player.bob || 0) * 0.9;
  rt.player.fovK =
    (rt.player.fovK || 0) + (Math.min(0.17,Math.max(0,spNow-3.85)*0.036) - (rt.player.fovK || 0)) * Math.min(1, 8 * dt);

  for (let i = rt.pickups.length - 1; i >= 0; i--) {
    const pk = rt.pickups[i];
    const d = Math.hypot(pk.x - rt.player.x, pk.y - rt.player.y);
    if (d < 2.2) {
      pk.x += (rt.player.x - pk.x) * 6 * dt;
      pk.y += (rt.player.y - pk.y) * 6 * dt;
    }
    if (d < 0.75) {
      if (pk.type === 'coin') {
        rt.player.coins += pk.val || 0;
        playSfx('coin');
      } else if (pk.type === 'orb') {
        rt.player.coins += 50;
        rt.player.abilCd = Math.max(0, rt.player.abilCd - 8);
        playSfx('orb');
        showToast('SOUL BOUNTY · +50 COINS & ABILITY SURGE');
      } else if (pk.type === 'hp') {
        rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + 25);
        playSfx('buy');
      }
      rt.pickups.splice(i, 1);
    }
  }

  rt.nearStation = null;
  for (const st of world.stations) {
    if (Math.hypot(st.x - rt.player.x, st.y - rt.player.y) < 2.1) {
      rt.nearStation = st;
      break;
    }
  }
  const ip = byId('interactPrompt');
  const tb = byId('tBuy');
  if (rt.nearStation) {
    if (rt.nearStation.type === 'wep') {
      const w = WEAPONS[rt.nearStation.wepId ?? 0];
      if (ip) {
        ip.textContent = rt.ownedWeps[w.id]
          ? `[E] BUY ${w.short} AMMO · ${w.ammoCost} COINS`
          : `[E] BUY ${w.name} · ${w.cost} COINS`;
      }
    } else if (ip) {
      ip.textContent = '[E] SUPPLY SHRINE (+45 HP / +40 ARMOR) · 75 COINS';
    }
    if (ip) ip.style.display = 'block';
    if (tb) {
      tb.textContent = 'BUY';
      tb.style.display = 'flex';
    }
  } else {
    if (ip) ip.style.display = 'none';
    if (tb) tb.style.display = 'none';
  }

  const rescue = session.selectedMode === 'escort' && rt.payload.down && Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) < 2.1;
  const repair = session.selectedMode === 'protect' && rt.relic.hp < rt.relic.maxHp && Math.hypot(rt.relic.x - rt.player.x, rt.relic.y - rt.player.y) < 1.9;
  if (rescue || repair) {
    if (ip) {
      ip.textContent = rescue ? '[E] Revive pilgrim' : '[E] Repair convoy · 60 coins';
      ip.style.display = 'block';
    }
    if (tb) {
      tb.textContent = rescue ? 'REVIVE' : 'REPAIR';
      tb.style.display = 'flex';
    }
  }

  rt.flowT -= dt;
  if (rt.flowT <= 0) {
    rt.flowT = 0.25;
    rt.flowP = bfs(rt.player.x, rt.player.y);
    rt.flowR = session.selectedMode === 'protect' ? bfs(rt.relic.x, rt.relic.y) : null;
    rt.flowHuman = session.selectedMode === 'escort' ? bfs(rt.payload.x, rt.payload.y) : null;
  }

  for (const e of rt.enemies) {
    if (e.pain > 0) e.pain -= dt;
    let targetX = rt.player.x;
    let targetY = rt.player.y;
    let hitRel = false;
    let hitHuman = false;
    e.taunt = Math.max(0, (e.taunt || 0) - dt);
    if (
      session.selectedMode === 'escort' &&
      !rt.payload.down &&
      !e.taunt &&
      (e.huntsHuman || Math.hypot(e.x - rt.payload.x, e.y - rt.payload.y) + 2 < Math.hypot(e.x - rt.player.x, e.y - rt.player.y))
    ) {
      targetX = rt.payload.x;
      targetY = rt.payload.y;
      hitHuman = true;
    }
    if (session.selectedMode === 'protect' && Math.hypot(e.x - rt.relic.x, e.y - rt.relic.y) < Math.hypot(e.x - rt.player.x, e.y - rt.player.y) + 2) {
      targetX = rt.relic.x;
      targetY = rt.relic.y;
      hitRel = true;
    }
    const dx = targetX - e.x;
    const dy = targetY - e.y;
    const dist = Math.hypot(dx, dy);
    const canSee = dist < e.range + 1 && castRay(e.x, e.y, Math.atan2(dy, dx)).dist + 0.05 >= dist;
    const lane=dist<12 && castRay(e.x,e.y,Math.atan2(dy,dx)).dist>=dist;
    const ranged=e.type==='inquisitor'||e.type==='ophanim';
    if(e.type==='lancer' && lane && e.cd<=0 && e.windup<=0 && dist>2.2 && dist<6.2) {
      // Commit to one line so a well-timed sidestep actually works.
      e.chargeAngle=Math.atan2(dy,dx);
      e.chargeTime=0.56;
      e.cd=e.rate+1.6;
      playSfx('warning');
    }
    if(e.chargeTime!==undefined && e.chargeAngle!==undefined) {
      e.chargeTime-=dt;
      if(e.chargeTime<=0) {
        const x=e.x+Math.cos(e.chargeAngle)*dt*10.2, y=e.y+Math.sin(e.chargeAngle)*dt*10.2;
        if(!isWalkable(x,y,0.24)) e.chargeTime=-1;
        else { e.x=x; e.y=y; }
        if(Math.hypot(x-targetX,y-targetY)<0.85 && e.chargeTime>=-0.58) {
          if(hitRel) damageRelic(e.dmg,enemyDisplayName(e));
          else if(hitHuman) damageHuman(e.dmg);
          else if(run.slide<=0) damagePlayer(e.dmg,enemyDisplayName(e),x,y);
          e.chargeTime=-1;
        }
        if(e.chargeTime<=-0.58) { e.chargeTime=undefined; e.chargeAngle=undefined; }
      }
      continue;
    }
    // Casters retreat under pressure. A hunter covering the lane buys them a shot.
    e.evade=Math.max(0,(e.evade??0)-dt);
    if(ranged && lane && e.windup<=0 && !hitHuman && !hitRel && dist>0.1) {
      const covered=rt.enemies.some(o=>o!==e && (o.type==='lancer'||o.type==='cherub') &&
        Math.hypot(o.x-e.x,o.y-e.y)<4 && Math.hypot(o.x-targetX,o.y-targetY)<dist);
      if(covered) e.cd-=dt*0.28;
      if(e.pain>0.08 && !e.evade) e.evade=1.8;
      if(dist<3.6 || e.evade>1.55 || run.event==='Crossfire') {
        const side=(e.wing??1)*(e.evade>1.55?3:1.55)*dt/dist;
        const back=dist<3.6?dt*1.25/dist:0;
        const x=e.x-dy*side-dx*back, y=e.y+dx*side-dy*back;
        if(isWalkable(x,y,0.27)) {e.x=x; e.y=y;} else e.wing=-(e.wing??1);
      }
    }
    if ((dist > e.range * 0.82 || !canSee) && e.windup <= 0) {
      stepEnemy(e, dx, dy, dist, dt, hitRel ? rt.flowR : hitHuman ? rt.flowHuman : rt.flowP);
      if (e.type === 'cherub' && dist > 1.3 && dist < 11) {
        const perp = Math.atan2(dy, dx) + Math.PI / 2;
        const wv = Math.sin((e.age || 0) * 5.2 + e.x) * 1.15 * dt;
        const wx = e.x + Math.cos(perp) * wv;
        const wy = e.y + Math.sin(perp) * wv;
        if (isWalkable(wx, wy, 0.25)) {
          e.x = wx;
          e.y = wy;
        }
      }
    } else if (e.type === 'ophanim' && e.windup <= 0 && canSee && dist > 3.5) {
      const perp = Math.atan2(dy, dx) + (e.orbitDir || (e.orbitDir = Math.random() < 0.5 ? 1 : -1)) * (Math.PI / 2);
      const wx = e.x + Math.cos(perp) * e.spd * 0.65 * dt;
      const wy = e.y + Math.sin(perp) * e.spd * 0.65 * dt;
      if (isWalkable(wx, wy, 0.28)) {
        e.x = wx;
        e.y = wy;
      }
    }
    e.age = (e.age || 0) + dt;
    if (e.age > 40 && dist > 20 && e.type !== 'boss') {
      const sp = findSpawn();
      e.x = sp.x;
      e.y = sp.y;
      e.age = 0;
    }
    e.cd -= dt;
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.type === 'lancer' && dist > 1.1 && dist < 4.4) {
        const lx = e.x + (dx / Math.max(0.1, dist)) * 3.2 * dt;
        const ly = e.y + (dy / Math.max(0.1, dist)) * 3.2 * dt;
        if (isWalkable(lx, ly, 0.25)) {
          e.x = lx;
          e.y = ly;
        }
      }
      if (e.windup <= 0) {
        if (e.type === 'cherub' || e.type === 'lancer') {
          if (canSee && dist <= e.range + 1.0) {
            if (hitRel) damageRelic(e.dmg, enemyDisplayName(e));
            else if (hitHuman) damageHuman(e.dmg);
            else damagePlayer(e.dmg, enemyDisplayName(e), e.x, e.y);
          }
        } else {
          const lead=hitHuman||hitRel ? 0 : Math.min(0.52,dist/10);
          const ang = Math.atan2(dy+rt.player.vy*lead, dx+rt.player.vx*lead);
          if(e.type==='inquisitor' && !hitHuman && !hitRel) {
            run.bolts.push({x:targetX,y:targetY,t:1.3,holy:true,r:1.45});
            playSfx('warning');
          }
          const cnt = e.type === 'boss' ? 5 : e.type === 'inquisitor' ? 3 : 1;
          const ownerName = enemyDisplayName(e);
          for (let s = 0; s < cnt; s++) {
            const sa = ang + (s - (cnt - 1) / 2) * 0.16;
            rt.projectiles.push({
              x: e.x,
              y: e.y,
              z: e.z + 0.4,
              vx: Math.cos(sa) * 4.8,
              vy: Math.sin(sa) * 4.8,
              vz: ((0.5 + (hitHuman || hitRel ? 0 : rt.player.z) - (e.z + 0.4)) / Math.max(0.5, dist)) * 4.8,
              fromPlayer: false,
              dmg: e.dmg,
              ownerName,
              col: e.type === 'boss' ? '#f0463c' : '#eab973',
            });
          }
        }
      }
    } else if (e.cd <= 0 && canSee && dist <= e.range + 0.6) {
      e.cd = e.rate;
      e.windup = 0.34;
      if (dist < 10) playSfx(e.type === 'cherub' || e.type === 'lancer' ? 'ewind_melee' : 'ewind_cast');
    }
  }

  for (let i = rt.projectiles.length - 1; i >= 0; i--) {
    const pr = rt.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.z += (pr.vz || 0) * dt;
    if ((world.wallMap[Math.floor(pr.y)]?.[Math.floor(pr.x)] ?? 0) > 0 || pr.z < 0) {
      if (pr.fromPlayer) {
        if (world.wallMap[Math.floor(pr.y)]?.[Math.floor(pr.x)]===16) hitSeal(pr.x,pr.y,pr.dmg);
        else rocketExplode(pr.x, pr.y, pr.dmg);
        if(pr.reflected) counterStrike(pr);
      }
      rt.projectiles.splice(i, 1);
      continue;
    }
    if (pr.fromPlayer) {
      let hit = false;
      for (const e of [...rt.enemies, ...rt.pylons]) {
        if (Math.hypot(pr.x - e.x, pr.y - e.y) < 0.8) {
          if(pr.reflected) counterStrike(pr);
          if(pr.rocket) { run.lastGun=4; run.swap=1.6; }
          rocketExplode(pr.x, pr.y, pr.dmg);
          hit = true;
          break;
        }
      }
      if (hit) {
        rt.projectiles.splice(i, 1);
        continue;
      }
    } else {
      if (Math.hypot(pr.x - rt.player.x, pr.y - rt.player.y) < 0.45 && pr.z>=rt.player.z-0.1 && pr.z<rt.player.z+(run.slide>0?0.39:1.04)) {
        damagePlayer(pr.dmg, pr.ownerName, pr.x - pr.vx * 0.25, pr.y - pr.vy * 0.25);
        rt.projectiles.splice(i, 1);
        continue;
      }
      if (session.selectedMode === 'escort' && !rt.payload.down && Math.hypot(pr.x - rt.payload.x, pr.y - rt.payload.y) < 0.48) {
        damageHuman(pr.dmg);
        rt.projectiles.splice(i, 1);
        continue;
      }
      if (session.selectedMode === 'protect' && Math.hypot(pr.x - rt.relic.x, pr.y - rt.relic.y) < 0.7) {
        damageRelic(pr.dmg, pr.ownerName);
        rt.projectiles.splice(i, 1);
        continue;
      }
    }
  }

  if (session.selectedMode === 'survival' || session.selectedMode === 'protect') {
    if (session.selectedMode === 'protect') {
      rt.blastTimer -= dt;
      if (rt.blastTimer <= 0) {
        rt.blastTimer = 22;
        rt.blastState = 1 - rt.blastState;
        playSfx('wall');
        showBanner('GILDED BLAST GATES SHIFTING!');
        [17, 18].forEach((i) => {
          world.wallMap[11][i] = rt.blastState ? 7 : 0;
          world.wallMap[24][i] = rt.blastState ? 7 : 0;
          world.wallMap[i][11] = rt.blastState ? 0 : 7;
          world.wallMap[i][24] = rt.blastState ? 0 : 7;
        });
      }
    }
    if (rt.spawnQueue.length) {
      rt.spawnTimer -= dt;
      if (rt.spawnTimer <= 0 && rt.enemies.length < Math.min(23, 7 + rt.wave)) {
        const nextType = rt.spawnQueue.shift();
        if (nextType) {
          const ambush=rt.wave>1 && nextType!=='boss' && (run.event==='Crossfire'||Math.random()<0.22);
          let found=false;
          if(ambush) {
            const a=rt.player.angle+(Math.random()<0.5?1:-1)*1.95;
            const x=rt.player.x+Math.cos(a)*5.5, y=rt.player.y+Math.sin(a)*5.5;
            if(isWalkable(x,y,0.35) && castRay(rt.player.x,rt.player.y,a).dist>5.5) {
              spawnAngel(nextType,{x,y}); found=true;
              showToast(a>rt.player.angle?'AMBUSH  /  RIGHT':'AMBUSH  /  LEFT');
              playSfx('warning');
            }
          }
          if(!found) spawnAngel(nextType);
        }
        if(session.selectedMode==='survival') {
          if(!run.marked && rt.wave%3!==0 && rt.enemies.length && rt.spawnQueue.length===Math.floor((7+rt.wave*2)/2)) {
            run.marked=rt.enemies.find(e=>e.hp>0 && castRay(rt.player.x,rt.player.y,Math.atan2(e.y-rt.player.y,e.x-rt.player.x)).dist>Math.hypot(e.x-rt.player.x,e.y-rt.player.y))??rt.enemies[0];
            run.deadline=7;
            showToast('HIT THE GOLD SKULL  +80 COINS');
          }
          rt.spawnTimer=rt.spawnQueue.length%3===0?(rt.wave%3===2?.76:1.26):.22;
        }else rt.spawnTimer = Math.max(0.25, 0.9 - rt.wave * 0.04);
      }
    } else if (rt.enemies.length === 0) {
      if (rt.waveTimer === 0) {
        run.waiting=true;
        const bn = 20 + rt.wave * 10;
        rt.player.coins += bn;
        if (session.selectedMode === 'protect') {
          startRewardSpin(rt.wave);
          showToast(`WAVE ${rt.wave} CLEARED · +${bn} COINS`);
        } else {
          showBanner(`WAVE ${rt.wave} CLEARED!`);
          rt.projectiles=[];run.bolts=[];
          showToast(`+${bn} COINS`);
          playSfx('orb');
        }
      }
      rt.waveTimer += dt;
      if(run.waiting && rt.waveTimer>0.72 && !rt.rewardSpin) {
        if(session.selectedMode==='survival')openSlots();
        else openPact();
        return;
      }
      if (!run.waiting && rt.waveTimer > 5 && !rt.rewardSpin) {
        rt.waveTimer = 0;
        startWave(rt.wave + 1);
      }
    }
  } else if (session.selectedMode === 'escort') {
    const near = Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) < 3.4;
    if (rt.payload.cp < CPS.length && rt.payload.x >= CPS[rt.payload.cp].x) {
      rt.payload.cp++;
      run.waiting=true;
      rt.payload.ward = 60;
      rt.payload.hp = Math.min(rt.payload.maxHp, rt.payload.hp + 25);
      rt.player.hp = Math.min(rt.player.maxHp, rt.player.hp + 30);
      rt.player.armor = Math.min(rt.player.maxArmor, rt.player.armor + 25);
      rt.player.coins += 40;
      showBanner(`CHECKPOINT ${rt.payload.cp}/${CPS.length} REACHED`);
      showToast('+30 HP  +25 ARMOR  +40 COINS');
      playSfx('buy');
      if (session.gm) setTrack(autoTrack());
    }
    if (run.waiting && !rt.rewardSpin) { openPact(); return; }
    if (rt.payload.state === 'moving' && near && !rt.payload.down) {
      rt.payload.x += 1.25 * dt;
      if (rt.payload.bossDead && rt.payload.x >= rt.payload.targetX) {
        endGame(true, 'PILGRIM EXTRACTED', 'You escorted the pilgrim safely through the Ascension Gate.');
        return;
      }
      rt.escortTimer -= dt;
      if (rt.escortTimer <= 0 && rt.enemies.length < 7) {
        rt.escortTimer = 2.4;
        spawnEscortPack(1);
      }
      if (rt.payload.x >= 20 && !rt.payload.lockDone && rt.pylons.length === 0) {
        rt.payload.state = 'lockdown';
        for (let y = 12; y <= 15; y++) world.wallMap[y][28] = 7;
        rt.pylons.push({ x: 23, y: 7, z: 0.85, hp: 150 }, { x: 23, y: 20, z: 0.85, hp: 150 });
        playSfx('wall');
        showBanner('LOCKDOWN! SHATTER 2 CORRUPTED SEAL PYLONS!');
        spawnEscortPack(4);
      }
      if (rt.payload.x >= 34 && !rt.payload.bossSpawned) {
        rt.payload.bossSpawned = true;
        rt.payload.state = 'boss';
        spawnAngel('boss', { x: 39, y: 14 });
      }
    } else if (rt.payload.state === 'lockdown' && rt.pylons.length === 0) {
      rt.payload.state = 'moving';
      rt.payload.lockDone = true;
      for (let y = 12; y <= 15; y++) world.wallMap[y][28] = 0;
      playSfx('wall');
      showBanner('GATE OPEN! ADVANCE TO ARCHANGEL MALAKIEL!');
    }
  }

  updateHud();
  if (!rt.gameRunning) return;

  updateLevelOverlay(dt);

  // Gore particles, corpses & boss abilities
  const P = fx.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    p.life -= dt;
    if (p.life <= 0) {
      P.splice(i, 1);
      continue;
    }
    if (p.rest) continue;
    p.vz -= 9.5 * dt;
    const pnx = p.x + p.vx * dt;
    const pny = p.y + p.vy * dt;
    if ((world.wallMap[Math.floor(pny)]?.[Math.floor(pnx)] ?? 0) > 0) {
      p.vx *= -0.2;
      p.vy *= -0.2;
    } else {
      p.x = pnx;
      p.y = pny;
    }
    p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0;
      if (p.k === 'c' && (p.bn || 0) < 2 && p.vz < -1) {
        p.vz *= -0.35;
        p.vx *= 0.5;
        p.vy *= 0.5;
        p.bn = (p.bn || 0) + 1;
      } else {
        p.rest = 1;
        p.vx = p.vy = p.vz = 0;
        if (p.k === 'd') p.life = Math.min(p.life, 9);
      }
    }
  }
  if (P.length > 280) P.splice(0, P.length - 280);
  for (const c of fx.corpses) c.t += dt;
  while (fx.corpses.length > 45) fx.corpses.shift();
  fx.grin -= dt;
  fx.flash = Math.max(0, (fx.flash || 0) - dt);

  for (const e of rt.enemies) {
    if (!e.abil) continue;
    const dx = rt.player.x - e.x;
    const dy = rt.player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (!e.enr && e.hp < e.maxHp * 0.5) {
      e.enr = 1;
      e.spd *= 1.3;
      showBanner(`${e.name} ENRAGED!`);
      playSfx('boss');
    }
    if (e.dash && e.dash > 0) {
      e.dash -= dt;
      const dnx = e.x + (dx / d) * 7 * dt;
      const dny = e.y + (dy / d) * 7 * dt;
      if (isWalkable(dnx, e.y, 0.3)) e.x = dnx;
      if (isWalkable(e.x, dny, 0.3)) e.y = dny;
      if (d < 1.3 && !e.dh) {
        e.dh = 1;
        damagePlayer(e.dmg * 1.3, enemyDisplayName(e));
      }
      continue;
    }
    e.at = (e.at == null ? 4 : e.at) - dt * (e.enr ? 1.6 : 1);
    if (e.at > 0 || d > 16) continue;
    if (e.abil === 'nova') {
      e.at = 6;
      showToast(`${(e.name || 'BOSS').split(',')[0]} UNLEASHES A NOVA!`);
      const ownerName = enemyDisplayName(e);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        rt.projectiles.push({
          x: e.x,
          y: e.y,
          z: e.z + 0.45,
          vx: Math.cos(a) * 3.6,
          vy: Math.sin(a) * 3.6,
          vz: 0,
          fromPlayer: false,
          dmg: e.dmg * 0.55,
          ownerName,
          col: '#ff1e42',
        });
      }
    } else if (e.abil === 'summon') {
      e.at = 9;
      showToast('THE HOLLOW SUMMONS CHERUBS!');
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * TAU;
        const sx = e.x + Math.cos(a) * 1.6;
        const sy = e.y + Math.sin(a) * 1.6;
        if (isWalkable(sx, sy, 0.3)) spawnAngel('cherub', { x: sx, y: sy });
      }
    } else {
      e.at = 7;
      e.dash = 0.55;
      e.dh = 0;
      showToast(`${(e.name || 'BOSS').split(',')[0]} CHARGES!`);
    }
  }

  // Screen shake decay & pickup sparkle bursts
  fx.shake = Math.max(0, fx.shake - dt * 1.6);
  const cur = new Set(rt.pickups);
  if (fx.pp) {
    for (const p of fx.pp) {
      if (!cur.has(p)) spawnPickupBurst(p.x, p.y, 0.3, p.type === 'coin' ? '#f5c542' : '#ff5a7a');
    }
  }
  fx.pp = rt.pickups.slice();
  for (const it of lv.items) {
    if (it.got && !it._s) {
      it._s = 1;
      spawnPickupBurst(it.x, it.y, 0.3, '#ffd36a');
    } else if (!it.got) {
      it._s = 0;
    }
  }
}

export function gameLoop(now: number): void {
  if (!rt.gameRunning && !rt.deathSeq.active) return;
  const dt = Math.min(0.05, (now - rt.lastTime) / 1000);
  rt.lastTime = now;
  if (rt.deathSeq.active) {
    updateDeathSequence(dt);
    if (rt.deathSeq.active) renderGame();
  } else if(run.slots) {
    rollFrame(dt);
  } else if (!rt.gamePaused) {
    if (rt.hitStop > 0) {
      rt.hitStop = Math.max(0, rt.hitStop - dt);
      if (rt.gameRunning) renderGame();
    } else {
      rt.runElapsed += dt;
      updateGame(dt);
      if (rt.gameRunning || rt.deathSeq.active) renderGame();
    }
  }
  rt.frameTicket = requestAnimationFrame(gameLoop);
}

export function startGame(): void {
  if (rt.frameTicket) cancelAnimationFrame(rt.frameTicket);
  initAudio();
  playSfx('ui');
  document.querySelectorAll('.modal-bg').forEach((m) => m.classList.remove('active'));
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  byId('gameScreen')?.classList.add('active');
  session.activeScreen = 'gameScreen';
  resizeGameCanvas();
  resetRun();
  if(session.selectedMode==='survival')rotateArena(true);
  generateMaps(session.selectedMode);

  rt.player = {
    x: session.selectedMode === 'escort' ? 2.5 : 18,
    y: session.selectedMode === 'escort' ? 14 : 15,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    fz: 0,
    angle: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    armor: session.selectedClass === 'oni' ? 80 : 50,
    maxArmor: 100,
    coins: 60,
    kills: 0,
    bob: 0,
    bobT: 0,
    abilCd: 0,
    deadeyeTime: 0,
    rampageTime: 0,
    dashTime: 0,
    shadowBoost: 0,
    fovK: 0,
  };
  if (session.selectedMode==='survival') {
    rt.player.x=currentArena().w/2;
    rt.player.y=currentArena().h/2;
    rt.player.angle=-Math.PI/2;
  }
  if (session.selectedMode === 'protect') rt.player.angle = Math.PI * 0.5;

  rt.skills = {};
  rt.skillPoints = 0;
  rt.lastRewardWave = 0;
  rt.nextGuide = 0;
  resetSlotMachine();
  rt.flowT = 0;
  rt.flowP = null;
  rt.flowR = null;
  rt.flowHuman = null;
  document.dispatchEvent(new Event('helldrip:reset-input'));
  rt.keys = {};
  rt.isDragLook = false;
  rt.fireHeld = false;
  rt.shootCd = 0;
  rt.muzzleFlash = 0;
  rt.hitMarker = 0;
  rt.dmgFlash = 0;

  if (!onCrazyGames && settings.touchMode) {
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen ? el.requestFullscreen() : Promise.reject();
      req
        .then(() => {
          const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          orient?.lock?.('landscape')?.catch?.(() => {});
        })
        .catch(() => {});
    } catch {
      // Ignore fullscreen restrictions
    }
  }

  rt.ownedWeps = [true, session.selectedMode==='survival', false, false, false];
  rt.wepMag = [6, 2, 32, 24, 4];
  rt.wepRes = [Infinity, 16, 128, 72, 12];
  rt.curWep = 0;
  rt.reloadTimer = 0;
  rt.enemies = [];
  rt.projectiles = [];
  rt.pickups = [];
  rt.pylons = [];
  rt.spawnQueue = [];
  rt.spawnTimer = 0;
  rt.escortTimer = 2;
  rt.wave = 1;
  rt.waveTimer = 0;
  rt.bossEntity = null;
  rt.relic = { x: 18, y: 18, hp: 650, maxHp: 650 };
  rt.blastTimer = 22;
  rt.blastState = 0;
  rt.payload = createInitialPayload();
  rt.runElapsed = 0;
  rt.lastKiller = '';
  rt.hitStop = 0;
  rt.recoilPitch = 0;
  rt.swayX = 0;
  rt.swayY = 0;
  rt.shells = [];
  rt.prevCoinsHud = -1;
  rt.hitDirTimer = 0;

  Object.assign(lv, { t: 0, pain: 0, grin: 0, lastHp: 100, map: false });
  fx.parts.length = 0;
  fx.corpses.length = 0;
  fx.mini = 0;
  fx.grin = 0;
  fx.ks = 0;
  fx.cl = null;
  fx.shake = 0;
  fx.pp = null;

  resetDeathVisuals();
  const bossBar = byId('bossBar');
  if (bossBar) bossBar.style.display = 'none';

  rt.gameRunning = true;
  rt.gamePaused = false;
  syncControls();
  menuMusicStop();
  startMusic();

  if (session.selectedMode === 'escort') {
    laySeals(1);
    showBanner('ESCORT THE PILGRIM');
    spawnEscortPack(4);
  } else {
    startWave(1);
  }
  switchWeapon(session.selectedMode==='survival'?1:0);
  showToast(session.selectedMode==='survival'?(settings.touchMode?'SWAP TO SWITCH GUNS  /  REAP TO PARRY':'1 REVOLVER    2 SHOTGUN    RMB PARRY    C SLIDE'):settings.touchMode?'REAP  /  Return shots or finish wounded angels':'RIGHT CLICK  /  Return shots or finish wounded angels');
  updateWepPills();
  rt.lastTime = performance.now();
  syncGameplay();
  rt.frameTicket = requestAnimationFrame(gameLoop);
}
