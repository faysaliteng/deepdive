'use strict';
/**
 * What measure.js wrote with --out, taken apart: node apart.js <model> <out.json> <folder of draw.py> [sure from]
 * Brand signs are the same everywhere, and some makers draw a plain arrow exactly alike: both are counted for themselves, so that the
 * rest shows how well a drawing is named that is not like any that was learned.
 */
const fs = require('fs'); const path = require('path'); const { decide, readModel, SURE } = require('../../src/icons'); const m = readModel(fs.readFileSync(process.argv[2])); const T = Number(process.argv[5]) || SURE; const seen = JSON.parse(fs.readFileSync(process.argv[3])); const NONE = m.names.length;
const L=fs.readFileSync(path.join(process.argv[4], 'index.tsv'), 'utf8').trim().split('\n').map(l=>l.split('\t')); const M=fs.readFileSync(path.join(process.argv[4], 'masks.bin')); const D=5184; const FROM=new Set(m.from);
const brands=new Set(); let b=false; for(const l of fs.readFileSync(path.join(__dirname, 'meanings.txt'), 'utf8').split('\n')){if(l.trim()==='#brands')b=true; if(b&&l.includes(' | '))brands.add(l.split(' | ')[0]);}
const small=(k)=>{const o=new Float32Array(576); let s=0; for(let y=0;y<72;y++)for(let x=0;x<72;x++)o[((y/3)|0)*24+((x/3)|0)]+=M[k*D+y*72+x]; let a=0; for(const v of o)a+=v;a/=576; for(let i=0;i<576;i++){o[i]-=a;s+=o[i]*o[i];}s=Math.sqrt(s)||1; for(let i=0;i<576;i++)o[i]/=s; return o;};
const by={}; L.forEach((l,k)=>{if(FROM.has(l[1])&&l[4]!=='-')(by[l[4]]=by[l[4]]||[]).push(small(k));});
const near={}; L.forEach((l,k)=>{const key=`${l[1]}:${l[2]}/${l[3]}`; if(FROM.has(l[1])||l[4]==='-')return; const p=small(k); let best=0; for(const q of by[l[4]]||[]){let s=0; for(let i=0;i<576;i++)s+=p[i]*q[i]; if(s>best)best=s;}near[key]=best;});
const first=(s)=>{let b=null; for(const x of s.v){const [i,p]=x.i===NONE?[x.next,x.q]:[x.i,x.p]; if(!b||p>b[1])b=[i,p];}return b?b[0]:-1;};
const say=(t,l)=>{const ok=l.filter(s=>decide(s.v,NONE,T)===s.want).length; const bad=l.filter(s=>{const a=decide(s.v,NONE,T); return a!=null&&a!==s.want;}).length;console.log(t.padEnd(44),String(l.length).padStart(5),'first right',(100*l.filter(s=>first(s)===s.want).length/l.length).toFixed(1),'named right',(100*ok/l.length).toFixed(1),'named wrong',(100*bad/l.length).toFixed(1),'of 100 names',(100*bad/Math.max(1,ok+bad)).toFixed(1));};
const k=seen.filter(s=>s.want!==NONE&&s.want!=null); const br=(s)=>brands.has(m.names[s.want][0]);say('all',k);say('brand signs',k.filter(br)); const p=k.filter(s=>!br(s));say('everyday signs',p);
for(const t of [.9,.95,.98])say(`everyday, nearest learned drawing below ${t}`,p.filter(s=>near[s.name]<t)); for(const c of ['ionicons','octicons','heroicons','iconoir','bootstrap','lucide','phosphor'])if(p.some(s=>s.name.startsWith(c+':')))say('everyday, '+c,p.filter(s=>s.name.startsWith(c+':')));
