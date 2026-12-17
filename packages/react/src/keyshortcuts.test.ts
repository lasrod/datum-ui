import { ariaKeyShortcuts } from './keyshortcuts';

describe('ariaKeyShortcuts (#241)', () => {
  it.each([
    ['Ctrl+Z', 'Control+Z'],
    ['Ctrl+Shift+S', 'Control+Shift+S'],
    ['ctrl+o', 'Control+O'],
    ['Alt+F4', 'Alt+F4'],
    ['Shift+F10', 'Shift+F10'],
    ['⌘O', 'Meta+O'],
    ['⌘⇧S', 'Meta+Shift+S'],
    ['Cmd+,', 'Meta+,'],
    ['Ctrl+0', 'Control+0'],
    ['Ctrl++', 'Control++'],
    ['Del', 'Delete'],
    ['Delete', 'Delete'],
    ['Esc', 'Escape'],
    ['F2', 'F2'],
    ['Ctrl+Enter', 'Control+Enter'],
  ])('reads %s as %s', (shown, aria) => {
    expect(ariaKeyShortcuts(shown)).toBe(aria);
  });

  it.each([undefined, '', 'Strg+Z', 'Entf', 'Ctrl+Space', 'Ctrl+Ctrl+Z', 'Ctrl+'])('gives nothing for text it cannot read: %s', (shown) => {
    expect(ariaKeyShortcuts(shown)).toBeUndefined();
  });
});
