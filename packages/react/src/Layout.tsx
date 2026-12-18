import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Button } from './components/button/Button';
import { assignRef, cx, ids, isRtl, nextIndex, useUnavailableWarning } from './internal';
import { ReasonTip } from './components/unavailable-with-a-reason/Reason';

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

/** The level of the heading a section's title sits under: a panel's title, or an outer section's. */
const HeadingLevel = createContext(2);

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
      <HeadingLevel.Provider value={level}>
        <div className={cx('datum-panel-body', bodyClassName)}>{children}</div>
        {footer ? <footer className="datum-panel-footer">{footer}</footer> : null}
      </HeadingLevel.Provider>
    </section>
  );
}

type SectionProps = Omit<ComponentPropsWithRef<'div'>, 'title'> & {
  title: ReactNode;
  /** Open at first. Without `open`, the section keeps its own state from here. */
  defaultOpen?: boolean;
  /** Whether the body shows, when the product keeps the state. Give `onOpenChange` with it. */
  open?: boolean;
  /** The header was pressed, or the browser's find in page found text in a closed body. */
  onOpenChange?: (open: boolean) => void;
  /**
   * A `Toggletip` after the title's last word, on the title's line. It is outside the header button, so it
   * never toggles the section and never joins its name, and Tab reaches it after the header.
   */
  toggletip?: ReactNode;
  /** The title's heading level. One below the panel's title, or the section it is in: 3 under a panel's h2. */
  level?: 2 | 3 | 4 | 5 | 6;
};

/**
 * Collapsible group inside a panel: a heading holding a disclosure button, and the body it shows (the WAI-ARIA
 * APG accordion, decisions/0041). Enter and Space are the button's own; Tab goes header, its toggletip, body.
 * The title is a line of text over the button, and names it, so a toggletip after it stays after its last
 * word when it wraps. Closed, the body is hidden until found, so the browser's find in page opens it, as it does a
 * `<details>`.
 */
export function Section({ title, defaultOpen = true, open: controlled, onOpenChange, toggletip, level, className, children, ...rest }: SectionProps) {
  const outer = useContext(HeadingLevel);
  const own = level ?? (Math.min(outer + 1, 6) as 3 | 4 | 5 | 6);
  const Heading = `h${own}` as const;
  const titleId = useId();
  const bodyId = useId();
  const body = useRef<HTMLDivElement>(null);
  const [kept, setKept] = useState(defaultOpen);
  const open = controlled ?? kept;
  const change = useRef(onOpenChange);
  change.current = onOpenChange;
  const isControlled = controlled !== undefined;
  const setOpen = useCallback((next: boolean) => {
    if (!isControlled) setKept(next);
    change.current?.(next);
  }, [isControlled]);

  // React writes `hidden` as a boolean; closed, it becomes "until-found", which a browser without it treats as
  // hidden. Find in page then fires `beforematch` on the body before it shows the match.
  useLayoutEffect(() => {
    if (!open) body.current?.setAttribute('hidden', 'until-found');
  }, [open]);
  useEffect(() => {
    const element = body.current;
    if (!element) return undefined;
    const found = () => setOpen(true);
    element.addEventListener('beforematch', found);
    return () => element.removeEventListener('beforematch', found);
  }, [setOpen]);

  return (
    <div className={cx('datum-section', className)} {...rest}>
      <div className="datum-section-header-row">
        <Heading className="datum-section-title">
          <button type="button" className="datum-section-header" aria-expanded={open} aria-controls={bodyId}
            aria-labelledby={titleId} onClick={() => setOpen(!open)} />
        </Heading>
        <div className="datum-section-header-text"><span className="datum-section-header-label" id={titleId} aria-hidden="true">{title}</span>{toggletip}</div>
      </div>
      <HeadingLevel.Provider value={own}>
        <div ref={body} id={bodyId} className="datum-section-body" hidden={!open}>{children}</div>
      </HeadingLevel.Provider>
    </div>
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
  /**
   * In a heading or a sentence: the size, weight, colour and height of the text around it (decisions/0059).
   * Without it the reference is a row's value, as high as the row.
   */
  inline?: boolean;
};

/**
 * Opens the object that owns this data. In a property panel the accent means
 * selected, so a reference keeps the text colour and is carried by its underline.
 */
export function ReferenceLink({ mono, inline, className, children, ...rest }: ReferenceLinkProps) {
  return (
    <Button variant="ghost" className={cx('datum-reference', mono && 'datum-mono', className)}
      data-inline={inline || undefined} {...rest}>{children}</Button>
  );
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

/**
 * The window's or region's status bar. It tells its parent how tall it is, as
 * `--datum-statusbar-block-size`, so a `Notice` beside it rests above it when it wraps to more rows (#72).
 */
export function StatusBar({ className, children, ref, ...rest }: ComponentPropsWithRef<'footer'>) {
  const own = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const bar = own.current;
    const host = bar?.parentElement;
    if (!bar || !host) return undefined;
    const publish = () => host.style.setProperty('--datum-statusbar-block-size', `${bar.getBoundingClientRect().height}px`);
    publish();
    if (typeof ResizeObserver === 'undefined') return () => host.style.removeProperty('--datum-statusbar-block-size');
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      host.style.removeProperty('--datum-statusbar-block-size');
    };
  }, []);
  return (
    <footer ref={(node) => { own.current = node; assignRef(ref, node); }} className={cx('datum-statusbar', className)} {...rest}>
      {children}
    </footer>
  );
}

