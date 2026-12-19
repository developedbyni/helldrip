import { rt, session, settings, world } from '../state';
import { syncGameplay } from '../platform';
import { playSfx } from '../audio/sfx';
import { byId, showToast } from '../ui/hud';
import { run, rank, playing, distance, callout, burst } from './run';
import { isWalkable } from '../world/level';
import { rocketExplode } from './combat';

const deals: Record<string, [string,string,string,number]> = {
  skate: ['Fast slide','Slide twice as often. Load a round from reserve on each slide.','',1],
  hunger: ['Life steal','Executions restore 25 more health and reset your class ability.','Lose 15 maximum HP.',1],
  crown: ['Boomerang','Every Reap throws a returning halo. Stolen halos hit twice as hard.','',1],
  storm: ['Lightning rod','Reflected shots call lightning on impact.','',1],
  pair: ['Quick swap','Swap guns within 1.6 seconds of a hit. The next shot deals triple damage.','',1],
  glass: ['Glass cannon','Deal 40% more weapon damage per stack.','Take 25% more damage per stack.',3],
  feast: ['Extra time','Stolen gifts last 8 seconds longer.','',3],
  scorch: ['Burnout','Sliding leaves a line of fire that burns pursuing angels.','',1],
  echo: ['Cooldown cut','Each kill cuts your class cooldown by one second.','',3],
  vow: ['Blood money','Gain 120 coins now. Kills pay 35% more.','Pay 12 HP now.',3],
  guard: ['Heavy armor','Gain 25 maximum armor and fill it.','',4],
  mercy: ['First aid','Restore 50 HP and gain 12 maximum health.','',Infinity],
  fury: ['Rapid fire','Fire 15% faster.','',Infinity],
  haste: ['Fast reload','Reload 20% faster.','',Infinity],
};
export const choosing = () => run.offers.length > 0;
export function openPact(): void {
  if (!playing() || rt.rewardSpin || choosing()) return;
  const pool = Object.keys(deals).filter(id=>rank(id)<deals[id][3] &&
    (id !== 'vow' || rt.player.hp>12));
  for (let i=0;i<3;i++) {
    const limit = i===0 ? pool.filter(id=>!deals[id][2] && deals[id][3]===1) : [];
    const source = limit.length ? limit : pool;
    const id = source[Math.floor(Math.random()*source.length)];
    pool.splice(pool.indexOf(id),1);
    run.offers.push(id);
  }
  rt.gamePaused=true;
  rt.keys={};
  rt.isDragLook=rt.fireHeld=false;
  document.dispatchEvent(new Event('helldrip:reset-input'));
  if (document.pointerLockElement) document.exitPointerLock();
  syncGameplay();
  byId('dealStage')!.textContent = session.selectedMode === 'escort'
    ? 'SEAL ' + rt.payload.cp : 'WAVE ' + rt.wave + ' CLEARED';
  const choices = byId('offers')!;
  choices.replaceChildren(...run.offers.map((id,i)=>{
    const [name,effect,cost] = deals[id];
    const button=document.createElement('button');
    button.innerHTML='<kbd>'+(i+1)+'</kbd><strong>'+name+'</strong><span>'+effect+'</span><em>'+cost+'</em>';
    button.onclick=()=>takePact(i);
    return button;
  }));
  byId('bargain')!.hidden=false;
  playSfx('bells');
}

export function takePact(i: number): void {
  const id=run.offers[i];
  if (!id || !rt.gameRunning || document.hidden) return;
  run.ranks[id]=rank(id)+1;
  const p=rt.player;
  if (id==='mercy') { p.maxHp+=12; p.hp=Math.min(p.maxHp,p.hp+50); }
  if (id==='guard') { p.maxArmor+=25; p.armor=p.maxArmor; }
  if (id==='hunger') { p.maxHp-=15; p.hp=Math.min(p.hp,p.maxHp); }
  if (id==='vow') { p.hp-=12; p.coins+=120; }
  playSfx('orb');
  run.offers=[];
  run.waiting=false;
  byId('bargain')!.hidden=true;
  rt.gamePaused=false;
  rt.lastTime=performance.now();
  if (session.selectedMode!=='escort') rt.waveTimer=5.1;
  syncGameplay();
  showToast(deals[id][0].toUpperCase()+'  /  EQUIPPED');
  if (!settings.touchMode && navigator.userActivation?.isActive) {
    try { byId('gameCanvas')?.requestPointerLock?.()?.catch?.(()=>{}); } catch { /* Drag aim remains available. */ }
  }
}

export function pactList(): string {
  return Object.entries(run.ranks).map(([k,n])=>deals[k][0]+(n>1?' ×'+n:'')).join('  ·  ');
}

// Breakable seal blocks occupy ordinary floor, never gates, spawns or objectives.
export function laySeals(stage: number): void {
  if(session.selectedMode==='survival')return;
  const escort=session.selectedMode==='escort';
  const points=escort ? [[8,12],[13,15],[19,12],[24,16],[31,12],[36,15],[39,12]] :
    [[14,17],[21,18],[16,21],[19,14],[14,20],[21,15],[18,23],[16,13]];
  for(const [x,y] of points) {
    const spot={x:x+0.5,y:y+0.5};
    if (!isWalkable(spot.x,spot.y) || distance(spot,rt.player)<1.6 ||
      [...world.stations,...rt.enemies,...rt.pickups].some(o=>distance(o,spot)<1.2)) continue;
    if (Math.random()<(stage===1 ? 0.75 : 0.38)) world.wallMap[y][x]=16;
  }
  rt.flowT=0;
}

export function hitSeal(x: number,y: number, damage: number): void {
  x=Math.floor(x); y=Math.floor(y);
  if (world.wallMap[y]?.[x]!==16) return;
  const key=y*world.wallMap[0].length+x;
  const hp=(run.wallHits.get(key)??70)-damage;
  const pos={x:x+0.5,y:y+0.5};
  if (hp>0) {
    run.wallHits.set(key,hp);
    callout('CRACKED SEAL');
    return;
  }
  run.wallHits.delete(key);
  world.wallMap[y][x]=0;
  rt.flowT=0;
  burst(pos,'#ffb451',32);
  callout('SEAL BURST');
  rocketExplode(pos.x,pos.y,145);
}
