// Secret words that have no description yet join the word list (then run links.mjs, embed.mjs and build.mjs).
import {load,save} from './lib.mjs';import {SECRETS} from './secrets.mjs';
for(const l of ['ar','en']){const v=load(`vocab-${l}.json`,[]),L=load(`links-${l}.json`,{});const add=[...new Set(`${SECRETS[l].easy} ${SECRETS[l].hard}`.split(/\s+/))].filter(w=>!Object.hasOwn(L,w)&&!v.includes(w));save(`vocab-${l}.json`,[...v,...add]);console.log(l,'added',add.length)}
