import { useCallback, useId, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { assignRefs, cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';

export type ButtonVariant = 'secondary' | 'primary' | 'ghost' | 'danger';

type CommonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  variant?: ButtonVariant;
  /**
   * Sets aria-busy and ignores clicks at once. After 300 ms a spinner takes the label's place, in the same
   * width (decisions/0062); the label is still the button's name.
   */
  loading?: boolean;
  /** Toggle button state. Leave undefined for an ordinary action. */
  pressed?: boolean;
  /**
   * Unavailable but still focusable and announced (aria-disabled), so it can say why with
   * `reason`. Use `disabled` only when it should be skipped.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words ("Nothing to undo"). Used only while `unavailable`, so it
   * can stay in place while the button comes and goes. It is the button's description, and shows on the
   * tooltip surface under the button on hover, on keyboard focus and on a press, which does nothing else
   * (decisions/0038). On an icon-only button inside a `Tooltip` it takes the name tooltip's place.
   */
  reason?: string;
};

/** An icon-only button must carry an accessible name. */
export type ButtonProps =
  | (CommonProps & {
    icon?: ReactNode;
    children: ReactNode;
    iconOnly?: false;
    /**
     * Lets the text break on to more lines, and the button grow in height, in place of running out of what holds it: for
     * text the product does not write, such as a chosen module's name. Off by default: write a button's text short.
     */
    wrap?: boolean;
  })
  | (CommonProps & { icon: ReactNode; iconOnly: true; 'aria-label': string; children?: never; wrap?: never });

export function Button({
  variant,
  loading,
  pressed,
  unavailable,
  reason,
  icon,
  iconOnly,
  wrap,
  children,
  className,
  type = 'button',
  onClick,
  ref,
  'aria-describedby': describedBy,
  ...rest
}: ButtonProps) {
  const inert = unavailable || loading;
  const own = useRef<HTMLButtonElement>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => assignRefs(node, own, ref), [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('Button', unavailable, !!reason || !!describedBy);
  return (
    <>
      <button
        ref={setRef}
        type={type}
        className={cx('datum-button', className)}
        data-variant={variant && variant !== 'secondary' ? variant : undefined}
        data-icon-only={iconOnly ? '' : undefined}
        data-wrap={wrap ? '' : undefined}
        data-loading={loading ? '' : undefined}
        aria-busy={loading || undefined}
        aria-pressed={pressed}
        aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, why && reasonId)}
        onClick={inert ? (event) => event.preventDefault() : onClick}
        {...rest}
      >
        {icon}
        {/* One element, so that words with a mark or a code among them wrap as one text, and not as columns. */}
        {iconOnly ? null : wrap ? <span>{children}</span> : children}
      </button>
      {why ? <ReasonTip id={reasonId} reason={why} control={own} /> : null}
    </>
  );
}