export function StatusBarSpacer() {
  return <span className="datum-statusbar-spacer" aria-hidden="true" />;
}

export type StatusBarButtonTone = Exclude<Tone, 'info'>;

/** A count beside the label, as a fill and as words. */
export type StatusBarButtonProgress = {
  value: number;
  /** The value at which it is complete. 100 unless given. */
  max?: number;
  /** The count in words, e.g. "3 of 5 checked". Visible, and part of the button's name. */
  valueLabel: string;
  /**
   * The longest text `valueLabel` will take, e.g. "5 of 5 checked". Its width is reserved,
   * so the button is the same width at every count.
   */
  longestValueLabel?: string;
};

type StatusBarButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  /**
   * The label: the state in words. It carries the line that says the button opens something.
   * It must say the condition itself ("2 errors", "Review R3 stalled"): `tone` is a glyph and a
   * colour, which are not in the accessibility tree.
   */
  children: ReactNode;
  /** A status glyph inside the target, and its colour. It only repeats what the label says. Neutral draws none. */
  tone?: StatusBarButtonTone;
  /** A 48px track and a count after the label. */
  progress?: StatusBarButtonProgress;
  /**
   * Unavailable but still focusable and announced (aria-disabled), as `Button`'s is: a press does
   * nothing but say why, with `reason`.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, as `Button`'s: the button's description, shown under it on hover, keyboard
   * focus and a press (decisions/0038). Used only while `unavailable`.
   */
  reason?: string;
};

/**
 * A standing state in the status bar that opens the panel holding it (decisions/0037). A native
 * button: pass `aria-expanded` when it opens a popover or a panel, or use it as an overlay's
 * trigger, which sets it. With `progress` the track is hidden from assistive technology and the
 * count is text in the button, so its name reads "Review R2 3 of 5 checked".
 *
 * A changed count is not announced by the button. Say it in the bar's `StatusBarMessage` or in the
 * product's own polite region, on the person's own action or at a milestone (complete, stalled),
 * never on every tick, and say what happened ("Checked G3"), not the count again: it is in the
 * button's name for whoever goes to it.
 */
