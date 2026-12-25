/* The compass screen, the measuring, the readings and the settings. */
import {ZONES,PADAS} from './data.js';
import {BRAND} from './config.js';
import {LANGS,FACE,missing} from './langs.js';
import {work,mod,signed,d1,dms,r2,mean,sun,attitude,trust,padaStart} from './core.js';
import {LOCKUP,sign,$,A,set,store,keep,tt,esc,calm,site,siteName,newSite,QN,badge,pn,zn,off,KINDS,judge,toast,sheet,shut,tick,ic,framed,dirRows,offer,share,locate,stamp} from './ui.js';
import {drawDial,THEMES} from './dial.js';
import * as ar from './ar.js';
import * as survey from './survey.js';

/* ---------- the direction the phone sees ---------- */
export const now={live:false,R:null,acc:3,field:0,dip:null,mag:0,head:0,lean:0,pitch:0,roll:0,upright:false,cam:0,camAlt:0,jitter:0,exp:null,decl:0,held:false,hand:false,t:{s:0,q:'mid',why:[]}};
let web=null, raw='', smooth=null, trail=[], lastPada=0, tickAt=0;
if(!A) for(const ev of ['deviceorientationabsolute','deviceorientation']) addEventListener(ev,e=>{ if(e.alpha===null||(!e.absolute&&ev==='deviceorientation')) return;
  const k=Math.PI/180,a=e.alpha*k,b=e.beta*k,g=e.gamma*k,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
  web=[3,0,'',ca*cg-sa*sb*sg,-sa*cb,ca*sg+sa*sb*cg,sa*cg+ca*sb*sg,ca*cb,sa*sg-ca*sb*cg,-cb*sg,sb,cb*cg]; });
/* what is added to the magnetic direction: the declination of the place and the sun's correction */
export const add=()=>set.north==='mag'?0:now.decl+(site().corr||0);
export function place(){ const s=site(); now.exp=null; let d=0; if(s.lat!==null&&A?.geomag){ const [de,i,f]=A.geomag(s.lat,s.lng).split(',').map(Number); d=de; now.exp={i,f}; } now.decl=set.decl!==''&&isFinite(set.decl)?+set.decl:d; }
function sense(t){
  let v=web; if(A?.sensor){ const s=A.sensor(); if(!s) v=null; else if(s!==raw){ raw=s; v=s.split(',').map(Number); } else v=undefined; }
  if(v===null) return; if(v){ now.live=true; now.hand=false; now.acc=v[0]; now.field=v[1]; now.dip=v[2]===''?null:v[2];
    const R=v.slice(3), a=attitude(R); now.R=R; now.lean=a.lean; now.pitch=a.pitch; now.roll=a.roll; now.cam=a.cam; now.camAlt=a.camAlt;
    now.upright=a.lean>(now.upright?50:62); const to=now.upright?a.cam:a.top, gap=smooth===null||now.was!==now.upright?999:signed(to,smooth); now.was=now.upright;
    smooth=Math.abs(gap)>10?to:mod(smooth+gap*.22); now.mag=smooth; trail.push([t,to]); }
  while(trail.length&&t-trail[0][0]>1200) trail.shift();
  if(!now.held&&!now.hand&&now.live) now.head=mod(now.mag+add());
}

