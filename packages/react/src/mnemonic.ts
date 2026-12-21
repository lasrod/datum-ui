/*
 * A menu-bar title's or a menu item's mnemonic (#333, decisions/0073): one letter or digit that moves to it,
 * matched by the physical key, `event.code`, so it is the same key under any keyboard layout and whatever an
 * input method is set to. It is drawn after a label that does not start with it, "ファイル(F)", as Windows does.
 */

/** A mnemonic as it is drawn and matched: one Latin letter, upper case, or a digit. Anything else is none. */
export function mnemonicOf(mnemonic: string | undefined): string | undefined {
  return mnemonic && /^[a-z0-9]$/i.test(mnemonic) ? mnemonic.toUpperCase() : undefined;
}

/** The `event.code` of a mnemonic: "F" is KeyF, "1" is Digit1. */
export function mnemonicCode(mnemonic: string | undefined): string | undefined {
  const m = mnemonicOf(mnemonic);
  if (!m) return undefined;
  return /\d/.test(m) ? `Digit${m}` : `Key${m}`;
}

/**
 * Whether "(F)" is drawn after the label: not where the label already starts with the letter, as "File" does.
 * A label that is not plain text, with no `textValue` to read, takes it.
 */
export function mnemonicDrawn(label: string | undefined, mnemonic: string | undefined): boolean {
  const m = mnemonicOf(mnemonic);
  if (!m) return false;
  const first = [...(label ?? '').trim().normalize('NFKC')][0];
  return first?.toUpperCase() !== m;
}

/**
 * The `event.code` a key can be a mnemonic by, or undefined. A key with Ctrl, Alt or Meta is a shortcut, not a
 * mnemonic; Shift is allowed, as typeahead allows it. A key that is part of an input method's composition is
 * the input method's.
 */
export function mnemonicKey(event: KeyboardEvent): string | undefined {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.keyCode === 229) return undefined;
  return /^(Key[A-Z]|Digit\d)$/.test(event.code) ? event.code : undefined;
}

/**
 * The element a mnemonic key moves to: the next one after `from`, in the order given, whose `data-mnemonic` is
 * the key's, from the start again after the last. Pressed again, the key cycles through every one that has it.
 */
export function nextMnemonic(elements: readonly HTMLElement[], from: Element | null, code: string): HTMLElement | undefined {
  const matching = elements.filter((element) => mnemonicCode(element.dataset.mnemonic) === code);
  if (!from) return matching[0];
  return matching.find((element) => element !== from && !!(from.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) && !element.contains(from))
    ?? matching[0];
}
