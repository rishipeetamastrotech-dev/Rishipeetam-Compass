/* The directions laid over the live camera picture. */
import {ZONES,PADAS} from './data.js';
import {project,mod,work,sun,padaStart,d1} from './core.js';
import {$,A,set,tt,site,ic,off,pn,zn,QN,framed,dirRows,offer} from './ui.js';
import {EL,QC} from './dial.js';
import {FONT} from './langs.js';
import {now,add,measure} from './app.js';
let stream=null, want=false, fov=0, seen='';
export function draw(){ stop(); $('s-ar').innerHTML=`<video id="cam" playsinline muted autoplay></video><canvas id="arc"></canvas><div class="float arhead"><div class="deg" id="aDeg"></div><div class="where" id="aWhere"></div></div>
  <div class="empty" id="aMsg" hidden></div><div class="float arfoot"><button class="round" id="aMes" aria-label="${tt('కొలత','Measure')}">${ic('here')}</button><button class="shutter" id="aShot" aria-label="${tt('ఫోటో','Photo')}"></button><span style="width:48px"></span></div>`; seen=''; $('aShot').onclick=shot; $('aMes').onclick=measure; }
export async function start(){ want=true; fov=A?.cameraFov?.()||0; if(!(fov>40&&fov<100)) fov=66; if(stream) return; note('');
  try{ const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}}); if(!want){ s.getTracks().forEach(t=>t.stop()); return; } stream=s; $('cam').srcObject=s; }
  catch(e){ note(`<p>${tt('కెమెరా తెరుచుకోలేదు. ఫోన్ సెట్టింగులలో కెమెరా అనుమతి ఇవ్వండి.','The camera did not open. Allow the camera in the phone’s settings.')}</p><button class="key gold" id="aTry">${tt('మళ్ళీ ప్రయత్నించు','Try again')}</button>`); if($('aTry')) $('aTry').onclick=start; } }
export function stop(){ want=false; if(stream) stream.getTracks().forEach(t=>t.stop()); stream=null; if($('cam')) $('cam').srcObject=null; }
const note=h=>{ $('aMsg').hidden=!h; if($('aMsg')._h!==h){ $('aMsg')._h=h; $('aMsg').innerHTML=h; } };
export function frame(){ const c=$('arc'), W=c.clientWidth, H=c.clientHeight, k=Math.min(devicePixelRatio||1,2); if(c.width!==Math.round(W*k)||c.height!==Math.round(H*k)){ c.width=Math.round(W*k); c.height=Math.round(H*k); }
  const x=c.getContext('2d'); x.setTransform(k,0,0,k,0,0); x.clearRect(0,0,W,H); if(!now.R){ if(stream) note(`<p>${tt('ఈ ఫోన్‌లో దిక్సూచి సెన్సార్ లేదు.','This phone has no compass sensor.')}</p>`); return; }
  const head=mod(now.cam+add()), w=work(head,off()); $('aDeg').textContent=d1(head)+'°'; const s=w.z.k+w.p.n+set.lang; if(s!==seen){ seen=s; $('aWhere').innerHTML=`${zn(w.z)} <b>${w.z.k}</b><br><span class="${w.p.q}">#${w.p.n} ${pn(w.p)}, ${tt(...QN[w.p.q])}</span>`; }
  if(stream) note(now.lean<42?`<p style="font-size:20px;font-weight:600;text-shadow:0 2px 6px #000">${tt('ఫోన్‌ను నిలువుగా ఎత్తి గోడ వైపు చూపండి','Raise the phone and point it at the wall')}</p>`:'');
  paint(x,W,H,head); }
