/* What can be built on a plot: the largest house the local rule leaves room for, the floors and flats that fit in it, and its Vastu.
   Only arithmetic, no screen: tested by tools/calctest.mjs. Metres and square metres throughout; x east, y north; bearings from true north. */
import {ROOMS,ZONES} from './data.js';
import {LAWS,GENERAL} from './laws.js';
import {RAD,mod,signed,padaAt} from './core.js';
import {family,flats,hallShare,fits,smallest,biggest} from './rooms.js';

/* ---------- the rule of the place ---------- */
/* place: {cc:'in', state, city:[names], area:[names of the district]}; the most exact entry wins. `not` = towns with a stricter rule of their own */
/* an address as the map service gives it. Inside some cities (Ahmedabad) it names only the district */
export const placeOf=a=>({cc:a.country_code,state:a.state||a.region||a.province||a.city,city:[a.city,a.town].filter(Boolean).concat(a.city||a.town||a.village?[]:a.state_district||[]),area:[a.municipality,a.county,a.state_district,a.city_district,a.village].filter(Boolean)});
export const lawOf=place=>lawsOf(place)[0]||GENERAL;
export function lawsOf(place){
  if(!place) return []; const low=s=>String(s||'').toLowerCase(), names=(place.city||[]).map(low), all=names.concat((place.area||[]).map(low)), has=(l,w)=>l.some(c=>w.some(n=>n.includes(low(c)))), st=low(place.state);
  const fit=LAWS.filter(l=>l.cc===place.cc&&(!l.state||l.state.some(s=>low(s)===st))&&(!l.city||has(l.city,names))&&(!l.area||has(l.area,all))&&!has(l.not||[],all));
  const rank=l=>(l.city||l.area?2:0)+(l.state?1:0), top=Math.max(...fit.map(rank)); return fit.filter(l=>rank(l)===top); }
/* does the table reach a plot of this size? */
export const covers=(law,area)=>area>=(law.min||0)&&area<=law.bands.at(-1).max;
const by=(v,road)=>Array.isArray(v)?(v.find(([w])=>road<=w)||v.at(-1))[1]:v;
/* the figures for this plot and road; own = what the user has entered, which goes before the table */
export function limits(law,area,road,own={},dim={w:Math.sqrt(area),d:Math.sqrt(area)}){
  if(!covers(law,area)) law=GENERAL; const b=law.bands.find(x=>area<=x.max)||law.bands.at(-1);
  const one=x=>{ const g=k=>own[k]??by(x[k]??b[k]??null,road), height=own.floors!=null?null:by(x.height??null,road), f=own.floors??by(x.floors??null,road)??(height?Math.max(1,Math.floor(height/3)):1);
    const wide=(x.wide||b.wide||[]).find(([w])=>dim.w<=w), pc=(x.pct||b.pct), gfa=x.gfa||b.gfa, sp=(k,i,len)=>own[k]!=null?own[k]:pc?len*pc[i]/100:k==='side'&&wide?wide[1]:g(k)||0;
    const far=own.far==null&&gfa?Math.min(g('far')||99,(gfa[0]*area+gfa[1])/area):g('far'), lane=law.widen&&own.front==null?Math.max(0,(law.widen-road)/2):0;   // land given up for the road
    return {far,cover:g('cover'),floors:f,height,lane,front:sp('front',0,dim.d)+lane,rear:sp('rear',1,dim.d),side:sp('side',2,dim.w),side2:own.side!=null?0:x.side2||0,sides:own.side!=null?2:wide?wide[2]:x.sides??b.sides??2}; };
  const all=[one(b),...(own.floors!=null||own.front!=null?[]:(b.alts||[]).map(one))].sort((a,c)=>a.floors-c.floors||a.side-c.side);
  return {all,units:by(b.units??null,road),each:b.each||null,flatRoad:b.flatRoad||0,houses:law.houses||false,flatSide:own.side==null&&Math.min(dim.w,dim.d)>10&&b.flatSide||0,law,open:own.front!=null||b.front!==null,floors:all.at(-1).floors,far:all.at(-1).far,cover:all[0].cover,for:n=>all.find(x=>x.floors>=n)||all.at(-1)}; }

