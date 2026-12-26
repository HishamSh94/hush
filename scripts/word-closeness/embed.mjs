import fs from 'fs';import {ai,pool,load} from './lib.mjs';
const l=process.argv[2];const L=load(`links-${l}.json`,{});const words=Object.keys(L);
fs.writeFileSync(`words-${l}.json`,JSON.stringify(words));
const models={bge:'@cf/baai/bge-m3',gem:'@cf/google/embeddinggemma-300m',qwen:'@cf/qwen/qwen3-embedding-0.6b'};
const jobs=[];const res={};
for(const m in models)for(const k of ['bare','desc']){res[m+k]=[];for(let i=0;i<words.length;i+=100)jobs.push([m,k,i])}
let err=0,last='';await pool(jobs,10,async([m,k,i])=>{try{const c=words.slice(i,i+100);const r=await ai(models[m],{text:c.map(w=>k==='bare'?w:`${w}: ${L[w]}`)});r.data.forEach((v,j)=>res[m+k][i+j]=v)}catch(e){err++;last=String(e).slice(0,150)}});
for(const n in res){const v=res[n];if(v.filter(Boolean).length<words.length){console.log('missing',n,words.length-v.filter(Boolean).length);continue}
 const d=v[0].length,mean=new Float64Array(d);for(const x of v)for(let i=0;i<d;i++)mean[i]+=x[i]/v.length;
 const out=new Float32Array(words.length*d);v.forEach((x,r)=>{let s=0;for(let i=0;i<d;i++)s+=(x[i]-mean[i])**2;s=Math.sqrt(s);for(let i=0;i<d;i++)out[r*d+i]=(x[i]-mean[i])/s});fs.writeFileSync(`${l}-${n}.bin`,out)}
console.log(l,words.length,'errors',err,last);
