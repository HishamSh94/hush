// The TV's sound: follows the leader's switch, unlocks on the first press (browsers need one),
// and says whether to show the "press a button for sound" hint.
import { useEffect, useState } from 'react';
import { onSoundState, setSoundOn, soundState, unlockSound, type SoundState } from '@hush/sdk/sound';

export function useSound(on: boolean): SoundState {
  const [state, setState] = useState<SoundState>(soundState);
  useEffect(() => setSoundOn(on), [on]);
  useEffect(() => {
    const off = onSoundState(setState);
    // Any remote button, key, click or tap on the TV page allows sound from then on.
    const unlock = () => unlockSound();
    for (const type of ['keydown', 'pointerdown', 'touchstart'] as const) window.addEventListener(type, unlock, { passive: true });
    setState(soundState());
    return () => {
      off();
      for (const type of ['keydown', 'pointerdown', 'touchstart'] as const) window.removeEventListener(type, unlock);
    };
  }, []);
  return state;
}
