// Leader only: switches the TV's sound effects on or off for the room.
import type { PartyConnection } from '@hush/sdk';

export function SoundToggle({ connection, sound }: { connection: PartyConnection; sound: boolean }) {
  return (
    <button
      className="night-toggle"
      role="switch"
      aria-checked={sound}
      onClick={() => connection.send({ type: 'sound', on: !sound })}
    >
      <span className="night-icon" aria-hidden="true">
        {sound ? '🔊' : '🔇'}
      </span>
      Sound on TV
      <span className="switch" aria-hidden="true">
        <span className="knob" />
      </span>
    </button>
  );
}