/* ---------- the ground ---------- */
export function ground(pts){
  const n=pts.length, la=pts.reduce((t,p)=>t+p[0],0)/n, lo=pts.reduce((t,p)=>t+p[1],0)/n, ky=111132.95-559.85*Math.cos(2*la*RAD), kx=111412.84*Math.cos(la*RAD)-93.5*Math.cos(3*la*RAD);
  let q=pts.map(p=>[(p[1]-lo)*kx,(p[0]-la)*ky]), a=0; q.forEach((p,i)=>{ const r=q[(i+1)%n]; a+=p[0]*r[1]-r[0]*p[1]; }); if(a<0) q.reverse();   // counter-clockwise
  const sides=q.map((p,i)=>{ const r=q[(i+1)%n], len=Math.hypot(r[0]-p[0],r[1]-p[1])||1e-9, nx=(r[1]-p[1])/len, ny=-(r[0]-p[0])/len; return {a:p,b:r,len,n:[nx,ny],face:mod(Math.atan2(nx,ny)/RAD)}; });
  return {q,area:Math.abs(a)/2,sides}; }
const inside=(q,x,y)=>{ let c=false; for(let i=0,j=q.length-1;i<q.length;j=i++){ const [a,b]=q[i],[p,r]=q[j]; if((b>y)!==(r>y)&&x<(p-a)*(y-b)/(r-b)+a) c=!c; } return c; };
const far2=(s,x,y)=>{ const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],t=Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/(dx*dx+dy*dy))); return Math.hypot(x-s.a[0]-t*dx,y-s.a[1]-t*dy); };
const ne=b=>Math.cos((b-45)*RAD);   // 1 towards the north-east, -1 towards the south-west

/* the open space each side must keep: front, back, and one or both flanks (a single one is left on the north or east) */
export function setbacks(g,front,L){
  const kind=g.sides.map(s=>{ const d=Math.abs(signed(s.face,g.sides[front].face)); return d<45?'front':d>135?'rear':'side'; });
  const flank=g.sides.map((s,i)=>kind[i]==='side'?ne(s.face):-9), best=flank.indexOf(Math.max(...flank)), group=i=>Math.abs(signed(g.sides[i].face,g.sides[best].face))<60;
  return kind.map((k,i)=>k==='side'?(L.side2&&group(i)?L.side2:L.sides===0?0:L.sides===1&&!group(i)?0:L.side):L[k]); }

/* the largest rectangle, square to the road, that keeps those spaces. u runs left to right seen from the road, v inwards */
export function largest(g,front,back){
  const f=g.sides[front], v=[-f.n[0],-f.n[1]], u=[v[1],-v[0]], P=g.q.map(p=>[p[0]*u[0]+p[1]*u[1],p[0]*v[0]+p[1]*v[1]]);
  const m=(i,k)=>k(...P.map(p=>p[i])), U0=m(0,Math.min),U1=m(0,Math.max),V0=m(1,Math.min),V1=m(1,Math.max), s=Math.max(U1-U0,V1-V0)/160, nu=Math.floor((U1-U0)/s+1e-6), nv=Math.floor((V1-V0)/s+1e-6);
  const h=new Array(nu).fill(0); let best={a:0};
  for(let j=0;j<nv;j++){ for(let i=0;i<nu;i++){ const a=U0+(i+.5)*s,b=V0+(j+.5)*s,x=a*u[0]+b*v[0],y=a*u[1]+b*v[1]; h[i]=inside(g.q,x,y)&&g.sides.every((e,k)=>!back[k]||far2(e,x,y)>=back[k])?h[i]+1:0; }
    const st=[]; for(let i=0;i<=nu;i++){ const H=i<nu?h[i]:0; let at=i; while(st.length&&st.at(-1)[1]>=H){ const [k,z]=st.pop(); at=k; const a=(i-k)*z; if(a>best.a) best={a,i0:k,i1:i,j1:j+1,j0:j+1-z}; } if(H) st.push([at,H]); } }
  const r=best.a?{u0:U0+best.i0*s,u1:U0+best.i1*s,v0:V0+best.j0*s,v1:V0+best.j1*s}:{u0:0,u1:0,v0:0,v1:0};
  return {...r,u,v,xy:(a,b)=>[a*u[0]+b*v[0],a*u[1]+b*v[1]]}; }
const W=r=>r.u1-r.u0, D=r=>r.v1-r.v0; export const size=r=>({w:W(r),d:D(r),a:W(r)*D(r)});
const bear=d=>mod(Math.atan2(d[0],d[1])/RAD);
/* a smaller house stands in the south-west of the space it has, so that the north and east stay open */
export function shrink(r,area){ const w=W(r),d=D(r); if(w*d<=area+1e-6) return r; const lo=Math.min(w,d); let a=w,b=d; if(area/lo>=lo){ if(w>d) a=area/d; else b=area/w; } else a=b=Math.sqrt(area);
  const o={...r}; if(ne(bear(r.u))<0) o.u0=r.u1-a; else o.u1=r.u0+a; if(ne(bear(r.v))<0) o.v0=r.v1-b; else o.v1=r.v0+b; return o; }

