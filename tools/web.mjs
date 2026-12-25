// Makes the website from the app's own pages: node tools/web.mjs   -> website/ , ready to be put on any https host
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url';
const R=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'), A=path.join(R,'app','assets'), W=path.join(R,'web'), O=path.join(R,'website'), read=f=>fs.readFileSync(f,'utf8');
const version=read(path.join(R,'app/AndroidManifest.xml')).match(/versionName="([^"]+)"/)[1];
fs.rmSync(O,{recursive:true,force:true}); fs.cpSync(A,O,{recursive:true,filter:f=>path.basename(f)!=='package.json'});
const cof=read(path.join(R,'tools/WMM2025.COF')).trim().split(/\r?\n/).slice(1).map(l=>l.trim().split(/\s+/).join()).join(';'); if(cof.split(';').length!==90) throw Error('the magnetic model is incomplete');
fs.writeFileSync(path.join(O,'web.js'),read(path.join(W,'web.js')).replace('/*COF*/',()=>cof)); fs.copyFileSync(path.join(W,'web.css'),path.join(O,'web.css'));
for(const f of fs.readdirSync(W)) if(f.endsWith('.png')) fs.copyFileSync(path.join(W,f),path.join(O,'img',f));
const name='Rishipeetam Vastu Compass', about='Vastu compass in the browser: 32 padas, 16 zones, camera, map, house plans. Telugu, English, Hindi, Kannada, Tamil.';
fs.writeFileSync(path.join(O,'manifest.webmanifest'),JSON.stringify({name,short_name:'Vastu Compass',description:about,start_url:'./',scope:'./',display:'standalone',background_color:'#06112a',theme_color:'#06112a',icons:[192,512].map(n=>({src:`img/icon-${n}.png`,sizes:`${n}x${n}`,type:'image/png'}))},null,1));
let h=read(path.join(O,'index.html')); const put=(a,b)=>{ if(h.split(a).length!==2) throw Error('index.html has changed: '+a); h=h.replace(a,()=>b); };
put('<link rel="stylesheet" href="style.css">',`<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="web.css">\n<meta name="description" content="${about}">\n<meta name="theme-color" content="#06112a">\n<meta property="og:title" content="${name}">\n<meta property="og:description" content="${about}">\n<meta property="og:type" content="website">\n<link rel="icon" href="img/icon-192.png">\n<link rel="apple-touch-icon" href="img/icon-192.png">\n<link rel="manifest" href="manifest.webmanifest">\n<script src="web.js"></script>`);
fs.writeFileSync(path.join(O,'index.html'),h); fs.writeFileSync(path.join(O,'.nojekyll'),'');
const list=d=>fs.readdirSync(path.join(O,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?list(path.join(d,e.name)):[path.join(d,e.name).replace(/\\/g,'/')]).filter(f=>!/\.txt$|nojekyll/.test(f));
const files=list(''); fs.writeFileSync(path.join(O,'sw.js'),read(path.join(W,'sw.js')).replace('VERSION',version+'-'+files.reduce((n,f)=>n+fs.statSync(path.join(O,f)).size,0)).replace('/*FILES*/',()=>JSON.stringify(files.filter(f=>!/Devanagari|Kannada|Tamil/.test(f))).slice(1,-1)));
console.log('website/ is ready: version '+version+', '+files.length+' files');