/* ---------- the compass screen ---------- */
const MODES=['dir','z16','p32','d45'], MN=()=>({dir:tt('8 దిక్కులు','8 Dirs'),z16:tt('16 జోన్లు','16 Zones'),p32:tt('32 పాదాలు','32 Padas'),d45:tt('45 దేవతలు','45 Devatas')});
let readH=150, view=null, flat2d=null, screen='compass', zoom=false, seen='', slowAt=0, run=null, frameAt=0;
function drawCompass(){
  $('s-compass').innerHTML=`<div id="stage"></div>
  <div class="top"><div class="bar"><div class="lockup" role="img" aria-label="Rishipeetam. Ancient wisdom. Modern guidance.">${LOCKUP}</div><button class="round" id="bSet" aria-label="${tt('సెట్టింగులు','Settings')}">${ic('gear')}</button></div>
    <div class="read" id="read"><div class="deg"><span id="deg">0.0°</span></div><div class="where" id="where"></div></div></div>
  <div id="scroll"><div id="space"></div><div class="sheet"><div class="grip"></div>
    <div class="modes" id="modes">${MODES.map(m=>`<button data-m="${m}">${MN()[m]}</button>`).join('')}</div>
    <div class="acts"><button class="round" id="bZoom" aria-label="${tt('పెద్దదిగా','Zoom')}">${ic('zoom')}</button><button class="round" id="bFlat" aria-label="3D / 2D">${ic(set.flat?'cube':'flat')}</button>
      <button class="key gold" id="go"><i></i><span>${tt('కొలత తీసుకో','Measure')}</span></button>
      <button class="round" id="bHold" aria-label="${tt('ఆపు','Hold')}">${ic('hold')}</button><button class="round" id="bPic" aria-label="${tt('చిత్రం','Picture')}">${ic('cam')}</button></div>
    <div class="stat" id="stat"></div><div id="why"></div><div id="more"></div>
    <h3>${tt('కొలత పద్ధతులు','Ways to check')}</h3><div class="row"><button class="key" id="bSun">${ic('sun')}${tt('సూర్యునితో సరిచూడు','Check by the sun')}</button><button class="key" id="bHow">${tt('ఎలా కొలవాలి','How to measure')}</button></div>
    <details><summary>${tt('32 పాదాల పట్టిక','Table of 32 padas')}</summary><table id="t32">${PADAS.map(p=>{ const a=padaStart(p.n,off()); return `<tr data-k="${p.n}"><td>${p.n}</td><td><b>${pn(p)}</b><br>${r2(a)}° – ${r2(mod(a+11.25))}°</td><td>${badge(p.q)}</td></tr>`; }).join('')}</table></details>
    <details><summary>${tt('16 జోన్ల పట్టిక','Table of 16 zones')}</summary><table id="t16">${ZONES.map(z=>`<tr data-k="${z.k}"><td>${z.k}</td><td><b>${zn(z)}</b><br>${tt(z.use,z.usee)}</td><td>${r2(mod(z.deg-11.25))}°<br>${r2(mod(z.deg+11.25))}°</td></tr>`).join('')}</table></details>
  </div></div>`;
  const cv=drawCompass.cv||=Object.assign(document.createElement('canvas'),{id:'gl'}); $('stage').append(cv);
  if(!view&&!flat2d){ try{ view=makeView(cv); }catch(e){ console.warn('3D',e); const c=Object.assign(document.createElement('canvas'),{id:'gl',className:'flatdial',width:1100,height:1100}); cv.replaceWith(c); drawCompass.cv=c; flat2d=c; } }
  look(); view?.size(); seen=''; mark(); $('where').innerHTML='&nbsp;<br>&nbsp;'; room();
  $('bSet').onclick=settings; $('bZoom').onclick=()=>{ zoom=!zoom; mark(); }; $('bFlat').onclick=()=>{ set.flat=!set.flat; keep(); mark(); };
  $('bHold').onclick=()=>{ now.held=!now.held; mark(); tick(15); toast(now.held?tt('దిక్కు ఆపబడింది','Direction held'):tt('మళ్ళీ నడుస్తోంది','Running again')); };
  $('bPic').onclick=picture; $('go').onclick=measure; $('bSun').onclick=sunCheck; $('bHow').onclick=howTo;
  $('modes').onclick=e=>{ const m=e.target.dataset.m; if(!m||m===set.mode) return; set.mode=m; keep(); mark(); view?.mode(m,performance.now()); if(flat2d) look(); tick(12); };
  $('scroll').onscroll=()=>{ if(!view) return; const h=$('space').offsetHeight, p=Math.min(1,$('scroll').scrollTop/(h*.9)); view.want.open=p; };
  drag($('space')); drag($('stage'));
}
let sceneMod=null; const makeView=cv=>{ if(!sceneMod) throw Error('no scene'); const v=sceneMod.makeScene(cv,calm); v.look(lk()); v.mode(set.mode,0); return v; };
const lk=()=>({lang:set.lang,theme:set.theme,off:off(),man:set.man});
/* the compass comes first: it takes the whole width, and the panel below begins where the compass ends */
function room(){ readH=$('read').offsetTop+$('read').offsetHeight-11; const left=$('stage').offsetHeight-readH-$('stage').offsetWidth-6; $('scroll').style.setProperty('--peek',(left>=100?148:Math.max(84,left))+'px'); }
function look(){ if(view) view.look(lk()); if(flat2d) drawDial(flat2d.getContext('2d'),1100,{...lk(),mode:set.mode}); }
function mark(){ $('modes').style.setProperty('--n',MODES.indexOf(set.mode)); $('modes').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===set.mode)); $('bZoom').classList.toggle('on',zoom); $('bHold').classList.toggle('on',now.held); $('bHold').innerHTML=ic(now.held?'play':'hold'); $('bFlat').innerHTML=ic(set.flat?'cube':'flat'); if(view){ view.want.zoom=+zoom; view.want.flat=+set.flat; } }
/* a finger looks around the instrument; without a sensor it turns the dial */
function drag(el){ let x=null,h0; el.onpointerdown=e=>{ x=e.clientX; h0=now.head; }; el.onpointermove=e=>{ if(x===null) return; const d=e.clientX-x; if(!now.live){ now.hand=true; now.head=mod(h0-d*.45); } else if(view) view.want.orbit=Math.max(-1,Math.min(1,d*.006)); };
  el.onpointerup=el.onpointercancel=el.onpointerleave=()=>{ x=null; if(view) view.want.orbit=0; }; let last=0; el.onclick=()=>{ const t=Date.now(); if(t-last<320){ zoom=!zoom; mark(); } last=t; }; }

