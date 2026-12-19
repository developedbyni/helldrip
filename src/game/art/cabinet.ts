import type { SlotState } from '../engine/run';

type Pen=CanvasRenderingContext2D;
const ink='#160f17', red='#bb2831', light='#ffdda0', gold='#ffa338';
const pixels=[
 ['rrrrrrrrrrr','rwwwwwwwrrr','rrr....rrr.','......rrr..','.....rrr...','....rrr....','...rrr.....','..rrrr.....','..rrr......','..rrr......'],
 ['.rrr...rrr.','rrwrr.rrrrr','rwwrrrrrrrr','rwrrrrrrrrr','rrrrrrrrrrr','.rrrrrrrrr.','..rrrrrrr..','...rrrrr...','....rrr....','.....r.....'],
 ['.....yyyyy.','....yyyyy..','...yywy...','..yywy.....','.yywyyyyyy.','..yyyyyyy..','.....yyy...','....yyy....','...yy......','..y........'],
 ['.........bb','......bbbbb','...bbbbbbb.','.bbwbbbw...','bbwbbbbbbb.','bwbbbbbb...','bbbbbbb....','bbbb..bbb..','bbb........','bb.........'],
 ['....bbb....','..bbbwbbb..','bbbbbwbbbbb','bwwwbwbbbwb','bwwwbwbbbwb','bbwwbwbbbbb','.bbwbwbbbb.','..bbbwbbb..','...bbbbb...','.....b.....'],
 ['......r....','.....rr....','....rrrr..r','..r.rrrr.rr','..rrrrrrrrr','.rrryyrrrrr','rrryyyyrrrr','rryywyyrrr.','.ryyyyyrr..','..rryrr....'],
 ['...yyyyy...','.yywwwwwyy.','yy.......yy','yy.......yy','.yyyyyyyyy.','....yyy....','bb..yyy..bb','bbb.yyy.bbb','.bbbbybbbb.','....bbb....'],
 ['...y...y...','..yyy.yyy..','..yyy.yyy..','..www.www..','..rrr.rrr..','..rrr.rrr..','..rrr.rrr..','..rrr.rrr..','..yyy.yyy..','..yyy.yyy..']
];
const letters:Record<string,string[]>={P:['11110','11001','11001','11110','11000','11000','11000'],A:['01110','11011','11011','11111','11011','11011','11011'],Y:['11011','11011','01010','01110','00100','00100','00100'],D:['11110','11011','11011','11011','11011','11011','11110']};
const palette:Record<string,string>={r:'#df2631',w:'#fffde5',y:'#ffb500',b:'#0985a1'};
const cache:HTMLCanvasElement[]=[];
function icon(i:number){
  if(cache[i])return cache[i];
  const canvas=document.createElement('canvas');canvas.width=54;canvas.height=52;
  const g=canvas.getContext('2d')!;
  for(const phase of [0,1,2])pixels[i].forEach((row,y)=>[...row].forEach((v,x)=>{
    if(v==='.')return;
    const a=5+x*4,b=4+y*4;
    if(phase===0){g.fillStyle='#956341';g.fillRect(a-2,b,9,10);}
    if(phase===1){g.fillStyle=ink;g.fillRect(a-2,b-2,8,8);}
    if(phase===2){g.fillStyle=palette[v];g.fillRect(a,b,4,4);
      if(pixels[i][y-1]?.[x]!==v){g.fillStyle='#fff9b466';g.fillRect(a,b,4,1);}
      if(pixels[i][y+1]?.[x]!==v){g.fillStyle='#460f285e';g.fillRect(a,b+2,4,2);}
    }
  }));
  return cache[i]=canvas;
}

