// TV remote support: the arrow buttons move a highlight (keyboard focus) to the nearest button or link
// in that direction; OK / Enter presses it (browsers do that for buttons and links already).
// Google TV's browser sends the remote's arrows as ArrowUp/Down/Left/Right keys; so does a keyboard.
// Nothing is highlighted until the first arrow press, so a stray OK can't press anything by accident.
import { useEffect } from 'react';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const KEYS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

const center = (b: Box) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

/**
 * Which box the highlight moves to from `from`, going `direction`: the closest one whose centre lies
 * that way, preferring boxes straight ahead over ones off to the side. -1 = nothing that way.
 */
export function nextInDirection(from: Box, boxes: readonly Box[], direction: Direction): number {
  const a = center(from);
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const b = center(box);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    // Distance along the direction (must be ahead) and sideways from it.
    const ahead = direction === 'up' ? -dy : direction === 'down' ? dy : direction === 'left' ? -dx : dx;
    const side = direction === 'up' || direction === 'down' ? Math.abs(dx) : Math.abs(dy);
    if (ahead <= 1) return;
    const score = ahead + side * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** The first box in reading order (top to bottom, then left to right). */
export function firstBox(boxes: readonly Box[]): number {
  let best = -1;
  boxes.forEach((box, i) => {
    const b = boxes[best];
    if (!b || box.top < b.top - 4 || (Math.abs(box.top - b.top) <= 4 && box.left < b.left)) best = i;
  });
  return best;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function focusables(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  });
}

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** Arrow keys move the highlight around the TV page. Used once, by the TV app. */
export function useRemoteNavigation() {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const direction = KEYS[event.key];
      if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
      const active = document.activeElement as HTMLElement | null;
      // Typing in a text box: left/right move the cursor there.
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && (direction === 'left' || direction === 'right')) return;
      const items = focusables();
      event.preventDefault(); // the TV page never scrolls with the arrows
      if (items.length === 0) return;
      const current = active && items.includes(active) ? active : null;
      const index = current
        ? nextInDirection(boxOf(current), items.map(boxOf), direction)
        : firstBox(items.map(boxOf));
      if (index >= 0) {
        items[index]!.focus();
        items[index]!.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
