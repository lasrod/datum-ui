import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';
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
 * time out (decisions/0033).
 */
export function Notice({ open, children, actions = [], onDismiss, label = 'Notice', contained, className }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Where focus was before it came into the notice, and whether it is inside now.
  const from = useRef<HTMLElement | null>(null);
  const inside = useRef(false);

  const back = () => {
    inside.current = false;
    const target = from.current;
    from.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
    else if (ref.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };

  // F6 from anywhere moves focus in, and from inside goes back. In the capture phase, so a canvas
  // that handles its own keys cannot keep the person out.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const el = ref.current;
      if (!el || event.key !== 'F6' || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (el.contains(document.activeElement)) { back(); return; }
      from.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      (el.querySelector<HTMLElement>('.datum-notice-actions .datum-button') ?? el).focus();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open]);

  // Closing with focus inside returns it, rather than leaving it on the page's body.
  useLayoutEffect(() => {
    if (!open && inside.current) back();
  }, [open]);

  return (
    <div
      ref={ref}
      className={cx('datum-notice', className)}
      role={open ? 'region' : undefined}
      aria-label={open ? label : undefined}
      data-open={open ? '' : undefined}
      data-contained={contained ? '' : undefined}
      tabIndex={open && !actions.length ? -1 : undefined}
      onFocus={(event) => {
        if (!inside.current && !(event.relatedTarget instanceof Node && ref.current?.contains(event.relatedTarget))) {
          from.current ??= event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
        }
        inside.current = true;
      }}
      onBlur={(event) => {
        // Focus that goes nowhere, as when a button is removed, has not left for somewhere else.
        if (event.relatedTarget instanceof Node && !ref.current?.contains(event.relatedTarget)) {
          inside.current = false;
          from.current = null;
        }
      }}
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
