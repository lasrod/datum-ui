import { useCallback, useEffect, useId, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { assignRef, cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';

type CheckboxProps = Omit<ComponentPropsWithRef<'input'>, 'type'> & {
  label: ReactNode;
  indeterminate?: boolean;
  /**
   * A `Toggletip` after the label. It sits beside the `<label>`, never inside it: a button inside would
   * join the checkbox's name ("Snap to grid More information").
   */
  toggletip?: ReactNode;
  /**
   * There, but it cannot be changed now (aria-disabled): it looks as a disabled one does, keeps its
   * Tab stop, its focus ring and its mark, and a click or Space does nothing but say why, with
   * `reason`. Use `disabled` for one that cannot become available here.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words. Used only while `unavailable`. It is the checkbox's
   * description, and shows under the row, box and label, on hover, on keyboard focus and on a press
   * (decisions/0038).
   */
  reason?: string;
};

export function Checkbox({ label, indeterminate, toggletip, unavailable, reason, className, ref, 'aria-describedby': describedBy, ...input }: CheckboxProps) {
  const row = useRef<HTMLLabelElement>(null);
  const own = useRef<HTMLInputElement>(null);
  const setRef = useCallback((node: HTMLInputElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('Checkbox', unavailable, !!reason || !!describedBy);
  // aria-disabled does not stop a native checkbox. A click anywhere on the row, which is also Space on
  // the box, is cancelled on the label: the box stays as it was, checked, unchecked or mixed. It goes
  // no further, so React never takes the click for a change: it reads a checkbox's new state from the
  // click itself, before the browser has put a cancelled one back.
  useEffect(() => {
    const label = row.current;
    if (!unavailable || !label) return undefined;
    const cancel = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    label.addEventListener('click', cancel);
    return () => label.removeEventListener('click', cancel);
  }, [unavailable]);
  const box = (
    <>
      <label ref={row} className={cx('datum-checkbox', toggletip ? undefined : className)}>
        <input
          type="checkbox"
          ref={(node) => {
            if (node) node.indeterminate = !!indeterminate;
            setRef(node);
          }}
          aria-disabled={unavailable || undefined}
          aria-describedby={ids(describedBy, why && reasonId)}
          {...input}
        />
        <span>{label}</span>
      </label>
      {/* After the label, not in it: the reason describes the checkbox and is no part of its name. */}
      {why ? <ReasonTip id={reasonId} reason={why} control={own} hit={row} /> : null}
    </>
  );
  return toggletip ? <span className={cx('datum-checkbox-group', className)}>{box}{toggletip}</span> : box;
}
