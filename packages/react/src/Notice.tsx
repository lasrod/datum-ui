import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Button } from './Button';
import { MODIFIERS, useF6Route } from './interaction';
import { cx } from './internal';

export type NoticeAction = {
  label: string;
  onClick: () => void;
  /** The action the notice is asking for, such as View. At most one. */
  primary?: boolean;
};

export type NoticeProps = {
  /** Keep the notice mounted and switch this, so its live region is in the page before its text. */
  open: boolean;
  /** The message: what happened, in a sentence or two. */
  children?: ReactNode;
  /** One or two. One of them should dismiss, such as Not now; the product closes the notice in it. */
  actions?: NoticeAction[];
  /** Escape with focus inside. The product sets `open` to false. */
  onDismiss: () => void;
  /** The region's name. */
  label?: string;
  /** At the end corner of the nearest positioned ancestor, not the window's. */
  contained?: boolean;
  className?: string;
};

/**
 * Something happened that the person did not do, and one or two things to do about it: non-modal,
 * at the end corner above the status bar. It takes no focus when it arrives. Its message is a polite
 * live region that is always in the page; F6 moves focus to its first action and back, Escape inside
 * dismisses it, and focus returns to where it came from. There is only ever one, and it does not
 * time out (decisions/0033). A consequence popover open at the same time takes F6 first (0036). It
 * rises clear of a keyboard-focused control it would cover (#54).
 */