function paint(x,W,H,head){ const v=$('cam'), vw=v.videoWidth||1920, vh=v.videoHeight||1080, f=Math.max(vw,vh)/2/Math.tan(fov/2*Math.PI/180)*Math.max(W/vw,H/vh), P=(az,al)=>project(now.R,az-add(),al,f,W/2,H/2);
  const band=(a0,a1,h0,h1,col,al)=>{ const n=4,q=[]; for(let i=0;i<=n;i++) q.push(P(a0+(a1-a0)*i/n,h1)); for(let i=n;i>=0;i--) q.push(P(a0+(a1-a0)*i/n,h0)); if(q.some(p=>!p)) return; x.beginPath(); q.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p)); x.closePath(); x.globalAlpha=al; x.fillStyle=col; x.fill(); x.globalAlpha=1; x.strokeStyle='#ffe7a6'; x.lineWidth=1.2; x.stroke(); };
  const word=(t,a,h,px,col,wt=700)=>{ const p=P(a,h), q=P(a+.5,h); if(!p||!q||p[0]<-120||p[0]>W+120||p[1]<-60||p[1]>H+60) return; x.save(); x.translate(...p); x.rotate(Math.atan2(q[1]-p[1],q[0]-p[0])); x.font=`${wt} ${px}px ${FONT}`; x.textAlign='center'; x.textBaseline='middle'; x.lineWidth=4; x.strokeStyle='rgba(0,0,0,.55)'; x.strokeText(t,0,0); x.fillStyle=col; x.fillText(t,0,0); x.restore(); };
  const line=(a,h0,h1,wd,col)=>{ const p=P(a,h0),q=P(a,h1); if(!p||!q) return; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.lineWidth=wd; x.strokeStyle=col; x.stroke(); };
  const shown=a=>Math.abs((a-head+540)%360-180)<52;
  ZONES.forEach(z=>{ if(!shown(z.deg)) return; line(z.deg-11.25,-26,26,1.5,'rgba(255,231,166,.55)'); line(z.deg+11.25,-26,26,1.5,'rgba(255,231,166,.55)'); band(z.deg-11.25,z.deg+11.25,-2.2,4.2,EL[z.el][2],.72); word(z.k,z.deg,2.2,24,'#ffeab0'); word(zn(z),z.deg,-.4,17,'#fff',600); });
  PADAS.forEach(p=>{ const a=padaStart(p.n,off()); if(!shown(a+5.6)) return; band(a,a+11.25,-7.6,-2.2,QC[p.q],.76); word(pn(p),a+5.625,-4.1,18,'#fff',600); word('#'+p.n,a+5.625,-6.3,14,'#ffeab0',600); });
  for(let i=Math.floor(head-50);i<head+50;i++){ const a=mod(i); line(a,4.2,a%10===0?5.8:a%5===0?5.2:4.8,a%10===0?2:1,'#ffe7a6'); if(a%10===0) word(a+'°',a,6.9,15,'#fff',600); }
  const s=site(); if(s.lat!==null){ const u=sun(new Date(),s.lat,s.lng), p=u.alt>-2&&P(u.az,u.alt); if(p){ x.beginPath(); x.arc(...p,20,0,7); x.fillStyle='rgba(255,200,60,.45)'; x.fill(); x.lineWidth=2.5; x.strokeStyle='#ffd34d'; x.stroke(); word(tt('సూర్యుడు','Sun'),u.az,u.alt-3,16,'#ffe9a0',600); } }
  if(s.face!==null) { line(s.face,-14,14,4,'#5fe3a1'); word(tt('భవన ముఖం','Front'),s.face,11,16,'#5fe3a1',600); }
  x.strokeStyle='#ff4a42'; x.lineWidth=2.5; x.beginPath(); x.moveTo(W/2,H/2-34); x.lineTo(W/2,H/2-10); x.moveTo(W/2,H/2+10); x.lineTo(W/2,H/2+34); x.moveTo(W/2-34,H/2); x.lineTo(W/2-10,H/2); x.moveTo(W/2+10,H/2); x.lineTo(W/2+34,H/2); x.stroke(); }
function shot(){ const v=$('cam'), a=$('arc'), c=document.createElement('canvas'); c.width=1080; c.height=Math.round(1080*a.height/a.width); const x=c.getContext('2d'); x.fillStyle='#111'; x.fillRect(0,0,c.width,c.height);
  if(v.videoWidth){ const k=Math.max(c.width/v.videoWidth,c.height/v.videoHeight), w=v.videoWidth*k,h=v.videoHeight*k; x.drawImage(v,(c.width-w)/2,(c.height-h)/2,w,h); } x.drawImage(a,0,0,c.width,c.height); offer(framed(c,dirRows(mod(now.cam+add()))),'Camera'); }
