import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
const server=await createServer({server:{host:'127.0.0.1'}});
await server.listen();
try {
  const page=await browser.newPage({viewport:{width:907,height:510}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('.class-pick',{state:'attached'});
  const trace=await page.evaluate(async()=>{
    const {rt,session,world,settings}=await import('/src/game/state.ts');
    const sim=await import('/src/game/engine/simulation.ts');
    const combat=await import('/src/game/engine/combat.ts');
    const {run,slide,jump}=await import('/src/game/engine/run.ts');
    const rites=await import('/src/game/engine/rites.ts');
    const {takePact,hitSeal}=await import('/src/game/engine/pacts.ts');
    const {renderGame}=await import('/src/game/engine/raycaster.ts');
    const log=[];
    const ok=(value,message)=>{if(!value)throw Error(message);log.push(message)};
    settings.sfxVol=settings.musVol=0;
    const start=(mode='survival')=>{
      session.selectedMode=mode;
      sim.startGame();
      cancelAnimationFrame(rt.frameTicket);
    };
    const tick=(n=1)=>{
      for(let i=0;i<n;i++){
        sim.gameLoop(rt.lastTime+1000/60);
        cancelAnimationFrame(rt.frameTicket);
      }
    };
    start();
    ok(rt.enemies.length>=2,'first engagement');
    slide();tick(5);jump();tick(5);
    ok(rt.player.z>0 && Math.hypot(rt.player.vx,rt.player.vy)>6,'slide jump momentum');
    start();
    const p=rt.player;
    const first=rt.enemies[0];
    combat.damageEnemy(first,9999,0);
    ok(run.drops.length===1 && run.drops[0].gift===1,'first halo drop');
    tick(80);
    ok(run.times[1]>0,'gift pickup');
    rites.reap();tick(3);
    ok(run.blades.length===1,'throw');
    tick(88);
    ok(!run.blades.length,'return');
    const drop={source:first,x:p.x,y:p.y,life:5};
    for(let i=0;i<6;i++) rites.steal({...drop,gift:i});
    jump();tick(22);jump();
    ok(p.vz>2 && !run.airJump,'stolen wings');
    rt.wepMag[0]=0;
    combat.damagePlayer(2);
    ok(rt.wepMag[0]===6,'grace');
    const hp=p.hp;rites.bloodPrice();
    ok(run.blood>0 && p.hp===hp-8,'blood price');
    sim.spawnAngel('cherub',{x:p.x,y:p.y-3});
    run.reap=0; rites.reap();
    ok(run.bolts.some(b=>!b.holy),'divine judgment');
    tick(2);
    ok(run.echo && run.echo.cd>0,'resurrection');
    start();
    const line=rt.player;
    rt.enemies=[];
    line.x=18.5;
    line.angle=-Math.PI/2;
    for(let y=12;y<=15;y++) world.wallMap[y][18]=0;
    sim.spawnAngel('lancer',{x:line.x,y:line.y-1.6});
    sim.spawnAngel('lancer',{x:line.x,y:line.y-2.8});
    const [front,back]=rt.enemies;
    combat.fireWeapon();
    ok(front.hp<front.maxHp && back.hp===back.maxHp,'first shot stops at nearest target');
    rt.ownedWeps[2]=true;
    combat.switchWeapon(2);
    ok(rt.shootCd===0 && run.swap>0,'weapon swap cancels recovery');
    run.blood=4;
    combat.fireWeapon();
    ok(back.hp<back.maxHp && run.lastGun===2,'fury pierces through the front line');
    start();
    const q=rt.player;
    rt.projectiles=[{x:q.x,y:q.y-1,z:0.6,vx:0,vy:4,vz:0,dmg:12,fromPlayer:false}];
    rites.reap();tick();
    ok(rt.projectiles.some(pr=>pr.reflected),'parry');
    sim.spawnAngel('lancer',{x:q.x,y:q.y-1});
    const foe=rt.enemies.at(-1);
    foe.hp=5;
    run.reap=0;
    q.hp=60;
    rites.reap();
    ok(foe.hp<=0 && q.hp>60,'close execution');
    world.wallMap[13][18]=16;hitSeal(18,13,80);
    ok(world.wallMap[13][18]===0,'breakable seal');
    for(const mode of ['survival','protect','escort']){
      start(mode);
      rt.enemies=[];rt.spawnQueue=[];
      if(mode==='escort') rt.payload.x=10.05;
      tick(350);
      ok(run.offers.length===3 && new Set(run.offers).size===3 && rt.gamePaused,mode+' pact');
      const time=rt.runElapsed;
      tick(5);
      ok(time===rt.runElapsed,mode+' frozen');
      takePact(0); tick(3);
      ok(!rt.gamePaused && Object.keys(run.ranks).length===1 && (mode==='escort'?rt.payload.cp===1:rt.wave===2),mode+' resume');
    }
    start();
    ok(!run.offers.length && !run.combo && !run.echo && !run.times.some(Boolean) && !Object.keys(run.ranks).length,'fresh run');
    for (let i=0;i<280;i++) {
      if(i%60===0)rites.reap();
      rt.fireHeld=true;tick();
      if(i%12===0)renderGame();
    }
    start();rt.spawnQueue=[];rt.enemies=[];tick(60);
    return log;
  });
  console.log('Combat tests:',trace.join(', '));
  assert.deepEqual(errors,[]);
  await page.waitForSelector('#bargain:not([hidden])');
  await page.keyboard.press('2');
  await page.waitForSelector('#bargain',{state:'hidden'});
  assert.deepEqual(errors,[]);
} finally {
  await server.close();
  await browser.close();
}