export function drawCabinet(g:Pen,s:SlotState,time:number,wave:number,next:string,stops:number[]):void {
  const box=(x:number,y:number,w:number,h:number,c:string)=>{
    g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h);
  };
  const bevel=(x:number,y:number,w:number,h:number,face:string,hi:string,lo:string)=>{
    box(x,y,w,h,ink);box(x+2,y+2,w-4,h-4,lo);box(x+2,y+2,w-6,h-7,hi);box(x+5,y+5,w-10,h-11,face);
  };
  const type=(str:string,y:number,size:number,color:string,max=282)=>{
    g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px monospace';g.fillText(str,200,y,max);
  };
  const bulb=(x:number,y:number,on:boolean)=>{
    box(x-1,y-1,6,6,'#511b1c');box(x,y,4,4,on?'#fff5b4':'#c25328');
    if(on){box(x-2,y-2,8,8,'#ffb13b3b');box(x+1,y+1,2,2,'#fff');}
  };
  g.clearRect(0,0,400,266);g.imageSmoothingEnabled=false;
  const t=s.time;
  const pull=Math.max(0,1-Math.abs(t-.22)/.22);
  bevel(343,100,23,51,'#76312b',gold,'#431726');
  bevel(356,111,25,25,'#716477','#dacaca','#36293c');
  const top=56+pull*110;
  box(368,Math.min(top,122),10,Math.abs(top-122)+4,ink);
  box(370,Math.min(top,122),6,Math.abs(top-122)+2,'#938395');
  box(371,Math.min(top,122),2,Math.abs(top-122)+2,'#fff5dd');
  for(let j=-13;j<=13;j++){
    const r=Math.floor(Math.sqrt(180-j*j));
    box(373-r,top+j,r*2,1,Math.abs(j)>11?ink:j>6?'#791e31':j>0?red:'#fb4936');
  }
  box(366,top-8,6,4,'#fff1ba');
  bevel(48,34,304,220,'#5d1624','#e87238','#2e1521');
  bevel(42,43,316,160,'#98212d','#ff9e38','#491827');
  bevel(55,51,290,143,'#281522','#4c101c','#ffab42');
  bevel(72,10,256,58,'#870f28','#ffbc4c','#661829');
  box(81,18,238,41,ink);
  for(let i=0;i<24;i++) {
    bulb(83+i*10,13,(i+Math.floor(time*7))%3!==0);
    bulb(83+i*10,58,(i-Math.floor(time*7))%3!==0);
  }
  for(const side of [-1,1]){
    for(let i=0;i<14;i++)bulb(side===1?348:48,55+i*10,(i+Math.floor(time*8))%4!==0);
    for(let i=0;i<4;i++){
      const len=24-i*5;
      box(side===1?281+i*2:119-len-i*2,28+i*6,len,4,i===0?light:gold);
    }
  }
  for(const [i,ch] of [...'PAYDAY'].entries()){
    letters[ch].forEach((row,y)=>[...row].forEach((bit,x)=>{
      if(bit!=='1')return;
      const X=129+i*24+4*x+Math.floor((6-y)/3),Y=25+y*4;
      box(X+1,Y+3,4,4,red);box(X,Y,4,4,y<4?'#fff5ca':'#ffb432');
    }));
  }
  for(let i=0;i<3;i++){
    const x=75+i*85;
    const active=s.phase==='paid'&&(i===1||s.match===3);
    bevel(x-4,68,88,84,'#130f14',active?'#fff688':'#a16a38',active?gold:'#ffd478');
    g.save();g.beginPath();g.rect(x+2,74,76,71);g.clip();
    for(let j=0;j<71;j++){
      const k=Math.abs(j-35);
      box(x+2,74+j,76,1,k>32?'#68473c':k>27?'#b18c66':k>23?'#dfbe89':k>18?'#f4dcab':'#fff1ce');
    }
    const rem=Math.max(0,1-t/stops[i]);
    const dist=s.phase==='ready'?0:(8+i*3)*rem*rem;
    const bounce=t>stops[i]?Math.sin((t-stops[i])*47)*Math.exp(-(t-stops[i])*16)*9:0;
    for(let k=-1;k<=1;k++){
      const y=84+(k-(dist%1))*62+bounce;
      const sym=(s.face[i]+k+Math.floor(dist)+8)%8;
      g.drawImage(icon(sym),x+13,Math.round(y));
    }
    g.restore();
  }
  for(let k=0;k<8;k++){
    box(60+k,101+k,2,17-k*2,'#ffd342');box(338-k,101+k,2,17-k*2,'#ffd342');
  }
  bevel(68,154,264,39,'#100e15','#4d2b2c','#c46938');
  type(s.phase==='spin'?'•   •   •':s.title,171,13,s.match?'#ffe962':'#ffb552',246);
  type(s.phase==='spin'?'':s.detail,184,10,'#ffe9c2',242);
  bevel(56,198,288,49,'#30242d','#d89146','#1e111e');
  type('WAVE '+wave+' CLEAR     /     NEXT  '+next,213,10,'#ffdfa1',260);
  for(let i=0;i<6;i++)for(const a of [-1,1])box(200+a*(90+i*7)-2,220,4,17,'#140e16');
  for(const x of [57,324])box(x,254,21,5,ink);
}
