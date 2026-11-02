import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Button } from './Button';
import { cx, isRtl, nextIndex } from './internal';

/* --- Toolbar ---------------------------------------------------------------- */

const TOOLBAR_ITEMS = '.datum-button:not(:disabled)';

type ToolbarProps = ComponentPropsWithRef<'div'> & {
  /** Accessible name, e.g. "Scenario". Required: a page usually has several toolbars. */
  label: string;
};

/**
 * WAI-ARIA toolbar: one Tab stop for its buttons, arrow keys move between them.
 * Other controls inside (segmented, fields) keep their own keyboard behaviour
 * and their own Tab stop.
 */
export function Toolbar({ label, className, children, onKeyDown, onFocus, ...rest }: ToolbarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  // Keep exactly one button tabbable: the one last focused, else the first available.
  // This remembers the focus itself: an attribute cannot say, because a wrapper such
  // as a tooltip may put tabindex="0" on any button.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS)];
    const stop = items.find((item) => item === lastFocused.current)
      ?? items.find((item) => item.getAttribute('aria-disabled') !== 'true')
      ?? items[0];
    items.forEach((item) => (item.tabIndex = item === stop ? 0 : -1));
  });

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    const root = ref.current;
    const target = event.target as HTMLElement;
    if (!root || !target.matches(TOOLBAR_ITEMS)) return;
    lastFocused.current = target;
    root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS).forEach((item) => (item.tabIndex = item === target ? 0 : -1));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const root = ref.current;
    if (event.defaultPrevented || !root) return;
    const items = [...root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS)];
    const current = items.indexOf(document.activeElement as HTMLElement);
    if (current < 0) return;
    const index = nextIndex(event.key, current, items.length, 'horizontal', () => true, isRtl(root));
    if (index === null) return;
    event.preventDefault();
    items[index]?.focus();
  };

  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={label}
      className={cx('datum-toolbar', className)}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      {...rest}
    >
      {children}
    </div>
  );
}

export function ToolbarGroup({ className, ...rest }: ComponentPropsWithRef<'div'>) {
  return <div role="group" className={cx('datum-toolbar-group', className)} {...rest} />;
}

export function ToolbarSpacer() {
  return <div className="datum-toolbar-spacer" aria-hidden="true" />;
}

/* --- Panel & Section -------------------------------------------------------- */

type PanelProps = Omit<ComponentPropsWithRef<'section'>, 'title'> & {
  title: ReactNode;
  actions?: ReactNode;
  /** Heading level for the title, so the panel fits the page outline. */
  level?: 2 | 3 | 4;
  bodyClassName?: string;
  /** Stays in view below the scrolling body: commit actions, view preferences. */
  footer?: ReactNode;
};

/** A docked region: header with title and actions, scrolling body, optional footer. */
export function Panel({ title, actions, level = 2, className, bodyClassName, footer, children, ...rest }: PanelProps) {
  const titleId = useId();
  const Heading = `h${level}` as const;
  return (
    <section className={cx('datum-panel', className)} aria-labelledby={titleId} {...rest}>
      <header className="datum-panel-header">
        <Heading id={titleId} className="datum-panel-title">
          {title}
        </Heading>
        {actions ? <div className="datum-panel-actions">{actions}</div> : null}
      </header>
      <div className={cx('datum-panel-body', bodyClassName)}>{children}</div>
      {footer ? <footer className="datum-panel-footer">{footer}</footer> : null}
    </section>
  );
}

type SectionProps = Omit<ComponentPropsWithRef<'details'>, 'title'> & {
  title: ReactNode;
  defaultOpen?: boolean;
};

/** Collapsible group inside a panel, on native <details>. */
export function Section({ title, defaultOpen = true, className, children, ...rest }: SectionProps) {
  return (
    <details className={cx('datum-section', className)} open={defaultOpen} {...rest}>
      <summary className="datum-section-header">{title}</summary>
      <div className="datum-section-body">{children}</div>
    </details>
  );
}

/* --- Subject ----------------------------------------------------------------- */

type SubjectProps = {
  /** The object's name, or what the selection set is, e.g. "3 vehicles". */
  name: ReactNode;
  /** The object's kind. A set whose name already says it leaves this out. */
  kind?: ReactNode;
  ref?: Ref<HTMLSpanElement>;
};

/**
 * What a panel is about: its active subject, or a selection set. It takes focus when an
 * action replaces the control that was pressed. Goes in a Panel's title.
 */
