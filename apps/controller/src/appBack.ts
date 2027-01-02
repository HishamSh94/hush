// The Back button (or Back swipe) inside the phone app. The app asks the page first, with window.hushBack():
// true = the page has done something with it; false = the app goes a page back, or to the background.
//   1. An open window or a step with its own "back" or "close" button: that button is pressed (marked data-back).
//   2. In a room: "Leave the room?".
import { useEffect } from 'react';

let askToLeave: (() => void) | null = null;

export function pressBack(root: ParentNode = document): boolean {
  const button = [...root.querySelectorAll<HTMLElement>('[data-back]')].at(-1); // the last one lies on top
  if (button) {
    button.click();
    return true;
  }
  askToLeave?.();
  return askToLeave !== null;
}

/** While this screen is shown, Back asks before leaving. `ask` must stay the same function. */
export function useBackAsks(ask: () => void) {
  useEffect(() => {
    askToLeave = ask;
    return () => {
      askToLeave = null;
    };
  }, [ask]);
}

if (typeof window !== 'undefined') (window as unknown as { hushBack: () => boolean }).hushBack = () => pressBack();