const WHY=()=>({cal:tt('ఫోన్‌ను గాలిలో 8 ఆకారంలో కొన్నిసార్లు తిప్పండి.','Move the phone in a figure of 8 a few times.'),iron:tt(`దగ్గరలో ఇనుము లేదా అయస్కాంతం ఉంది${now.exp?` (ఇక్కడ సహజ బలం ${Math.round(now.exp.f)} µT)`:''}. మాగ్నెట్ కవర్ తీసి, రెండడుగులు జరిగి కొలవండి.`,`Iron or a magnet is near${now.exp?` (the natural field here is ${Math.round(now.exp.f)} µT)`:''}. Remove a magnetic cover, step away and measure again.`),level:tt('ఫోన్‌ను సమతలంగా పట్టుకోండి.','Hold the phone level.'),still:tt('ఫోన్‌ను కదలకుండా ఉంచండి.','Keep the phone still.')});
function slow(t){   // words and figures: four times a second
  slowAt=t; const m=mean(trail.map(x=>x[1])); now.jitter=m?m.sd:0; now.t=now.live?trust(now):{s:0,q:'mid',why:[]};
  const w=work(now.head,off()), T=now.t, s=site();
  const put=(id,h)=>{ const e=$(id); if(e&&e._h!==h){ e._h=h; e.innerHTML=h; } };
  put('stat',now.live?`<span class="pill ${T.q}">${tt('నమ్మకం','Trust')} ${T.s}%</span>${now.field?`<span class="pill ${T.why.includes('iron')?'bad':'good'}">${Math.round(now.field)} µT</span>`:''}<span class="pill ${now.upright||now.lean<=8?'good':'mid'}">${now.upright?tt('నిలువు','Upright'):tt('వాలు ','Tilt ')+Math.round(now.lean)+'°'}</span>`:`<span class="pill mid">${tt('సెన్సార్ లేదు. చక్రాన్ని వేలితో తిప్పండి','No sensor. Turn the dial with a finger')}</span>`);
  put('why',now.live&&T.q!=='good'?`<div class="why">${T.why.map(k=>`<p>${WHY()[k]}</p>`).join('')}</div>`:'');
  if(!$('scroll')?.scrollTop&&$('more')._h) return;
  put('more',`<div class="hero"><div class="no">${w.p.n}</div><div><b>${pn(w.p)}</b> ${badge(w.p.q)}<p>${tt(w.p.ph,w.p.phe)}</p></div></div>
   <div class="slot"><i style="left:${(w.into/11.25*100).toFixed(0)}%"></i></div><div class="ends"><span>${r2(w.a0)}°</span><span>${tt('పాదంలో','Inside the pada')} ${w.into.toFixed(1)}°</span><span>${r2(mod(w.a0+11.25))}°</span></div>
   ${w.edge<1.5?`<div class="tip">${tt('రెండు పాదాల హద్దులో ఉంది. మూడుసార్లు కొలిచి సగటు తీసుకోండి.','This is on the border of two padas. Measure three times and use the average.')}</div>`:''}
   ${w.best?`<div class="tip">${tt('దగ్గరి శుభ పాదం','Nearest good pada')}: <b>#${w.best.p.n} ${pn(w.best.p)}</b>, ${Math.abs(w.best.turn).toFixed(1)}° ${w.best.turn>0?tt('కుడికి','to the right'):tt('ఎడమకు','to the left')}</div>`:''}
   <h3>${zn(w.z)} (${w.z.k})</h3><p>${tt(w.z.use,w.z.usee)}</p>
   <div class="kv"><span>${tt('అధిపతి','Lord')}</span><b>${tt(w.z.lord,w.z.lorde)}</b></div><div class="kv"><span>${tt('ఎదురు దిక్కు','Opposite')}</span><b>${d1(now.head+180)}° ${zn(work(now.head+180).z)}</b></div>
   <div class="kv"><span>${tt('అయస్కాంత దిక్కు','Magnetic direction')}</span><b>${d1(now.live?now.mag:now.head)}°</b></div><div class="kv"><span>${tt('నిజ ఉత్తర సవరణ','True north correction')}</span><b>${set.north==='mag'?tt('వాడటం లేదు','Not used'):(now.decl>=0?'+':'')+now.decl.toFixed(1)+'°'}</b></div>
   ${s.corr?`<div class="kv"><span>${tt('సూర్య సవరణ','Sun correction')}</span><b>${s.corr>0?'+':''}${s.corr.toFixed(1)}°</b></div>`:''}
   <div class="kv"><span>${tt('స్థలం','Place')}</span><b>${s.lat===null?`<button class="key slim" data-gps>${tt('GPS తీసుకో','Use GPS')}</button>`:`${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`}</b></div>`);
  document.querySelectorAll('#t32 tr,#t16 tr').forEach(r=>r.classList.toggle('now',r.dataset.k===String(w.p.n)||r.dataset.k===w.z.k));
  if(view){ view.want.face=s.face; const u=s.lat===null?null:sun(new Date(),s.lat,s.lng); view.want.sun=u&&u.alt>-1?u.az:null; }
}
document.addEventListener('click',e=>{ if(e.target.closest('[data-gps]')) gps(); });
export async function gps(quiet){ if(!quiet) toast(tt('స్థలం వెతుకుతోంది…','Finding the place…')); try{ const p=await locate(), s=site(); s.lat=p.lat; s.lng=p.lng; keep(); place(); if($('more')) $('more')._h=''; if(!quiet) toast(tt(`స్థలం దొరికింది (±${Math.round(p.acc)} మీ)`,`Place found (±${Math.round(p.acc)} m)`)); return p; }catch(e){ if(!quiet) toast(tt('స్థలం దొరకలేదు. ఫోన్‌లో Location ఆన్ చేయండి.','Place not found. Turn on Location in the phone.')); return null; } }

function loop(t){
  requestAnimationFrame(loop); if(document.hidden) return; sense(t);
  const w=work(now.head,off());
  if(w.p.n!==lastPada){ if(lastPada&&now.live&&!now.held&&(screen==='compass'||screen==='ar')&&t-tickAt>110){ tick(8); tickAt=t; } lastPada=w.p.n; }
  if(run) step(t);
  if(screen==='compass'){
    $('deg').textContent=d1(now.head)+'°'; const k=w.z.k+w.p.n+set.lang; if(k!==seen){ seen=k; $('where').innerHTML=`${zn(w.z)} <b>${w.z.k}</b><br><span class="${w.p.q}">#${w.p.n} ${pn(w.p)}, ${tt(...QN[w.p.q])}</span>`; }
    if(t-slowAt>250) slow(t);
    if(view){ Object.assign(view.want,{head:now.head,pitch:now.upright?0:now.pitch,roll:now.upright?0:now.roll,pada:mod(padaStart(w.p.n,off())+5.625),zone:set.mode==='dir'?Math.round(now.head/45)%8*45:w.z.deg});
      const h=$('stage').offsetHeight, y=$('scroll').scrollTop, m=$('scroll').offsetTop; view.want.cover=Math.min(h-m,h-m-$('space').offsetHeight+y); const small=view.want.open>.18; view.want.top=small?74:readH; $('read').classList.toggle('small',small);
      if(t-frameAt>=15){ frameAt=t; view.frame(t); } }
    else if(flat2d) flat2d.style.transform=`rotate(${-now.head}deg)`;
  } else { if(t-slowAt>250){ slowAt=t; const m=mean(trail.map(x=>x[1])); now.jitter=m?m.sd:0; now.t=now.live?trust(now):now.t; } if(screen==='ar') ar.frame(t); else if(screen==='map') survey.live(); }
}

