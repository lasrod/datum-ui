import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { FocusScope } from 'react-aria/FocusScope';
import { useOverlayPosition } from 'react-aria/useOverlayPosition';
import type { AnchorRect } from './AnchoredTooltip';
import { Button } from './Button';
import { useOverlayRoot } from './DatumRoot';
import { focusBack, focusableIn, useF6Route, useNextInteraction, useWorkingFocus, workingFocus } from './interaction';
import { cx } from './internal';

/**
 * What a consequence points at: the control just used, a ref that follows it when it is replaced, or a
 * rectangle in client pixels, such as the point a context menu opened at. A menu gives its trigger, or
 * its point, to `onAction` (decisions/0036, D7).
 */
export type ConsequenceAnchor = Element | RefObject<Element | null> | AnchorRect;

export type ConsequenceUndo = {
  onUndo: () => void;
  /** "Undo" by default. */
  label?: string;
  /** The application's undo shortcut, as text ("Ctrl+Z"): the button's description. It binds nothing. */
  shortcut?: string;
};

type Common = {
  /** Keep it mounted and switch this, so its live region is in the page before its text. */
  open: boolean;
  anchor: ConsequenceAnchor | null;
  /** One line: what the action did ("Hidden nodes are no longer exported"), or what it will do. */
  message: ReactNode;
  /** Every way it closes: the next interaction, Escape, Undo, either answer. The product sets `open` to false. */
  onClose: () => void;
  /**
   * Where focus goes when it closes with nowhere else to be: when neither the control that had focus
   * before it nor anything in the anchor is still in the page, as when the product removed the control
   * that opened it. Give the region the person was working in, or a control in it: the element itself
   * if it takes focus, else the first control inside it, gets focus. Without it, focus is left on the
   * page's body (#53).
   */
  returnFocus?: () => HTMLElement | null;
  className?: string;
};

export type ConsequencePopoverProps = Common & (
  | {
    /** Informing (the default): it is done, and can be undone. Takes no focus; F6 reaches Undo. */
    mode?: 'inform';
    undo?: ConsequenceUndo;
  }
  | {
    /** Confirming: it waits. A non-modal dialog that takes focus, named by its message. */
    mode: 'confirm';
    /** A verb, the action's own: "Turn off", not OK. */
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
    onCancel?: () => void;
    /** Starts on Cancel rather than the action. Set it on purpose, per action. */
    risky?: boolean;
  });

const OFFSET = 4;
/** How long a closed informing message stays in its region: past any announcement of one line. */
export const CONSEQUENCE_CLEAR_DELAY = 5000;
/** Surfaces F6 reaches: focus moving to one does not leave a question unanswered. */
const F6_SURFACE = '.datum-notice, .datum-consequence';
/** The open one: a new consequence replaces it. */
let current: { close: () => void } | null = null;

const isRect = (anchor: ConsequenceAnchor): anchor is AnchorRect => !('current' in anchor) && !(anchor instanceof Element);
const elementOf = (anchor: ConsequenceAnchor | null): Element | null =>
  !anchor || isRect(anchor) ? null : anchor instanceof Element ? anchor : anchor.current;
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/** The part of an element's box that its scrolling and clipping ancestors leave in view. */
function visible(element: Element): DOMRect {
  let { left, top, right, bottom } = element.getBoundingClientRect();
  for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (!/auto|scroll|hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)) continue;
    const box = node.getBoundingClientRect();
    left = clamp(left, box.left, box.right);
    right = clamp(right, box.left, box.right);
    top = clamp(top, box.top, box.bottom);
    bottom = clamp(bottom, box.top, box.bottom);
  }
  return new DOMRect(left, top, right - left, bottom - top);
}

/**
 * One line at the moment of action, anchored to the control just used, saying what the action did or
 * is about to do (decisions/0036). Below the anchor, start-aligned, 4px clear, above where it does not
 * fit; on an overlay's surface, without a shadow. Controlled and kept mounted, as `Notice` is.
 *
 * Informing: it is done. The message is a polite live region that was in the page before it, and Undo
 * is outside it. It takes no focus: F6 moves to Undo and back, and Tab or Shift+Tab from Undo also goes
 * back, and closes it. The next interaction closes it: a press outside, a key (not a modifier alone,
 * not F6), a wheel, a scroll of what holds the anchor, a window blur; and Escape. It does not time out.
 * The message stays in its region, hidden, for a few seconds after it closes, so a fast key does not
 * cut its announcement off, and then goes, so reading the page later does not meet it.
 *
 * Confirming: it waits. A non-modal dialog named by its message: focus moves to the action, or to Cancel
 * when `risky`, Tab stays between the two, and focus returns to the control. Escape, a press or a click
 * outside, and focus moving outside (except to another surface F6 reaches) are Cancel. A scroll, a
 * resize or a layout change never closes it: it follows its anchor, and holds at the edge of the region
 * the anchor scrolled out of.
 *
 * Not for a destructive, irreversible action (an `alertdialog`), an ordinary result such as Saved (the
 * status bar), or something the person did not do (`Notice`).
 */
