/**
 * The page's Tab order, for a widget that hands the Tab key on: an open menu holds the focus, so Tab there
 * closes it and moves the focus as Tab would have from the element the focus went back to (#273).
 */

const FOCUSABLE = [
  'a[href]', 'area[href]', 'button', 'input', 'select', 'textarea', 'iframe', 'summary', '[tabindex]',
  '[contenteditable]:not([contenteditable="false"])', 'audio[controls]', 'video[controls]',
].join(', ');

/** True when Tab can stop on the element: focusable, in the order, enabled, and shown. */
export function isTabStop(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.matches(FOCUSABLE)) return false;
  if (element.tabIndex < 0 || element.matches(':disabled')) return false;
  if (element instanceof HTMLInputElement && element.type === 'hidden') return false;
  if (element.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  // A radio in a group with one checked is reached by its checked one only.
  if (element instanceof HTMLInputElement && element.type === 'radio' && !element.checked && element.name) {
    const scope = element.form ?? element.ownerDocument;
    const group = [...scope.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter((radio) => radio.name === element.name);
    if (group.some((radio) => radio.checked)) return false;
  }
  const visible = (element as HTMLElement & { checkVisibility?: (options?: object) => boolean }).checkVisibility;
  return typeof visible === 'function' ? visible.call(element, { visibilityProperty: true }) : true;
}

/**
 * The next Tab stop after `from`, or the one before it with `backward`, as Tab and Shift+Tab would find them:
 * the order of the document, without positive `tabindex`, which DATUM does not use. Inside a modal dialog
 * the order is the dialog's, and wraps at its ends, as its focus trap does. A stop inside an open menu does
 * not count: it is the menu being left, and neither does a stop that holds `from`, going backward. Past the
 * page's last stop there is none.
 */
export function nextTabStop(from: Element, backward = false): HTMLElement | null {
  const modal = from.closest('[aria-modal="true"], dialog[open]');
  const scope: ParentNode = modal ?? from.ownerDocument;
  const stops = [...scope.querySelectorAll(FOCUSABLE)].filter(
    (element) => !element.closest('.datum-popover[data-kind="menu"]') && isTabStop(element),
  ) as HTMLElement[];
  const wanted = backward ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  // A stop that holds `from` precedes it in the document, but Shift+Tab from inside it goes to the stop before
  // it: the element a menu was opened on can sit inside its own Tab stop, as a canvas in its host (#324).
  const beyond = stops.filter((element) => {
    const position = from.compareDocumentPosition(element);
    return element !== from && position & wanted && !(position & Node.DOCUMENT_POSITION_CONTAINS);
  });
  const next = backward ? beyond.at(-1) : beyond[0];
  if (next) return next;
  if (!modal) return null;
  const wrapped = (backward ? stops.at(-1) : stops[0]) ?? null;
  return wrapped === from ? null : wrapped;
}
