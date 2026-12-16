// Leader only: switches the TV's sound effects on or off for the room.
import type { PartyConnection } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts({ label: 'Sound on TV' }, { label: 'الصوت على التلفاز' });

export function SoundToggle({ connection, sound }: { connection: PartyConnection; sound: boolean }) {
  const t = useTexts(TEXT);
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
      {t.label}
      <span className="switch" aria-hidden="true">
        <span className="knob" />
      </span>
    </button>
  );
}