/* the house in its own frame: x to the east, y to the north, as nearly as its walls allow */
export function frame(r){ const near=(d,b)=>Math.abs(signed(bear(d),b)), U=r.u,V=r.v,m=d=>[-d[0],-d[1]], l=[['u',1,U],['u',-1,m(U)],['v',1,V],['v',-1,m(V)]], pick=b=>l.reduce((a,c)=>near(c[2],b)<near(a[2],b)-1e-9?c:a), X=pick(90), Y=l.filter(c=>c[0]!==X[0]).reduce((a,c)=>near(c[2],0)<near(a[2],0)?c:a);
  const to=(ax,t)=>ax[0]==='u'?(ax[1]>0?r.u0+t:r.u1-t):(ax[1]>0?r.v0+t:r.v1-t), side=Y[0]==='v'?(Y[1]>0?'S':'N'):(X[1]>0?'W':'E');
  return {W:X[0]==='u'?W(r):D(r),H:Y[0]==='u'?W(r):D(r),tilt:signed(bear(Y[2]),0),e:side,uv:(x,y)=>{ const o={}; o[X[0]]=to(X,x); o[Y[0]]=to(Y,y); return [o.u,o.v]; }}; }
/* sides of the house with open air before them */
const open=(g,r,F)=>[...'NESW'].filter(s=>{ if(s===F.e) return true; const [x,y]={N:[F.W/2,F.H+.55],S:[F.W/2,-.55],E:[F.W+.55,F.H/2],W:[-.55,F.H/2]}[s], p=r.xy(...F.uv(x,y)); return inside(g.q,p[0],p[1]); }).join('');

/* ---------- what fits: only what has a proper plan (rooms.js) ---------- */
export const HOMES=[{k:'rk',beds:0},{k:'b1',beds:1},{k:'b2',beds:2},{k:'b3',beds:3},{k:'b4',beds:4}].map(h=>({...h,a:smallest[h.beds]}));
const kind=n=>HOMES[Math.min(4,n)];
/* least footprint that carries so many floors sensibly */
export const NEED=n=>n<=1?18:n===2?24:n===3?30:n===4?60:n===5?90:n<=7?130:200;
const OWN=[0,165,115,105];   // a family does not need a larger floor; the rest stays a garden

