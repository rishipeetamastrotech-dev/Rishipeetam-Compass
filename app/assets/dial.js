/* Draws the face of the compass on a canvas. The same drawing is laid on the 3D rings, the map, the plan and the pictures. */
import {PADAS,ZONES} from './data.js';
import {RAD,padaStart} from './core.js';
import {say,FONT} from './langs.js';

/* The three Rishipeetam themes; the colours of the instrument follow them. */
export const THEMES={
  sapphire:{ink:'#06112a',ink2:'#0c1d42',dial:'#0a1838',dial2:'#16306a',metal:0x1a3470,glow:'#3f74e8'},
  ruby:{ink:'#220510',ink2:'#360a18',dial:'#2a0713',dial2:'#62152e',metal:0x6a1a33,glow:'#e0476b'},
  emerald:{ink:'#021c16',ink2:'#063126',dial:'#032419',dial2:'#0f5442',metal:0x0f5a46,glow:'#2fbf92'}
};
export const QC={good:'#14784c',mid:'#8f6a14',bad:'#8e2036'};
export const QL={good:'#5fe3a1',mid:'#ffd166',bad:'#ff8b8b'};
export const EL={water:['జలం','Water','#1b639c'],fire:['అగ్ని','Fire','#a8351f'],earth:['పృథ్వి','Earth','#7d551f'],air:['వాయువు','Air','#52677c'],space:['ఆకాశం','Space','#56408f']};
/* outer edge of each ring, 1 = the edge of the dial */
export const RINGS={dir:[1,.87,.55],z16:[1,.87,.5],p32:[1,.87,.6,.36],d45:[1,.87,.62,.3]};
export const DEV12=[['భూధరుడు','Bhudhara',0,45],['ఆప','Apa',33.75,22.5],['ఆపవత్స','Apavatsa',56.25,22.5],['ఆర్యముడు','Aryama',90,45],['సవిత్రుడు','Savita',123.75,22.5],['సావిత్రి','Savitri',146.25,22.5],['వివస్వానుడు','Vivasvan',180,45],['ఇంద్రుడు','Indra',213.75,22.5],['ఇంద్రజయుడు','Indrajaya',236.25,22.5],['మిత్రుడు','Mitra',270,45],['రుద్రుడు','Rudra',303.75,22.5],['రుద్రజయుడు','Rudrajaya',326.25,22.5]];

