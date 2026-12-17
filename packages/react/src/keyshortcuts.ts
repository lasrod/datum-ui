/**
 * The ARIA form of a shortcut shown as text, for `aria-keyshortcuts` (#241): "Ctrl+Shift+S" is
 * "Control+Shift+S", "⌘O" is "Meta+O", "Del" is "Delete". Modifiers come first, in the order shown; a
 * letter is upper case, as the key value the spec's examples use. Text it cannot read, such as a localised
 * "Strg+Z" or "Entf", gives undefined: no attribute is better than a wrong one, and the product can say it.
 */
const MODIFIERS: Record<string, string> = {
  ctrl: 'Control', control: 'Control', '⌃': 'Control',
  cmd: 'Meta', command: 'Meta', meta: 'Meta', '⌘': 'Meta',
  alt: 'Alt', option: 'Alt', opt: 'Alt', '⌥': 'Alt',
  shift: 'Shift', '⇧': 'Shift',
};

const KEYS: Record<string, string> = {
  del: 'Delete', delete: 'Delete', '⌦': 'Delete',
  backspace: 'Backspace', '⌫': 'Backspace',
  esc: 'Escape', escape: 'Escape', '⎋': 'Escape',
  enter: 'Enter', return: 'Enter', '↵': 'Enter', '⏎': 'Enter',
  tab: 'Tab', '⇥': 'Tab',
  ins: 'Insert', insert: 'Insert',
  home: 'Home', end: 'End',
  pgup: 'PageUp', pageup: 'PageUp', pgdn: 'PageDown', pgdown: 'PageDown', pagedown: 'PageDown',
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
  '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight',
};

function key(token: string): string | undefined {
  const named = KEYS[token.toLowerCase()];
  if (named) return named;
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(token)) return token.toUpperCase();
  // One printable character: a letter, a digit or a sign ("Ctrl+,"). A space cannot be said in the list.
  if ([...token].length === 1 && token.trim()) return token.toUpperCase();
  return undefined;
}

export function ariaKeyShortcuts(shown: string | undefined): string | undefined {
  const text = shown?.trim();
  if (!text) return undefined;
  const modifiers: string[] = [];
  let rest = text;
  // Mac glyphs come before the key with no separator: "⌘⇧S".
  while (rest.length > 1 && MODIFIERS[rest[0]!]) {
    modifiers.push(MODIFIERS[rest[0]!]!);
    rest = rest.slice(1).replace(/^\+/, '');
  }
  // "Ctrl++" is Control and the plus key.
  const tokens = rest.endsWith('++') ? [...rest.slice(0, -2).split('+'), '+'] : rest.split('+');
  const last = tokens.pop()!.trim();
  for (const token of tokens) {
    const modifier = MODIFIERS[token.trim().toLowerCase()];
    if (!modifier) return undefined;
    modifiers.push(modifier);
  }
  const main = key(last);
  if (!main || new Set(modifiers).size !== modifiers.length) return undefined;
  return [...modifiers, main].join('+');
}
