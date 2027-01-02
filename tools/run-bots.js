global.TG={};const fs=require('fs'),vm=require('vm'),R=(process.env.GAME||require('path').join(__dirname,'..'))+'/';for(const f of ['js/rng.js','js/run-sim.js'])vm.runInThisContext(fs.readFileSync(R+f,'utf8'));
const S=TG.RunSim,N=+process.argv[2]||120;
const nx=(s)=>s.X.find(c=>s.me.x+2.3<c.x+c.hw+0.5);
const vis=(s,c)=>{const B=s.blocks(c);return B};
// 내달리기 · 정지선에서 늦추고 그냥 지나기 · 눈으로 보고 지나기(사람처럼 0.22초 늦게) · 차로마다 오래 서기
const look=(s,m,W)=>{const c=nx(s);if(!c)return true;const nose=s.me.x+2.32,g=s.L.grip*.82,stop=s.me.v*s.me.v/(2*g)+s.me.v*.24;if(nose+stop<c.sl+2)return true;
  const B=vis(s,c);m.w=m.w||{};let lim=1e9,creep=1e9;for(const ln of c.lanes){const e=ln.x-1.65,k=c.i+':'+ln.x;if(nose>e+.75)continue;if(nose>e-2.2)m.w[k]=(m.w[k]||0)+1/60;
   const d=Math.max(0,e-nose)+3.2+2.3,tt=d/Math.max(3.2,s.me.v+1)+.2;let bad=false;for(const q of ln.cars){if(q.u>3||!s.visible(B,q)||q.v<1.5)continue;const ttc=(-q.u-q.len/2-1)/q.v;if(ttc<tt&&!(q.ind===2))bad=true}
   if(bad){lim=e-.3;break}
   let far=0;for(let u=4;u<=24;u+=2){if(s.sees(B,s.me.x+.35,S.LZ-.38,ln.x,S.LZ-ln.dir*u))far=u;else break}
   if(far<Math.min(22,12*tt)&&(m.w[k]||0)<W){lim=e-.1;break}}
  if(lim>1e8)return s.me.v<7.5;const room=lim-nose;return room>.1&&stop<room&&s.me.v<1+room*1.5};
const P={
 hold:()=>true,
 slowgo:s=>{const c=nx(s);if(!c)return true;const d=c.sl-s.me.x-2.3;return d<0?s.me.v<6.5:s.me.v*s.me.v/(2*s.L.grip*.8)<d+2||s.me.v<5},
 look:(s,m)=>look(s,m,1.15), quick:(s,m)=>look(s,m,.5),
 timid:(s,m)=>{const c=nx(s);if(!c)return true;const nose=s.me.x+2.32;m.w=m.w||{};const pts=[c.sl].concat(c.lanes.map(l=>l.x-1.9));for(const p of pts){const k=c.i+':'+p;if(m.w[k]>1.9)continue;if(nose>p+.4)continue;const d=p-nose;if(d>.9||s.me.v>.1){return s.me.v*s.me.v/(2*s.L.grip*.7)+s.me.v*.1<d-.4&&s.me.v<12}m.w[k]=(m.w[k]||0)+1/60;return false}return true}};
module.exports={S,P}
