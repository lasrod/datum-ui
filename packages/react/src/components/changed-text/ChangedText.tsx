import { cx } from '../../internal';
import type { ComponentPropsWithoutRef } from 'react';

export type ChangedTextProps = ComponentPropsWithoutRef<'ins'> & {
  change: 'removed' | 'added';
  /** Optional localised prefix for screen readers, such as "Removed:" or "Added:". */
  spokenLabel?: string;
};

/** One change in a sentence or a table cell. The product supplies the text and the spaces between changes. */
export function ChangedText({ change, spokenLabel, children, className, ...rest }: ChangedTextProps) {
  const Tag = change === 'removed' ? 'del' : 'ins';
  return (
    <Tag {...rest} className={cx('datum-changed-text', className)}>
      {spokenLabel && <span className="datum-visually-hidden">{spokenLabel} </span>}{children}
    </Tag>
  );
}
