/* The instrument in three dimensions. It knows nothing of sensors or padas: it is told what to show. */
import * as T from './lib/three.module.min.js';
import {drawDial,RINGS,THEMES,QL,PURUSHA} from './dial.js';
const R=4.7, RAD=Math.PI/180, near=(a,b,k)=>a+(b-a)*k, wrap=a=>((a+180)%360+360)%360-180;
const outBack=t=>{ t=Math.max(0,Math.min(1,t))-1; return 1+2.1*t*t*t+1.1*t*t; };

export function makeScene(canvas,calm){
  const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  gl.toneMapping=T.ACESFilmicToneMapping; gl.toneMappingExposure=1.12;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(26,1,2,600);
  let silver;
  // the room that the metal reflects: a dark hall with three long windows
  { const room=new T.Scene(), box=(x,y,z,w,h,d,c,k)=>{ const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k)})); m.position.set(x,y,z); room.add(m); };
    const wall=new T.Mesh(new T.SphereGeometry(30,16,12),new T.MeshBasicMaterial({color:0x26304a,side:T.BackSide})); room.add(wall);
    box(-9,14,-6,9,.3,13,'#fff2d6',9); box(12,11,4,3,.3,15,'#ffd9a0',7); box(0,9,17,18,3,.3,'#bcd2ff',4); box(0,-14,0,40,.3,40,'#0a0f1e',1); box(-19,4,2,.3,8,9,'#9fbcff',3);
    const pm=new T.PMREMGenerator(gl); scene.environment=pm.fromScene(room,.035).texture;
    // the silver rim has a room of its own: pale steel walls and cool white windows, so it never takes the colour of the background
    room.clear(); room.add(new T.Mesh(new T.SphereGeometry(30,16,12),new T.MeshBasicMaterial({color:0x8d99a8,side:T.BackSide}))); box(-9,14,-6,9,.3,13,'#ffffff',2.1); box(12,11,4,3,.3,15,'#eef4ff',2.1); box(0,9,17,18,3,.3,'#d5e6ff',2.4); box(-19,4,2,.3,8,9,'#eef5ff',2.4); box(15,3,-12,8,7,.3,'#33455f',1); box(-8,3,18,9,6,.3,'#2c3d56',1);
    silver=pm.fromScene(room,.03).texture; pm.dispose(); }
  const key=new T.DirectionalLight('#fff0cf',2.4), rim=new T.DirectionalLight('#a9c4ff',.9); rim.position.set(6,5,-9); scene.add(key,rim);
  const std=o=>new T.MeshStandardMaterial(o), M={gold:std({color:0xe6b450,metalness:1,roughness:.23}),dull:std({color:0xa97c2c,metalness:1,roughness:.42}),dark:std({color:0x1a3470,metalness:.85,roughness:.38}),
    ruby:std({color:0xd01f2c,metalness:.35,roughness:.16,emissive:0x5a0508}),light:std({color:0xffd98a,metalness:1,roughness:.2,flatShading:true,side:T.DoubleSide}),rubyF:std({color:0xe02a34,metalness:.45,roughness:.22,emissive:0x4a0508,flatShading:true,side:T.DoubleSide}),
    glow:new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}),
    rim:std({color:0xbecbdc,metalness:1,roughness:.25,envMap:silver,envMapIntensity:.95}), line:std({color:0xb89a5a,metalness:.4,roughness:.65,envMapIntensity:.4}),
    face:new T.MeshPhysicalMaterial({color:0xd8d8d8,metalness:1,roughness:1,envMapIntensity:.6,specularIntensity:.12})};
  // the lamp above the dial would burn a white patch on the silver, so only part of its direct glint reaches the rim
  M.rim.onBeforeCompile=p=>{ p.fragmentShader=p.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=.4;'); };
  const art=document.createElement('canvas'), mask=document.createElement('canvas'); art.width=art.height=2048; mask.width=mask.height=1024;
  const tex=c=>{ const t=new T.CanvasTexture(c); t.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy()); return t; };
  const map=tex(art), mr=tex(mask); map.colorSpace=T.SRGBColorSpace; Object.assign(M.face,{map,metalnessMap:mr,roughnessMap:mr});

  const all=new T.Group(), card=new T.Group(), still=new T.Group(); all.add(card,still); scene.add(all);
  /* parts: y = home height, ex = how far it rises when the instrument opens, spin = turns while it closes */
  let parts=[]; const part=(parent,y,ex,spin=0,delay=0)=>{ const g=new T.Group(); parent.add(g); parts.push({g,y,ex,spin,delay,parent}); return g; };
  const mesh=(g,geo,mat,y=0)=>{ const m=new T.Mesh(geo,mat); m.position.y=y; g.add(m); return m; };
  const torus=(g,r,w,y,mat=M.gold)=>{ const m=mesh(g,new T.TorusGeometry(r,w,10,128),mat,y); m.rotation.x=Math.PI/2; return m; };
  const flat=(r0,r1,seg=128,a=0,l=Math.PI*2)=>{ const g=new T.RingGeometry(r0,r1,seg,1,a,l), p=g.attributes.position, uv=g.attributes.uv; for(let i=0;i<p.count;i++) uv.setXY(i,(p.getX(i)/R+1)/2,(p.getY(i)/R+1)/2); g.rotateX(-Math.PI/2); return g; };
  const wall=(r,y0,y1)=>{ const g=new T.CylinderGeometry(r,r,y1-y0,128,1,true); g.translate(0,(y0+y1)/2,0); return g; };

  // what stays still: the casing, the pointer, the level
  { const b=part(still,-1.15,-.5); mesh(b,new T.CylinderGeometry(4.95,4.5,.55,96),M.dark); torus(b,4.9,.03,.24,M.line);
    const z=part(still,0,2.1,0,.34); const prof=[[4.72,-1],[4.96,-1],[5.08,-.78],[5.12,-.1],[5.095,.06],[5.02,.19],[4.92,.24],[4.83,.2],[4.77,.1],[4.72,.02]].map(p=>new T.Vector2(...p));
    mesh(z,new T.LatheGeometry(prof,160),M.rim); torus(z,4.745,.02,.09,M.dark);
    const s=new T.Shape(); s.moveTo(0,-4.5); s.lineTo(-.22,-5.12); s.lineTo(0,-5.01); s.lineTo(.22,-5.12); const geo=new T.ExtrudeGeometry(s,{depth:.13,bevelEnabled:true,bevelSize:.035,bevelThickness:.05,bevelSegments:3}); geo.rotateX(-Math.PI/2); geo.scale(1,1,-1); geo.computeVertexNormals();
    const pm=M.ruby.clone(); pm.side=T.DoubleSide; pm.emissive.set(0xa0101a); mesh(z,geo,pm,.24); }
  const lev=part(still,.62,1.5,0,.3); lev.scale.setScalar(.72); mesh(lev,new T.CylinderGeometry(.5,.56,.16,48),M.dark,-.06); torus(lev,.5,.06,.03); torus(lev,.17,.016,.05,M.gold);
  const bubble=mesh(lev,new T.SphereGeometry(.12,20,16),new T.MeshStandardMaterial({color:0x5fe3a1,emissive:0x1f9c62,roughness:.1,metalness:.1}),.1);
  const beam=mesh(lev,new T.BoxGeometry(.045,.03,1),new T.MeshBasicMaterial({color:0xff4a42,transparent:true,opacity:.92}),.02);

  // a soft picture for glows
  const soft=(()=>{ const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'), g=x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.35,'rgba(255,255,255,.4)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,128,128); return new T.CanvasTexture(c); })();
  const halo=new T.Mesh(new T.PlaneGeometry(19,19),new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})); halo.rotation.x=-Math.PI/2; halo.position.y=-1.7; all.add(halo);
  const N=calm?0:90, dustP=new Float32Array(N*3); for(let i=0;i<N;i++){ const a=Math.random()*7,r=2+Math.random()*6; dustP.set([Math.cos(a)*r,Math.random()*6-1,Math.sin(a)*r],i*3); }
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dustP,3)),new T.PointsMaterial({map:soft,size:.13,color:0xffd98a,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false})); scene.add(dust);
  // the glass: a glint that slides as the phone tilts
  const glint=(()=>{ const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d'); x.beginPath(); x.arc(256,256,250,0,7); x.clip(); const g=x.createLinearGradient(80,40,330,400); g.addColorStop(0,'rgba(255,255,255,.55)'); g.addColorStop(.3,'rgba(255,255,255,.1)'); g.addColorStop(.42,'rgba(255,255,255,0)'); g.addColorStop(.6,'rgba(200,220,255,0)'); g.addColorStop(.66,'rgba(200,220,255,.16)'); g.addColorStop(.74,'rgba(200,220,255,0)'); x.fillStyle=g; x.fillRect(0,0,512,512);
    const m=new T.Mesh(new T.CircleGeometry(4.72,96),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false})); m.rotation.x=-Math.PI/2; m.renderOrder=5; parts.find(p=>p.ex===2.1).g.add(m); m.position.y=.24; m.material.map.center.set(.5,.5); return m; })();
  const fixed=parts.slice();

  // what turns: rebuilt for each kind of dial
  let mode='', look={}, onZone,onPada,sunM,faceM,man; const own=[];
  function build(m){
    own.forEach(g=>{ g.traverse(o=>o.geometry&&o.geometry.dispose()); card.remove(g); }); own.length=0; parts=fixed.slice(); mode=m;
    const e=RINGS[m].map(x=>x*R), n=e.length, H=[.12,-.08,-.3,-.62], well=e[n-1];
    const mk=(...a)=>{ const g=part(card,...a); own.push(g); return g; };
    let g=mk(0,1.35,.6,.22); mesh(g,flat(e[1],e[0]),M.face,H[0]); mesh(g,wall(e[1],H[0]-.24,H[0]),M.dull); torus(g,e[1],.02,H[0],M.line);
    sunM=new T.Group(); mesh(sunM,new T.SphereGeometry(.15,20,14),new T.MeshBasicMaterial({color:0xffd34d})); const sg=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffb52e,blending:T.AdditiveBlending,depthWrite:false})); sg.scale.set(1.3,1.3,1); sunM.add(sg); g.add(sunM);
    faceM=mesh(g,new T.ConeGeometry(.15,.36,4),new T.MeshStandardMaterial({color:0x5fe3a1,emissive:0x1f9c62,roughness:.2}));
    g=mk(0,.75,-.75,.12); mesh(g,flat(e[2],e[1]),M.face,H[1]); mesh(g,wall(e[2],H[1]-.24,H[1]),M.dull); torus(g,e[2],.02,H[1],M.line);
    const hot=w=>new T.MeshBasicMaterial({color:0xffe9b0,transparent:true,opacity:w,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
    const lit=(gr,r0,r1,w,y)=>{ const p=new T.Group(); gr.add(p); mesh(p,flat(r0,r1,24,(90-w/2)*RAD,w*RAD),hot(.2),y+.012); const fr=(a,b)=>mesh(p,flat(a,b,24,(90-w/2)*RAD,w*RAD),hot(.95),y+.02); fr(r1-.07,r1); fr(r0,r0+.05); for(const s of [-1,1]) mesh(p,flat(r0,r1,1,(90+s*(w/2-.35)-.35)*RAD,.7*RAD),hot(.95),y+.02); return p; };
    const pads=m==='p32'||m==='d45'; onPada=pads?lit(g,e[2],e[1],11.25,H[1]):null; onZone=m==='z16'?lit(g,e[2],e[1],22.5,H[1]):m==='dir'?lit(g,e[2],e[1],45,H[1]):null;
    if(n>3){ g=mk(0,.3,.5,.06); mesh(g,flat(e[3],e[2]),M.face,H[2]); mesh(g,wall(e[3],H[3],H[2]),M.dull); torus(g,e[3],.02,H[2],M.line); if(m==='p32') onZone=lit(g,e[3],e[2],22.5,H[2]); }
    g=mk(0,-.4,0,0); mesh(g,flat(0,well,96),M.face,H[3]);
    if(m!=='d45'){ // the Vastu Purusha, a constellation above the mandala
      man=new T.Group(); const s=well*.7, P=([x,y])=>new T.Vector3(x*s,0,-y*s);
      PURUSHA.lines.forEach(([a,b])=>{ const p=P(PURUSHA.points[a]),q=P(PURUSHA.points[b]),t=mesh(man,new T.CylinderGeometry(.024,.024,p.distanceTo(q),6),M.glow); t.position.copy(p).lerp(q,.5); t.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.clone().sub(p).normalize()); });
      PURUSHA.points.forEach(p=>{ const d=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffe6b0,blending:T.AdditiveBlending,depthWrite:false})); d.scale.set(.34,.34,1); d.position.copy(P(p)); man.add(d); });
      const [hx,hy,hr]=PURUSHA.head, h=mesh(man,new T.TorusGeometry(hr*s,.026,8,40),M.glow); h.rotation.x=Math.PI/2; h.position.copy(P([hx,hy])); const k=mk(-.42,.02,0,.05); k.add(man); man.visible=look.man!==false;
      const st=mk(0,1.05,1.5,.28), pos=(r,a,y)=>[Math.sin(a*RAD)*r,y,-Math.cos(a*RAD)*r]; // the star
      for(const [r,o,y,b] of [[well*.4,45,.12,.2],[well*.62,0,.3,.28]]) for(let i=0;i<4;i++){ const a=o+i*90, v=[...pos(0,0,y+.2),...pos(b*1.5,a-45,y-.1),...pos(r,a,y-.16),...pos(0,0,y+.2),...pos(r,a,y-.16),...pos(b*1.5,a+45,y-.1)];
        const geo=new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.computeVertexNormals(); mesh(st,geo,o===0&&i===0?M.rubyF:o?M.dull:M.light); }
      st.children.forEach(c=>{ if(c.material===M.dull) c.material=dullF; }); } else man=null;
    const l=(well-.8)/.72; beam.scale.z=Math.max(.01,l); beam.position.z=-(.56+l/2);
    paint();
  }
  const dullF=std({color:0x9c7226,metalness:1,roughness:.35,flatShading:true,side:T.DoubleSide});
  function paint(){ drawDial(art.getContext('2d'),2048,{...look,mode}); drawDial(mask.getContext('2d'),1024,{...look,mode,mask:true}); map.needsUpdate=mr.needsUpdate=true; M.dark.color.set(THEMES[look.theme].metal); halo.material.color.set(THEMES[look.theme].glow); }

  // the state glides to what is asked
  const want={head:0,pitch:0,roll:0,open:0,flat:0,zoom:0,cover:0,top:0,orbit:0,q:'good',sun:null,face:null,pada:0,zone:0}, now={head:0,pitch:0,roll:0,open:0,flat:0,zoom:0,cover:0,top:0,orbit:0}; let air=9.5, t0=-1, swap=null, last=0, w=1, h=1, first=true;
  function size(){ w=canvas.clientWidth||1; h=canvas.clientHeight||1; gl.setPixelRatio(Math.min(window.devicePixelRatio||1,2.5)); gl.setSize(w,h,false); cam.aspect=w/h; }
  function frame(ms){
    const dt=Math.min(.12,(ms-last)/1000||.016); last=ms; const k=s=>1-Math.exp(-dt*s);
    if(t0===-1) t0=ms; const run=calm?9:(ms-t0)/1000;
    now.head+=wrap(want.head-now.head)*(first||calm?1:k(11)); first=false; for(const [n,s] of [['pitch',7],['roll',7],['open',12],['flat',6],['zoom',6],['cover',14],['top',9],['orbit',8]]) now[n]=near(now[n],want[n],k(s));
    let sw=0; if(swap){ const s=(ms-swap.t)/1000/(calm?.01:.9); if(s>=.5&&!swap.done){ swap.done=true; if(swap.mode!==mode) build(swap.mode); else paint(); } sw=s<1?Math.sin(Math.PI*Math.min(1,s)):0; if(s>=1) swap=null; }
    parts.forEach(p=>{ const e=1-outBack((run-.25-p.delay*2.2)/1.05), rise=run<3?e:0; p.g.position.y=p.y+p.ex*now.open+(p.ex>0?1:-.6)*Math.abs(p.ex)*sw*(p.parent===card?.62:.08)+rise*(p.ex*2.2+(p.ex>0?1.2:-1)); p.g.rotation.y=p.spin*(rise*4.4+(p.parent===card?sw*1.4:0)); });
    const intro=run<3?1-outBack((run-.2)/1.9):0; card.rotation.y=now.head*RAD+intro*2.4;
    const c=v=>Math.max(-34,Math.min(34,v)); all.rotation.x=c(now.pitch)*.0062*(1-now.open)*(1-now.flat); all.rotation.z=-c(now.roll)*.0062*(1-now.open)*(1-now.flat); all.rotation.y=now.orbit;
    const lean=Math.hypot(want.pitch,want.roll), b=Math.min(1,lean/25)*.34, ba=Math.atan2(now.pitch,now.roll); bubble.position.x=near(bubble.position.x,-Math.cos(ba)*b,k(9)); bubble.position.z=near(bubble.position.z,Math.sin(ba)*b,k(9));
    bubble.material.color.set(QL[lean<=5?'good':lean<=15?'mid':'bad']);
    key.position.set(-6-now.roll*.22,11,-3+now.pitch*.22); glint.material.map.offset.set(now.roll*.006,now.pitch*.006); glint.material.opacity=.05*(1-now.open);
    if(onPada) onPada.rotation.y=-want.pada*RAD; if(onZone) onZone.rotation.y=-want.zone*RAD;
    const put=(o,a,r,y)=>{ if(!o) return; o.visible=a!==null; if(a!==null) o.position.set(Math.sin(a*RAD)*r,y,-Math.cos(a*RAD)*r); }; put(sunM,want.sun,R*.965,.34); put(faceM,want.face,R*.965,.34);
    M.glow.opacity=.62+.2*Math.sin(ms/900); if(man) man.position.y=.05*Math.sin(ms/1400);
    if(N){ const p=dust.geometry.attributes.position; for(let i=0;i<N;i++){ let y=p.getY(i)+dt*.16; if(y>5) y=-1; p.setY(i,y); } p.needsUpdate=true; }
    // the camera: over the shoulder, straight above, or low beside the open instrument
    const tilt=near(near(17,0,now.flat),58,now.open)*RAD+intro*.35, tan=Math.tan(cam.fov/2*RAD), clearH=h-now.cover-now.top, fit=Math.max(5.18/(tan*w/h),near(near(5.3,5.2,now.flat),4.5,now.open)/(tan*Math.max(.12,clearH/h)));
    // on the home screen the wheel is 1.5 mm (9.5 px, 160 to the inch) smaller across than the room allows, so it stands free above and below
    const across=5.12*h/(fit*tan), free=near(across/Math.max(1,across-air),1,now.open);
    const dist=fit*free*near(1,1.06,now.open)*near(1,.5,now.zoom)*(1+intro*.5), ty=now.open*.55, tz=-2.9*now.zoom;
    cam.position.set(0,ty+dist*Math.cos(tilt),tz+dist*Math.sin(tilt)+.0001); cam.up.set(0,tilt<.05?0:1,tilt<.05?-1:0); cam.lookAt(0,ty,tz);
    cam.setViewOffset(w,h,-now.open*Math.min(40,w*.09),(now.cover-now.top)/2,w,h);
    gl.render(scene,cam);
  }
  return {want,now,size,frame,
    look(o){ look={...look,...o}; if(mode) paint(); if(man) man.visible=look.man!==false; },
    mode(m,ms){ if(!mode) build(m); else swap={mode:m,t:ms}; },
    intro(ms){ t0=ms; },
    /* a still picture, square, from straight above or as seen */
    picture(px,flatView=false){ const keep={...now}, ow=w,oh=h; gl.setPixelRatio(1); gl.setSize(px,px,false); w=h=px; cam.aspect=1; Object.assign(now,{open:0,zoom:0,cover:0,top:0,orbit:0,flat:flatView?1:now.flat}); const t=t0; t0=-1e9; air=0; frame(last+1); air=9.5; const c=document.createElement('canvas'); c.width=c.height=px; c.getContext('2d').drawImage(canvas,0,0); Object.assign(now,keep); t0=t; w=ow;h=oh; size(); frame(last+1); return c; }};
}
