import { useCallback, useId, useLayoutEffect, useRef, type ComponentPropsWithRef, type MouseEvent, type ReactNode } from 'react';
import { assignRef, cx, isRtl } from '../../internal';
import { useRootLang } from '../../DatumRoot';
import { ReferenceLink } from '../../components/subject-commit-and-reference/SubjectCommitAndReference';

export type TableListProps = Omit<ComponentPropsWithRef<'span'>, 'role'> & {
  /** The items, each a `TableListItem`. */
  children: ReactNode;
  /**
   * Keeps the mark's slot on every item, also where no item of this list has a mark, so the references of a
   * column line up from row to row. A list with a mark keeps the slot without it.
   */
  marks?: boolean;
};

/**
 * Several items in one `Table` cell, one per line (#261, decisions/0069): a list a screen reader counts. Each item
 * names an object of the product and opens it with its reference. The cell's text box is a span, so the list is
 * spans with the list roles. The references are reached as the cell's links are (decisions/0046): F2 on the row,
 * ← and → along every reference of the row in reading order, Escape back. An item whose reference is too long to sit
 * beside its text takes `data-stack`, measured, and its text goes under the reference (#330).
 */
export function TableList({ marks, className, children, ref, ...rest }: TableListProps) {
  const own = useRef<HTMLSpanElement | null>(null);
  const setRef = useCallback((node: HTMLSpanElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  useLayoutEffect(() => {
    const list = own.current;
    if (list) return watchList(list);
  }, []);
  // Its items may have changed: measured again before the next paint.
  useLayoutEffect(() => { if (own.current) remeasure(own.current); });
  return (
    <span ref={setRef} role="list" className={cx('datum-table-list', className)} data-marks={marks ? '' : undefined} {...rest}>{children}</span>
  );
}

/*
 * Which items stack (#330, decisions/0069): an item whose mark slot, reference and the text's floor are wider than
 * the list takes `data-stack`, and the CSS puts its text under its reference. Every list is watched by one shared
 * ResizeObserver, so the lists that changed are measured together: their references set to their whole width at
 * once, one layout read, then put back, all before the paint. The reference's whole width and the floor do not
 * depend on whether the item stacks, so an item at the threshold does not flip back and forth.
 */
const lists = new Set<HTMLElement>();
const widths = new WeakMap<HTMLElement, number>();
let observer: ResizeObserver | null = null;
let fontsWatched = false;

function watchList(list: HTMLElement): (() => void) | undefined {
  if (typeof ResizeObserver === 'undefined') return undefined;
  observer ??= new ResizeObserver((entries) => {
    // A change of height alone is the item's own stacking, or a wrapped line: nothing to measure again.
    measureLists(entries.map((entry) => entry.target as HTMLElement).filter((target) => {
      const width = target.getBoundingClientRect().width;
      return widths.get(target) !== width;
    }));
  });
  if (!fontsWatched && typeof document !== 'undefined' && document.fonts) {
    fontsWatched = true;
    // A font that arrives changes every reference's width.
    const all = () => measureLists([...lists]);
    void document.fonts.ready.then(all);
    document.fonts.addEventListener('loadingdone', all);
  }
  lists.add(list);
  observer.observe(list);
  return () => {
    lists.delete(list);
    observer?.unobserve(list);
  };
}

/** Measures the list again at the observer's next delivery, before the paint, with the other lists that changed. */
function remeasure(list: HTMLElement) {
  if (!observer || !lists.has(list)) return;
  widths.delete(list);
  // Observing a target again delivers its size again.
  observer.unobserve(list);
  observer.observe(list);
}

function measureLists(targets: HTMLElement[]) {
  const jobs = targets.filter((list) => list.isConnected).map((list) => {
    // A cut column never stacks: its references are cut instead.
    const cut = !!list.closest('[data-truncate]');
    const items = [...list.children].filter((child): child is HTMLElement => child.classList.contains('datum-table-list-item'));
    const references = cut ? [] : items.map((item) => item.querySelector<HTMLElement>(':scope > .datum-reference'));
    const probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position: absolute; visibility: hidden; inline-size: var(--_datum-table-list-text-floor)';
    return { list, cut, items, references, probe, kept: references.map((reference) => reference?.style.inlineSize ?? '') };
  });
  // Write: each reference at its whole width, and the floor, in the list's own font.
  for (const job of jobs) {
    if (job.cut) continue;
    for (const reference of job.references) reference?.style.setProperty('inline-size', 'max-content');
    job.list.append(job.probe);
  }
  // Read.
  const results = jobs.map((job) => {
    const box = job.list.getBoundingClientRect();
    widths.set(job.list, box.width);
    if (job.cut || box.width === 0) return null;
    const rtl = isRtl(job.list);
    const floor = job.probe.getBoundingClientRect().width;
    return job.references.map((reference) => {
      if (!reference) return false;
      const r = reference.getBoundingClientRect();
      const start = rtl ? box.right - r.right : r.left - box.left;
      return start + r.width + floor > box.width;
    });
  });
  // Put back, and mark.
  jobs.forEach((job, i) => {
    job.probe.remove();
    job.references.forEach((reference, k) => { if (reference) reference.style.inlineSize = job.kept[k]!; });
    const stacks = results[i];
    if (job.cut) for (const item of job.items) item.removeAttribute('data-stack');
    else if (stacks) job.items.forEach((item, k) => item.toggleAttribute('data-stack', stacks[k]!));
  });
}

export type TableListItemProps = Omit<ComponentPropsWithRef<'span'>, 'role' | 'children'> & {
  /** The identifier of the object the item names, the reference's text, such as "Sn1". */
  reference: ReactNode;
  /** Opens, or selects, the object the item names. The click selects the row too. */
  onOpen: (event: MouseEvent<HTMLButtonElement>) => void;
  /** The reference's name where its text is not enough. It starts with the visible text. */
  referenceLabel?: string;
  /** A monospace reference, for an identifier. */
  mono?: boolean;
  /** The item's text, after the reference. A text in another language than the table's is a span with its `lang`. */
  children?: ReactNode;
  /** Secondary text after the item's text, such as its kind. */
  meta?: ReactNode;
  /** A glyph or a small icon in the slot before the reference, such as the mark for counter-evidence. */
  mark?: ReactNode;
  /** What the mark means, read in its place; the mark itself is then not read. Localise it. */
  markLabel?: string;
  /**
   * More marks, after `mark`, each with what it means (#322): such as GSN's defeated cross on an item that is also
   * counter-evidence. The slot is as wide as the widest marks of the list, so the references still line up.
   */
  marks?: readonly TableListMark[];
  /**
   * The product has selected the object this item names while the row stays chosen. Its reference takes
   * `aria-current="true"`, the item among the list's that is the current one, and the item a 1px edge.
   */
  selected?: boolean;
};

/** One mark of a `TableListItem`: a glyph or a small icon, and what it means, read in its place. Localise the label. */
export type TableListMark = { mark: ReactNode; label?: string };

/**
 * One item of a `TableList`: its marks in a slot, a reference, its text and its meta. The reference is described by
 * the marks' meanings and the text, so moving along a row's references with ← and → reads each item whole (#322).
 */
export function TableListItem({
  reference, onOpen, referenceLabel, mono, children, meta, mark, markLabel, marks = [], selected, className, ...rest
}: TableListItemProps) {
  const id = useId();
  const lang = useRootLang();
  const all: TableListMark[] = [...(mark !== undefined || markLabel ? [{ mark, label: markLabel }] : []), ...marks];
  // The marks' meanings, in one hidden text after the glyphs, a list in the interface's language: "A, B", 「A B」.
  const labels = all.flatMap((m) => (m.label ? [m.label] : []));
  const said = labels.length > 0 ? new Intl.ListFormat(lang, { type: 'unit' }).format(labels) : null;
  const hasText = children !== undefined || meta !== undefined;
  const describedBy = [said ? `${id}-marks` : null, hasText ? `${id}-text` : null].filter(Boolean).join(' ') || undefined;
  return (
    <span role="listitem" className={cx('datum-table-list-item', className)} {...rest}>
      {all.length > 0 ? (
        <span className="datum-table-list-mark">
          {all.map((m, i) => (m.label ? <span key={i} aria-hidden="true">{m.mark}</span> : <span key={i}>{m.mark}</span>))}
          {said ? <span id={`${id}-marks`} className="datum-visually-hidden">{said}</span> : null}
        </span>
      ) : null}
      <ReferenceLink inline mono={mono} aria-label={referenceLabel} aria-describedby={describedBy}
        aria-current={selected ? 'true' : undefined} onClick={onOpen}>{reference}</ReferenceLink>
      {hasText ? (
        <span id={`${id}-text`} className="datum-table-list-text">
          {children}
          {children !== undefined && meta !== undefined ? ' ' : null}
          {meta !== undefined ? <span className="datum-meta">{meta}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