/* mask: paints how metallic each part is (blue) and how rough (green), so that only the gold catches the light */
export function drawDial(ctx,size,{mode='p32',lang='te',theme='sapphire',off=0,mask=false,clear=0,only=null}={}){
  const T=THEMES[theme], R=size/2, u=size/2048, L=(te,en)=>say(lang,te,en), edges=RINGS[mode];
  const gold=c=>mask?'#0048ff':c, flat=c=>mask?'#009a30':c;
  ctx.save(); ctx.clearRect(0,0,size,size); ctx.translate(R,R); ctx.lineJoin='round'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const ring=(r1,r0,fill)=>{ ctx.beginPath(); ctx.arc(0,0,r1*R,0,7); ctx.arc(0,0,r0*R,7,0,true); ctx.fillStyle=fill; ctx.fill(); };
  const circ=(r,w,c)=>{ ctx.beginPath(); ctx.arc(0,0,r*R,0,7); ctx.lineWidth=w*u; ctx.strokeStyle=gold(c); ctx.stroke(); };
  const sect=(a0,a1,r0,r1,fill,alpha=1)=>{ ctx.beginPath(); ctx.arc(0,0,r1*R,(a0-90)*RAD,(a1-90)*RAD); ctx.arc(0,0,r0*R,(a1-90)*RAD,(a0-90)*RAD,true); ctx.closePath();
    ctx.globalAlpha=alpha; if(mask) ctx.fillStyle=flat(); else if(clear) ctx.fillStyle=fill; else { const g=ctx.createRadialGradient(0,0,r0*R,0,0,r1*R); g.addColorStop(0,shade(fill,-.34)); g.addColorStop(.55,fill); g.addColorStop(1,shade(fill,.16)); ctx.fillStyle=g; }
    ctx.fill(); ctx.globalAlpha=1; ctx.lineWidth=3.2*u; ctx.strokeStyle=gold('#e8c15f'); ctx.stroke(); };
  /* text at angle a, radius r; radial text reads outwards */
  const text=(s,a,r,px,max,color,{w=600,radial=false,dy=0,metal=false}={})=>{ ctx.save(); ctx.rotate(a*RAD); ctx.translate(0,-r*R+dy*u); if(radial) ctx.rotate(-Math.PI/2);
    let f=px, k=''; const wide=()=>{ ctx.font=`${w} ${k}${f*u}px ${FONT}`; return ctx.measureText(s).width; }; let m=wide(); if(m>max*R&&lang==='ta'){ k='condensed '; m=wide(); } if(m>max*R){ f*=max*R/m; wide(); }   // long Tamil names take narrower letters before smaller ones
    if(clear&&!mask){ ctx.lineWidth=7*u; ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.strokeText(s,0,0); }
    ctx.fillStyle=metal?gold(color):flat(color); ctx.fillText(s,0,0); ctx.restore(); };
  const A=clear||1;

  // degrees
  if(clear) ring(1,edges[1],'rgba(6,14,32,.72)');
  else { const g=ctx.createRadialGradient(0,0,edges[1]*R,0,0,R); g.addColorStop(0,T.dial); g.addColorStop(.5,T.dial2); g.addColorStop(1,T.dial); ring(1,0,flat(T.dial)); ring(1,edges[1],mask?flat():g); }
  for(let a=0;a<360;a++){ const long=a%10===0?.045:a%5===0?.034:.022; ctx.beginPath(); const t=(a-90)*RAD,c=Math.cos(t),s=Math.sin(t); ctx.moveTo(c*.992*R,s*.992*R); ctx.lineTo(c*(.992-long)*R,s*(.992-long)*R); ctx.lineWidth=(a%10===0?6:a%5===0?4:2.4)*u; ctx.strokeStyle=gold('#f3d27c'); ctx.stroke(); }
  for(let a=0;a<360;a+=10) text(String(a),a,.911,a%30===0?58:46,.12,a===0?'#ff7a6b':a%30===0?'#fff':'#f3d27c',{w:a%30===0?700:600});

  if(mode==='dir'){
    ['N','NE','E','SE','S','SW','W','NW'].forEach((k,i)=>{ const z=ZONES[i*2], main=i%2===0; sect(z.deg-22.5,z.deg+22.5,edges[2],edges[1],EL[z.el][2],A);
      text(k,z.deg,.79,main?128:92,.2,k==='N'?'#ffb3a6':'#ffeab0',{w:700}); text(L(z.te,z.en),z.deg,.688,64,.46,'#fff',{w:600}); text(L(EL[z.el][0],EL[z.el][1]),z.deg,.605,46,.3,'#ffe9b8',{w:500}); });
    [22.5,112.5,202.5,292.5].forEach(()=>{});
  }
  if(mode==='z16') ZONES.forEach(z=>{ sect(z.deg-11.25,z.deg+11.25,edges[2],edges[1],EL[z.el][2],A);
      text(z.k,z.deg,.8,z.k.length>2?84:104,.24,z.k==='N'?'#ffb3a6':'#ffeab0',{w:700});
      const w=split(z,lang); w.forEach((t,i)=>text(t,z.deg,.715-i*.062,54,.235-i*.02,'#fff',{w:600}));
      text(L(z.lord,z.lorde),z.deg,.548,38,.18,'#ffe9b8',{w:500}); });
  if(mode==='p32'||mode==='d45'){
    PADAS.forEach(p=>{ const a=padaStart(p.n,off); sect(a,a+11.25,edges[2],edges[1],QC[p.q],A);
      text(L(p.te,p.en),a+5.625,(edges[1]+edges[2])/2+.018,60,edges[1]-edges[2]-.065,'#fff',{w:600,radial:true});
      text(String(p.n),a+5.625,edges[2]+.024,30,.07,'#ffeab0',{w:600,metal:true}); }); }
  if(mode==='p32') ZONES.forEach(z=>{ sect(z.deg-11.25,z.deg+11.25,edges[3],edges[2],EL[z.el][2],A);
      text(z.k,z.deg,.55,z.k.length>2?58:78,.18,z.k==='N'?'#ffb3a6':'#ffeab0',{w:700}); split(z,lang).forEach((t,i)=>text(t,z.deg,.483-i*.046,38,.165-i*.015,'#fff',{w:600})); });
  if(mode==='d45'){
    const el=['earth','water','water','space','fire','fire','fire','earth','earth','water','air','air'];
    DEV12.forEach(([t,e,a,w],i)=>{ sect(a-w/2,a+w/2,edges[3],edges[2],EL[el[i]][2],A); text(L(t,e),a,.47,w>30?70:56,w>30?.33:.29,'#fff',{w:600,radial:w<30}); });
    if(!clear){ ctx.save(); for(let i=0;i<16;i++){ ctx.rotate(Math.PI/8); ctx.beginPath(); ctx.moveTo(0,-.1*R); ctx.bezierCurveTo(.055*R,-.16*R,.045*R,-.24*R,0,-.285*R); ctx.bezierCurveTo(-.045*R,-.24*R,-.055*R,-.16*R,0,-.1*R); ctx.fillStyle=flat(i%2?'#8f6d22':'#5a3a12'); ctx.fill(); ctx.lineWidth=3*u; ctx.strokeStyle=gold('#e8c15f'); ctx.stroke(); } ctx.restore(); }
    for(const a of [0,180]){ ctx.save(); ctx.shadowColor='#000'; ctx.shadowBlur=mask?0:26*u; for(let i=0;i<(mask?1:3);i++) text(L('బ్రహ్మ','Brahma'),a,.205,78,.3,'#fff',{w:700}); ctx.restore(); } }
  const well=edges.at(-1);
  if(!clear&&mode!=='d45'){ const g=ctx.createRadialGradient(0,0,0,0,0,well*R); g.addColorStop(0,T.dial2); g.addColorStop(1,T.ink); ring(well,0,mask?flat():g);
    // the 9 x 9 mandala lies at the bottom of the well
    ctx.save(); ctx.beginPath(); ctx.arc(0,0,well*R,0,7); ctx.clip(); const q=well*R*.7; ctx.lineWidth=2*u; ctx.strokeStyle=mask?'#0048ff':'rgba(232,193,95,.34)';
    for(let i=0;i<=9;i++){ const v=-q+2*q*i/9; ctx.beginPath(); ctx.moveTo(v,-q); ctx.lineTo(v,q); ctx.moveTo(-q,v); ctx.lineTo(q,v); ctx.stroke(); } ctx.restore(); }
  edges.forEach((r,i)=>{ if(i) circ(r,7,'#f3d27c'); });
  ctx.restore();
}
function split(z,lang){ const w=say(lang,z.te,z.en).split(/[–-]/); return lang!=='en'?w.map((t,i)=>w.length>1&&!i?t.replace(/ం$/,''):t):w.length>1?[w[0],w[1][0].toUpperCase()+w[1].slice(1)]:w; }
function shade(hex,k){ const n=parseInt(hex.slice(1),16), f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k); return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`; }

/* The Vastu Purusha as a constellation: head in the north-east, feet in the south-west. x east, y north, -1..1 */
const half=[[.46,.46],[.62,.2],[.7,-.3],[.24,.02]], leg=[[-.2,-.34],[.34,-.72],[-.7,-.76]];
export const PURUSHA=(()=>{ const m=l=>l.map(([x,y])=>[y,x]), P=[], L=[], add=l=>{ const s=P.length; P.push(...l); return s; };
  const neck=add([[.46,.46]]), hip=add([[-.22,-.22]]), chest=add([[.24,.24]]); L.push([neck,chest],[chest,hip]);
  for(const f of [x=>x,m]){ const a=add(f(half).slice(1)); L.push([neck,a],[a,a+1],[a+1,a+2]); const b=add(f(leg)); L.push([hip,b],[b,b+1],[b+1,b+2],[a,b]); }
  return {points:P,lines:L,head:[.63,.63,.17]}; })();
export function drawPurusha(ctx,size,r){ const R=size/2*r; ctx.save(); ctx.translate(size/2,size/2); ctx.strokeStyle='rgba(255,224,150,.9)'; ctx.fillStyle='#fff3cf'; ctx.lineWidth=size*.0022;
  const q=([x,y])=>[x*R,-y*R]; ctx.beginPath(); PURUSHA.lines.forEach(([a,b])=>{ ctx.moveTo(...q(PURUSHA.points[a])); ctx.lineTo(...q(PURUSHA.points[b])); }); ctx.stroke();
  const [x,y,h]=PURUSHA.head; ctx.beginPath(); ctx.arc(x*R,-y*R,h*R,0,7); ctx.stroke(); PURUSHA.points.forEach(p=>{ ctx.beginPath(); ctx.arc(...q(p),size*.005,0,7); ctx.fill(); }); ctx.restore(); }

const cache=new Map();
/* a see-through wheel for the map and the plan */
export function wheel(o){ const k=JSON.stringify(o); if(!cache.has(k)){ if(cache.size>5) cache.delete(cache.keys().next().value); const c=document.createElement('canvas'); c.width=c.height=1400; drawDial(c.getContext('2d'),1400,{...o,clear:.58}); cache.set(k,c); } return cache.get(k); }
