import { useEffect, useId, useState, type ComponentPropsWithRef, type ReactNode, type Ref } from 'react';
import { Button } from '../../components/button/Button';
import { cx } from '../../internal';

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
      {/* A space between them, so the title is read and copied as two words where it is not a flex row: a flex
          title does not draw it. */}
      {kind ? <>{' '}<span className="datum-panel-meta">{kind}</span></> : null}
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
