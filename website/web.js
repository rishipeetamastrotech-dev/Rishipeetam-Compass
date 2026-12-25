/* The website's stand-in for the phone app's shell (MainActivity.java): the same window.Android calls, answered by the browser.
   The pages themselves are the app's own files; `node tools/web.mjs` puts them together in website/. */
(()=>{
const RAD=Math.PI/180, mod=a=>((a%360)+360)%360;

/* ---------- the earth's field: World Magnetic Model 2025 (NOAA/BGS, public domain), good until the end of 2029 ---------- */
const COF='1,0,-29351.8,0.0,12.0,0.0;1,1,-1410.8,4545.4,9.7,-21.5;2,0,-2556.6,0.0,-11.6,0.0;2,1,2951.1,-3133.6,-5.2,-27.7;2,2,1649.3,-815.1,-8.0,-12.1;3,0,1361.0,0.0,-1.3,0.0;3,1,-2404.1,-56.6,-4.2,4.0;3,2,1243.8,237.5,0.4,-0.3;3,3,453.6,-549.5,-15.6,-4.1;4,0,895.0,0.0,-1.6,0.0;4,1,799.5,278.6,-2.4,-1.1;4,2,55.7,-133.9,-6.0,4.1;4,3,-281.1,212.0,5.6,1.6;4,4,12.1,-375.6,-7.0,-4.4;5,0,-233.2,0.0,0.6,0.0;5,1,368.9,45.4,1.4,-0.5;5,2,187.2,220.2,0.0,2.2;5,3,-138.7,-122.9,0.6,0.4;5,4,-142.0,43.0,2.2,1.7;5,5,20.9,106.1,0.9,1.9;6,0,64.4,0.0,-0.2,0.0;6,1,63.8,-18.4,-0.4,0.3;6,2,76.9,16.8,0.9,-1.6;6,3,-115.7,48.8,1.2,-0.4;6,4,-40.9,-59.8,-0.9,0.9;6,5,14.9,10.9,0.3,0.7;6,6,-60.7,72.7,0.9,0.9;7,0,79.5,0.0,-0.0,0.0;7,1,-77.0,-48.9,-0.1,0.6;7,2,-8.8,-14.4,-0.1,0.5;7,3,59.3,-1.0,0.5,-0.8;7,4,15.8,23.4,-0.1,0.0;7,5,2.5,-7.4,-0.8,-1.0;7,6,-11.1,-25.1,-0.8,0.6;7,7,14.2,-2.3,0.8,-0.2;8,0,23.2,0.0,-0.1,0.0;8,1,10.8,7.1,0.2,-0.2;8,2,-17.5,-12.6,0.0,0.5;8,3,2.0,11.4,0.5,-0.4;8,4,-21.7,-9.7,-0.1,0.4;8,5,16.9,12.7,0.3,-0.5;8,6,15.0,0.7,0.2,-0.6;8,7,-16.8,-5.2,-0.0,0.3;8,8,0.9,3.9,0.2,0.2;9,0,4.6,0.0,-0.0,0.0;9,1,7.8,-24.8,-0.1,-0.3;9,2,3.0,12.2,0.1,0.3;9,3,-0.2,8.3,0.3,-0.3;9,4,-2.5,-3.3,-0.3,0.3;9,5,-13.1,-5.2,0.0,0.2;9,6,2.4,7.2,0.3,-0.1;9,7,8.6,-0.6,-0.1,-0.2;9,8,-8.7,0.8,0.1,0.4;9,9,-12.9,10.0,-0.1,0.1;10,0,-1.3,0.0,0.1,0.0;10,1,-6.4,3.3,0.0,0.0;10,2,0.2,0.0,0.1,-0.0;10,3,2.0,2.4,0.1,-0.2;10,4,-1.0,5.3,-0.0,0.1;10,5,-0.6,-9.1,-0.3,-0.1;10,6,-0.9,0.4,0.0,0.1;10,7,1.5,-4.2,-0.1,0.0;10,8,0.9,-3.8,-0.1,-0.1;10,9,-2.7,0.9,-0.0,0.2;10,10,-3.9,-9.1,-0.0,-0.0;11,0,2.9,0.0,0.0,0.0;11,1,-1.5,0.0,-0.0,-0.0;11,2,-2.5,2.9,0.0,0.1;11,3,2.4,-0.6,0.0,-0.0;11,4,-0.6,0.2,0.0,0.1;11,5,-0.1,0.5,-0.1,-0.0;11,6,-0.6,-0.3,0.0,-0.0;11,7,-0.1,-1.2,-0.0,0.1;11,8,1.1,-1.7,-0.1,-0.0;11,9,-1.0,-2.9,-0.1,0.0;11,10,-0.2,-1.8,-0.1,0.0;11,11,2.6,-2.3,-0.1,0.0;12,0,-2.0,0.0,0.0,0.0;12,1,-0.2,-1.3,0.0,-0.0;12,2,0.3,0.7,-0.0,0.0;12,3,1.2,1.0,-0.0,-0.1;12,4,-1.3,-1.4,-0.0,0.1;12,5,0.6,-0.0,-0.0,-0.0;12,6,0.6,0.6,0.1,-0.0;12,7,0.5,-0.1,-0.0,-0.0;12,8,-0.1,0.8,0.0,0.0;12,9,-0.4,0.1,0.0,-0.0;12,10,-0.2,-1.0,-0.1,-0.0;12,11,-1.3,0.1,-0.0,0.0;12,12,-0.7,0.2,-0.1,-0.1'.split(';').map(l=>l.split(',').map(Number));
function geomag(lat,lng,date=new Date(),h=0){
  lat=Math.max(-89.99,Math.min(89.99,lat)); const y=date.getUTCFullYear(), t=y+(date-Date.UTC(y,0,1))/(Date.UTC(y+1,0,1)-Date.UTC(y,0,1))-2025, a=6378.137, e2=.00669437999014, f=lat*RAD, N=a/Math.sqrt(1-e2*Math.sin(f)**2);
  const p=(N+h)*Math.cos(f), z=(N*(1-e2)+h)*Math.sin(f), r=Math.hypot(p,z), c=z/r, s=p/r, psi=Math.asin(c);   // c, s: cosine and sine of the angle from the pole
  const P=[[1]], D=[[0]]; for(let n=1;n<=12;n++){ P[n]=[]; D[n]=[]; for(let m=0;m<=n;m++){
    if(m===n){ const k=n===1?1:Math.sqrt(1-1/(2*n)); P[n][n]=k*s*P[n-1][n-1]; D[n][n]=k*(s*D[n-1][n-1]+c*P[n-1][n-1]); }
    else { const k=Math.sqrt(n*n-m*m), q=n-2>=m?Math.sqrt((n-1)**2-m*m):0; P[n][m]=((2*n-1)*c*P[n-1][m]-(q?q*P[n-2][m]:0))/k; D[n][m]=((2*n-1)*(c*D[n-1][m]-s*P[n-1][m])-(q?q*D[n-2][m]:0))/k; } } }
  let X=0,Y=0,Z=0; for(const [n,m,g0,h0,g1,h1] of COF){ const g=g0+t*g1, H=h0+t*h1, q=(6371.2/r)**(n+2), cm=Math.cos(m*lng*RAD), sm=Math.sin(m*lng*RAD), v=g*cm+H*sm; X+=q*v*D[n][m]; Y+=q*m*(g*sm-H*cm)*P[n][m]/s; Z-=q*(n+1)*v*P[n][m]; }
  const d=psi-f, x=X*Math.cos(d)-Z*Math.sin(d), w=X*Math.sin(d)+Z*Math.cos(d), b=Math.hypot(x,Y); return [Math.atan2(Y,x)/RAD,Math.atan2(w,b)/RAD,Math.hypot(b,w)/1000]; }

/* ---------- the direction of the phone ---------- */
let reading='', absolute=false, turn=null;
function matrix(al,be,ga){ const a=al*RAD,b=be*RAD,g=ga*RAD,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
  return [ca*cg-sa*sb*sg,-sa*cb,ca*sg+sa*sb*cg,sa*cg+ca*sb*sg,ca*cb,sa*sg-ca*sb*cg,-cb*sg,sb,cb*cg]; }
/* a page held sideways: its own right and top, not the phone's */
function upright(R){ const o=mod(screen.orientation?.angle??window.orientation??0), col=(i,k)=>[k*R[i],k*R[i+3],k*R[i+6]], [x,y]=o===90?[col(1,-1),col(0,1)]:o===180?[col(0,-1),col(1,-1)]:o===270?[col(1,1),col(0,-1)]:[col(0,1),col(1,1)]; return [x[0],y[0],R[2],x[1],y[1],R[5],x[2],y[2],R[8]]; }
function moved(e){ if(e.alpha===null||e.beta===null) return; const ios=typeof e.webkitCompassHeading==='number'; if(!ios&&!e.absolute&&e.type!=='deviceorientationabsolute') return;
  if(e.type==='deviceorientationabsolute') absolute=true; else if(absolute) return;   // some browsers send both
  let al=e.alpha, acc=2;   // a browser does not tell how well the sensor is calibrated, nor the strength of the field: never the full mark
  if(ios){ if(e.webkitCompassHeading<0||e.webkitCompassAccuracy<0) return; if(e.webkitCompassAccuracy>25) acc=1; const R=matrix(al,e.beta,e.gamma), flat=Math.hypot(R[1],R[4]);
    // an iPhone's alpha starts anywhere; its compass tells by how much. Learned while the phone lies fairly flat, then kept
    if(flat>.7||turn===null){ const d=((e.webkitCompassHeading-Math.atan2(R[1],R[4])/RAD+540)%360+360)%360-180; turn=turn===null?d:turn+(((d-turn+540)%360+360)%360-180)*.1; } al-=turn; }
  reading=[acc,0,0,...upright(matrix(al,e.beta,e.gamma))].join(); }
addEventListener('deviceorientationabsolute',moved); addEventListener('deviceorientation',moved);

/* ---------- pictures, sharing, printing ---------- */
const bytes=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)), picture=(n,b)=>new File([bytes(b)],n,{type:'image/jpeg'});
const down=(n,b)=>{ const u=URL.createObjectURL(picture(n,b)), a=document.createElement('a'); a.href=u; a.download=n; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),60000); };
const T={te:['దిక్సూచి ప్రారంభించు','వచనం కాపీ అయింది'],en:['Start the compass','Text copied'],hi:['कंपास शुरू करें','टेक्स्ट कॉपी हो गया'],kn:['ದಿಕ್ಸೂಚಿ ಪ್ರಾರಂಭಿಸಿ','ಪಠ್ಯ ನಕಲಾಗಿದೆ'],ta:['திசைகாட்டியைத் தொடங்கு','உரை நகலெடுக்கப்பட்டது']}, word=i=>(T[document.documentElement.lang]||T.te)[i];
const say=t=>{ const e=document.getElementById('toast'); e.textContent=t; e.classList.add('on'); setTimeout(()=>e.classList.remove('on'),3000); };
window.Android={ sensor:()=>reading, hasCompass:()=>true, geomag:(la,lo)=>geomag(la,lo).join(), cameraFov:()=>0, tick:ms=>{ try{ navigator.vibrate?.(ms); }catch(e){} }, setNoApp(){},
  setBars(c){ document.querySelector('meta[name=theme-color]')?.setAttribute('content',c); document.documentElement.style.background=c; }, saveImage:down,
  shareImage(n,b,text){ const d={files:[picture(n,b)],text}; if(navigator.canShare?.(d)) navigator.share(d).catch(()=>{}); else down(n,b); },
  share(text){ if(navigator.share) navigator.share({text}).catch(()=>{}); else navigator.clipboard?.writeText(text).then(()=>say(word(1)),()=>{}); },
  print(title){ const old=document.title; document.title=title; print(); document.title=old; } };
