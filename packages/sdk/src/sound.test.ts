import { describe, expect, it } from 'vitest';
import { playHeat, playNotes, playSound, setSoundOn, soundState, unlockSound, type SoundName } from './sound.ts';

const ALL: SoundName[] = ['tick', 'tickLast', 'join', 'start', 'ding', 'buzz', 'whoosh', 'reveal', 'timeUp', 'fanfare', 'bonk'];

describe('sound', () => {
  it('never breaks anything where sound is not available (tests, old browsers)', () => {
    expect(() => unlockSound()).not.toThrow();
    expect(() => playHeat(0.9)).not.toThrow();
    expect(() => playNotes([{ freq: 440, at: 0, length: 0.1, wave: 'sine', level: 0.3 }])).not.toThrow();
    for (const name of ALL) expect(() => playSound(name)).not.toThrow();
  });

  it("the leader's switch turns it off and on", () => {
    setSoundOn(false);
    expect(soundState()).toBe('off');
    setSoundOn(true);
    expect(soundState()).not.toBe('off');
  });
});
