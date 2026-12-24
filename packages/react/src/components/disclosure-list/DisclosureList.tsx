import { useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../internal';

export type DisclosureListProps = Omit<ComponentPropsWithRef<'ul'>, 'aria-label'> & {
  /** What the list holds, such as "Components". It is the list's name. Leave it out where `aria-labelledby` names a heading. */
  label?: string;
  /** `Disclosure`s. */
  children: ReactNode;
};

/**
 * A list where each item opens, such as the licence of each component a product uses (decisions/0078). Its rows are
 * quieter than a `Section`, whose title heads a part of a page or panel. Every row is a Tab stop: put a filter over a
 * list of more than about a hundred.
 */
export function DisclosureList({ label, className, children, ...rest }: DisclosureListProps) {
  // `role`: Safari does not say a list whose markers are taken away.
  return <ul role="list" className={cx('datum-disclosure-list', className)} aria-label={label} {...rest}>{children}</ul>;
}

export type DisclosureProps = Omit<ComponentPropsWithRef<'details'>, 'open' | 'onToggle'> & {
  /** The item's name. Words only: nothing interactive may go in a row. */
  label: ReactNode;
  /** What kind it is or what it carries, at the row's end, such as "Apache-2.0". Read after the name. */
  meta?: ReactNode;
  /** Open at first. Without `open`, the item keeps its own state from here. */
  defaultOpen?: boolean;
  /** Whether it is open, when the product keeps the state. Give `onOpenChange` with it. */
  open?: boolean;
  /** The row was pressed, or the browser's find in page found text in a closed item. */
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
};

/** One item of a `DisclosureList`: a native `<details>`, so Enter, Space and find in page open it. */
export function Disclosure({ label, meta, defaultOpen = false, open: controlled, onOpenChange, className, children, ...rest }: DisclosureProps) {
  const [kept, setKept] = useState(defaultOpen);
  const open = controlled ?? kept;
  const change = (next: boolean) => {
    if (controlled === undefined) setKept(next);
    onOpenChange?.(next);
  };
  return (
    <li>
      {/* A press asks; the state answers. What opens it without one, find in page, is heard as it toggles. */}
      <details className={cx('datum-disclosure', className)} open={open} {...rest}
        onToggle={(event) => { if (event.target === event.currentTarget && event.currentTarget.open !== open) change(event.currentTarget.open); }}>
        <summary className="datum-disclosure-header" onClick={(event) => { event.preventDefault(); change(!open); }}>
          <span className="datum-disclosure-label">{label}</span>
          {meta ? <>{' '}<span className="datum-disclosure-meta">{meta}</span></> : null}
        </summary>
        <div className="datum-disclosure-body">{children}</div>
      </details>
    </li>
  );
}
