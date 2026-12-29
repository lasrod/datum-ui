import { useEffect } from 'react';

/*
 * Option+Tab in an overlay (#418). In Safari it is the key that reaches every control, unless "Press Tab to
 * highlight each item on a webpage" is on. React Aria's focus trap, which a dialog, a menu and a popover have,
 * leaves a Tab with Alt held to the browser, which takes the focus out of a modal dialog and leaves a menu open.
 * So inside one the key is passed on as a plain Tab, forwards or back. Where nothing takes that, the browser's
 * own Option+Tab goes on. Elsewhere Alt+Tab belongs to the system and never reaches the page.
 */
const OVERLAY = '.datum-dialog, .datum-popover';

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const { target } = event;
  if (!(target instanceof Element) || !target.closest(OVERLAY)) return;
  event.stopImmediatePropagation();
  const tab = new KeyboardEvent('keydown', {
    key: 'Tab', code: 'Tab', keyCode: 9, shiftKey: event.shiftKey, repeat: event.repeat, bubbles: true, cancelable: true, composed: true,
  });
  if (!target.dispatchEvent(tab)) event.preventDefault();
}

let users = 0;

/** One listener for the page, while any component that can open an overlay is on it. */
export function useOptionTab() {
  useEffect(() => {
    if (users++ === 0) document.addEventListener('keydown', onKeyDown, true);
    return () => {
      if (--users === 0) document.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);
}
