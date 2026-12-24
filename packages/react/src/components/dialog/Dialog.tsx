import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { quietFocusReturn, useInputTracking } from '../../focusReturn';
import { focusableIn } from '../../interaction';
import { cx, isGiven } from '../../internal';

type DialogProps = {
  title: ReactNode;
  /**
   * A `Toggletip` after the title's last word: what the dialog is for, read when someone asks. It is beside the
   * heading, never inside it, so it joins neither the dialog's name nor its description, and Tab goes from
   * it to the body.
   */
  toggletip?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Buttons, in reading order, with the main action last. Receives `close`. */
  actions: (close: () => void) => ReactNode;
  /** `alertdialog` for a consequence that needs a decision: it cannot be dismissed by clicking away. */
  role?: 'dialog' | 'alertdialog';
  /**
   * A sentence or two that says what the dialog is for, or its whole message, drawn as the body's first
   * paragraph. It alone is the dialog's description, read as it opens. Without one a `dialog` has no
   * description, since a form or a list read out whole is no help (decisions/0053); an `alertdialog` is
   * described by the paragraphs (`<p>`) straight inside its body, or by the body when it has none.
   */
  description?: ReactNode;
  /**
   * What has focus as it opens: a ref, or the id of an element in the dialog. The element itself if it takes
   * focus, else the first control inside it. Without it, an `alertdialog` with a `danger` action starts on
   * the first action that is not one, and any other dialog on itself (decisions/0055).
   */
  initialFocus?: RefObject<HTMLElement | null> | string;
  /**
   * Where focus goes when it closes and what had focus before it has left the page or can no longer take it
   * (disabled, hidden), or nothing had focus: the element itself if it takes focus, else the first control inside it. Give the region the person was
   * working in, or what replaced the control; a dialog that takes another's place gives what opened the
   * first. Read as it closes. Without it, focus is left on the page's body.
   */
  returnFocus?: () => HTMLElement | null;
  children?: ReactNode;
  className?: string;
};

/** Whether an element can take focus: it is in the page, and not disabled, hidden or behind a modal. */
const takesFocus = (element: Element) =>
  element.isConnected && !element.matches(':disabled') && !element.closest('[inert], [hidden], [aria-hidden="true"]') && (element.checkVisibility?.() ?? true);

/** Overlays whose going hands their own opener on: a menu's command opens a dialog, and the menu closes. */
const FOCUS_OVERLAY = '.datum-popover, .datum-dialog';

/**
 * When the page behind a dialog can take focus again. React Aria makes it inert while the dialog is open, and
 * frees it in an effect's cleanup. After a press that comes before the frame in which focus returns; after
 * awaited work it can come later, and focus given to an inert element goes nowhere (#226).
 */
type PageFree = { free: boolean; then: (() => void) | null };

/**
 * React Aria's `restoreFocus`. With `returnFocus`, it remembers what had focus as the dialog opened, as React
 * Aria does, to know whether that has gone by itself: then `returnFocus` goes before React Aria's own choice,
 * the first control of the dialog around this one. When it went with a menu or dialog it was in, React Aria
 * knows what had opened that, and focus goes there. Where focus goes is settled once the page is free.
 */
function useReturnFocus(open: boolean, returnFocus: DialogProps['returnFocus']) {
  const from = useRef<{ open: boolean; element: Element | null; overlay: Element | null }>({ open: false, element: null, overlay: null });
  const page = useRef<PageFree>({ free: true, then: null });
  if (!open) from.current.open = false; // what it remembers is read after this, as the dialog is taken away
  else if (!from.current.open && typeof document !== 'undefined') {
    const element = document.activeElement === document.body ? null : document.activeElement;
    from.current = { open, element, overlay: element?.closest(FOCUS_OVERLAY) ?? null };
  }
  type Target = (Element & HTMLOrSVGElement) | null;
  const choose = (defaultTarget: Target): Target => {
    if (!returnFocus) return defaultTarget;
    const { element, overlay } = from.current;
    const handedOn = element?.isConnected || (overlay && !overlay.isConnected);
    if (defaultTarget && handedOn && takesFocus(defaultTarget)) return defaultTarget;
    return focusableIn(returnFocus()) ?? defaultTarget;
  };
  const restoreFocus = ({ defaultTarget }: { defaultTarget: Target }) => {
    if (page.current.free) return choose(defaultTarget);
    page.current.then = () => {
      // Something else has taken focus since: the product, or the dialog that came next.
      if (document.activeElement === document.body) choose(defaultTarget)?.focus({ preventScroll: true });
    };
    // React Aria then does nothing. Its type leaves `false` out; taken as `null`, it would try what cannot take focus yet.
    return false as unknown as null;
  };
  return { restoreFocus, page };
}

