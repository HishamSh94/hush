// Leader only: switches night mode (dark colours) for the whole room, TV and every phone.
import type { PartyConnection } from '@hush/sdk';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts({ label: 'Night mode' }, { label: 'الوضع الليلي' });

export function NightToggle({ connection, night }: { connection: PartyConnection; night: boolean }) {
  const t = useTexts(TEXT);
  return (
    <button
      className="night-toggle"
      role="switch"
      aria-checked={night}
      onClick={() => connection.send({ type: 'night', on: !night })}
    >
      <span className="night-icon" aria-hidden="true">
        {night ? '☾' : '☀'}
      </span>
      {t.label}
      <span className="switch" aria-hidden="true">
        <span className="knob" />
      </span>
    </button>
  );
}