window.webGeomag=geomag;

/* ---------- the page in a browser ---------- */
/* links to other sites open beside the compass, not in its place */
document.addEventListener('click',e=>{ const a=e.target.closest?.('a[href^="http"]'); if(a){ a.target='_blank'; a.rel='noopener'; } },true);
document.addEventListener('visibilitychange',()=>{ if(document.hidden) window.appPause?.(); else { window.appResume?.(); awake(); } });
let lock=null; const awake=()=>{ if(navigator.wakeLock&&(!lock||lock.released)) navigator.wakeLock.request('screen').then(l=>{ lock=l; }).catch(()=>{}); }; addEventListener('pointerup',awake);
/* the browser's Back key closes a sheet or returns to the compass first */
history.pushState({in:1},''); addEventListener('popstate',()=>{ if(window.appBack?.()) history.pushState({in:1},''); else history.back(); });
/* an iPhone gives its sensor only after a touch */
const ask=window.DeviceOrientationEvent?.requestPermission; if(ask) addEventListener('DOMContentLoaded',()=>setTimeout(()=>{ if(reading||!navigator.maxTouchPoints) return;   // the sensor already speaks, or there is none
  const b=document.createElement('button'); b.id='wake'; b.className='key gold'; const name=()=>{ b.textContent=word(0); }; name(); new MutationObserver(name).observe(document.documentElement,{attributes:true,attributeFilter:['lang']}); b.onclick=()=>{ ask.call(DeviceOrientationEvent).catch(()=>{}).then(()=>b.remove()); }; document.body.append(b); const t=setInterval(()=>{ if(reading||!b.isConnected){ b.remove(); clearInterval(t); } },500); },1500));
if('serviceWorker' in navigator&&isSecureContext) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
