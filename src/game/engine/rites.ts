import { rt, fx, settings, world, session } from '../state';
import { playSfx } from '../audio/sfx';
import { castRay, isWalkable } from '../world/level';
import { showToast, byId } from '../ui/hud';
import type { EnemyEntity } from '../types';
import { damageEnemy, damagePlayer } from './combat';
import { run, active, rank, playing, callout, distance, bearing, wrap, burst, gifts, giftTips } from './run';
import type { Drop, Point } from './run';
import { hitSeal } from './pacts';
import { getMaxMag } from './slotMachine';

const visible = (a:Point,b:Point) => castRay(a.x,a.y,bearing(a,b)).dist+0.03>=distance(a,b);
export function victim(): EnemyEntity | undefined {
  const p=rt.player;
  return rt.enemies.find(e=>e.hp>0 && e.hp<=e.maxHp*(e.type==='boss'?0.12:0.42) &&
    distance(p,e)<2.65 && Math.abs(wrap(bearing(p,e)-p.angle))<0.92 && visible(p,e));
}
function aimed(): EnemyEntity | undefined {
  const p=rt.player;
  let best:EnemyEntity|undefined, score=Infinity;
  for(const e of rt.enemies) {
    const s=Math.abs(wrap(bearing(p,e)-p.angle))*9+distance(p,e)*0.18;
    if (s<score && visible(p,e)) { best=e; score=s; }
  }
  return best;
}
export function fallen(e:EnemyEntity): void {
  if (!rt.gameRunning) return;
  if(e===run.marked&&run.deadline>0) {
    run.marked=null;run.deadline=0;
    rt.player.coins+=80;
    burst(e,'#ffd250',26);
    playSfx('slotPayout');
    showToast('BOUNTY  +80 COINS');
  }
  run.combo=run.chain>0?run.combo+1:1;
  run.chain=3.6;
  run.longest=Math.max(run.longest,run.combo);
  run.confirm=0.19;
  rt.player.abilCd=Math.max(0,rt.player.abilCd-rank('echo'));
  if(run.combo%3===0) {
    rt.player.coins+=5*run.combo;
    playSfx('bells');
    callout('CHAIN  +'+5*run.combo+' COINS');
  }
  if (rt.player.kills!==1 && e.type!=='boss' && run.event!=='Harvest' && Math.random()>0.34) return;
  const pool = gifts.map((_,i)=>i).filter(i=>i!==run.lastGift && !active(i));
  const gift=rt.player.kills===1 ? 1 : pool.length ? pool[Math.floor(Math.random()*pool.length)] : Math.floor(Math.random()*6);
  run.lastGift=gift;
  run.drops.push({ x:e.x,y:e.y,gift,life:12,source:e });
}

export function steal(d:Drop): void {
  const i=d.gift;
  run.times[i]=18+8*rank('feast');
  if (i===0) run.airJump=true;
  if (i===1 || i===4) run.reap=0;
  if (i===3) run.echo={x:d.x,y:d.y,enemy:{...d.source,hp:1,pain:0,windup:0},cd:0};
  burst(d,'#7ae7dc');
  playSfx('wings');
  showToast(gifts[i].toUpperCase()+'  /  '+(i===5&&settings.touchMode?'Tap FURY to trade 8 HP for fury':giftTips[i]));
}

export function bloodPrice(): void {
  const p=rt.player;
  if(!playing() || !active(5) || run.blood>0) return;
  if (p.hp<=8) { callout('NEED 9 HP'); return; }
  p.hp-=8;
  run.blood=6;
  rt.wepMag[rt.curWep]=getMaxMag(rt.curWep);
  rt.reloadTimer=0;
  playSfx('boss');
  callout('FURY  /  DOUBLE DAMAGE');
}

function mark(target:Point,holy:boolean,delay:number): void {
  run.bolts.push({x:target.x,y:target.y,holy,t:delay,r:holy?1.55:2.55});
}
export function counterStrike(target:Point):void {
  if(rank('storm')) mark(target,false,0.12);
}
export function reap():void {
  if(!playing() || run.reap>0) return;
  const p=rt.player;
  const foe=victim();
  const target=aimed();
  run.reap=0.82;
  run.swing=0.3;
  playSfx('sweep');
  if(foe) {
    damageEnemy(foe,foe.hp+1,p.angle,true);
    p.hp=Math.min(p.maxHp,p.hp+12+rank('hunger')*25);
    if(rank('hunger')) p.abilCd=0;
    rt.wepMag[rt.curWep]=getMaxMag(rt.curWep);
    rt.reloadTimer=0;
    run.reap=0.2;
    playSfx('finish');
    callout('EXECUTION  +'+(12+rank('hunger')*25)+' HP');
  }
  if(active(1)||rank('crown')) {
    run.blades.push({x:p.x,y:p.y,a:p.angle,age:0,back:false,hit:new Set()});
  }
  const warning=run.bolts.find(b=>b.holy && b.t>0 && distance(b,p)<2.3);
  if(warning && target) {
    warning.x=target.x; warning.y=target.y; warning.holy=false; warning.r=2.7;
    callout('SENT BACK');
  } else if(active(4) && target) mark(target,false,0.22);
  if (!foe && !active(1) && !rank('crown')) {
    for(const e of rt.enemies.slice()) {
      if(distance(p,e)<2.2 && Math.abs(wrap(bearing(p,e)-p.angle))<1.17 && visible(p,e)) {
        damageEnemy(e,32,p.angle);
        e.windup=0; e.cd=Math.max(e.cd,0.6);
      }
    }
  }
}

