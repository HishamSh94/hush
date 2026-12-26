import fs from 'fs';import {load} from './lib.mjs';
const l=process.argv[2],secrets=process.argv.slice(3);const words=load(`words-${l}.json`),L=load(`links-${l}.json`);const N=words.length;
const norm=w=>l==='ar'?w.trim().replace(/[\u064B-\u0652]/g,'').replace(/^ال(?=.{3})/,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة$/,'ه'):w.trim().toLowerCase().replace(/(?<=..)s$/,'');
const key=words.map(norm),set=words.map(w=>new Set(L[w].split(/[,،]/).map(norm)));
const mats=['bge','gem','qwen'].flatMap(m=>[['bare',0.6],['desc',1.6]].map(([k,wt])=>{const f=`${l}-${m}${k}.bin`;if(!fs.existsSync(f))return null;const b=fs.readFileSync(f);const a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));return{a,d:a.length/N,wt}})).filter(Boolean);
export const rank=s=>{const i=words.indexOf(s);if(i<0)return null;const sc=new Float64Array(N);
 for(const {a,d,wt} of mats)for(let r=0;r<N;r++){let t=0;for(let k=0;k<d;k++)t+=a[i*d+k]*a[r*d+k];sc[r]+=t*wt/6.6}
 for(let r=0;r<N;r++){if(set[i].has(key[r]))sc[r]+=.22;if(set[r].has(key[i]))sc[r]+=.18;let c=0;for(const x of set[r])if(set[i].has(x))c++;sc[r]+=.035*c}
 sc[i]=99;return words.map((w,r)=>[w,sc[r]]).sort((a,b)=>b[1]-a[1]).map(x=>x[0])};
for(const s of secrets){const r=rank(s);if(!r){console.log('NOT KNOWN',s);continue}console.log(`${s} | ${r.slice(1,21).join(' ')} | @100 ${r.slice(98,104).join(' ')} | @400 ${r.slice(398,403).join(' ')} | @1500 ${r.slice(1498,1502).join(' ')}`)}
