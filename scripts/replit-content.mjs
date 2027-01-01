// Packs the Arabic content of the eight sprint games into plain files for the Replit project (docs/replit-sprint).
// Content only, no code. Run: node scripts/replit-content.mjs <output folder>
import fs from 'node:fs';
import path from 'node:path';
import { CARDS, SPACES } from '../games/hush-deals/src/board.ts';
import { WordBook } from '../games/getting-warmer/src/words.ts';

const out = process.argv[2];
if (!out) throw new Error('Which folder?');
fs.mkdirSync(out, { recursive: true });
const read = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const save = (name, data) => {
  fs.writeFileSync(path.join(out, name), typeof data === 'string' ? data : JSON.stringify(data, null, 1));
  console.log(name, fs.statSync(path.join(out, name)).size);
};

const quiz = ['general', 'football', 'movies', 'music', 'geography', 'food', 'science', 'arab-world', 'gulf', 'kids'];
save('quick-quiz.json', { categories: quiz.map((id) => ({ id, ...read(`content/ar/quick-quiz/${id}.json`) })) });
save('behind-the-door.json', read('content/ar/behind-the-door/mysteries.json'));
save('fake-facts.json', read('content/ar/fake-facts/facts.json'));
save('line-it-up.json', read('content/ar/line-it-up/questions.json'));
save('act-it-out.json', read('content/ar/act-it-out/titles.json'));

const spaces = SPACES.map((s, index) => ({ index, ...s, name: s.name.ar, ...('short' in s ? { short: s.short.ar } : {}) }));
const cards = Object.fromEntries(Object.entries(CARDS).map(([deck, list]) => [deck, list.map((c) => ({ text: c.text.ar, effect: c.effect }))]));
save('hush-deals.json', { spaces, cards });

// Every known word in order of closeness, for each secret word: 16-bit little-endian numbers.
const book = new WordBook(read('games/getting-warmer/src/data/ar.json'), 'ar');
const secrets = [...book.easy.map((s) => ({ ...s, level: 'easy' })), ...book.hard.map((s) => ({ ...s, level: 'hard' }))];
const count = book.words.length;
const order = Buffer.alloc(secrets.length * count * 2);
secrets.forEach((s, row) => book.order(s).forEach((w, i) => order.writeUInt16LE(w, (row * count + i) * 2)));
fs.writeFileSync(path.join(out, 'getting-warmer-order.bin'), order);
save('getting-warmer.json', { words: book.words, secrets: secrets.map((s) => ({ word: s.word, level: s.level })) });
console.log('getting-warmer-order.bin', order.length, secrets.length, 'x', count);
