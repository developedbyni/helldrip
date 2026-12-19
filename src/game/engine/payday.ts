import { rt, session, settings } from '../state';
import { syncGameplay } from '../platform';
import { WEAPONS } from '../config';
import { byId, showToast, updateHud, updateWepPills } from '../ui/hud';
import { playSfx } from '../audio/sfx';
import { arena, arenas, currentArena } from '../world/arenas';
import { run, playing, rank } from './run';
import type { SlotState } from './run';
import { drawCabinet } from '../art/cabinet';
import { getMaxMag } from './slotMachine';

const perks=[
  ['fury','RAPID FIRE','Fire 15% faster'],
  ['mercy','FIRST AID','+12 max HP and 50 health'],
  ['storm','LIGHTNING ROD','Parried shots call lightning'],
  ['skate','FAST SLIDE','Slide twice as often and load a round'],
  ['guard','HEAVY ARMOR','+25 max armor and a full refill'],
  ['scorch','BURNOUT','Your slides leave a trail of fire'],
  ['crown','BOOMERANG','Throw a blade with every parry'],
  ['pair','QUICK SWAP','Switch guns after a hit for triple damage'],
] as const;
const available=()=>perks.map((_,i)=>i).filter(i=>[0,1,4].includes(i)||!rank(perks[i][0]));
const pick=(pool:number[])=>pool[Math.floor(Math.random()*pool.length)];
export const stops=[.65,1.08,1.61];
let clock=0;

function paint(s:SlotState):void {
  const view=byId<HTMLCanvasElement>('machine')!;
  const next=rt.wave%arena.rounds===0?arenas[(arena.id+1)%arenas.length]:currentArena();
  drawCabinet(view.getContext('2d')!,s,clock,rt.wave,next.name.toUpperCase(),stops);
}

export function openSlots():void {
  if(!playing()||rt.rewardSpin||run.slots)return;
  rt.gamePaused=true;
  rt.keys={};rt.isDragLook=rt.fireHeld=false;
  document.dispatchEvent(new Event('helldrip:reset-input'));
  if(document.pointerLockElement)document.exitPointerLock();
  syncGameplay();
  clock=0;
  const s:SlotState=run.slots={phase:'ready',face:[1,0,2],time:0,stops:0,tick:0,title:'FREE SPIN',detail:'Middle reel gives an upgrade',match:0};
  byId('payday')!.hidden=false;
  byId('winnings')!.textContent=s.detail;
  const button=byId<HTMLButtonElement>('spin')!;
  button.onclick=spinAction;
  byId('pull')!.onclick=spinAction;
  button.textContent=settings.touchMode?'SPIN':'SPIN  [SPACE]';
  button.focus({preventScroll:true});
  paint(s);
}
function weapon():string {
  const i=rt.ownedWeps.indexOf(false);
  if(i<0){rt.player.coins+=180;return '+180 COINS';}
  rt.ownedWeps[i]=true;
  rt.wepMag[i]=getMaxMag(i);
  rt.wepRes[i]+=WEAPONS[i].mag*3;
  updateWepPills();
  return ['REVOLVER','SHOTGUN','SMG','RIFLE','ROCKETS'][i];
}
function award(s:SlotState):void {
  if(s.phase!=='spin')return;
  s.phase='paid';
  const [a,b,c]=s.face;
  const [key,title,detail]=perks[b];
  run.ranks[key]=rank(key)+1;
  const p=rt.player;
  if(key==='guard'){p.maxArmor+=25;p.armor=p.maxArmor;}
  if(key==='mercy'){p.maxHp+=12;p.hp=Math.min(p.maxHp,p.hp+50);}
  const kinds=new Set([a,b,c]).size;
  s.match=kinds===1?3:kinds===2?2:0;
  const bonus=s.match===3?'JACKPOT  +  '+weapon():s.match===2?'PAIR  +60c':'';
  if(s.match===2)p.coins+=60;
  s.title=title+(bonus?'   /   '+bonus:'');
  s.detail=detail;
  playSfx('slotPayout');
  if(s.match===3)playSfx('bells');
  updateHud();
  byId('winnings')!.textContent=s.title+'  '+s.detail;
  byId('spin')!.textContent='WAVE '+(rt.wave+1)+'  ▶';
}
export function spinAction():void {
  const s=run.slots;
  if(!s||!rt.gameRunning||document.hidden)return;
  if(s.phase==='ready'){
    const all=perks.map((_,i)=>i);
    s.face=[pick(all),pick(available()),pick(all)];
    s.phase='spin';s.title='';s.detail='';
    byId('spin')!.textContent='STOP';
    playSfx('slotSpin');
  }else if(s.phase==='spin'){
    if(s.time>.16) {s.time=stops[2];rollFrame(0);}
  }else{
    byId('payday')!.hidden=true;
    run.slots=null;
    run.waiting=false;
    rt.gamePaused=false;
    rt.lastTime=performance.now();
    rt.waveTimer=5.1;
    rt.keys={};rt.isDragLook=rt.fireHeld=false;
    rt.wepMag[rt.curWep]=getMaxMag(rt.curWep);
    rt.reloadTimer=0;
    syncGameplay();
    showToast(s.title);
    if(!settings.touchMode && navigator.userActivation?.isActive){
      try{byId('gameCanvas')?.requestPointerLock?.()?.catch?.(()=>{});}catch{}
    }
  }
}
export function rollFrame(dt:number):void {
  const s=run.slots;
  if(!s||document.hidden)return;
  clock+=dt;
  if(s.phase==='spin'){
    s.time+=dt;
    const locked=stops.filter(t=>s.time>=t).length;
    const tick=Math.floor(s.time*14);
    if(locked>s.stops){playSfx('slotStop');s.stops=locked;}
    else if(tick!==s.tick)playSfx('slotTick');
    s.tick=tick;
    if(locked===3)award(s);
  }
  paint(s);
}
