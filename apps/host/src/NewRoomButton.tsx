import { useEffect, useState } from 'react';
import { texts, useTexts } from '@hush/sdk/language';

const TEXT = texts(
  { newRoom: 'New room', sure: 'Press again: everyone leaves this room' },
  { newRoom: 'غرفة جديدة', sure: 'اضغط مرة أخرى: سيخرج الجميع من هذه الغرفة' },
);

/** Closes this party and opens a new room with a new code. Two presses when people are in it. */
export function NewRoomButton({ people, onNewRoom }: { people: number; onNewRoom: () => void }) {
  const t = useTexts(TEXT);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button className={`new-room ${armed ? 'armed' : ''}`} onClick={() => (armed || people === 0 ? onNewRoom() : setArmed(true))}>
      {armed ? t.sure : t.newRoom}
    </button>
  );
}
