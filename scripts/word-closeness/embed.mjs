// Step 3: vectors for every word. The described words, plus the words that only appear in their links.
import fs from 'fs';import {ai,pool,load,cleanAr} from './lib.mjs';
const l=process.argv[2],OUT=process.env.OUT||'.';const L=load(`links-${l}.json`,{});const have=Object.keys(L),set=new Set(have),back=new Map();
const ok=l==='ar'?/^[\u0621-\u064A]{2,12}$/:/^[a-z]{2,14}$/;
for(const w of have)for(let x of L[w].split(/[,،]/)){x=l==='ar'?cleanAr(x):x.trim().toLowerCase();if(ok.test(x)&&!set.has(x))back.set(x,[...(back.get(x)||[]),w])}
const words=[...have,...back.keys()];const desc=w=>`${w}: ${Object.hasOwn(L,w)?L[w]:back.get(w).slice(0,7).join(l==='ar'?'، ':', ')}`.slice(0,160);
fs.writeFileSync(`${OUT}/words-${l}.json`,JSON.stringify(words));
const models={bge:'@cf/baai/bge-m3',qwen:'@cf/qwen/qwen3-embedding-0.6b'};const jobs=[];const res={};
for(const m in models)for(const k of ['bare','desc']){res[m+k]=[];for(let i=0;i<words.length;i+=50)jobs.push([m,k,i])}
let err=0,last='';await pool(jobs,12,async([m,k,i])=>{try{const r=await ai(models[m],{text:words.slice(i,i+50).map(w=>k==='bare'?w:desc(w))});r.data.forEach((v,j)=>res[m+k][i+j]=v)}catch(e){err++;last=String(e).slice(0,150)}});
for(const n in res){const v=res[n];const miss=words.length-v.filter(Boolean).length;if(miss){console.log('MISSING',n,miss);continue}
 const d=v[0].length,mean=new Float64Array(d);for(const x of v)for(let i=0;i<d;i++)mean[i]+=x[i]/v.length;
 const out=new Float32Array(words.length*d);v.forEach((x,r)=>{let s=0;for(let i=0;i<d;i++)s+=(x[i]-mean[i])**2;s=Math.sqrt(s);for(let i=0;i<d;i++)out[r*d+i]=(x[i]-mean[i])/s});fs.writeFileSync(`${OUT}/${l}-${n}.bin`,out)}
console.log(l,words.length,'errors',err,last);
