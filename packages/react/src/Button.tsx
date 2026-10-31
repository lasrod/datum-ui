import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from './internal';

export type ButtonVariant = 'secondary' | 'primary' | 'ghost' | 'danger';

type CommonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  variant?: ButtonVariant;
  /** Shows a progress indicator, sets aria-busy and ignores clicks while it runs. */
  loading?: boolean;
  /** Toggle button state. Leave undefined for an ordinary action. */
  pressed?: boolean;
  /**
   * Unavailable but still focusable and announced (aria-disabled), so a tooltip
   * or message can explain why. Use `disabled` only when it should be skipped.
   */
  unavailable?: boolean;
};

/** An icon-only button must carry an accessible name. */
export type ButtonProps =
  | (CommonProps & { icon?: ReactNode; children: ReactNode; iconOnly?: false })
  | (CommonProps & { icon: ReactNode; iconOnly: true; 'aria-label': string; children?: never });

export function Button({
  variant,
  loading,
  pressed,
  unavailable,
  icon,
  iconOnly,
  children,
  className,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const inert = unavailable || loading;
  return (
    <button
      type={type}
      className={cx('datum-button', className)}
      data-variant={variant && variant !== 'secondary' ? variant : undefined}
      data-icon-only={iconOnly ? '' : undefined}
      data-loading={loading ? '' : undefined}
      aria-busy={loading || undefined}
      aria-pressed={pressed}
      aria-disabled={unavailable || undefined}
      onClick={inert ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {icon}
      {iconOnly ? null : children}
    </button>
  );
}