export function ConsequencePopover(props: ConsequencePopoverProps) {
  const { open, anchor, message, className } = props;
  const confirming = props.mode === 'confirm';
  const root = useOverlayRoot();
  const ref = useRef<HTMLDivElement>(null);
  const messageId = useId();
  const shortcutId = useId();
  useWorkingFocus();

  const latest = useRef({ props, anchor });
  latest.current = { props, anchor };
  const close = useCallback(() => latest.current.props.onClose(), []);
  const cancel = useCallback(() => {
    const p = latest.current.props;
    if (p.mode === 'confirm') p.onCancel?.();
    p.onClose();
  }, []);

  // A new consequence replaces the one before it.
  const me = useRef({ close });
  useEffect(() => {
    if (!open) return undefined;
    if (current && current !== me.current) current.close();
    current = me.current;
    return () => { if (current === me.current) current = null; };
  }, [open]);

  // Where it points: the anchor, what replaced it, or, if it went, where focus went. Kept inside the
  // regions that scroll it, so a waiting question holds at their edge.
  const last = useRef<DOMRect | null>(null);
  const targetRect = useCallback(() => {
    const a = latest.current.anchor;
    let rect: DOMRect | null = null;
    if (a && isRect(a)) rect = new DOMRect(a.x, a.y, a.width, a.height);
    else {
      let element = elementOf(a);
      if (!element?.isConnected) element = workingFocus();
      if (element?.isConnected) rect = visible(element);
    }
    if (rect) last.current = rect;
    return last.current ?? new DOMRect(0, 0, 0, 0);
  }, []);
  // React Aria places from an element; the rectangle above is what it measures.
  const page = useRef<Element | null>(typeof document === 'undefined' ? null : document.documentElement);
  const { overlayProps, updatePosition } = useOverlayPosition({
    targetRef: page,
    overlayRef: ref,
    placement: 'bottom start',
    offset: OFFSET,
    containerPadding: 12,
    isOpen: open,
    onClose: null,
    getTargetRect: targetRect,
  });

  // Confirming follows its anchor through scrolls and layout changes. Each frame is cheap: one rectangle.
  useEffect(() => {
    if (!open || !confirming) return undefined;
    let frame = 0;
    let seen = '';
    const follow = () => {
      const r = targetRect();
      const key = `${r.x} ${r.y} ${r.width} ${r.height}`;
      if (key !== seen) { seen = key; updatePosition(); }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [open, confirming, targetRect, updatePosition]);

  // Escape closes it, or cancels, wherever focus is, and goes no further: the first Escape is its own.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, cancel]);

  const inside = useCallback((target: Element) => !!ref.current?.contains(target), []);
  // Informing: the next interaction that is not on it.
  useNextInteraction(open && !confirming, close, {
    inside,
    keys: (event) => event.key !== 'F6' && event.key !== 'Escape',
    scroll: () => elementOf(latest.current.anchor),
  });
  // Confirming: a press outside is Cancel, and nothing else closes it.
  useNextInteraction(open && confirming, cancel, { inside, keys: false, wheel: false, scroll: false, blur: false });
  // So are a click outside that came without a press, as from a script or an assistive technology, and
  // focus moving out. Both from the next task on: the click of the input that asked, and a menu handing
  // focus back to its trigger as it closes, are part of asking.
  useEffect(() => {
    if (!open || !confirming) return undefined;
    let armed = false;
    let frame = 0;
    const timer = setTimeout(() => { frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { armed = true; }); }); });
    // Closing returns focus before this is removed: that is not someone leaving.
    const outside = (target: EventTarget | null) =>
      latest.current.props.open && target instanceof Element && !ref.current?.contains(target);
    const onClick = (event: MouseEvent) => { if (armed && outside(event.target)) cancel(); };
    const onFocusIn = (event: FocusEvent) => {
      if (armed && outside(event.target) && !(event.target as Element).closest(F6_SURFACE)) cancel();
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('focusin', onFocusIn, true);
    };
  }, [open, confirming, cancel]);

  // Informing: F6 to Undo and back.
  const undo = !confirming ? props.undo : undefined;
  const { back, focusProps } = useF6Route(open && !confirming && !!undo, ref, () => ref.current?.querySelector<HTMLElement>('.datum-button') ?? null);

  // Confirming: focus moves to the starting button, and back to the control when it closes.
  const from = useRef<HTMLElement | null>(null);
  const wasConfirming = useRef(false);
  const risky = confirming && props.risky;
  useEffect(() => {
    if (!open || !confirming) return undefined;
    from.current = workingFocus();
    const start = () => ref.current?.querySelector<HTMLElement>(risky ? '[data-consequence="cancel"]' : '[data-consequence="confirm"]')?.focus();
    start();
    // A menu that ran the command may still be handing focus back to its trigger.
    const frame = requestAnimationFrame(() => { if (!ref.current?.contains(document.activeElement)) start(); });
    return () => cancelAnimationFrame(frame);
  }, [open, confirming, risky]);
  useLayoutEffect(() => {
    if (open && confirming) { wasConfirming.current = true; return; }
    if (!wasConfirming.current) return;
    wasConfirming.current = false;
    const active = document.activeElement;
    // Only when focus has nowhere else to be: an answer that moved focus on keeps it there.
    if (active && active !== document.body && !ref.current?.contains(active)) return;
    const back = (from.current?.isConnected ? from.current : focusableIn(elementOf(latest.current.anchor)))
      ?? focusableIn(latest.current.props.returnFocus?.() ?? null);
    from.current = null;
    if (back?.isConnected) focusBack(back);
  }, [open, confirming]);

  // Confirming: Tab and Shift+Tab stay among its buttons. Informing: they go back where F6 came from,
  // as F6 does, and close it: it is a moment, not a place in the page's order.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    if (!confirming) {
      event.preventDefault();
      back();
      if (ref.current?.contains(document.activeElement) || document.activeElement === document.body) {
        const fallback = focusableIn(elementOf(latest.current.anchor)) ?? workingFocus() ?? focusableIn(latest.current.props.returnFocus?.() ?? null);
        if (fallback?.isConnected) focusBack(fallback);
      }
      close();
      return;
    }
    const buttons = [...(ref.current?.querySelectorAll<HTMLElement>('.datum-button') ?? [])];
    if (!buttons.length) return;
    event.preventDefault();
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
  };

  // The informing message stays in its region after it closes, hidden, so a fast key does not cut its
  // announcement off, and goes a few seconds later. Each opening is a new node, so the same text is
  // said again.
  const said = useRef<{ text: ReactNode; count: number }>({ text: null, count: 0 });
  const wasOpen = useRef(false);
  if (open && !confirming && !wasOpen.current) said.current = { text: message, count: said.current.count + 1 };
  else if (open && !confirming) said.current.text = message;
  wasOpen.current = open && !confirming;
  const [, forget] = useState(0);
  const informing = open && !confirming;
  useEffect(() => {
    if (informing || said.current.text === null) return undefined;
    const timer = setTimeout(() => { said.current.text = null; forget((n) => n + 1); }, CONSEQUENCE_CLEAR_DELAY);
    return () => clearTimeout(timer);
  }, [informing]);

  if (typeof document === 'undefined') return null;
  const p = props;
  return createPortal(
    <div
      ref={ref}
      {...root}
      // Kept visible to assistive technology while a modal is open behind it.
      data-react-aria-top-layer=""
      className={cx('datum-consequence', className)}
      data-mode={confirming ? 'confirm' : 'inform'}
      data-open={open ? '' : undefined}
      role={open ? (confirming ? 'dialog' : 'group') : undefined}
      aria-labelledby={open ? messageId : undefined}
      style={open ? overlayProps.style : undefined}
      {...focusProps}
      onKeyDown={onKeyDown}
    >
      {/* Informing only: a confirming message is the dialog's name, and focus moving there reads it. */}
      {confirming ? null : (
        <div className="datum-consequence-message" role="status" id={messageId}>
          <span key={said.current.count}>{said.current.text}</span>
        </div>
      )}
      {open ? (
        <FocusScope>
          {p.mode === 'confirm' ? (
            <>
              <p className="datum-consequence-message" id={messageId}>{message}</p>
              <div className="datum-consequence-actions">
                <Button data-consequence="cancel" onClick={cancel}>{p.cancelLabel ?? 'Cancel'}</Button>
                <Button data-consequence="confirm" variant={p.risky ? undefined : 'primary'} onClick={() => { p.onConfirm(); p.onClose(); }}>{p.confirmLabel}</Button>
              </div>
            </>
          ) : undo ? (
            <div className="datum-consequence-actions">
              <Button variant="ghost" aria-describedby={undo.shortcut ? shortcutId : undefined} onClick={() => { undo.onUndo(); p.onClose(); }}>{undo.label ?? 'Undo'}</Button>
              {undo.shortcut ? <span id={shortcutId} className="datum-visually-hidden">{undo.shortcut}</span> : null}
            </div>
          ) : null}
        </FocusScope>
      ) : null}
    </div>,
    document.body,
  );
}
