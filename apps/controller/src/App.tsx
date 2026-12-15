import { APP_NAME } from '@hush/shared';
import { useServerStatus } from './useServerStatus.ts';

const LABEL = { checking: 'Checking server…', online: 'Server online', offline: 'Server offline' } as const;

export function App() {
  const status = useServerStatus();
  return (
    <main className="screen">
      <h1>{APP_NAME}</h1>
      <p className="subtitle">Phone controller</p>
      <p className={`status status-${status}`}>{LABEL[status]}</p>
    </main>
  );
}
