// Sound effects for the TV, made in code from simple tones (no sound files, nothing to license).
// Only the TV plays sounds: games call them from their Tv screen, never from the Phone screen.
//
// Browsers only allow sound after someone pressed something on the page (a click, a key, the TV
// remote). Until then sounds are silently skipped and soundState() is 'locked'; the TV app unlocks
// on the first press. The party leader can switch sound off for the room (setSoundOn).
import { useEffect, useRef } from 'react';

export type SoundName =
  /** A soft tick for the last seconds of a timer; 'tickLast' is the final 3 seconds. */
  | 'tick'
  | 'tickLast'
  /** Someone joined the room. */
  | 'join'
  /** Something starts: a question, a turn, GO! */
  | 'start'
  /** Right! A word guessed, a correct answer. */
  | 'ding'
  /** A buzzer: a rule was broken (Clue Card's Buzz). */
  | 'buzz'
  /** A quick whoosh: skipped. */
  | 'whoosh'
  /** The answers are shown. */
  | 'reveal'
  /** Time ran out. */
  | 'timeUp'
  /** The winner (final results). */
  | 'fanfare'
  /** A cartoon bonk and boing: a piece knocked off the board. */
  | 'bonk';

export type SoundState = 'off' | 'locked' | 'ready';

const VOLUME = 0.6;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let on = true;
const listeners = new Set<(state: SoundState) => void>();

function audio(): AudioContext | null {
  if (context) return context;
  const Ctx = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  if (!Ctx) return null;
  context = new Ctx();
  master = context.createGain();
  master.gain.value = VOLUME;
  master.connect(context.destination);
  context.onstatechange = notify;
  return context;
}

export function soundState(): SoundState {
  if (!on) return 'off';
  return audio()?.state === 'running' ? 'ready' : 'locked';
}

function notify() {
  const state = soundState();
  for (const listener of listeners) listener(state);
}

