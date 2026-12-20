// Makes the TV app's opening sound (res/raw/hello.wav), our own: a soft rising whoosh, a bubbly "pop"
// as the face appears, three quick bright notes and a sparkling chord. About 1.6 seconds.
// Run from the project folder: node apps/tv-android/art/make-hello.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const LENGTH = 1.6;
const out = new Float64Array(Math.ceil(RATE * LENGTH));

/** Quick fade in, then a smooth fade out to silence: no clicks. */
function envelope(t, length, attack = 0.008) {
  if (t < 0 || t > length) return 0;
  if (t < attack) return t / attack;
  return Math.pow(1 - (t - attack) / (length - attack), 2);
}

const waves = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  triangle: (p) => 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25)),
};

/** One note: starts at `at` seconds, frequency slides from `from` to `to`. */
function tone(at, length, from, to, wave, level) {
  let phase = 0;
  const start = Math.floor(at * RATE);
  for (let i = 0; i < length * RATE && start + i < out.length; i++) {
    const t = i / RATE;
    const freq = from * Math.pow(to / from, t / length);
    phase += freq / RATE;
    out[start + i] += waves[wave](phase % 1) * envelope(t, length) * level;
  }
}

/** Filtered noise rising in pitch and loudness: the whoosh. */
function whoosh(at, length, level) {
  const start = Math.floor(at * RATE);
  let low = 0, band = 0;
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < length * RATE; i++) {
    const t = i / RATE;
    const cutoff = 300 * Math.pow(12, t / length);
    const f = 2 * Math.sin((Math.PI * cutoff) / RATE);
    low += f * band;
    band += f * (random() - low - band * 0.8);
    const swell = Math.sin(Math.PI * Math.min(1, t / length)) ** 2;
    out[start + i] += band * swell * level;
  }
}

const G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568, C7 = 2093;
whoosh(0, 0.42, 0.22);
tone(0.3, 0.16, 280, 900, 'sine', 0.55); // pop
tone(0.46, 0.14, G5, G5, 'triangle', 0.32);
tone(0.58, 0.14, C6, C6, 'triangle', 0.32);
tone(0.7, 0.16, E6, E6, 'triangle', 0.32);
for (const [note, level] of [[C6, 0.22], [E6, 0.18], [G6, 0.16], [C7, 0.08]]) tone(0.86, 0.72, note, note, 'sine', level);
for (let k = 0; k < 5; k++) tone(0.9 + k * 0.08, 0.12, C7 * (1 + k * 0.12), C7 * (1 + k * 0.12), 'sine', 0.05);

// Normalise to a comfortable loudness, then write a 16-bit mono WAV.
const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const data = Buffer.alloc(out.length * 2);
out.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.8 * 32767), i * 2));
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(data.length, 40);

const file = join(dirname(fileURLToPath(import.meta.url)), '../app/src/main/res/raw/hello.wav');
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, Buffer.concat([header, data]));
console.log('made', file, `${Math.round((44 + data.length) / 1024)} KB`);
