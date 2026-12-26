import {ask,pool,save,load,neurons,cleanAr} from './lib.mjs';
const end=Date.now()+60000;const L={ar:load('links-ar.json',{}),en:load('links-en.json',{})};
const jobs=[];for(const l of ['ar','en']){const miss=load(`vocab-${l}.json`,[]).filter(w=>!Object.hasOwn(L[l],w));for(let i=0;i<miss.length;i+=20)jobs.push([l,miss.slice(i,i+20)])}
const a=jobs.filter(j=>j[0]==='ar'),e=jobs.filter(j=>j[0]==='en');const mix=[];while(a.length||e.length){if(a.length)mix.push(a.shift());if(e.length)mix.push(e.shift())}
let err=0,last='';
await pool(mix,16,async([l,c])=>{if(Date.now()>end||neurons()>7900)return;try{const t=await ask(l==='ar'?`لكل كلمة اكتب سطرا واحدا بهذا الشكل: كلمة: أ، ب، ج، د، ه، و، ز\nاكتب 7 كلمات عربية مفردة هي الأقرب لمعناها اليومي الشائع (الأولى نوع الشيء، ثم ما يرتبط به مباشرة). بدون أي شرح.\n${c.join('\n')}`:`For each word write one line: word: a, b, c, d, e, f, g\nGive the 7 single words closest to its common everyday meaning (first its category, then things directly linked to it). No explanation.\n${c.join('\n')}`,l==='ar'?1500:900);
 for(const line of t.split('\n')){const m=line.match(/^[\s\-*•\d.)]*([^:：]+?)\**\s*[:：]\s*(.+)$/u);if(!m)continue;const w=l==='ar'?cleanAr(m[1].replace(/\*/g,'')):m[1].replace(/\*/g,'').trim().toLowerCase();if(c.includes(w))L[l][w]=m[2].trim()}}catch(x){err++;last=String(x).slice(0,150)}});
save('links-ar.json',L.ar);save('links-en.json',L.en);
console.log('ar',Object.keys(L.ar).length,'en',Object.keys(L.en).length,'errors',err,last,'neurons',neurons());for(const w of ['بحر','قمر','قهوة'])console.log(w,L.ar[w]);
