import { useId, type ComponentPropsWithRef, type MouseEvent, type ReactNode } from 'react';
import { cx } from '../../internal';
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
 * ← and → along every reference of the row in reading order, Escape back.
 */
export function TableList({ marks, className, children, ...rest }: TableListProps) {
  return (
    <span role="list" className={cx('datum-table-list', className)} data-marks={marks ? '' : undefined} {...rest}>{children}</span>
  );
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