/* ---------- a measurement: four seconds, averaged ---------- */
export function measure(){ if(run){ run=null; bar(0); return; } if(!now.live){ result({m:now.head,sd:0,spread:0},null); return; } if(now.held){ now.held=false; mark(); } run={t0:performance.now(),l:[],f:[],again:0}; tick(15); }
const bar=p=>{ const g=$('go'); if(!g) return; g.firstElementChild.style.setProperty('--p',p); g.lastElementChild.textContent=run?tt('కదలకుండా ఉంచండి','Keep still'):tt('కొలత తీసుకో','Measure'); };
function step(t){ run.l.push(now.upright?now.cam:mod(attitude(now.R).top)); run.f.push(now.t.s); const p=(t-run.t0)/4000, m=mean(run.l);
  if(m.spread>6&&run.again<5){ run.l=[]; run.f=[]; run.t0=t; run.again++; bar(0); return; } bar(Math.min(1,p));
  if(p>=1){ const s=Math.round(run.f.reduce((a,b)=>a+b,0)/run.f.length); run=null; bar(0); tick(60); result({...m,m:mod(m.m+add())},s); } }
function result(m,s){ const w=work(m.m,off()); let kind=site().log.length?'other':'face';
  sheet(`<h2>${tt('కొలత పూర్తయింది','Measured')}</h2><div class="big">${d1(m.m)}°</div><p style="margin-bottom:6px">${zn(w.z)} (${w.z.k}) · #${w.p.n} ${pn(w.p)}</p>
   ${s===null?'':`<div class="stat" style="justify-content:flex-start"><span class="pill ${s>=80?'good':s>=55?'mid':'bad'}">${tt('నమ్మకం','Trust')} ${s}%</span><span class="pill ${m.sd<1?'good':m.sd<2?'mid':'bad'}">±${Math.max(.1,m.sd).toFixed(1)}°</span></div>`}${s!==null&&s<55?`<div class="why">${tt('ఈ కొలత నమ్మదగినది కాదు. చోటు మార్చి మళ్ళీ కొలవండి.','This reading cannot be relied on. Change the spot and measure again.')}</div>`:''}
   <label class="field"><span>${tt('ఏమి కొలిచారు?','What did you measure?')}</span><select id="rKind">${KINDS.map(k=>`<option value="${k.id}" ${k.id===kind?'selected':''}>${tt(k.te,k.en)}</option>`).join('')}</select></label><div class="tip" id="rSay"></div>
   <label class="field"><span>${tt('గమనిక','Note')}</span><input type="text" id="rNote" maxlength="80"></label><div class="row"><button class="key" id="rNo">${tt('వద్దు','Discard')}</button><button class="key gold" id="rYes">${tt('సేవ్','Save')}</button></div>`,()=>{
    const say=()=>{ const j=judge($('rKind').value,m.m); $('rSay').innerHTML=`${badge(j.q)} ${j.text}`; }; $('rKind').onchange=say; say(); $('rNo').onclick=shut;
    $('rYes').onclick=()=>{ const S=site(), k=$('rKind').value; S.log.push({t:Date.now(),d:r2(m.m),sd:r2(m.sd),s,k,note:$('rNote').value.trim()}); if(k==='face') S.face=average(S,'face').m; keep(); shut(); drawLog(); toast(tt('సేవ్ అయింది','Saved')); if(S.lat===null) gps(true); }; }); }
const average=(s,k)=>mean(s.log.filter(x=>x.k===k).map(x=>x.d));

