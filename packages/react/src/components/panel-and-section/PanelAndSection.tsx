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
  type ReactNode,
} from 'react';
import { cx, textOf } from '../../internal';
import { SectionMemoryContext } from '../../sectionMemory';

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
  /**
   * Open at first. Without `open`, the section keeps its own state from here, also when a `Workspace` it is in changes
   * its arrangement for the room it has. It is known by its title then: two in one view with the same title need `open`.
   */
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
  const memory = useContext(SectionMemoryContext);
  const words = textOf(title);
  const [kept, setKept] = useState(() => memory?.recall(words) ?? defaultOpen);
  const open = controlled ?? kept;
  const change = useRef(onOpenChange);
  change.current = onOpenChange;
  const isControlled = controlled !== undefined;
  useLayoutEffect(() => (memory && !isControlled ? memory.add({ title: words, open: kept }) : undefined), [memory, isControlled, words, kept]);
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
