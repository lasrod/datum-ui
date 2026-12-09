import { useCallback, useEffect, useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react';

/** Keys that are only modifiers: pressing one alone is not doing something else. */
export const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

export type NextInteractionOptions = {
  /** What is part of the overlay: a press, a wheel or a key there is not something else. */
  inside: (target: Element) => boolean;
  /** A pointer press outside counts. Default true. */
  press?: boolean;
  /** Which keys count: by default every key but a modifier alone. `false`: none. */
  keys?: false | ((event: KeyboardEvent) => boolean);
  /** A wheel outside counts. Default true. */
  wheel?: boolean;
  /**
   * A scroll outside counts: any (the default), none (`false`), or only of an element that contains
   * the one returned, the anchor's ancestors. A function that returns `null` means any.
   */
  scroll?: false | (() => Element | null);
  /** The window losing focus counts. Default true. */
  blur?: boolean;
};

const insideOf = (event: Event, inside: (target: Element) => boolean) =>
  event.target instanceof Element && inside(event.target);

/**
 * Calls `onInteraction` at the next thing the person does that is not on the overlay: a pointer press
 * outside it, a key, a wheel, a scroll, the window losing focus. Pointer movement is not an
 * interaction. Only input that starts while it is active counts: the listeners attach after the render
 * that made it active, a held key's repeats are ignored, and the release, `keyup` and `click` of the
 * input that opened it are never listened for. A scroll is the page's answer to something, not always
 * the person's: one in the two frames after it became active, or after focus moved, is that input's
 * own, as when `focus()` scrolls the field into view, and does not count. In the capture phase, so a
 * canvas that handles its own events cannot hide them.
 *
 * `useAnchoredTooltip`, `Toggletip`, an unavailable control's reason and `ConsequencePopover` close on it,
 * each with its own set.
 */
export function useNextInteraction(active: boolean, onInteraction: (event: Event) => void, options: NextInteractionOptions) {
  const latest = useRef({ onInteraction, options });
  latest.current = { onInteraction, options };
  useEffect(() => {
    if (!active) return undefined;
    const now = () => latest.current.options;
    const fire = (event: Event) => latest.current.onInteraction(event);
    // Scroll events are dispatched before the frame's animation callbacks: two frames on, any scroll
    // the opening input or a focus move caused has been dispatched.
    let quiet = 0;
    let frame = 0;
    const hush = () => {
      quiet = 2;
      cancelAnimationFrame(frame);
      const tick = () => { quiet -= 1; if (quiet > 0) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    };
    hush();
    const onPointerDown = (event: PointerEvent) => {
      if (now().press !== false && !insideOf(event, now().inside)) fire(event);
    };
    const onWheel = (event: WheelEvent) => {
      if (now().wheel !== false && !insideOf(event, now().inside)) fire(event);
    };
    const onScroll = (event: Event) => {
      const { scroll, inside } = now();
      if (scroll === false || quiet > 0 || insideOf(event, inside)) return;
      const anchor = scroll?.() ?? null;
      if (anchor && !(event.target instanceof Node && event.target.contains(anchor))) return;
      fire(event);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const { keys, inside } = now();
      if (keys === false || event.repeat || MODIFIERS.has(event.key)) return;
      if (keys && !keys(event)) return;
      if (insideOf(event, inside)) return;
      fire(event);
    };
    const onBlur = (event: Event) => { if (now().blur !== false) fire(event); };
    document.addEventListener('focusin', hush, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('focusin', hush, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('wheel', onWheel, { capture: true });
      document.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [active]);
}

/* --- One tip open at a time ------------------------------------------------------ */

/** The tip that is open: a toggletip, an unavailable control's reason, a segment's, a menu item's help or reason. */
let openTip: { close: () => void } | null = null;

/** Every tip that waits on a resting pointer shares one warm clock, so moving from one to the next opens it at once. */
export const tipWarmth = { closedAt: -Infinity };

/**
 * One tip open at a time, whatever kind it is (decisions/0038): while `open`, this one holds the record,
 * and taking it closes the one that held it. Internal: a product's own popups have no need to join once
 * DATUM's controls say why themselves. `ConsequencePopover` is not a tip and keeps its own rule.
 */
export function useOneOpenTip(open: boolean, close: () => void) {
  const me = useRef({ close });
  me.current.close = close;
  useEffect(() => {
    if (!open) return undefined;
    const self = me.current;
    if (openTip && openTip !== self) openTip.close();
    openTip = self;
    return () => { if (openTip === self) openTip = null; };
  }, [open]);
}

/* --- Focus going back ---------------------------------------------------------- */

const CLIPS = /^(hidden|clip|auto|scroll)$/;

/** The part of an element that can be seen: its box, clipped by each ancestor that clips and by the window. */
export function seenBox(element: Element) {
  let { top, bottom, left, right } = element.getBoundingClientRect();
  for (let at = element.parentElement; at && at !== element.ownerDocument.documentElement; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (!CLIPS.test(style.overflowX) && !CLIPS.test(style.overflowY)) continue;
    const clip = at.getBoundingClientRect();
    top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom);
    left = Math.max(left, clip.left); right = Math.min(right, clip.right);
  }
  return { top: Math.max(top, 0), bottom: Math.min(bottom, window.innerHeight), left: Math.max(left, 0), right: Math.min(right, window.innerWidth) };
}

/** Whether `element` is in a native modal `<dialog>`, which is in the top layer, above everything else. */
const inTopLayer = (element: Element) => {
  const dialog = element.closest('dialog');
  try { return !!dialog?.matches(':modal'); } catch { return false; }
};

/**
 * Whether `element` is behind a DATUM `Dialog` that is open. React Aria makes the rest of the page inert
 * only once its modal has entered, so a surface closing in the update that opened one (a click without a
 * press that cancels a question and opens a dialog, #94) cannot tell from `inert` yet: the dialog is
 * marked (`data-datum-modal`) for this. Behind it is outside it and before it in the page, wherever its
 * portal is; a popover or menu opened from it, or a dialog opened over it, comes after it and is above
 * it. Not behind it: a native modal `<dialog>`, in the top layer above it wherever it is, and what React
 * Aria keeps above a modal (`data-react-aria-top-layer`), as a toggletip or a consequence popover is,
 * whose portal React may place before the dialog's when both mount together. A dialog that is closing
 * (`data-exiting`) no longer counts. Everything else, `inert` and the browser refusing focus decide.
 */
function behindDatumModal(element: Element): boolean {
  const modals = document.querySelectorAll('[data-datum-modal]:not([data-exiting])');
  if (!modals.length || inTopLayer(element) || element.closest('[data-react-aria-top-layer]')) return false;
  // In a shadow root, where it is in the page is where its outermost host is.
  let at: Element = element;
  for (let root = at.getRootNode(); root instanceof ShadowRoot; root = at.getRootNode()) at = root.host;
  return [...modals].some((modal) =>
    !modal.contains(at) && !!(at.compareDocumentPosition(modal) & Node.DOCUMENT_POSITION_FOLLOWING));
}

/**
 * Whether focus may go to `element`: it is in the page, not inert, and not behind a DATUM dialog that is
 * open. What a modal blocks in other ways, as a native `<dialog>` opened with `showModal()` does, the
 * browser refuses, which `focusBack` checks.
 */
export function canTakeFocus(element: Element | null | undefined): element is HTMLElement {
  return element instanceof HTMLElement && element.isConnected && !element.closest('[inert]') && !behindDatumModal(element);
}

/**
 * Focus going back to where it came from, as F6 back and a closing surface send it. The page does not
 * move while at least half of the element can be seen; one that is mostly or wholly out of view (the
 * page scrolled sideways to reach the surface, say) is scrolled the least distance into it, so focus is
 * not left where it cannot be seen (WCAG 2.4.11, #74). Half, not all: a large element such as a canvas
 * may be clipped on purpose, and scrolling its container would move what it shows.
 *
 * Never to an element that cannot take it (`canTakeFocus`), as when the click that closed the surface
 * opened a modal (#94), and it says whether focus went: an element the browser would not focus, behind
 * a native modal say, is not focus gone there.
 */
export function focusBack(element: HTMLElement): boolean {
  if (!canTakeFocus(element)) return false;
  element.focus({ preventScroll: true });
  // Asked of its own root: in a shadow root, the document's active element is the host.
  const active = (element.getRootNode() as Document | ShadowRoot).activeElement;
  if (active !== element && !element.contains(active)) return false;
  const box = element.getBoundingClientRect();
  const seen = seenBox(element);
  const area = Math.max(0, seen.bottom - seen.top) * Math.max(0, seen.right - seen.left);
  if (area < (box.width * box.height) / 2) element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  return true;
}

/** Focus to the first of these that takes it (`focusBack`); each is asked only if those before it did not. */
export function focusFirst(candidates: Array<() => Element | null | undefined>): boolean {
  for (const candidate of candidates) {
    const element = candidate();
    if (element instanceof HTMLElement && focusBack(element)) return true;
  }
  return false;
}

/* --- F6 ---------------------------------------------------------------------- */

/** The surfaces F6 reaches now, the latest opened last: only that one answers. */
const f6Order: Array<RefObject<HTMLElement | null>> = [];

/**
 * F6 to a non-modal surface that arrived without taking focus, and back: from anywhere, F6 moves focus
 * to `first()` (or the surface), and F6 from inside returns it to where it was. In the capture phase,
 * so a canvas that handles its own keys cannot keep the person out. With several open, the one that
 * opened last answers (decisions/0033, 0036). Closing with focus inside returns it.
 *
 * Spread `focusProps` on the surface, so focus that came in by Tab or a click also knows its way back.
 */
export function useF6Route(open: boolean, ref: RefObject<HTMLElement | null>, first: () => HTMLElement | null) {
  // Where focus was before it came in, and whether it is inside now.
  const from = useRef<HTMLElement | null>(null);
  const inside = useRef(false);
  const firstRef = useRef(first);
  firstRef.current = first;

  const back = useCallback(() => {
    inside.current = false;
    const target = from.current;
    from.current = null;
    // Where it came from may have gone, or be behind a modal that opened since: then not there.
    if (!(target && focusBack(target)) && ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }, [ref]);

  useEffect(() => {
    if (!open) return undefined;
    f6Order.push(ref);
    const onKey = (event: KeyboardEvent) => {
      const el = ref.current;
      if (!el || event.key !== 'F6' || event.altKey || event.ctrlKey || event.metaKey) return;
      if (f6Order[f6Order.length - 1] !== ref || event.defaultPrevented) return;
      event.preventDefault();
      if (el.contains(document.activeElement)) { back(); return; }
      from.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      (firstRef.current() ?? el).focus();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const at = f6Order.lastIndexOf(ref);
      if (at >= 0) f6Order.splice(at, 1);
    };
  }, [open, ref, back]);

  // Closing with focus inside returns it, rather than leaving it on the page's body.
  useLayoutEffect(() => {
    if (!open && inside.current) back();
  }, [open, back]);

  const focusProps = {
    onFocus(event: FocusEvent<HTMLElement>) {
      if (!inside.current && !(event.relatedTarget instanceof Node && ref.current?.contains(event.relatedTarget))) {
        from.current ??= event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
      }
      inside.current = true;
    },
    onBlur(event: FocusEvent<HTMLElement>) {
      // Focus that goes nowhere, as when a button is removed, has not left for somewhere else.
      if (event.relatedTarget instanceof Node && !ref.current?.contains(event.relatedTarget)) {
        inside.current = false;
        from.current = null;
      }
    },
  };
  return { back, focusProps };
}

/* --- Focus order -------------------------------------------------------------- */

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

/** The elements Tab reaches, in document order. Positive tabindex is not honoured: DATUM never sets one. */
export function tabbables(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((element) =>
    element.tabIndex >= 0 && !element.closest('[inert], [hidden]') && (element.checkVisibility?.() ?? true));
}

/** The next Tab stop after `after` in the document, leaving out anything inside `skip`. */
export function nextTabbable(after: Element, skip: Element | null): HTMLElement | null {
  const all = tabbables();
  const position = (element: Element) => after.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
  return all.find((element) => element !== after && !after.contains(element) && !skip?.contains(element) && position(element)) ?? null;
}

/* --- Where focus was ------------------------------------------------------------ */

/** Overlays: focus inside one is not where a person was working. */
const OVERLAY = '.datum-popover, .datum-dialog, .datum-consequence, .datum-toggletip-content, .datum-notice';
/** Overlays that come and go over the work: all of them but a dialog, which is work while it is open. */
export const PASSING = '.datum-popover, .datum-consequence, .datum-toggletip-content, .datum-notice';
// Held weakly: a dialog that closed is not kept alive by having been focused.
let lastOutside: WeakRef<HTMLElement> | null = null;
let lastWorking: WeakRef<HTMLElement> | null = null;
let watchers = 0;
const note = (element: EventTarget | null) => {
  if (!(element instanceof HTMLElement) || element === document.body) return;
  if (!element.closest(OVERLAY)) lastOutside = new WeakRef(element);
  if (!element.closest(PASSING)) lastWorking = new WeakRef(element);
};
const track = (event: Event) => note(event.target);
const connected = (ref: WeakRef<HTMLElement> | null) => {
  const element = ref?.deref();
  return element?.isConnected ? element : null;
};

/** Keeps `workingFocus` current while a component that needs it is mounted. */
export function useWorkingFocus() {
  useEffect(() => {
    if (watchers++ === 0) {
      // Nothing was watching: where focus went since is unknown, so start again from where it is.
      lastOutside = lastWorking = null;
      note(document.activeElement);
      document.addEventListener('focusin', track, true);
    }
    return () => {
      if (--watchers === 0) document.removeEventListener('focusin', track, true);
    };
  }, []);
}

/**
 * Where the person was working: the focused element, or, while focus is on the body or in an overlay
 * that is passing, such as a menu that ran a command, the last element focused outside one. A dialog is
 * work while it is open, DATUM's or a product's own: a control in it, focused last, is where they were
 * (#94). When that has gone, as a dialog that closed, the last element focused outside every overlay.
 * Cheap: no layout and no search of the page, so it may be asked each frame.
 */
export function workingFocus(): HTMLElement | null {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && !active.closest(PASSING)) return active;
  return connected(lastWorking) ?? connected(lastOutside);
}

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/** The element itself if it takes focus, else the first inside it that does. */
export function focusableIn(element: Element | null): HTMLElement | null {
  if (!(element instanceof HTMLElement) || !element.isConnected) return null;
  if (element.matches(FOCUSABLE) && !element.matches(':disabled')) return element;
  return element.querySelector<HTMLElement>(`${FOCUSABLE.split(', ').map((s) => `${s}:not(:disabled)`).join(', ')}`);
}