/**
 * Modal: focus is held inside, Escape closes it, and focus returns to what opened
 * it. Use it when work must stop for a decision; otherwise prefer a Popover. Taller than the window, its body
 * scrolls between the title and the actions, which stay in view (decisions/0077).
 */
export function Dialog({ title, toggletip, open, onOpenChange, actions, role = 'dialog', description, initialFocus, returnFocus, children, className }: DialogProps) {
  const root = useOverlayRoot();
  const descriptionId = useId();
  const described = isGiven(description);
  const { restoreFocus, page } = useReturnFocus(open, returnFocus);
  useInputTracking();
  return (
    <ModalOverlay {...root} className="datum-dialog-scrim" isOpen={open} onOpenChange={onOpenChange} isDismissable={role === 'dialog'} restoreFocus={restoreFocus}>
      <Modal className={cx('datum-dialog', className)}>
        <AriaDialog role={role} aria-describedby={described ? descriptionId : undefined} className="datum-dialog-content">
          {({ close }) => (
            <>
              {toggletip ? (
                <div className="datum-dialog-title-row">
                  <Heading slot="title" className="datum-dialog-title">{title}</Heading>
                  {toggletip}
                </div>
              ) : <Heading slot="title" className="datum-dialog-title">{title}</Heading>}
              <DialogBody alert={role === 'alertdialog' && !described}>
                {described && <p id={descriptionId}>{description}</p>}
                {children}
              </DialogBody>
              <DialogActions initialFocus={initialFocus} page={page} alert={role === 'alertdialog'}>{actions(close)}</DialogActions>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * A dialog's buttons, and where focus starts. That waits for an effect, when React Aria knows the dialog: a
 * dialog around this one would take back a focus from before that. It is inside React Aria's dialog, so its
 * effect comes before the one in which that takes focus itself, which it does only when none is inside.
 * However the dialog goes, closed or taken away, focus returns without a ring after a press (#174), and the
 * page is free once the cleanups of which this is one have run (#226).
 */
function DialogActions({ initialFocus, page, alert, children }: { initialFocus: DialogProps['initialFocus']; page: RefObject<PageFree>; alert: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // One for each time it mounts: StrictMode mounts twice, and the first going frees nothing.
    const mine: PageFree = { free: false, then: null };
    page.current = mine;
    return () => queueMicrotask(() => {
      mine.free = true;
      mine.then?.();
    });
  }, [page]);
  useEffect(() => {
    const row = ref.current;
    const dialog = row?.closest('.datum-dialog-content');
    if (!row || !dialog) return undefined;
    const wanted = typeof initialFocus === 'string' ? document.getElementById(initialFocus) : initialFocus?.current ?? null;
    let start = wanted && dialog.contains(wanted) ? focusableIn(wanted) : null;
    if (!start && alert && !dialog.contains(document.activeElement) && row.querySelector('.datum-button[data-variant="danger"]')) {
      start = row.querySelector<HTMLElement>('.datum-button:not([data-variant="danger"], :disabled, [aria-disabled="true"])');
    }
    start?.focus();
    return () => quietFocusReturn(false, row);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, as it opens
  return <div ref={ref} className="datum-dialog-actions">{children}</div>;
}

/**
 * The name a dialog's body has while it scrolls, which makes it a Tab stop, so a key can scroll it in every
 * browser (WCAG 2.1.1, decisions/0077); null while all of it shows. It is the dialog's own name. A body that has
 * the focus stays a stop until it loses it, so content that gets shorter never takes the focus away.
 */
function useScrollStop(ref: RefObject<HTMLDivElement | null>) {
  const [name, setName] = useState<string | null>(null);
  const measure = useRef(() => {});
  measure.current = () => {
    const body = ref.current;
    if (!body) return;
    const scrolls = body.scrollHeight > body.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(body).overflowY);
    if (scrolls || document.activeElement !== body) setName(scrolls ? body.closest('.datum-dialog-content')?.getAttribute('aria-labelledby') ?? null : null);
  };
  useEffect(() => {
    const body = ref.current;
    if (!body || typeof ResizeObserver === 'undefined') return undefined;
    // At its full height the body keeps its size whatever is in it, so its children are watched too.
    const sizes = new ResizeObserver(() => measure.current());
    const watch = () => {
      sizes.disconnect();
      for (const element of [body, ...body.children]) sizes.observe(element);
    };
    watch();
    // At once, not when the observer first tells: a Tab pressed as it opens finds the stop.
    measure.current();
    const children = new MutationObserver(watch);
    children.observe(body, { childList: true });
    return () => {
      sizes.disconnect();
      children.disconnect();
    };
  }, [ref]);
  return { name, onBlur: () => requestAnimationFrame(() => measure.current()) };
}

/** A paragraph's words, without the controls in it, or the joiner a toggletip puts before its mark. A link's are words. */
function wordsOf(paragraph: Element) {
  const copy = paragraph.cloneNode(true) as Element;
  copy.querySelectorAll('button, input, select, textarea, [aria-hidden="true"], [hidden]').forEach((element) => element.remove());
  copy.querySelectorAll('br').forEach((element) => element.replaceWith(' '));
  copy.querySelectorAll('img[alt]').forEach((element) => element.replaceWith(element.getAttribute('alt')!));
  return copy.textContent!.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * A dialog's body. In an alert dialog with no `description`, its paragraphs describe the dialog: the
 * message is read as it opens, and a checkbox or a field under it is not (#159). Set on the elements,
 * since the paragraphs are the product's, and again whenever they change: at each render, and when a
 * component inside the body adds or removes one by itself. An element keeps the id it was given, and no id
 * is given twice, so a paragraph put before another does not take its place.
 *
 * Where a paragraph has a control in it, such as a toggletip's mark, the paragraphs' words without it are
 * kept in a hidden element that describes the dialog instead (#175): an id takes all that is under it.
 */
function DialogBody({ alert, children }: { alert: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const id = useId();
  const given = useRef(0);
  const { name, onBlur } = useScrollStop(ref);
  useLayoutEffect(() => {
    const body = ref.current;
    const dialog = body?.closest('[role="alertdialog"]');
    if (!alert || !body || !dialog) return;
    let ids = '';
    const describe = () => {
      const paragraphs = [...body.querySelectorAll(':scope > p')];
      const copy = paragraphs.some((paragraph) => paragraph.querySelector('button, input, select, textarea')) ? words.current : null;
      if (copy) copy.textContent = paragraphs.map(wordsOf).join(' ');
      const by = copy ? [copy] : paragraphs.length > 0 ? paragraphs : [body];
      for (const element of by) element.id ||= `${id}-${given.current++}`;
      ids = by.map((element) => element.id).join(' ');
      dialog.setAttribute('aria-describedby', ids);
    };
    describe();
    const observer = new MutationObserver(describe);
    observer.observe(body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      // Nothing is left behind when it stops being an alert dialog, or is given a description.
      if (dialog.getAttribute('aria-describedby') === ids) dialog.removeAttribute('aria-describedby');
    };
  });
  return (
    <>
      <div ref={ref} className="datum-dialog-body" onBlur={name ? onBlur : undefined}
        {...(name ? { role: 'group', tabIndex: 0, 'aria-labelledby': name } : null)}>{children}</div>
      {alert ? <span ref={words} hidden /> : null}
    </>
  );
}
