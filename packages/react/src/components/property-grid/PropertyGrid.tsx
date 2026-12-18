import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../internal';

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
