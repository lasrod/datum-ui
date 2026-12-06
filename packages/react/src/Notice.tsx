import { useRef, type ReactNode } from 'react';
import { Button } from './Button';
import { useF6Route } from './interaction';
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
 * time out (decisions/0033). A consequence popover open at the same time takes F6 first (0036).
 */
export function Notice({ open, children, actions = [], onDismiss, label = 'Notice', contained, className }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { focusProps } = useF6Route(open, ref, () => ref.current?.querySelector<HTMLElement>('.datum-notice-actions .datum-button') ?? null);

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
