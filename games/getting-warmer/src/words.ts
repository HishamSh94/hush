// The word data (src/data/<language>.json, made by scripts/word-closeness), used on the server only.
// How close is a word to the secret word? 1 = the word itself, 2 = the closest one, and so on.
export type Language = 'en' | 'ar';

export interface WordFile {
  /** How many closest words are stored for each secret word. */
  top: number;
  dim: number;
  /** Secret words, as places in `words`. easy: rounds 1 and 2, hard: round 3. */
  easy: number[];
  hard: number[];
  /** Every known word, with spaces between. */
  words: string;
  /** For each secret word (easy, then hard): its closest words in order, 16-bit numbers. */
  near: string;
  /** A small vector for each word, to place the words that are further away. */
  vectors: string;
}

/** The same word however it is typed: capitals, الـ, harakat, أ/ا, ة/ه, ى/ي. */
export function wordKey(text: string, language: Language): string {
  const plain = text.normalize('NFKC').trim().toLowerCase();
  if (language === 'en') return plain.replace(/['’]s$/, '').replace(/[^a-z]/g, '');
  const letters = plain
    .replace(/[^\u0621-\u064A]|\u0640/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة$/, 'ه');
  return letters.length > 4 && letters.startsWith('ال') ? letters.slice(2) : letters;
}

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

export interface Secret {
  /** Its place in the word list. */
  at: number;
  word: string;
}

export class WordBook {
  readonly language: Language;
  readonly words: string[];
  readonly easy: Secret[];
  readonly hard: Secret[];
  private readonly file: WordFile;
  private readonly places = new Map<string, number>();
  private readonly vectors: Int8Array;
  private readonly near: Uint8Array;

  constructor(file: WordFile, language: Language) {
    this.file = file;
    this.language = language;
    this.words = file.words.split(' ');
    this.words.forEach((w, i) => this.places.set(wordKey(w, language), i));
    this.vectors = new Int8Array(bytes(file.vectors).buffer);
    this.near = bytes(file.near);
    const secret = (at: number) => ({ at, word: this.words[at]! });
    this.easy = file.easy.map(secret);
    this.hard = file.hard.map(secret);
  }

  /** The place in the list of what somebody typed, or -1 when we don't know the word. Plurals count as the word. */
  find(typed: string): number {
    const key = wordKey(typed, this.language);
    if (!key) return -1;
    const tries = [key];
    if (this.language === 'en') {
      if (key.length > 3 && key.endsWith('s')) tries.push(key.slice(0, -1));
      if (key.length > 4 && key.endsWith('es')) tries.push(key.slice(0, -2));
      if (key.length > 4 && key.endsWith('ies')) tries.push(`${key.slice(0, -3)}y`);
      tries.push(`${key}s`);
    } else {
      if (key.length > 4 && key.endsWith('ات')) tries.push(`${key.slice(0, -2)}ه`, key.slice(0, -2));
      if (key.length > 4 && /(ين|ون)$/.test(key)) tries.push(key.slice(0, -2));
      // شمسيا, and ه / ة left out or added at the end
      if (key.length > 3 && key.endsWith('ه')) tries.push(key.slice(0, -1));
      else if (key.length > 3) tries.push(`${key}ه`);
    }
    for (const t of tries) {
      const at = this.places.get(t);
      if (at !== undefined) return at;
    }
    return -1;
  }

  /** Every word in order of closeness to this secret word: the first one is the word itself. */
  order(secret: Secret): Uint16Array {
    const { top, dim, easy, hard } = this.file;
    const count = this.words.length;
    const order = new Uint16Array(count);
    const taken = new Uint8Array(count);
    order[0] = secret.at;
    taken[secret.at] = 1;
    const e = easy.indexOf(secret.at);
    const row = (e >= 0 ? e : easy.length + hard.indexOf(secret.at)) * top * 2;
    for (let i = 0; i < top; i++) {
      const w = this.near[row + i * 2]! | (this.near[row + i * 2 + 1]! << 8);
      order[i + 1] = w;
      taken[w] = 1;
    }
    const score = new Int32Array(count);
    const rest: number[] = [];
    for (let w = 0; w < count; w++) {
      if (taken[w]) continue;
      let sum = 0;
      for (let k = 0; k < dim; k++) sum += this.vectors[w * dim + k]! * this.vectors[secret.at * dim + k]!;
      score[w] = sum;
      rest.push(w);
    }
    rest.sort((a, b) => score[b]! - score[a]! || a - b);
    order.set(rest, top + 1);
    return order;
  }
}