/* a plot that stands well off the true directions may have no plan with every room in a good place: then the nearest to it */
export function plan(q){ const R=work(q,false); if(R.opts.length||R.no[0]?.why==='small') return R; const S=work(q,true); return S.opts.length?{...S,soft:true}:R; }
function work({pts,front=0,road=9,law,own={},stilt=true,off=0},soft){
  const g=ground(pts), f=g.sides[front], along=g.q.map(p=>p[0]*f.n[1]-p[1]*f.n[0]), deep=g.q.map(p=>p[0]*f.n[0]+p[1]*f.n[1]), gap=l=>Math.max(...l)-Math.min(...l), L=limits(law,g.area,road,own,{w:gap(along),d:gap(deep)}), opts=[], no=[];
  const base=(n,flat)=>{ let l=L.for(n); if(flat&&l.side<flat) l={...l,side:flat,sides:1}; const r=largest(g,front,setbacks(g,front,l)); let a=size(r).a; if(l.cover) a=Math.min(a,g.area*l.cover/100); if(l.far) a=Math.min(a,g.area*l.far/n); return {l,r:shrink(r,a)}; };
  const memo={}, at=n=>memo[n]||=base(n), max=L.floors, one=at(1), s1=size(one.r), slim=r=>Math.min(W(r),D(r)), park=stilt&&L.law.stilt!=null&&g.area>=L.law.stilt;
  if(s1.a<18||slim(one.r)<2.4) return {g,L,opts,no:[{why:'small',a:s1.a,w:slim(one.r)}],house:one.r,park,law};
  const facts=(n,b)=>({floors:n,floor:size(b.r).a,total:size(b.r).a*n,r:b.r,l:b.l}), cannot=(n,a)=>no.push(a<NEED(n)?{why:'thin',n,need:NEED(n)}:{why:'shape',n});
  const list=[...new Set([1,2,3,4,5,max])].filter(n=>n>=1&&n<=max).sort((a,b)=>a-b);
  for(const n of list){ const b=at(n), z=size(b.r); if(z.a<NEED(n)||slim(b.r)<(n>3?5:2.4)){ no.push({why:'thin',n,need:NEED(n)}); continue; } let some=false;
    if(n<=3){ let got=null; for(const f of [1,.84,.7]){ const r=shrink(b.r,Math.min(OWN[n],z.a)*f), F=frame(r), o={...F,off,ext:open(g,r,F),floors:n,soft}, set=[]; if(f<1&&F.W*F.H<62) break; if(n===1){ for(const beds of [4,3,2,1,0]) if(set.length<3&&fits(beds,F.W*F.H)){ const p=family({...o,beds}); if(p) set.push(p); } } else { const p=family(o); if(p) set.push(p); }
        if(set.length){ const s=hallShare(set[0])+(set[0].levels[0].door?.p?0:.3), few=got&&set[0].beds<got.set[0].beds; if(!got||!few&&s<got.s-.02) got={s,r,F,set}; if(s<=.49) break; } }
      if(got&&n>1&&got.F.W*got.F.H>=45&&hallShare(got.set[0])>.58) got=null;   // several floors of little but hall: not a house to offer
      if(got){ const {r,F,set}=got; some=true; opts.push({...facts(n,{...b,r}),F,kind:'own',home:kind(set[0].beds),beds:set[0].beds,set,mix:set.map(p=>[1,kind(p.beds)]),most:z.a*n}); } }
    if(n>1&&(L.houses||L.units===1||road<L.flatRoad)){ if(!no.some(x=>['one','road','flats'].includes(x.why))) no.push(L.houses?{why:'flats'}:L.units===1?{why:'one'}:{why:'road',need:L.flatRoad}); if(!some&&n<=3) cannot(n,z.a); continue; }
    if(n>1){ const q=L.flatSide?base(n,L.flatSide):b, F=frame(q.r), o={...F,off,ext:open(g,q.r,F),lift:n>3,soft}, A=F.W*F.H, set=[], cap=Math.min(L.each||8,Math.floor((L.units||999)/n)); if(!cap){ no.push({why:'units',n,max:L.units}); continue; }
      if(slim(q.r)>=(n>3?5:2.4)) for(const beds of [4,3,2,1,0]){ if(set.length>2||!beds&&set.length) break; const top=Math.min(cap,Math.floor(A*.93/smallest[beds])), low=Math.max(1,Math.ceil(A*.8/biggest[beds])-1); for(let k=top;k>=low;k--){ if(set.some(p=>p.k>=k)) break; const p=flats({...o,k,beds}); if(p){ set.push({...p,k,beds}); break; } } }
      if(set.length){ some=true; opts.push({...facts(n,q),F,kind:'flats',set,mix:set.map(p=>[p.k,kind(p.beds)])}); } }
    if(!some) cannot(n,z.a); }
  for(const n of [2,3,4,5]) if(n>max&&!no.some(x=>x.n===n)) no.push({why:'law',n,max});
  const top=Math.max(-1,...opts.flatMap(o=>o.mix.map(m=>m[1].beds))), nx=HOMES.find(h=>h.beds===top+1); if(nx) no.push(s1.a<nx.a?{why:'beds',home:nx,need:nx.a}:{why:'width',home:nx});
  return {g,L,opts,no,house:one.r,park,law,front}; }

/* the drawing of one floor in the house's own frame: homes with rooms, doors and windows, and what they share */
export function floorPlan(o,floor=0,which=0){ const p=o.set[Math.min(which,o.set.length-1)]; return o.kind==='own'?{homes:[p.levels[floor]],core:[]}:{homes:p.units,core:p.core}; }
export const roomArea=r=>(r.x1-r.x0)*(r.y1-r.y0);
/* the good padas for the main door on the road side, as distances from the left end of the wall seen from the road */
export function doors(o,which=0){ if(o.kind!=='own') return []; const h=o.set[which].levels[0], F=o.F, x=t=>F.uv(...({N:[t,F.H],S:[t,0],E:[F.W,t],W:[0,t]}[F.e]))[0]-o.r.u0; return h.doors.filter(d=>d.p).map(d=>{ const l=[x(d.from),x(d.to)].sort((a,b)=>a-b); return {p:d.p,from:l[0],to:l[1],u:o.r.u0+x(d.at)}; }); }
/* the best directions of a thing outside or on the roof */
export const bestZones=id=>{ const r=ROOMS.find(x=>x.id===id); return ZONES.filter((z,i)=>i%2===0&&r.q[z.k]==='good'); };
/* the door of a flat: its side and the pada it falls in, from the middle of the flat */
export const doorOf=(u,tilt,off)=>{ const d=u.door; if(!d) return null; const x=d.e==='E'?u.W:d.e==='W'?0:d.at, y=d.e==='N'?u.H:d.e==='S'?0:d.at, a=mod(Math.atan2(x-u.W/2,y-u.H/2)/RAD+tilt); return {side:d.e,p:d.p||padaAt(a,off)}; };