export function StatusBarButton({ tone = 'neutral', progress, unavailable, reason, className, children, type = 'button', onClick, ref, 'aria-describedby': describedBy, ...rest }: StatusBarButtonProps) {
  const share = progress ? Math.min(1, Math.max(0, progress.value / (progress.max ?? 100))) : 0;
  const own = useRef<HTMLButtonElement>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('StatusBarButton', unavailable, !!reason || !!describedBy);
  return (
    <>
      <button
        ref={setRef}
        type={type}
        className={cx('datum-statusbar-button', className)}
        data-tone={tone === 'neutral' ? undefined : tone}
        aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, why && reasonId)}
        onClick={unavailable ? (event) => event.preventDefault() : onClick}
        {...rest}
      >
        <span className="datum-statusbar-button-label">{children}</span>
        {progress ? (
          <>
            <span className="datum-progress-track" aria-hidden="true">
              <span className="datum-progress-fill" style={{ '--datum-progress': `${share * 100}%` } as CSSProperties} />
            </span>
            {' '}
            <span className="datum-statusbar-button-count">
              {progress.longestValueLabel ? <span className="datum-statusbar-button-sizer" aria-hidden="true">{progress.longestValueLabel}</span> : null}
              <span>{progress.valueLabel}</span>
            </span>
          </>
        ) : null}
      </button>
      {why ? <ReasonTip id={reasonId} reason={why} control={own} /> : null}
    </>
  );
}

type StatusBarMessageProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** What just happened, in a few words. Leave it out, or empty, when there is nothing to say. */
  children?: ReactNode;
  /**
   * Which message this is. A live region announces a change, so the same words a second time say
   * nothing: give each message its own key (a counter will do) and it is a new element, announced
   * again. Without it, word a repeat differently ("Undone again").
   */
  messageKey?: string | number;
  /**
   * The status shape and colour: `error` when it was refused or failed, `warning` when it was done and something
   * was lost or needs a look. They only repeat what the words say ("Layout failed: G4 links to itself"), since
   * neither is in the accessibility tree. Leave it out for news (decisions/0058).
   */
  tone?: 'warning' | 'error';
  /**
   * At most one thing to do about it, such as Undo: a status-bar button after the message. While it still
   * applies and the message is about something else, its label names what it acts on: "Undo statement change".
   */
  action?: Omit<StatusBarButtonProps, 'children' | 'tone' | 'progress'> & { label: ReactNode };
};

/**
 * The status bar's flexible middle: a short message and at most one action (decisions/0037). Use it
 * in place of `StatusBarSpacer`, and keep it mounted: the message is a polite live region that must
 * be in the page before its text. The next message replaces the last and nothing times out. A long
 * message wraps, onto a row of its own; the action is outside the live region and is never cut. A
 * message that arrives while a `Dialog` is open is still announced.
 *
 * When the action goes while it has focus, focus moves to the message that replaced it. So replace
 * the message when you withdraw an action ("Undone"): with no message there is nothing to move
 * to, and focus is left to the product.
 */
export function StatusBarMessage({ children, messageKey, tone, action, className, ...rest }: StatusBarMessageProps) {
  const text = useRef<HTMLSpanElement>(null);
  const focused = useRef(false);
  const has = Boolean(action);
  const empty = children === undefined || children === null || children === false || children === '';
  useLayoutEffect(() => {
    if (has || !focused.current) return;
    focused.current = false;
    // An empty region has no size and no name: it is not somewhere to put focus.
    if (!empty && document.activeElement === document.body) text.current?.focus();
  }, [has, empty]);
  const { label, onFocus, onBlur, ...button } = action ?? { label: null };
  return (
    <span className={cx('datum-statusbar-message', className)} {...rest}>
      {/* Said also while a modal dialog is open (#131): React Aria hides the rest of the page from assistive
          technology, but not what carries this. On the text alone, so the action stays behind the modal. */}
      <span ref={text} role="status" data-live-announcer="" tabIndex={-1} className="datum-statusbar-message-text" data-tone={empty ? undefined : tone}>
        {empty ? null : <span key={messageKey}>{children}</span>}
      </span>
      {action ? (
        <StatusBarButton
          onFocus={(event) => { focused.current = true; onFocus?.(event); }}
          onBlur={(event) => { focused.current = false; onBlur?.(event); }}
          {...button}
        >
          {label}
        </StatusBarButton>
      ) : null}
    </span>
  );
}