/** Called when the state changes (off / locked / ready). Returns an unsubscribe function. */
export function onSoundState(listener: (state: SoundState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The leader's switch, for the whole room. */
export function setSoundOn(value: boolean) {
  if (on === value) return;
  on = value;
  notify();
}

/** Call from a click or key press: browsers then allow sound for the rest of the visit. */
export function unlockSound() {
  const ctx = audio();
  if (ctx && ctx.state !== 'running') void ctx.resume().then(notify, () => undefined);
}

// ---------- The sounds ----------

type Wave = OscillatorType;

/** One tone: frequency (Hz), when (s from now), how long (s), wave shape, loudness 0..1, optional slide to another frequency. */
function tone(ctx: AudioContext, out: AudioNode, freq: number, at: number, length: number, wave: Wave, level: number, slideTo?: number) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  // Quick fade in and out: no clicks.
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** A burst of noise through a sweeping filter (a whoosh). */
function whoosh(ctx: AudioContext, out: AudioNode, at: number, length: number, level: number) {
  const start = ctx.currentTime + at;
  const samples = Math.floor(ctx.sampleRate * length);
  const buffer = ctx.createBuffer(1, samples, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(300, start);
  filter.frequency.exponentialRampToValueAtTime(3500, start + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + length * 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(start);
}

// Musical notes (Hz).
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G4 = 392, B6 = 1975.5;

const SOUNDS: Record<SoundName, (ctx: AudioContext, out: AudioNode) => void> = {
  bonk: (ctx, out) => {
    // Bonk: a short knock that drops in pitch.
    tone(ctx, out, 260, 0, 0.12, 'square', 0.22, 70);
    tone(ctx, out, 520, 0, 0.06, 'triangle', 0.2, 180);
    // Boi-oi-oing: a wobbly spring sliding up and down.
    [[300, 900], [900, 380], [380, 760], [760, 330], [330, 620], [620, 260]].forEach(([from, to], i) =>
      tone(ctx, out, from!, 0.1 + i * 0.075, 0.09, 'sine', 0.28 - i * 0.03, to),
    );
  },
  tick: (ctx, out) => tone(ctx, out, 1100, 0, 0.05, 'square', 0.08),
  tickLast: (ctx, out) => tone(ctx, out, 1500, 0, 0.07, 'square', 0.12),
  join: (ctx, out) => {
    tone(ctx, out, 660, 0, 0.09, 'sine', 0.3);
    tone(ctx, out, 990, 0.07, 0.14, 'sine', 0.3);
  },
  start: (ctx, out) => {
    tone(ctx, out, 440, 0, 0.16, 'square', 0.12, 880);
    tone(ctx, out, C6, 0.14, 0.25, 'triangle', 0.3);
  },
  ding: (ctx, out) => {
    tone(ctx, out, E6, 0, 0.2, 'sine', 0.35);
    tone(ctx, out, B6, 0.08, 0.45, 'sine', 0.3);
  },
  buzz: (ctx, out) => {
    tone(ctx, out, 110, 0, 0.5, 'sawtooth', 0.25);
    tone(ctx, out, 117, 0, 0.5, 'square', 0.12);
  },
  whoosh: (ctx, out) => whoosh(ctx, out, 0, 0.28, 0.35),
  reveal: (ctx, out) => {
    [C5, E5, G5, C6].forEach((note, i) => tone(ctx, out, note, i * 0.07, 0.3, 'triangle', 0.25));
  },
  timeUp: (ctx, out) => tone(ctx, out, 880, 0, 0.6, 'triangle', 0.3, 220),
  fanfare: (ctx, out) => {
    [G4, C5, E5, G5].forEach((note, i) => tone(ctx, out, note, i * 0.12, 0.16, 'triangle', 0.28));
    tone(ctx, out, C6, 0.5, 0.9, 'triangle', 0.3);
    tone(ctx, out, E5, 0.5, 0.9, 'sine', 0.18);
    tone(ctx, out, G5, 0.5, 0.9, 'sine', 0.18);
  },
};

/** Plays a sound now (nothing happens if sound is off, or not allowed yet). */
export function playSound(name: SoundName) {
  if (!on) return;
  const ctx = audio();
  if (!ctx || !master || ctx.state !== 'running') return;
  try {
    SOUNDS[name](ctx, master);
  } catch {
    /* a sound must never break the game */
  }
}

/** Getting Warmer: a low drop for a cold word, more and higher rising notes the hotter it is. heat: 0..1. */
export function playHeat(heat: number) {
  if (!on) return;
  const ctx = audio();
  if (!ctx || !master || ctx.state !== 'running') return;
  try {
    const base = 170 * 2 ** (heat * 3);
    if (heat < 0.35) return tone(ctx, master, base, 0, 0.24, 'sine', 0.3, base * 0.6);
    const notes = [1, 1.25, 1.5, 2].slice(0, heat > 0.8 ? 4 : heat > 0.6 ? 3 : 2);
    notes.forEach((step, i) => tone(ctx, master!, base * step, i * 0.075, 0.2, 'triangle', 0.26));
  } catch {
    /* a sound must never break the game */
  }
}

/** One note of a game's own sound. `at` and `length` in seconds, `level` 0..1, `slideTo`: ends on this pitch (Hz). */
export interface Note {
  freq: number;
  at: number;
  length: number;
  wave: OscillatorType;
  level: number;
  slideTo?: number;
}

/** A sound that belongs to one game, written as notes in that game's folder. */
export function playNotes(notes: readonly Note[]) {
  if (!on) return;
  const ctx = audio();
  if (!ctx || !master || ctx.state !== 'running') return;
  try {
    for (const n of notes) tone(ctx, master, n.freq, n.at, n.length, n.wave, n.level, n.slideTo);
  } catch {
    /* a sound must never break the game */
  }
}

/**
 * Plays `name` each time `key` changes to a new value that isn't null/undefined.
 * E.g. useSoundCue('reveal', view.stage === 'reveal' ? view.number : null): once per reveal.
 */
export function useSoundCue(name: SoundName, key: string | number | null | undefined) {
  const last = useRef<string | number | null | undefined>(undefined);
  useEffect(() => {
    if (key !== null && key !== undefined && key !== last.current) playSound(name);
    last.current = key;
  }, [name, key]);
}

/** The same for a game's own sound. `notes` may be null while there is nothing to play. */
export function useNotesCue(notes: readonly Note[] | null, key: string | number | null | undefined) {
  const last = useRef<string | number | null | undefined>(undefined);
  useEffect(() => {
    if (notes && key !== null && key !== undefined && key !== last.current) playNotes(notes);
    last.current = key;
    // Only a new key plays: the notes may be a new list on every render.
  }, [key]);
}