function updateGuard():void {
  const p=rt.player;
  if(run.swing<=0.04) return;
  for(const pr of rt.projectiles) {
    if(pr.fromPlayer || distance(p,pr)>2.35 || !visible(p,pr)) continue;
    if(distance(p,pr)>0.65 && Math.abs(wrap(bearing(p,pr)-p.angle))>1.55) continue;
    const target=aimed();
    const a=target?bearing(pr,target):p.angle;
    pr.fromPlayer=pr.reflected=true;
    pr.vx=Math.cos(a)*12; pr.vy=Math.sin(a)*12; pr.vz=0; pr.z=0.55;
    pr.col='#84f9f2'; pr.dmg=Math.max(90,pr.dmg*5);
    run.reap=0; rt.hitStop=0.045;
    burst(pr,'#71efe2');
    playSfx('parry');
    callout('RETURN TO SENDER');
  }
}

function updateBlades(dt:number):void {
  for(const b of run.blades.slice()) {
    b.age+=dt;
    const p=rt.player;
    if(!b.back && b.age>0.56) { b.back=true; b.hit.clear(); }
    const a=b.back?bearing(b,p):b.a;
    const step=dt*16;
    if(b.age>1.6 || (b.back && distance(b,p)<step+0.3)) {
      run.blades.splice(run.blades.indexOf(b),1);
      continue;
    }
    const x=b.x+Math.cos(a)*step, y=b.y+Math.sin(a)*step;
    if(world.wallMap[Math.floor(y)]?.[Math.floor(x)]!==0) {
      hitSeal(x,y,80);
      if(b.back) run.blades.splice(run.blades.indexOf(b),1);
      else { b.back=true; b.hit.clear(); }
      continue;
    }
    b.x=x; b.y=y;
    for(const e of rt.enemies.slice()) {
      if(distance(e,b)<0.88 && !b.hit.has(e) && visible(b,e)) {
        b.hit.add(e);
        damageEnemy(e,48*(active(1)&&rank('crown')?2:1),a);
      }
    }
  }
}

function updateEcho(dt:number):void {
  const spr=run.echo;
  if(!spr) return;
  if(!active(3)) {run.echo=null;return;}
  const p=rt.player;
  const x=p.x+Math.cos(p.angle+0.39)*2.1, y=p.y+Math.sin(p.angle+0.39)*2.1;
  spr.x+=(x-spr.x)*Math.min(1,dt*4);
  spr.y+=(y-spr.y)*Math.min(1,dt*4);
  if(!isWalkable(spr.x,spr.y)) {spr.x=p.x; spr.y=p.y;}
  spr.cd-=dt;
  if(spr.cd>0) return;
  const t=rt.enemies.filter(e=>distance(e,spr)<13 && visible(spr,e))
    .sort((a,b)=>distance(spr,a)-distance(spr,b))[0];
  if(t) {
    spr.target={x:t.x,y:t.y}; spr.cd=0.88;
    run.trail.push({x:t.x,y:t.y,start:{x:spr.x,y:spr.y},life:0.16});
    damageEnemy(t,36,bearing(spr,t));
    burst(t,'#84ffe4',5);
  }
}