export function Notice({ open, children, actions = [], onDismiss, label = 'Notice', contained, className }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { focusProps } = useF6Route(open, ref, () => ref.current?.querySelector<HTMLElement>('.datum-notice-actions .datum-button') ?? null);
  useRiseClear(open, ref);

  return (
    <div
      ref={ref}
      className={cx('datum-notice', className)}
      role={open ? 'region' : undefined}
      aria-label={open ? label : undefined}
      data-open={open ? '' : undefined}
      data-contained={contained ? '' : undefined}
      tabIndex={open && !actions.length ? -1 : undefined}
      {...focusProps}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
    >
      <div className="datum-notice-message" role="status" aria-live="polite">{open ? children : null}</div>
      {open && actions.length ? (
        <div className="datum-notice-actions">
          {actions.map((action) => (
            <Button key={action.label} variant={action.primary ? 'primary' : undefined} onClick={action.onClick}>{action.label}</Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* --- Rising clear of keyboard focus (#54, WCAG 2.4.11) ------------------------- */

/** Keys that only modify another: pressing one alone, as for Shift+click, is not keyboard work. */
const MODIFIER_ONLY = new Set([...MODIFIERS, 'Fn', 'FnLock', 'Hyper', 'Super', 'Symbol', 'SymbolLock', 'NumLock', 'ScrollLock']);

/** `:focus-visible` is the browser's judgement that focus came from the keyboard, or is about to be typed into. */
const focusVisible = (element: Element) => {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
};

/** What has focus as the person sees it: a widget's active descendant, else the element. */
const subjectOf = (focused: Element) => {
  const id = focused.getAttribute('aria-activedescendant');
  return (id && focused.ownerDocument.getElementById(id)) || focused;
};

const CLIPS = /^(hidden|clip|auto|scroll)$/;

/** The part of an element that can be seen: its box, clipped by each ancestor that clips and by the window. */
function seenBox(element: Element) {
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

/**
 * Where the notice stands for the element that has focus, as a lift in px. Measured against its resting
 * place, from what can be seen of the element: none unless the notice at rest covers part of that.
 *
 * Pointer focus never moves it up: on an element it covers at rest it stays where it is, and on one it
 * does not cover at rest it rests. Keyboard focus on an element no taller (as seen) than the notice moves
 * its block-end edge 8px above the element's block-start edge (its box: a focus ring outside the box sits
 * nearer), unless it is risen already and the element is at least 8px below its foot, so that stepping
 * through controls it covers at rest does not move it at each one. Its block-start edge never goes nearer
 * than 8px to its host's (the window's, or with `data-contained` its positioned ancestor's), nor above the
 * window.
 *
 * Whatever the rule asks for, a lift that covers as much of the element as resting does, or more, is not
 * used: it rests instead. In a host too short to clear the element, the lift that fits can cover more of
 * it than resting does, even all of it, when the element's top is above the notice's at rest. As the
 * notice rises, the part it covers grows and then shrinks, so comparing the two ends of what fits is
 * enough. What is left covered then rests on the host's size: 2.4.11 asks that focus is not entirely
 * hidden. Measured in physical top and bottom: DATUM's products are horizontal, Japanese included.
 */
function liftFor(notice: HTMLElement, lifted: number, focused: Element, keyboard: boolean) {
  const box = notice.getBoundingClientRect();
  const rest = { top: box.top + lifted, bottom: box.bottom + lifted };
  const seen = seenBox(focused);
  const covers = seen.top < seen.bottom && seen.left < seen.right
    && seen.top < rest.bottom && seen.bottom > rest.top && seen.left < box.right && seen.right > box.left;
  if (!covers) return 0;
  // How much of what is seen of it the notice covers at a lift: the width covered is the same at any lift.
  const under = (at: number) => Math.max(0, Math.min(rest.bottom - at, seen.bottom) - Math.max(rest.top - at, seen.top));
  const better = (at: number) => (under(at) < under(0) ? at : 0);
  if (!keyboard) return better(lifted);
  if (seen.bottom - seen.top > box.height) return 0;
  const gap = parseFloat(getComputedStyle(notice).getPropertyValue('--datum-space-8')) || 8;
  const host = notice.hasAttribute('data-contained') ? notice.offsetParent : null;
  const ceiling = Math.max(0, host ? host.getBoundingClientRect().top + host.clientTop : 0) + gap;
  const most = Math.floor(rest.top - ceiling);
  // Already clear where it is, within its host: half a pixel allows for layout's rounding.
  if (lifted > 0 && lifted <= most && seen.top >= box.bottom + gap - 0.5) return better(lifted);
  return better(Math.max(0, Math.min(Math.ceil(rest.bottom - seen.top + gap), most)));
}

/**
 * While `open`, keeps the notice clear of keyboard focus (#54), through `--datum-notice-lift` and
 * `data-lift`, by the rules of `liftFor`. Focus inside the notice keeps the lift, so F6 in and back does
 * not drop and raise it. Nothing the pointer causes moves it while a pointer is pressed, so a press on a
 * control it uncovered lands there; it measures again when the press ends, or when the press is lost (the
 * window losing focus, a drag ending, a context menu, pointer capture lost). The keyboard is measured even
 * during a press: a key, and keyboard focus arriving. A key other than a modifier alone measures again, as
 * it can turn a pointer focus into a keyboard one; Shift for Shift+click does not. Scrolls, the window's
 * size and the notice's own measure again, so a focused control scrolled under it is cleared. No
 * animation, no focus taken.
 */
function useRiseClear(open: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const notice = ref.current;
    if (!open || !notice) return undefined;
    let lift = 0;
    const set = (next: number) => {
      if (next === lift) return;
      lift = next;
      if (next) {
        notice.style.setProperty('--datum-notice-lift', `${next}px`);
        notice.setAttribute('data-lift', '');
      } else {
        notice.style.removeProperty('--datum-notice-lift');
        notice.removeAttribute('data-lift');
      }
    };
    // A widget's active descendant moves without a focus event.
    const descendant = new MutationObserver(() => update());
    let watched: Element | null = null;
    let pressed = false;
    let after = 0;
    // `keyboard`: what asks is the keyboard, which a press in progress does not hold back.
    const update = (keyboard = false) => {
      // The window losing focus is not focus moving: it stays where it is until the person is back.
      if ((pressed && !keyboard) || !document.hasFocus()) return;
      const focused = document.activeElement;
      if (focused !== watched) {
        descendant.disconnect();
        watched = focused;
        if (focused) descendant.observe(focused, { attributes: true, attributeFilter: ['aria-activedescendant'] });
      }
      if (focused && notice.contains(focused)) return;
      if (!(focused instanceof HTMLElement) || focused === document.body) { set(0); return; }
      set(liftFor(notice, lift, subjectOf(focused), focusVisible(focused)));
    };
    // Focus going nowhere, as a press on something that takes none. Otherwise focusin follows.
    const onFocusOut = (event: FocusEvent) => { if (!event.relatedTarget) update(); };
    const onFocusIn = () => update(document.activeElement instanceof Element && focusVisible(document.activeElement));
    const onKey = (event: KeyboardEvent) => { if (!MODIFIER_ONLY.has(event.key)) update(true); };
    const onPress = () => { pressed = true; };
    // After the click: a mouse's comes in the same task as its release. A touch's mouse events can come
    // later, and the focus they give is pointer focus, which keeps the lift on what it covers at rest.
    const onRelease = () => {
      pressed = false;
      clearTimeout(after);
      after = window.setTimeout(() => update(), 0);
    };
    // How a press ends, or is lost without a release reaching the page.
    const RELEASES = ['pointerup', 'pointercancel', 'lostpointercapture', 'dragend', 'contextmenu'] as const;
    const measure = () => update();
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resized?.observe(notice);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPress, true);
    for (const type of RELEASES) document.addEventListener(type, onRelease, true);
    window.addEventListener('blur', onRelease);
    document.addEventListener('scroll', measure, { capture: true, passive: true });
    window.addEventListener('resize', measure);
    update();
    return () => {
      clearTimeout(after);
      descendant.disconnect();
      resized?.disconnect();
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPress, true);
      for (const type of RELEASES) document.removeEventListener(type, onRelease, true);
      window.removeEventListener('blur', onRelease);
      document.removeEventListener('scroll', measure, { capture: true });
      window.removeEventListener('resize', measure);
      set(0);
    };
  }, [open, ref]);
}
