import { rt } from '../state';
import { run, bearing, distance, wrap } from '../engine/run';
import type { Point } from '../engine/run';
import { drawEnemySprite } from './sprites';

type Ink = CanvasRenderingContext2D;

function ring(g:Ink,x:number,y:number,r:number,color:string,angle:number):void {
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  g.lineWidth=Math.max(1,r*0.15);
  g.strokeStyle=color;
  g.beginPath();
  g.ellipse(0,0,r,r*0.38,0,0,Math.PI*2);
  g.stroke();
  g.strokeStyle='#fff9ce';
  g.beginPath(); g.ellipse(0,0,r,r*0.38,0,Math.PI,Math.PI*1.6); g.stroke();
  g.restore();
}

export function paintWorld(g:Ink,w:number,h:number,eye:number,horizon:number,fov:number,depth:Float32Array):void {
  const p=rt.player;
  const time=rt.runElapsed;
  const project=(point:Point,z:number)=>{
    const a=wrap(bearing(p,point)-p.angle);
    if(Math.abs(a)>fov*0.6) return;
    const d=distance(p,point)*Math.cos(a);
    const x=Math.round(w*(0.5+Math.tan(a)/(2*Math.tan(fov/2))));
    if(d<0.24 || x<0 || x>=w || depth[x]+0.08<d) return;
    return { x, y:Math.round(horizon+(eye-z)*h/d), s:h/d };
  };
  g.save();
  const line=(a:Point,b:Point,color:string,width=1)=>{
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
  };
  for (const strike of run.bolts) {
    const color=strike.holy?'#ff592e':'#8cfff3';
    if(strike.t>0) {
      for(let i=0;i<56;i++){
        const a=i*Math.PI/28;
        const q=project({x:strike.x+strike.r*Math.cos(a),y:strike.y+strike.r*Math.sin(a)},0.025);
        if(!q) continue;
        const size=Math.max(2,Math.min(11,q.s*0.09));
        g.fillStyle=i%4?color:'#fff4bb';
        g.fillRect(q.x-size/2,q.y-size/2,size,size*(i%4?1:2.5));
      }
    }
    const q=project(strike,0);
    if(!q) continue;
    if(strike.t>0) {
      g.fillStyle=color+'44';
      g.fillRect(q.x-1,0,3,q.y);
      ring(g,q.x,q.y-q.s*0.55,Math.min(26,q.s*strike.t*0.3+2),color,0);
    } else {
      let last:Point=q;
      for(let i=1;i<=16;i++) {
        const next={x:q.x+Math.sin(i*12.23+time*38)*h*0.032,y:q.y-h*i/12};
        line(last,next,color+'55',11);line(last,next,color,4);line(last,next,'#fffce7',1.5);
        last=next;
      }
    }
  }
  for(const t of run.trail) {
    const a=project(t.start,0.5), b=project(t,0.5);
    if(t.x===t.start.x && t.y===t.start.y) {
      const q=project(t,0);
      if(!q) continue;
      for(let n=-2;n<=2;n++){
        const ht=q.s*(0.14+Math.sin(30*time+n*3+t.x)*0.07)*Math.min(1,t.life*2);
        g.fillStyle=n%2?'#ffbc4c':'#f04520';
        g.fillRect(q.x+n*q.s*0.06,q.y-ht,q.s*0.05,ht);
      }
    } else if(a && b) { line(a,b,'#67ffbf66',5);line(a,b,'#b4ffe8',1); }
  }
  for(const e of rt.enemies) {
    const q=project(e,e.z+e.sz*1.05);
    if(q && run.marked===e){
      const x=q.x-6, y=Math.max(10,q.y-19);
      g.fillStyle='#24101a';g.fillRect(x-2,y-2,16,16);
      g.fillStyle='#ffcb48';g.fillRect(x,y,12,9);g.fillRect(x+2,y+8,8,4);
      g.fillStyle='#160b14';g.fillRect(x+2,y+3,3,4);g.fillRect(x+7,y+3,3,4);
      g.fillRect(x+5,y+9,2,4);
    }
    if(q && e.hp<=e.maxHp*(e.type==='boss'?0.12:0.42)) {
      const y=q.y+Math.sin(time*8)*2;
      line({x:q.x-5,y:y-5},{x:q.x,y},'#ffc770',2);
      line({x:q.x+5,y:y-5},{x:q.x,y},'#ffc770',2);
    }
    if(e.chargeTime!==undefined && e.chargeTime>0 && e.chargeAngle!==undefined) {
      for(let i=0;i<18;i++) {
        const a=e.chargeAngle;
        const hit=project({x:e.x+Math.cos(a)*i/3,y:e.y+Math.sin(a)*i/3},0.04);
        if(hit) {g.fillStyle=(i+Math.floor(time*24))%3?'#fb502d':'#fff7aa';g.fillRect(hit.x-2,hit.y,5,3);}
      }
    }
  }
  for(const d of run.drops) {
    const q=project(d,0.55+0.1*Math.sin(time*5));
    if(!q) continue;
    const r=Math.min(24,Math.max(4,q.s*0.17));
    g.fillStyle='#abffe329';g.fillRect(q.x-r/2,q.y-r*2,r,r*4);
    ring(g,q.x,q.y,r,'#82fff2',0.32*Math.sin(time*6));
    g.fillStyle='#fff7c0'; g.fillRect(q.x-1,q.y-r,2,r*2);
  }
  for(const b of run.blades) {
    const q=project(b,0.56);
    if(!q) continue;
    const r=Math.min(w/4,q.s*0.4);
    ring(g,q.x,q.y,r,'#ffb132',time*12);
    ring(g,q.x,q.y,r*0.8,'#fff8b6',time*12+0.4);
  }
  if(run.echo) {
    const q=project(run.echo,0.23);
    if(q) {
      g.globalAlpha=0.64;
      g.globalCompositeOperation='lighter';
      drawEnemySprite(g,run.echo.enemy,run.echo.cd>0.72?1:0,q.x,q.y,q.s*0.42,q.s*0.55);
      g.globalAlpha=1;
      ring(g,q.x,q.y-q.s*0.62,q.s*0.13,'#6fffff',0);
    }
  }
  g.restore();
}