export function eventTick(dt:number):void {
  const p=rt.player;
  if (run.eventTime>0) {
    run.eventTime-=dt;
    if (run.eventTime<=0) run.event='';
  }
  if(rt.enemies.length && (run.nextEvent-=dt)<=0) {
    run.nextEvent=18+Math.random()*9;
    const events=['Thunderhead','Harvest','Crossfire'].filter(name=>name!==run.lastEvent);
    run.event=run.lastEvent=events[Math.floor(Math.random()*events.length)];
    run.eventTime=8;
    run.thunder=0;
    showToast(run.event==='Thunderhead'?'LIGHTNING  /  Dodge or parry':
      run.event==='Harvest'?'FREE FOR ALL  /  Every kill drops a power-up':'AMBUSH  /  Watch your back');
  }
  if (run.event==='Thunderhead' && rt.enemies.length && (run.thunder-=dt)<=0) {
    run.thunder=2.6;
    mark(p,true,1.35); playSfx('warning');
  }
  for(const b of run.bolts.slice()) {
    const before=b.t;
    b.t-=dt;
    if (before>0 && b.t<=0) {
      playSfx('thunder');
      burst(b,b.holy?'#ff785f':'#9dfbea',24);
      fx.shake=Math.max(fx.shake,0.25);
      if(b.holy && distance(b,p)<b.r) damagePlayer(16,'Judgment',b.x,b.y);
      for(const e of rt.enemies.slice()) if(distance(e,b)<b.r) damageEnemy(e,110,bearing(b,e));
    }
    if(b.t< -0.22) run.bolts.splice(run.bolts.indexOf(b),1);
  }
}

export function tickRites(dt:number):void {
  const p=rt.player;
  run.deadline=Math.max(0,run.deadline-dt);
  if(!run.deadline)run.marked=null;
  for(const key of ['shock','chain','swing','reap','swap','confirm','feedback','blood'] as const) {
    run[key]=Math.max(0,run[key]-dt);
  }
  if (!run.chain) run.combo=0;
  for(let i=0;i<6;i++) run.times[i]=Math.max(0,run.times[i]-dt);
  for(const d of run.drops.slice()) {
    d.life-=dt;
    const dist=distance(d,p);
    if(dist<2.8 || d.life<11.6 && visible(d,p)) {
      const rate=Math.min(1,dt*(dist<3?10:4.5));
      d.x+=(p.x-d.x)*rate; d.y+=(p.y-d.y)*rate;
    }
    if(dist<0.8 || d.life<=0) {
      if(dist<0.8) steal(d);
      run.drops.splice(run.drops.indexOf(d),1);
    }
  }
  if(run.slide>0 && rank('scorch') && (run.gust-=dt)<=0) {
    run.gust=0.09;
    run.trail.push({x:p.x,y:p.y,start:{x:p.x,y:p.y},life:1.55});
  }
  for (const t of run.trail) {
    t.life-=dt;
    if (t.x===t.start.x && t.y===t.start.y) {
      for (const e of rt.enemies.slice()) {
        if (distance(t,e)>=0.74 || (run.scorched.get(e)??0)>rt.runElapsed) continue;
        run.scorched.set(e,rt.runElapsed+0.2);
        damageEnemy(e,14,bearing(t,e));
      }
    }
  }
  run.trail=run.trail.filter(t=>t.life>0);
  updateGuard();
  updateBlades(dt);
  updateEcho(dt);
  eventTick(dt);
  const write=(id:string,v:string)=>{
    const el=byId(id);
    if(el && el.textContent!==v) el.textContent=v;
  };
  const exec=run.reap<=0 && victim();
  const warn=run.bolts.some(b=>b.holy && b.t>0 && distance(b,p)<b.r);
  const key=settings.touchMode?'REAP':'RMB';
  write('strikeCue',warn?'MOVE  /  '+key+' TO REDIRECT':exec?key+'  EXECUTE':run.feedback>0?run.flash:'');
  write('chainLine',run.combo>1?run.combo+' KILLS  ×  '+run.chain.toFixed(1)+'s':'');
  const last=session.selectedMode==='survival' && !rt.spawnQueue.length && rt.enemies.length===1 ?rt.enemies[0]:null;
  const aim=run.marked||last;
  const angle=aim?wrap(bearing(p,aim)-p.angle):0;
  const arrow=Math.abs(angle)<.45?'↑':Math.abs(angle)>2.6?'↓':angle<0?'←':'→';
  write('omen',run.marked?arrow+'  BOUNTY  '+Math.ceil(run.deadline)+'s':last?arrow+'  LAST ONE':run.eventTime>0?({Harvest:'FREE FOR ALL',Crossfire:'AMBUSH',Thunderhead:'LIGHTNING'}[run.event]||'')+'  '+Math.ceil(run.eventTime):'');
  write('gifts',gifts.map((name,i)=>active(i)?(i===5&&!settings.touchMode?'[X] ':'')+name+' '+Math.ceil(run.times[i]):'').filter(Boolean).join('   /   '));
  write('combatLine',run.blood>0?'FURY  '+run.blood.toFixed(1)+'s   ×2 DMG':(settings.touchMode?'':'[C] ')+(run.slideCd>0?run.slideCd.toFixed(1):'SLIDE')+'   '+(settings.touchMode?'':'[RMB] ')+(run.reap>0?run.reap.toFixed(1):active(1)||rank('crown')?'HALO':'REAP'));
  const blood=byId('tBlood');
  if(blood) blood.hidden=!active(5) || run.blood>0;
}