/* ---------- the sun, which no iron can move ---------- */
async function sunCheck(){ const s=site(); if(s.lat===null) await gps(); if(s.lat===null) return; const u=sun(new Date(),s.lat,s.lng);
  if(u.alt<5||u.alt>72){ sheet(`<h2>${tt('సూర్యునితో సరిచూడు','Check by the sun')}</h2><p>${u.alt<5?tt('సూర్యుడు బాగా కిందకు ఉన్నాడు లేదా అస్తమించాడు. పగటిపూట చూడండి.','The sun is too low or has set. Try in daytime.'):tt('సూర్యుడు నడినెత్తిన ఉన్నాడు, నీడ చాలా చిన్నది. గంట తర్వాత చూడండి.','The sun is overhead and shadows are too short. Try in an hour.')}</p><div class="kv"><span>${tt('సూర్యుని దిక్కు','Sun’s direction')}</span><b>${d1(u.az)}°</b></div><div class="row"><button class="key wide" onclick="appBack()">${tt('సరే','OK')}</button></div>`); return; }
  sheet(`<h2>${tt('సూర్యునితో సరిచూడు','Check by the sun')}</h2><p>${tt('సూర్యుని నీడ అయస్కాంతం లేకుండా నిజ ఉత్తరాన్ని చెబుతుంది.','The sun’s shadow gives true north without any magnet.')}</p><ol style="padding-left:22px;margin:10px 0"><li>${tt('ఎండలో సమతల నేల మీద ఒక కర్రను నిటారుగా నిలబెట్టండి.','Stand a stick upright on level ground in the sun.')}</li><li>${tt('ఫోన్‌ను నేల మీద ఉంచి, పొడవు అంచును నీడ గీతకు కలపండి.','Lay the phone flat with its long edge along the shadow.')}</li><li>${tt('ఫోన్ పైభాగం నీడ కొన వైపు ఉండాలి.','The top of the phone points to the tip of the shadow.')}</li></ol><p>${tt('సూర్యుని వైపు నేరుగా చూడకండి.','Do not look at the sun.')}</p>
   <div class="kv"><span>${tt('నీడ దిక్కు','Shadow points to')}</span><b>${d1(u.az+180)}°</b></div><div class="kv"><span>${tt('ఫోన్ చూపేది','Phone shows')}</span><b id="sNow"></b></div><div class="kv"><span>${tt('తేడా','Difference')}</span><b id="sDiff"></b></div>
   <div class="row"><button class="key" id="sOff">${tt('సవరణ తీసేయి','Remove correction')}</button><button class="key gold" id="sSet">${tt('ఇదే సవరణ పెట్టు','Apply')}</button></div>`,()=>{
    const diff=()=>{ const v=sun(new Date(),s.lat,s.lng); return signed(v.az+180,now.mag+now.decl); }; const id=setInterval(()=>{ if(!$('sNow')||!document.body.classList.contains('open')) return clearInterval(id); const d=diff(); $('sNow').textContent=d1(now.mag+now.decl)+'°'; $('sDiff').innerHTML=`<span class="${Math.abs(d)<3?'good':Math.abs(d)<8?'mid':'bad'}">${d>0?'+':''}${d.toFixed(1)}°</span>`; },250);
    $('sOff').onclick=()=>{ s.corr=0; keep(); shut(); toast(tt('సవరణ తీసేశాం','Correction removed')); };
    $('sSet').onclick=()=>{ const d=diff(); if(!now.live||now.lean>20){ toast(tt('ఫోన్‌ను సమతలంగా ఉంచండి','Lay the phone level')); return; } if(Math.abs(d)>45){ toast(tt('తేడా చాలా ఎక్కువ. ఫోన్ పైభాగం నీడ కొన వైపు ఉందా చూడండి.','The difference is too large. Check that the top points to the shadow’s tip.')); return; } s.corr=Math.round(d*10)/10; set.north='true'; keep(); shut(); toast(tt('ఈ స్థలానికి సవరణ పెట్టాం','Correction applied to this site')); }; }); }
function howTo(){ const L=[[tt('ఇంటి ముఖం','Building front'),tt('ప్రధాన ద్వారం దగ్గర లోపల నిలబడి, ఫోన్ పైభాగాన్ని బయటకు చూపండి.','Stand inside the main door and point the top of the phone straight out.')],[tt('ద్వార పాదం, గదులు','Door pada and rooms'),tt('ఇంటి సరిగ్గా మధ్యలో (బ్రహ్మ స్థానం) నిలబడి, ఫోన్‌ను ద్వారం లేదా గది మధ్య వైపు చూపండి.','Stand at the exact centre of the house (Brahmasthana) and point the phone to the middle of the door or room.')],[tt('మూడుసార్లు','Three times'),tt('ఒకే దాన్ని మూడుసార్లు కొలవండి. సగటు తానే వస్తుంది.','Measure the same thing three times. The average is made for you.')],[tt('ఇనుముకు దూరం','Away from iron'),tt('గ్రిల్, మీటర్, కారు, మాగ్నెట్ కవర్ దగ్గర రీడింగ్ మారుతుంది. నమ్మకం 80% దాటినప్పుడే సేవ్ చేయండి.','Grills, meters, cars and magnetic covers change the reading. Save only when trust is above 80%.')]];
  sheet(`<h2>${tt('ఎలా కొలవాలి','How to measure')}</h2>${L.map(([a,b])=>`<h3 style="margin:14px 0 2px">${a}</h3><p>${b}</p>`).join('')}<div class="row"><button class="key gold wide" onclick="appBack()">${tt('సరే','OK')}</button></div>`); }
function picture(){ const c=view?view.picture(1080):(()=>{ const c=document.createElement('canvas'); c.width=c.height=1080; const x=c.getContext('2d'); x.translate(540,540); x.rotate(-now.head*Math.PI/180); x.drawImage(flat2d,-540,-540,1080,1080); return c; })();
  offer(framed(c,dirRows(now.head,[now.live?`${tt('నమ్మకం','Trust')} ${now.t.s}%${now.field?` · ${Math.round(now.field)} µT`:''}`:'']).filter(r=>r[0])),'Compass',words(now.head)); }
const words=d=>{ const w=work(d,off()); return `${d1(d)}° ${zn(w.z)} (${w.z.k}), #${w.p.n} ${pn(w.p)}`; };

