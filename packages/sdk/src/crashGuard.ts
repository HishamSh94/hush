// Wrapped around the whole TV page and phone page. Without it a crash while drawing leaves a blank page;
// with it people see "Something went wrong" and a Reload button. Reloading brings everyone back to the
// same room and seat, as after any refresh.
import { Component, createElement, type ReactNode } from 'react';
import { reportProblem } from './errorReporting.ts';
import { texts } from './language.ts';

export const CRASH_TEXT = texts(
  { title: 'Something went wrong', hint: 'Reload to carry on where you were.', button: 'Reload' },
  { title: 'حدث خطأ ما', hint: 'أعد التحميل لتكمل من حيث كنت.', button: 'إعادة التحميل' },
);

interface Props {
  /** The page's own class for a centred screen. */
  className: string;
  children?: ReactNode;
}

export class CrashGuard extends Component<Props, { crashed: boolean }> {
  override state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  override componentDidCatch(error: unknown) {
    reportProblem(error);
  }

  override render() {
    if (!this.state.crashed) return this.props.children;
    // The page's language is still on <html> (the room's, or the phone's own outside a room).
    const t = CRASH_TEXT[document.documentElement.lang === 'ar' ? 'ar' : 'en'];
    return createElement(
      'main',
      { className: this.props.className, role: 'alert' },
      createElement('h1', { className: 'crash-title' }, t.title),
      createElement('p', { className: 'crash-hint' }, t.hint),
      // Already highlighted, so on a TV remote OK is enough.
      createElement('button', { className: 'button', type: 'button', autoFocus: true, onClick: () => location.reload() }, t.button),
    );
  }
}