export function Subject({ name, kind, ref }: SubjectProps) {
  return (
    <>
      <span ref={ref} tabIndex={-1} data-tier-focus="" className="datum-panel-subject">{name}</span>
      {kind ? <span className="datum-panel-meta">{kind}</span> : null}
    </>
  );
}

/* --- Pending changes ------------------------------------------------------------ */

type CommitBarProps = {
  /** What is pending, or what blocks it. A polite status, mounted from the start. */
  note: ReactNode;
  applyLabel: ReactNode;
  revertLabel: ReactNode;
  canApply: boolean;
  canRevert: boolean;
  onApply: () => void;
  onRevert: () => void;
};

/** A pause in typing: how long a note must hold before it is spoken. */
const SPOKEN_AFTER = 1000;

/**
 * Commit actions for the visible subject, with their state in words. Actions stay
 * focusable when unavailable, because using one must not drop focus. The note shows at
 * once; it is spoken after a pause, so typing is not narrated key by key.
 */
export function CommitBar({ note, applyLabel, revertLabel, canApply, canRevert, onApply, onRevert }: CommitBarProps) {
  const noteId = useId();
  const [spoken, setSpoken] = useState<ReactNode>(note);
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(note), SPOKEN_AFTER);
    return () => clearTimeout(timer);
  }, [note]);
  return (
    <div className="datum-commit">
      <p id={noteId} className="datum-meta datum-commit-note">{note}</p>
      <span role="status" className="datum-visually-hidden">{spoken}</span>
      <Button aria-describedby={noteId} unavailable={!canRevert} onClick={onRevert}>{revertLabel}</Button>
      <Button aria-describedby={noteId} variant="primary" unavailable={!canApply} onClick={onApply}>{applyLabel}</Button>
    </div>
  );
}

/* --- Linked reference ------------------------------------------------------------ */

type ReferenceLinkProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  children: ReactNode;
  /** Monospace, for an identifier. */
  mono?: boolean;
};

/**
 * Opens the object that owns this data. In a property panel the accent means
 * selected, so a reference keeps the text colour and is carried by its underline.
 */
export function ReferenceLink({ mono, className, children, ...rest }: ReferenceLinkProps) {
  return <Button variant="ghost" className={cx('datum-reference', mono && 'datum-mono', className)} {...rest}>{children}</Button>;
}

/* --- Property grid ---------------------------------------------------------- */

export function PropertyGrid({ className, ...rest }: ComponentPropsWithRef<'dl'>) {
  return <dl className={cx('datum-property-grid', className)} {...rest} />;
}

type PropertyRowProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: ReactNode;
  /** Read-only value. Omit (or pass null) to show an explicit "no value" dash. */
  value?: ReactNode;
  unit?: ReactNode;
  /** Monospace for identifiers and codes rather than quantities. */
  mono?: boolean;
  /** Announced for a missing value. Copy is a prop: pass the translation. */
  missingLabel?: string;
  /** An editable control instead of a read-only value. A QuantityField keeps the grid's value and unit tracks. */
  children?: ReactNode;
};

/**
 * One label/value/unit row. Every row in a grid shares the same columns (CSS
 * subgrid), so a read-only value and an editable one end at the same coordinate
 * and units line up down the panel.
 */
export function PropertyRow({ label, value, unit, mono, missingLabel = 'No value', children, className, ...rest }: PropertyRowProps) {
  const empty = children === undefined && (value === undefined || value === null || value === '');
  return (
    <div className={cx('datum-property-row', className)} {...rest}>
      <dt>{label}</dt>
      {children !== undefined ? (
        <dd>{children}</dd>
      ) : (
        <dd className="datum-quantity">
          <span className={cx('datum-quantity-value', mono && 'datum-mono')} data-empty={empty ? '' : undefined}>
            {empty ? <span className="datum-visually-hidden">{missingLabel}</span> : value}
          </span>
          {unit ? <span className="datum-quantity-unit">{unit}</span> : null}
        </dd>
      )}
    </div>
  );
}

/* --- Status ----------------------------------------------------------------- */

export type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info';

/** Status text with a shape cue, so it never relies on colour alone. */
export function Status({ tone = 'neutral', className, ...rest }: ComponentPropsWithRef<'span'> & { tone?: Tone }) {
  return <span className={cx('datum-status', className)} data-tone={tone === 'neutral' ? undefined : tone} {...rest} />;
}

export function StatusBar({ className, children, ...rest }: ComponentPropsWithRef<'footer'>) {
  return (
    <footer className={cx('datum-statusbar', className)} {...rest}>
      {children}
    </footer>
  );
}

export function StatusBarSpacer() {
  return <span className="datum-statusbar-spacer" aria-hidden="true" />;
}
