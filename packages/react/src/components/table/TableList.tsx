import type { ComponentPropsWithRef, MouseEvent, ReactNode } from 'react';
import { cx } from '../../internal';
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
   * The product has selected the object this item names while the row stays chosen. Its reference takes
   * `aria-current="true"`, the item among the list's that is the current one, and the item a 1px edge.
   */
  selected?: boolean;
};

/** One item of a `TableList`: a mark in a fixed slot, a reference, its text and its meta. */
export function TableListItem({ reference, onOpen, referenceLabel, mono, children, meta, mark, markLabel, selected, className, ...rest }: TableListItemProps) {
  return (
    <span role="listitem" className={cx('datum-table-list-item', className)} {...rest}>
      {mark !== undefined || markLabel ? (
        <span className="datum-table-list-mark">
          {markLabel ? <><span aria-hidden="true">{mark}</span><span className="datum-visually-hidden">{markLabel}</span></> : mark}
        </span>
      ) : null}
      <ReferenceLink inline mono={mono} aria-label={referenceLabel} aria-current={selected ? 'true' : undefined} onClick={onOpen}>{reference}</ReferenceLink>
      {children !== undefined || meta !== undefined ? (
        <span className="datum-table-list-text">
          {children}
          {children !== undefined && meta !== undefined ? ' ' : null}
          {meta !== undefined ? <span className="datum-meta">{meta}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
