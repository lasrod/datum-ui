import { useEffect } from 'react';

/* Focus returns to the trigger when an overlay closes, and a browser may show that
 * return as keyboard focus even after a mouse click. The ring is for keyboard users,
 * so after pointer input the trigger keeps focus without it, until a key is pressed. */
let lastInput: 'pointer' | 'keyboard' = 'keyboard';

export function useInputTracking() {
  useEffect(() => {
    const pointer = () => { lastInput = 'pointer'; };
    const keyboard = () => { lastInput = 'keyboard'; };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, []);
}

/** `closed` is the overlay that closed, when it may turn out to be still there. */
export function quietFocusReturn(open: boolean, closed?: Element | null) {
  if (open || lastInput !== 'pointer') return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (closed?.isConnected) return;
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || !element.matches('.datum-button, .datum-statusbar-button, .datum-menubar-item, .datum-select, .datum-toggletip, .datum-field-label-action, .datum-list-row-action')) return;
    element.dataset.quietFocus = '';
    const clear = () => {
      delete element.dataset.quietFocus;
      element.removeEventListener('keydown', clear);
      element.removeEventListener('blur', clear);
    };
    element.addEventListener('keydown', clear);
    element.addEventListener('blur', clear);
  }));
}
