// Step 4: the finished file for one language: the words, the secret words, the closest 400 words of each secret word in
// order, and a small vector per word (to place all the others).
import fs from 'fs';import {load} from './lib.mjs';import {SECRETS} from './secrets.mjs';
import {isOffensive} from '../../packages/shared/src/text.ts';import {wordKey} from '../../games/getting-warmer/src/words.ts';
const l=process.argv[2],IN=process.env.OUT||'.',TOP=400,DIM=32;const all=load(`${IN}/words-${l}.json`),L=load(`links-${l}.json`),N0=all.length;
const drop=new Set(load('drop.json',{ar:[],en:[]})[l]);const seen=new Set(),keep=[];const picks={easy:SECRETS[l].easy.split(/\s+/),hard:SECRETS[l].hard.split(/\s+/)};const secretSet=new Set([...picks.easy,...picks.hard]);
// A secret word goes first, so its spelling wins over another word with the same key.
const order=all.map((w,i)=>i).sort((a,b)=>secretSet.has(all[b])-secretSet.has(all[a])||a-b);
for(const i of order){const k=wordKey(all[i],l);if(seen.has(k)||drop.has(all[i])||isOffensive(all[i]))continue;seen.add(k);keep.push(i)}
const words=keep.map(i=>all[i]),N=words.length,key=words.map(w=>wordKey(w,l)),links=words.map(w=>new Set((Object.hasOwn(L,w)?L[w]:'').split(/[,،]/).map(x=>wordKey(x,l)).filter(Boolean)));
const mats=[['bgebare',.6],['bgedesc',1.6],['qwenbare',.6],['qwendesc',1.6]].map(([n,wt])=>{const b=fs.readFileSync(`${IN}/${l}-${n}.bin`),a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),d=a.length/N0;const o=new Float32Array(N*d);keep.forEach((s,r)=>o.set(a.subarray(s*d,s*d+d),r*d));return{a:o,d,wt:wt/4.4}});
const missing=[],near=[],out={easy:[],hard:[]},show=[];
for(const lvl of ['easy','hard'])for(const s of new Set(picks[lvl])){const i=words.indexOf(s);if(i<0||!Object.hasOwn(L,s)||(lvl==='hard'&&out.easy.includes(i))){missing.push(s);continue}
 const sc=new Float64Array(N);for(const {a,d,wt} of mats)for(let r=0;r<N;r++){let t=0;for(let k=0;k<d;k++)t+=a[i*d+k]*a[r*d+k];sc[r]+=t*wt}
 for(let r=0;r<N;r++){if(links[i].has(key[r]))sc[r]+=.22;if(links[r].has(key[i]))sc[r]+=.18;let c=0;for(const x of links[r])if(links[i].has(x))c++;sc[r]+=.035*c}
 sc[i]=99;const top=[...sc.keys()].sort((a,b)=>sc[b]-sc[a]).slice(1,TOP+1);out[lvl].push(i);near.push(...top);show.push(`${s}: ${top.slice(0,12).map(x=>words[x]).join(' ')}`)}
// Small vectors: random signs down to 256, then the 32 strongest directions.
const R=256,P=new Float32Array(N*R);let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)>>16&1;
for(const {a,d,wt} of mats){const w=Math.sqrt(wt/R);const bucket=Int32Array.from({length:d*2},()=>{let v=0;for(let b=0;b<8;b++)v=v*2+rnd();return v}),sg=Int8Array.from({length:d*2},()=>rnd()?1:-1);for(let r=0;r<N;r++)for(let k=0;k<d;k++){const x=a[r*d+k]*w*16;P[r*R+bucket[2*k]]+=x*sg[2*k];P[r*R+bucket[2*k+1]]+=x*sg[2*k+1]}}
const C=new Float64Array(R*R);for(let r=0;r<N;r++)for(let i=0;i<R;i++){const x=P[r*R+i];for(let j=i;j<R;j++)C[i*R+j]+=x*P[r*R+j]}for(let i=0;i<R;i++)for(let j=0;j<i;j++)C[i*R+j]=C[j*R+i];
let V=Array.from({length:DIM},(_,q)=>Float64Array.from({length:R},(_,i)=>Math.sin((q+1)*(i+1)*1.7)));
for(let it=0;it<40;it++){V=V.map(v=>{const o=new Float64Array(R);for(let i=0;i<R;i++){let t=0;for(let j=0;j<R;j++)t+=C[i*R+j]*v[j];o[i]=t}return o});for(let q=0;q<DIM;q++){for(let p=0;p<q;p++){let t=0;for(let i=0;i<R;i++)t+=V[q][i]*V[p][i];for(let i=0;i<R;i++)V[q][i]-=t*V[p][i]}const n=Math.hypot(...V[q]);for(let i=0;i<R;i++)V[q][i]/=n}}
const vec=new Int8Array(N*DIM);for(let r=0;r<N;r++){const v=V.map(e=>{let t=0;for(let i=0;i<R;i++)t+=e[i]*P[r*R+i];return t}),n=Math.hypot(...v)||1;v.forEach((x,q)=>vec[r*DIM+q]=Math.round(x/n*127))}
const file=new URL(`../../games/getting-warmer/src/data/${l}.json`,import.meta.url);fs.mkdirSync(new URL('.',file),{recursive:true});
fs.writeFileSync(file,JSON.stringify({top:TOP,dim:DIM,easy:out.easy,hard:out.hard,words:words.join(' '),near:Buffer.from(Uint16Array.from(near).buffer).toString('base64'),vectors:Buffer.from(vec.buffer).toString('base64')})+'\n');
fs.writeFileSync(`${IN}/show-${l}.txt`,show.join('\n'));console.log(l,'words',N,'easy',out.easy.length,'hard',out.hard.length,'KB',fs.statSync(file).size>>10,'left out:',missing.join(' '));
