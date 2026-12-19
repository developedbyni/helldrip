import { world } from '../state';

export const arenas=[
  {name:'Court',w:53,h:53,tip:'Shoot the cracked walls to blow them up'},
  {name:'Freight',w:61,h:45,tip:'Sprint on the rails for a speed boost'},
  {name:'Sluice',w:49,h:57,tip:'Shoot the water to shock enemies in it'},
];
export const arena={id:0,rounds:3,next:0};
export const currentArena=()=>arenas[arena.id];
export function rotateArena(newRun=false):void {
  if(newRun) {
    try {
      const n=Number(sessionStorage.getItem('hd.startMap'));
      if(Number.isInteger(n) && arenas[n]) arena.next=n;
    } catch { /* The in-memory rotation still works. */ }
    arena.id=arena.next;
    arena.next=(arena.id+1)%arenas.length;
    try { sessionStorage.setItem('hd.startMap',String(arena.next)); } catch {}
  } else arena.id=(arena.id+1)%arenas.length;
}

// All coordinates below are offsets from centre. The middle lane stays clear for the opening rush.
export function layArena():[number,number][] {
  const {w,h}=currentArena();
  const mx=w>>1, my=h>>1;
  const props:[number,number][]=[];
  const block=(x:number,y:number,dx:number,dy:number,id:number)=>{
    for(let j=0;j<dy;j++)for(let i=0;i<dx;i++)world.wallMap[my+y+j][mx+x+i]=id;
  };
  const roof=(x:number,y:number,dx:number,dy:number)=>{
    for(let j=0;j<dy;j++)for(let i=0;i<dx;i++)world.ceilMap[my+y+j][mx+x+i]=1;
  };
  const torch=(x:number,y:number)=>props.push([mx+x+.5,my+y+.5]);
  const station=(x:number,y:number,id:number)=>{
    block(x,y,1,1,0);
    const pos={x:mx+x+.5,y:my+y+.5};
    world.stations.push(id?{...pos,type:'wep',wepId:id}:{...pos,type:'shrine'});
  };
  const wall=[2,18,20][arena.id];
  for(let y=-my;y<=my;y++)for(let x=-mx;x<=mx;x++){
    const X=Math.abs(x),Y=Math.abs(y);
    let floor=1;
    if(arena.id===0) floor=X<=2||Y<=2||Math.max(X,Y)===11?3:1;
    if(arena.id===1) floor=Y===4||Y===14?4:Math.abs(Y-4)===1||Math.abs(Y-14)===1?6:2;
    if(arena.id===2) floor=(X===5||X===6||Y===9||Y===10)&&X>1&&Y>1?5:X<=1||Y<=1?6:2;
    world.floorMap[my+y][mx+x]=floor;
    if(X===mx||Y===my)block(x,y,1,1,(X+Y)%6===2?8:wall);
    if(X>=mx-3||Y>=my-3)world.ceilMap[my+y][mx+x]=1;
  }
  for(const a of [-1,1])for(const b of [-1,1]){
    const rect=(x:number,y:number,dx:number,dy:number,t:number)=>block(a*x-(a<0?dx-1:0),b*y-(b<0?dy-1:0),dx,dy,t);
    if(arena.id===0){
      // Four cloisters with wide doors, narrow side cuts and an exposed ring.
      roof(a>0?12:-22,b>0?12:-22,11,11);
      for(const s of [12,22])for(const t of [12,19]){
        rect(s,t,1,4,1);rect(t,s,4,1,1);
      }
      rect(17,17,1,1,17);rect(12,15,1,1,17);rect(15,12,1,1,17);
      rect(4,4,1,3,2);rect(5,4,2,1,2);rect(4,4,1,1,17);
      rect(7,4,1,1,16);rect(3,10,5,1,1);rect(10,3,1,5,1);
      rect(8,10,1,1,17);rect(10,8,1,1,17);
      for(const i of [4,9,14,19]){
        rect(i,24,1,1,17);rect(24,i,1,1,17);
      }
      rect(16,3,1,4,3);rect(3,16,4,1,3);
      rect(20,1,1,1,16);rect(1,20,1,1,16);
      torch(3*a,4*b);torch(14*a,14*b);torch(8*a,9*b);torch(17*a,21*b);
    }else if(arena.id===1){
      // Stagger the boxcars on alternating sidings. The platforms are covered.
      const offset=a===b?0:4;
      for(const x of [3+offset,17+offset]){
        rect(x,7,9,2,18);rect(x+2,7,1,1,19);rect(x+7,7,1,1,19);
        rect(x,8,1,1,19);
      }
      rect(4,1,4,1,18);rect(4,1,1,1,19);
      rect(9,1,1,1,16);rect(14,0,2,2,19);rect(21,1,5,1,18);
      rect(5+offset,11,5,1,19);rect(17-offset,11,1,1,16);
      roof(a===1?4:-26,b===1?16:-20,23,5);
      for(const i of [4,11,18,25])rect(i,16,1,1,19);
      rect(9,19,7,1,18);rect(19,18,3,1,16);
      torch(a*4,b*2);torch(a*17,b*9);torch(a*18,b*17);
    }else{
      // Two spillways, dry crossing bridges, and pump buildings on the outside.
      rect(3,3,1,4,20);rect(3,3,1,1,21);
      rect(9,3,4,1,20);rect(9,4,1,3,21);
      rect(13,3,1,1,16);rect(9,7,1,1,16);
      rect(16,1,1,5,20);rect(16,6,1,1,21);
      rect(19,7,2,1,21);rect(12,13,6,1,20);
      rect(8,13,1,5,20);rect(9,17,3,1,21);
      rect(3,15,1,5,21);rect(3,20,1,1,16);
      rect(8,21,6,1,20);rect(16,17,1,6,20);
      rect(19,19,1,1,21);rect(19,23,1,1,21);
      roof(a>0?8:-21,b>0?13:-24,14,12);
      torch(4*a,4*b);torch(12*a,16*b);torch(17*a,5*b);torch(a*2,22*b);
    }
  }
  if(arena.id===0){
    for(const a of [-1,1]){
      block(-2,14*a,5,1,17);block(0,14*a,1,1,16);
      block(14*a,-2,1,5,17);block(14*a,0,1,1,16);
    }
  }else if(arena.id===1) {
    for(const a of [-1,1])block(-2,a*12,5,1,19);
  }else {
    for(const a of [-1,1]){
      block(-2,a*12,5,1,20);block(0,a*12,1,1,21);
      block(a*12,-1,1,3,21);
    }
  }
  station(-3,-2,1);station(3,-2,2);station(-8,8,3);station(8,8,4);
  station(0,5,0);
  station(-18,-8,3);station(18,-8,4);station(-14,15,0);station(14,15,0);
  return props;
}