/* ---------- readings ---------- */
function drawLog(){ const s=site(), kinds=[...new Set(s.log.map(x=>x.k))], K=k=>KINDS.find(x=>x.id===k)||KINDS.at(-1);
  $('s-log').innerHTML=`<div class="bar"><h3 style="margin:4px 0;font-size:24px">${esc(siteName(s))}</h3><button class="key slim" id="lSites">${tt('స్థలాలు','Sites')} (${store.list.length})</button></div><p style="color:var(--muted)">${esc([s.client,s.phone].filter(Boolean).join(' · '))}</p>
  <div class="row"><button class="key slim" id="lEdit">${tt('వివరాలు','Details')}</button><button class="key slim" id="lRep" ${s.log.length?'':'disabled style="opacity:.45"'}>${tt('రిపోర్ట్ PDF','Report PDF')}</button><button class="key slim" id="lSend" ${s.log.length?'':'disabled style="opacity:.45"'}>${tt('పంపండి','Share')}</button></div>
  ${s.log.length?kinds.map(k=>{ const a=average(s,k), n=s.log.filter(x=>x.k===k), j=k==='other'?{q:null,text:''}:judge(k,a.m), w=work(a.m,off()); return k==='other'?'':`<div class="item"><div><b>${tt(K(k).te,K(k).en)}</b> ${badge(j.q)}<p>${zn(w.z)} (${w.z.k})${k==='door'?'':`. ${j.text}`}</p>${k==='door'?`<p>${j.text}</p>`:''}<p>${n.length>1?tt(`${n.length} కొలతల సగటు, తేడా ±${a.spread.toFixed(1)}°`,`Average of ${n.length}, spread ±${a.spread.toFixed(1)}°`):tt('ఒకే కొలత. మరో రెండు తీసుకోండి.','One reading. Take two more.')}</p></div><div class="d ${a.spread>5?'bad':''}">${d1(a.m)}°</div></div>`; }).join('')+
    `<h3>${tt('అన్ని కొలతలు','All readings')}</h3>${s.log.map((x,i)=>`<div class="item"><div>${tt(K(x.k).te,K(x.k).en)}${x.note?` (${esc(x.note)})`:''}<p>${stamp(x.t)}${x.s!==null?`, ${tt('నమ్మకం','trust')} ${x.s}%`:''}</p></div><div class="d">${d1(x.d)}° <button class="round" style="display:inline-grid;vertical-align:middle;width:44px;height:44px" data-del="${i}" aria-label="${tt('తీసేయి','Delete')}">${ic('bin')}</button></div></div>`).reverse().join('')}`
  :`<div style="text-align:center;padding:52px 16px"><p style="font-size:19px;margin-bottom:16px">${tt('ఈ స్థలానికి ఇంకా కొలతలు లేవు.','No readings for this site yet.')}</p><button class="key gold" id="lGo">${tt('మొదటి కొలత తీసుకోండి','Take the first reading')}</button></div>`}
  <h3>${tt('సలహా కావాలా?','Need advice?')}</h3><p style="margin-bottom:10px">${s.log.length?tt('ఈ కొలతలతో రిషిపీఠం పండితులను సంప్రదించండి.','Consult Rishipeetam’s pandits with these readings.'):tt('రిషిపీఠం పండితులను సంప్రదించండి.','Consult Rishipeetam’s pandits.')}</p>${wa(tt('WhatsApp లో సంప్రదించండి','Chat on WhatsApp'),s.log.length?tt('మీ కొలతలు సందేశంలోనే ఉంటాయి','Your readings go with the message'):phone(),s.log.length?summary():hello())}`;
  $('lSites').onclick=sites; $('lEdit').onclick=()=>edit(s); if($('lGo')) $('lGo').onclick=()=>go('compass'); $('lRep').onclick=report; $('lSend').onclick=()=>share(summary());
  $('s-log').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.del, x=s.log.splice(i,1)[0]; const f=average(s,'face'); s.face=f?f.m:null; keep(); drawLog(); toast(tt('తీసేశాం','Deleted')); void x; }); }
function summary(){ const s=site(), L=[tt('రిషిపీఠం వాస్తు కంపాస్','Rishipeetam Vastu Compass'),[siteName(s),s.client].filter(Boolean).join(', ')]; for(const k of KINDS){ const a=average(s,k.id); if(!a) continue; const j=judge(k.id,a.m); L.push(`${tt(k.te,k.en)}: ${words(a.m)}${j.q?' - '+tt(...QN[j.q]):''}`); } if(s.lat!==null) L.push(`https://maps.google.com/?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}`); return L.join('\n'); }
const phone=()=>BRAND.phone.replace(/^(\+91)(\d{5})/,'$1 $2 '), hello=()=>tt('నమస్కారం, వాస్తు సలహా కావాలి.','Namaste, I need Vastu advice.');
const wa=(t,d,text)=>`<a class="wa" href="https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}"><span class="ico w">${sign('whatsapp')}</span><span><b>${t}</b><small>${d}</small></span></a>`;
function drawContact(){ const L=(cls,icon,t,d,href)=>`<a class="link" href="${href}"><span class="ico ${cls}">${icon}</span><span><b>${t}</b><small>${esc(d)}</small></span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>`;
  $('s-contact').innerHTML=`<div class="lockup" role="img" aria-label="Rishipeetam. Ancient wisdom. Modern guidance.">${LOCKUP}</div><p style="text-align:center;margin-bottom:18px;color:var(--muted)">${tt('వాస్తు సలహా కోసం రిషిపీఠం పండితులను సంప్రదించండి.','Consult Rishipeetam’s pandits for Vastu advice.')}</p>
  ${wa('WhatsApp',phone(),hello())}<div style="height:10px"></div>
  ${L('g',sign('instagram'),'Instagram','@rishipeetam',BRAND.instagram)}${L('p',ic('web'),tt('వెబ్‌సైట్','Website'),BRAND.website.slice(8),BRAND.website)}${L('p',ic('call'),tt('ఫోన్','Phone'),phone(),'tel:'+BRAND.phone)}${L('y',sign('youtube'),'YouTube','@rishipeetam',BRAND.youtube)}${L('p',ic('mail'),tt('ఈమెయిల్','Email'),BRAND.email,'mailto:'+BRAND.email)}${L('p',ic('map'),tt('చిరునామా','Address'),BRAND.address,'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('Rishipeetam, '+BRAND.address))}`; }
