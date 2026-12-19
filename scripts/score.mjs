import {execFileSync} from 'node:child_process';
// Stereo tracker. Render with node scripts/score.mjs using FFmpeg on PATH.
const hz=44100, pi=Math.PI, tau=2*pi;
const {sin,exp,tanh,min,max,round}=Math;
const tracks=[
  // bpm, lowest MIDI note, movement in semitones, syncopated sixteenths, counter melody
  [92, 26,[0,0,-2,-2,-4,-4,-5,-5],['0..7....0....7..','0.....3...2.....'],[12,15,19,22,19,15,14,10]],
  [146,26,[0,0,3,1,0,0,-2,1],['0..00.7.0.0..31.','0.0..0.1..0.0.3.','0..0..3.0..0.75.','0.0.1..00.3.1...'],[12,19,20,19,15,14,12,10]],
  [164,24,[0,0,0,3,0,-2,5,1],['0.0.0..30.0.7.5.','0..30.0..00.1.3.','0.5.0.7.00..0.3.','0..0.0.7..3.0.1.'],[19,17,15,14,12,7,10,12]],
  [126,28,[0,-2,-4,-4,0,3,1,-2],['..0..0.7..0..3.0','..0...50..7..0.0','..0..3.0..0...7.','..0..0.0..1..0..'],[12,10,7,12,15,19,17,14]],
  [174,23,[0,1,0,6,0,1,3,-1],['00.0..1.0.6.00.3','0..0.0..00.0.7.6','0.0.30.0..1.0.1.','00.0.0.60..0310.'],[12,13,12,18,19,18,15,13]]
];
function render(id,bars=32,rate=hz) {
  const [bpm,base,roots,lines,hook]=tracks[id];
  const step=15/bpm, n=round(bars*16*step*rate);
  const L=new Float32Array(n), R=L.slice(), duck=L.slice().fill(1);
  let seed=412+id;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  const freq=m=>440*2**((m-69)/12);
  const saw=p=>2*(p-Math.floor(p))-1;
  function put(pos,dur,amp,pan,fn){
    const l=amp*(1-max(0,pan)),r=amp*(1+min(0,pan));
    let i=(round(pos*step*rate)+n)%n;
    for(let k=0;k<dur*rate;k++){
      const t=k/rate;
      const v=fn(t,i)*min(1,(dur-t)*150);
      L[i]+=v*l;R[i]+=v*r;
      if(++i===n)i=0;
    }
  }
  function drums(pos,kind,vol,pan=0){
    let prev=0,metal=0,air=0;
    const kick=kind===0, sn=kind===1;
    const decay=[.095,.087,.024,.12,.58,.17][kind];
    put(pos,decay*6,vol,pan,(t,i)=>{
      const white=noise(), hi=white-prev;
      prev=white;
      metal+=.48*(white-metal);
      air+=.145*(metal-air);
      if(kick){
        duck[i]=min(duck[i],1-.72*exp(-t*20));
        const p=tau*(48*t+2.9*(1-exp(-t*49))+.22*(1-exp(-t*480)));
        return tanh(1.7*sin(p)+.4*sin(2*p)+hi*.65*exp(-t*230))*exp(-t*11);
      }
      if(sn) {
        const p=tau*(177*t+.82*(1-exp(-64*t)));
        return (.87*sin(p)+.4*sin(1.88*p))*exp(-t*23)+
          ((metal-air)*1.38+hi*.13)*exp(-t*13)*(1+.5*sin(t*410)*exp(-18*t));
      }
      if(kind===5)return sin(tau*(85*t+1.6*(1-exp(-40*t))))*exp(-t*12)+white*.25*exp(-t*60);
      return (.32*hi+.23*(white-air)+.04*sin(39122*t)*sin(12267*t))*exp(-t/decay);
    });
  }
  for(let b=0;b<bars;b++){
    const a=16*b, half=id===0||id===1||id===4, bridge=b>=16&&b<20;
    const fill=b%8===7;
    const kicks=id===0?[0,10]:id===3?[0,4,8,12]:
      id===2?[[0,6,10],[0,3,7,10,14]][b%2]:
      (b%2?[0,2,5,10,12,15]:[0,3,6,10,13]);
    for(const j of bridge?[0,10]:kicks) if(!fill||j<12)drums(a+j,0, id===2?.76:.85);
    for(const j of half||bridge?[8]:[4,12]){
      drums(a+j+.045,1,id===0?.37:id===3?.43:.53);
      drums(a+j+.16,1,.18,-.6);
      drums(a+j+.21,1,.16,.68);
    }
    if(!bridge){
      if(id===2) {drums(a+2.94,1,.12,.43);drums(a+9,1,.17,-.55);drums(a+11,1,.092,.7)}
      if(b%2)drums(a+6.08,1,.13);
      if(b%4===2)drums(a+15,1,.22);
      for(let j=0;j<16;j+=id===2?1:2){
        if(fill&&j>11)break;
        const open=(j===14&&b%2===0)||id===3&&j%4===2;
        drums(a+j+(j%4?.05:0),open?3:2,(j%4===2?.18:.1)*(1+noise()*.18),-.31);
        if(b>=8 && j%4===0)drums(a+j+.07,3,.091,.66);
      }
    }
    if(b%4===0)drums(a,4,.21,.56);
    if(fill) [12,13,14,15,15.5].forEach((j,k)=>drums(a+j,k===2||k===3?5:1,.3+k*.065,(k-2)*.3));
  }
  for(let b=0;b<bars;b++){
    const a=16*b, root=base+roots[b%8], bridge=b>=16&&b<20;
    const riff=lines[(b+(b>=24?1:0))%lines.length];
    const line=bridge?'0.......7...3...':b>=20&&b<24?'0..0..3.7...1.0.':b%16>=8&&b%2===0?riff.replaceAll('3','5').replaceAll('1','8'):riff;
    const big=b%16>=8, menu=id===0;
    for(let j=0;j<16;j++){
      if(line[j]==='.'||(b%8===7&&j>=12))continue;
      let end=j+1;
      while(end<16&&line[end]==='.')end++;
      const length=(end-j)*step*(menu||bridge?.985:.83);
      const note=root+Number(line[j]), f=freq(note);
      const at=a+j+(j%2?.041:0);
      put(at,length+.008,.54,0,(t,i)=>{
        const p=t*f+.052*(1-exp(-t*160));
        const bass=sin(tau*p)+.31*sin(2*tau*p+.4)+.14*sin(3*tau*p);
        return (tanh(1.55*bass)*.72+.2*sin(tau*p))*min(1,t*280)*duck[i]*(.8+.2*exp(-t*16));
      });
      // A pair of independently picked, detuned fifths through a saturating cabinet.
      for(const side of [-1,1]){
        let low=0,body=0,edge=0,hp=0;
        const chug=length<step*2.2 && !menu && id!==2;
        const r=f*(id===4?1.5:2)*(1+side*.004+noise()*.0015);
        put(at+side*.029,length+.013,(menu?.116:id===3?.22:id===2?.18:.41)*(bridge?.58:1),side*.72,(t,i)=>{
          const p=t*r+.066*(1-exp(-98*t));
          const pick=.38*noise()*exp(-t*105);
          const input=saw(p)+.7*saw(1.498*p+.12)+.28*saw(2.003*p)+pick;
          const drive=(id===3?1.7:3.1)*(chug?.4+.6*exp(-t*14):.92);
          const v=tanh(drive*input);
          const cut=(chug?1200:2300)+2100*exp(-t*26);
          low+=(1-exp(-tau*cut/rate))*(v-low);
          edge+=.31*(low-edge);
          hp+=.019*(edge-hp);
          body+=.076*(edge-body);
          return (edge-hp+.26*(body-hp))*min(1,t*480)*duck[i]*(chug?exp(-t*6.7):.75+.25*exp(-t*7));
        });
      }
    }
    if(menu||big||bridge||id===3||id===1){
      for(const [k,off] of [12,19,27].entries()){
        const f=freq(root+off);
        put(a,step*20,.094,k*.66-.66,(t,i)=>{
          const p=t*f;
          return (sin(tau*p)+.55*sin(tau*p*1.007+.5)+.22*sin(tau*p*2.004))*
            min(1,t*3,(step*20-t)*1.65)*duck[i];
        });
      }
    }
    if(menu||big||bridge||b%4===3||id===2||id===4){
      const shape=hook.slice((b%2)*4,(b%2)*4+4);
      for(const [j,offset] of (bridge?[0,7]:[0,6,10,13]).entries()){
        if(b%8===7&&offset>10) continue;
        const f=freq(base+12+shape[j]+(b>=24&&b%4===3?12:0));
        for(const [delay,gain,pan] of [[0,1,0],[3,.34,-.6],[6,.17,.7]]){
          let lp=0;
          put(a+offset+delay,step*(j===0?8:5),(menu?.23:id===2?.25:.198)*gain,pan,(t,i)=>{
            const p=t*f+.022*sin(30*t);
            const pluck=(id===4?.53*saw(p*.5)+.28*saw(p*1.004):0)+sin(tau*p+1.5*exp(-t*10)*sin(2*tau*p))+.42*sin(tau*p*1.006)+.23*saw(p*.998);
            lp+=.36*(pluck-lp);
            return lp*min(1,t*100)*exp(-t*(menu?2.45:4.3))*duck[i];
          });
        }
      }
    }
  }
  const pcm=new Int16Array(n*2);
  let dcL=0,dcR=0;
  for(let i=0;i<n;i++){
    dcL+=.003*(L[i]-dcL);dcR+=.003*(R[i]-dcR);
    pcm[i*2]=round(30000*tanh((L[i]-dcL)*1.21));
    pcm[i*2+1]=round(30000*tanh((R[i]-dcR)*1.21));
  }
  return pcm;
}

const files=['title-theme','blood-ritual','hellfire-ride','fallen-choir','doom-march'];
for (const [i,file] of files.entries()) {
  const pcm=render(i);
  console.log(file,pcm.length/2,'frames');
  execFileSync(process.env.FFMPEG || 'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','s16le','-ar','44100','-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a','160k','public/audio/'+file+'.mp3'],{input:Buffer.from(pcm.buffer)});
}
