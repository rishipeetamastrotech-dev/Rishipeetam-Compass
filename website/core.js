/* The arithmetic of the compass. No screen, no phone: tested by tools/calctest.mjs. */
import {PADAS,ZONES} from './data.js';
export const RAD=Math.PI/180;
export const mod=(a,n=360)=>((a%n)+n)%n;
export const signed=(a,b)=>mod(a-b+180)-180;              // from b to a; a right turn is positive
export const d1=a=>mod(Math.round(a*10)/10).toFixed(1);
export const dms=a=>{ const m=Math.round(mod(a)*60)%21600; return `${Math.floor(m/60)}° ${String(m%60).padStart(2,'0')}′`; };
export const r2=n=>Math.round(n*100)/100;

/* off: 0 = Shikhi begins at 45° (Rishipeetam); -5.625 = each pada is centred, Soma on 0° */
export const padaStart=(n,off=0)=>mod(45+(n-1)*11.25+off);
export const padaAt=(deg,off=0)=>PADAS[Math.min(31,Math.floor(mod(deg-45-off)/11.25))];
export const zoneAt=deg=>ZONES[Math.floor(mod(deg+11.25)/22.5)%16];
export function work(deg,off=0){
  const p=padaAt(deg,off), z=zoneAt(deg), a0=padaStart(p.n,off), into=mod(deg-a0), edge=Math.min(into,11.25-into);
  let best=null;
  if(p.q!=='good') for(const x of PADAS){ if(x.q!=='good') continue; const b=padaStart(x.n,off), r=mod(b-deg), l=mod(deg-b-11.25), turn=r<l?r:-l;
    if(!best||Math.abs(turn)<Math.abs(best.turn)) best={p:x,turn}; }
  return {p,z,a0,into,edge,fromMid:signed(deg,z.deg),best};
}
/* mean direction and its scatter (degrees) */
export function mean(list){
  if(!list.length) return null;
  const x=list.reduce((t,d)=>t+Math.cos(d*RAD),0)/list.length, y=list.reduce((t,d)=>t+Math.sin(d*RAD),0)/list.length, m=mod(Math.atan2(y,x)/RAD);
  return {m,sd:Math.sqrt(list.reduce((t,d)=>t+signed(d,m)**2,0)/list.length),spread:Math.max(...list.map(d=>Math.abs(signed(d,m))))};
}

/* The sun's true azimuth and height (degrees); good to a few hundredths of a degree. */
export function sun(date,lat,lng){
  const T=(date.getTime()/86400000+2440587.5-2451545)/36525;
  const L=mod(280.46646+T*(36000.76983+T*.0003032)), M=(357.52911+T*(35999.05029-.0001537*T))*RAD;
  const C=Math.sin(M)*(1.914602-T*(.004817+.000014*T))+Math.sin(2*M)*(.019993-.000101*T)+Math.sin(3*M)*.000289;
  const om=(125.04-1934.136*T)*RAD, lam=(L+C-.00569-.00478*Math.sin(om))*RAD;
  const eps=(23.439291-T*.0130042+.00256*Math.cos(om))*RAD;
  const dec=Math.asin(Math.sin(eps)*Math.sin(lam)), ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam))/RAD;
  const gst=mod(280.46061837+360.98564736629*36525*T);
  const H=(gst+lng-ra)*RAD, f=lat*RAD;
  const alt=Math.asin(Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(H));
  const az=mod(Math.atan2(-Math.sin(H),Math.tan(dec)*Math.cos(f)-Math.sin(f)*Math.cos(H))/RAD);
  return {az,alt:alt/RAD};
}

/* The attitude of the phone. R turns phone axes (x right, y top, z out of the screen) into east, north, up. */
export function attitude(R){
  const lean=Math.acos(Math.max(-1,Math.min(1,R[8])))/RAD;
  return {top:mod(Math.atan2(R[1],R[4])/RAD), cam:mod(Math.atan2(-R[2],-R[5])/RAD), camAlt:Math.asin(Math.max(-1,Math.min(1,-R[8])))/RAD,
    pitch:Math.asin(Math.max(-1,Math.min(1,-R[7])))/RAD, roll:Math.atan2(-R[6],R[8])/RAD, lean};
}
/* Where a direction (azimuth from the same north as R, height) falls on the camera picture; f in pixels. */
export function project(R,az,alt,f,cx,cy){
  const a=az*RAD,h=alt*RAD, e=Math.sin(a)*Math.cos(h), n=Math.cos(a)*Math.cos(h), u=Math.sin(h);
  const x=R[0]*e+R[3]*n+R[6]*u, y=R[1]*e+R[4]*n+R[7]*u, z=R[2]*e+R[5]*n+R[8]*u;
  return z>-.12?null:[cx+f*x/-z, cy-f*y/-z];
}

/* How far a reading can be trusted, 0-100, and why not. exp = the earth's own field at this place. */
export function trust({acc=3,field=0,dip=null,lean=0,upright=false,jitter=0,exp=null}){
  let s=100; const why=[];
  if(acc<=1){ s-=40; why.push('cal'); } else if(acc===2){ s-=15; why.push('cal'); }
  if(field>0){ const off=exp?Math.abs(field-exp.f)/exp.f:field<25?(25-field)/25:field>65?(field-65)/65:0;
    if(off>.12){ s-=Math.min(55,8+off*110); why.push('iron'); } }
  if(exp&&dip!==null&&field>0){ const off=Math.abs(dip-exp.i); if(off>7){ s-=Math.min(35,off*1.2); if(!why.includes('iron')) why.push('iron'); } }
  if(!upright&&lean>8){ s-=Math.min(25,(lean-8)*1.2); why.push('level'); }
  if(jitter>1.5){ s-=Math.min(20,jitter*4); why.push('still'); }
  s=Math.max(5,Math.round(s)); return {s,q:s>=80?'good':s>=55?'mid':'bad',why};
}

/* A plot from its corners. pts: [lat,lng]. Sides carry the true direction they face, outwards. */
export function plot(pts){
  const n=pts.length; if(n<3) return null;
  const la=pts.reduce((t,p)=>t+p[0],0)/n, lo=pts[0][1], ky=111132.95-559.85*Math.cos(2*la*RAD), kx=111412.84*Math.cos(la*RAD)-93.5*Math.cos(3*la*RAD);
  const q=pts.map(p=>[(p[1]-lo)*kx,(p[0]-la)*ky]), c=centroid(q);
  const sides=q.map((a,i)=>{ const b=q[(i+1)%n], br=Math.atan2(b[0]-a[0],b[1]-a[1])/RAD;
    return {len:Math.hypot(b[0]-a[0],b[1]-a[1]),face:mod(br+(c.a>0?90:-90))}; });
  return {area:Math.abs(c.a),centre:[la+c.y/ky,lo+c.x/kx],sides};
}
export function centroid(q){
  let a=0,x=0,y=0; const [ox,oy]=q[0];
  q.forEach(([x0,y0],i)=>{ const [x1,y1]=q[(i+1)%q.length], X0=x0-ox,Y0=y0-oy,X1=x1-ox,Y1=y1-oy, k=X0*Y1-X1*Y0; a+=k/2; x+=(X0+X1)*k; y+=(Y0+Y1)*k; });
  return Math.abs(a)<1e-9?{a:0,x:q.reduce((t,p)=>t+p[0],0)/q.length,y:q.reduce((t,p)=>t+p[1],0)/q.length}:{a,x:ox+x/(6*a),y:oy+y/(6*a)};
}