function sites(){ sheet(`<h2>${tt('స్థలాలు','Sites')}</h2>${store.list.map((s,i)=>`<button class="item" data-i="${i}"><div><b class="${i===store.cur?'good':''}">${esc(siteName(s))}</b><p>${esc(s.client)||stamp(s.made)}</p></div><div>${s.log.length} ${tt('కొలతలు','readings')}</div></button>`).join('')}<div class="row"><button class="key gold wide" id="sNew">${tt('కొత్త స్థలం','New site')}</button></div>`,e=>{
  e.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ store.cur=+b.dataset.i; keep(); place(); shut(); drawLog(); }); $('sNew').onclick=()=>{ store.list.push(newSite()); store.cur=store.list.length-1; keep(); place(); drawLog(); edit(site()); }; }); }
function edit(s){ sheet(`<h2>${tt('స్థలం వివరాలు','Site details')}</h2><label class="field"><span>${tt('స్థలం / ఇంటి పేరు','Name of the site')}</span><input type="text" id="eN" maxlength="60" value="${esc(s.name)}"></label><label class="field"><span>${tt('యజమాని పేరు','Client')}</span><input type="text" id="eC" maxlength="60" value="${esc(s.client)}"></label><label class="field"><span>${tt('ఫోన్','Phone')}</span><input type="tel" id="eP" maxlength="20" value="${esc(s.phone)}"></label>
  <div class="kv"><span>GPS</span><b>${s.lat===null?'-':`${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`}</b></div><div class="row"><button class="key" id="eD">${tt('స్థలం తీసేయి','Delete site')}</button><button class="key gold" id="eS">${tt('సేవ్','Save')}</button></div>`,()=>{
  $('eS').onclick=()=>{ s.name=$('eN').value.trim(); s.client=$('eC').value.trim(); s.phone=$('eP').value.trim(); keep(); shut(); drawLog(); };
  let sure=false; $('eD').onclick=()=>{ if(!sure){ sure=true; $('eD').textContent=tt('నిజంగా తీసేయాలా?','Really delete?'); return; } store.list.splice(store.list.indexOf(s),1); if(!store.list.length) store.list.push(newSite()); store.cur=0; keep(); place(); shut(); drawLog(); }; }); }
function report(){ const s=site(), f=average(s,'face'), rows=KINDS.map(k=>({k,a:average(s,k.id)})).filter(x=>x.a), dc=document.createElement('canvas'); dc.width=dc.height=1000; drawDial(dc.getContext('2d'),1000,{...lk(),mode:'p32'}); { const x=dc.getContext('2d'); x.globalCompositeOperation='destination-over'; x.fillStyle='#fff'; x.fillRect(0,0,1000,1000); }
  $('report').innerHTML=`<div class="lockup">${LOCKUP}</div><h1>${tt('దిక్కుల కొలతల రిపోర్ట్','Report of directions')}</h1><p>${esc([s.name,s.client,s.phone].filter(Boolean).join(' · '))}</p><p>${stamp()}${s.lat!==null?` · ${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}`:''} · ${set.north==='mag'?tt('అయస్కాంత ఉత్తరం','Magnetic north'):tt('నిజ ఉత్తరం','True north')}</p>${f?`<h3>${tt('భవన ముఖం','Building front')}: ${words(f.m)}</h3>`:''}
  <img src="${dc.toDataURL('image/jpeg',.9)}" alt=""><h3>${tt('ఫలితాలు','Results')}</h3><table><tr><th>${tt('అంశం','Item')}</th><th>${tt('దిక్కు','Direction')}</th><th>${tt('ఫలితం','Result')}</th></tr>${rows.map(({k,a})=>{ const j=judge(k.id,a.m); return `<tr><td>${tt(k.te,k.en)}</td><td>${words(a.m)}</td><td>${j.q?`<b class="${j.q}">${tt(...QN[j.q])}</b><br>`:''}${j.text}</td></tr>`; }).join('')}</table>
  <h3>${tt('అన్ని కొలతలు','All readings')}</h3><table><tr><th>${tt('సమయం','Time')}</th><th>${tt('అంశం','Item')}</th><th>${tt('డిగ్రీలు','Degrees')}</th></tr>${s.log.map(x=>{ const k=KINDS.find(y=>y.id===x.k); return `<tr><td>${stamp(x.t)}</td><td>${tt(k.te,k.en)} ${esc(x.note)}</td><td>${d1(x.d)}° ±${Math.max(.1,x.sd).toFixed(1)}</td></tr>`; }).join('')}</table><footer>${tt('రిషిపీఠం ప్రచురణ','A Rishipeetam publication')}<br>${esc(BRAND.address)}<br>${BRAND.phone} · ${BRAND.website.slice(8)}</footer>`;
  const im=$('report').querySelector('img'); im.decode().catch(()=>{}).then(()=>{ if(A?.print) A.print('Rishipeetam-'+(s.name||'Compass')); else print(); }); }

/* ---------- settings ---------- */
function settings(){ const seg=(k,l)=>`<div class="seg" data-s="${k}">${l.map(([v,t])=>`<button data-v="${v}" class="${String(set[k])===String(v)?'on':''}">${t}</button>`).join('')}</div>`, f=(t,h)=>`<div class="field"><span>${t}</span>${h}</div>`;
  sheet(`<h2>${tt('సెట్టింగులు','Settings')}</h2>${f(set.lang==='en'?'Language':tt('భాష','Language')+' / Language',seg('lang',LANGS))}${f(tt('రంగు','Colour'),seg('theme',[['sapphire',tt('నీలం','Sapphire')],['ruby',tt('ఎరుపు','Ruby')],['emerald',tt('ఆకుపచ్చ','Emerald')]]))}
  ${f(tt('ఉత్తరం','North'),seg('north',[['true',tt('నిజ ఉత్తరం','True north')],['mag',tt('అయస్కాంత ఉత్తరం','Magnetic north')]]))}${f(tt(`నిజ ఉత్తర సవరణ (ఖాళీగా ఉంచితే GPS నుండి: ${now.decl.toFixed(1)}°)`,`Declination (empty = from GPS: ${now.decl.toFixed(1)}°)`),`<input type="number" id="stD" step="0.1" min="-30" max="30" value="${esc(set.decl)}">`)}
  ${f(tt('32 పాదాల విభజన','Division of the 32 padas'),seg('off',[[0,tt('శిఖి 45° నుండి','Shikhi starts at 45°')],[1,tt('సోముడు 0° మధ్యలో','Soma centred on 0°')]]))}${f(tt('పాదం మారినప్పుడు కంపనం','Vibrate at each new pada'),seg('tick',[[true,tt('ఉండాలి','On')],[false,tt('వద్దు','Off')]]))}${f(tt('వాస్తు పురుషుడు','Vastu Purusha'),seg('man',[[true,tt('చూపించు','Show')],[false,tt('వద్దు','Hide')]]))}
  <details><summary>${tt('లైసెన్సులు','Licences')}</summary><p style="font-size:14px;padding-top:8px;user-select:text">Icons: Simple Icons, CC0. three.js © three.js authors, MIT License. Leaflet © Volodymyr Agafonkin, BSD 2-Clause License. Anek Telugu, Anek Devanagari, Anek Kannada, Anek Tamil, Cinzel: SIL Open Font License 1.1. Map: Esri, Maxar, Earthstar Geographics; © OpenStreetMap contributors.</p></details>`,e=>{
  $('stD').onchange=()=>{ const v=$('stD').value.trim(); set.decl=v===''||!isFinite(v)?'':Math.max(-30,Math.min(30,+v)); keep(); place(); };
  e.querySelectorAll('[data-s]').forEach(g=>g.onclick=async ev=>{ const v=ev.target.dataset.v; if(v===undefined) return; const k=g.dataset.s; set[k]=v==='true'&&k!=='north'?true:v==='false'?false:k==='off'?+v:v; keep(); const y=$('sheet').scrollTop; if(k==='lang') await face(); all(); settings(); $('sheet').scrollTop=y; }); }); }

/* the letters must be there before they are painted on the wheel */
const face=()=>document.fonts.load(`600 40px "${FACE[set.lang][0]}"`,FACE[set.lang][1]).catch(()=>{});

/* ---------- moving between screens ---------- */
const TABS=()=>[['compass',tt('కంపాస్','Compass')],['ar',tt('కెమెరా','Camera')],['map',tt('మ్యాప్','Map')],['plan',tt('ప్లాన్','Plan')],['log',tt('కొలతలు','Readings')],['contact',tt('సంప్రదింపు','Contact')]];
function drawNav(){ $('nav').innerHTML=TABS().map(([k,t])=>`<button data-k="${k}" class="${k===screen?'on':''}"><i>${ic(k)}</i>${t}</button>`).join(''); }
$('nav').onclick=e=>{ const b=e.target.closest('[data-k]'); if(b){ tick(8); go(b.dataset.k); } };
export function go(k){ if(run){ run=null; bar(0); } if(screen==='ar'&&k!=='ar') ar.stop(); screen=k; document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id==='s-'+k)); drawNav(); if(k==='ar') ar.start(); if(k==='map') survey.openMap(); if(k==='plan') survey.openPlan(); if(k==='log') drawLog(); if(k==='compass'){ view?.size(); room(); } }
function all(){ document.documentElement.lang=set.lang; document.documentElement.dataset.theme=set.theme; A?.setBars?.(THEMES[set.theme].ink); A?.setNoApp?.(tt('దీనిని తెరవడానికి యాప్ లేదు','No app can open this')); place(); drawNav(); drawCompass(); ar.draw(); survey.draw(); drawLog(); drawContact(); }
window.appBack=()=>{ if(shut()) return true; if(screen!=='compass'){ go('compass'); return true; } if($('scroll').scrollTop>4){ $('scroll').scrollTo({top:0,behavior:'smooth'}); return true; } return false; };
window.appPause=()=>{ keep(); if(screen==='ar') ar.stop(); }; window.appResume=()=>{ if(screen==='ar') ar.start(); };
$('shade').onclick=shut; addEventListener('resize',()=>{ view?.size(); if(screen==='compass') room(); survey.fit(); });

(async()=>{
  const t0=performance.now(); try{ sceneMod=await import('./scene.js'); }catch(e){ console.warn(e); }
  await Promise.all([face(),...['600 40px "Anek Telugu"','700 40px "Anek Telugu"','600 20px Cinzel'].map(f=>document.fonts.load(f,'అA'))]).catch(()=>{});
  all(); if(A?.hasCompass&&!A.hasCompass()) now.live=false;
  window.rc={now,set,site,get view(){ return view; },go,measure,survey,store,missing};
  setTimeout(()=>{ view?.intro(performance.now()); $('splash').classList.add('off'); requestAnimationFrame(loop); if(site().lat===null) gps(true); },calm?0:Math.max(0,1000-(performance.now()-t0)));
})();