export function paintImpact(g:Ink,w:number,h:number):void {
  g.save();
  if(run.swing>0) {
    const age=1-run.swing/0.3;
    g.translate(w*0.5,h*0.7);
    g.rotate(-0.45+age*0.9);
    g.globalAlpha=1-age;
    for(let i=0;i<4;i++) {
      g.strokeStyle=['#a22922','#f8854e','#ffcd72','#fffbe2'][i];
      g.lineWidth=(5-i)*h/260;
      g.beginPath();
      g.ellipse(0,0,w*0.47,h*(0.12+age*0.25)+i*2,0,Math.PI*(0.95+age),Math.PI*(1.55+age));
      g.stroke();
    }
  }
  g.restore();
  if(run.confirm>0) {
    g.save();
    g.translate(w/2,h/2); g.rotate(Math.PI/4);
    const d=8+(0.19-run.confirm)*50;
    g.globalAlpha=run.confirm/0.19;
    g.fillStyle='#ffe894';
    for(let i=0;i<4;i++) { g.rotate(Math.PI/2);g.fillRect(-1,d,2,7); }
    g.restore();
  }
  if(run.slide>0 || run.blood>0) {
    g.save();
    g.translate(w/2,h/2);
    g.strokeStyle=run.blood>0?'#ff553788':'#fff2bb66';
    for(let i=0;i<27;i++) {
      const a=i*2.4,r=0.4+((i*0.34+rt.runElapsed*1.5)%0.18);
      g.beginPath();g.moveTo(Math.cos(a)*w*r,Math.sin(a)*h*r);
      g.lineTo(Math.cos(a)*w*0.73,Math.sin(a)*h*0.73);g.stroke();
    }
    g.restore();
  }
}
