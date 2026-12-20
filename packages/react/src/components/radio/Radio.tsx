import { useCallback, useId, useRef, type ChangeEvent, type ComponentPropsWithRef, type ReactNode, type Ref } from 'react';
import { mergeProps, useFocusRing } from 'react-aria';
import { assignRef, cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';

type RadioProps = Omit<ComponentPropsWithRef<'input'>, 'type'> & {
  /** The choice's name, after the radio. */
  label: ReactNode;
  /**
   * A line or two under the label, where the label starts, in the metadata size: the radio's description, not
   * part of its name. It wraps and is never cut. A press on it chooses, as on the label.
   */
  description?: ReactNode;
  /**
   * A `Toggletip` after the label's last word. It sits beside the `<label>`, never inside it, where its name
   * would join the radio's (decisions/0056). Its hit area keeps to the label's line, off the description.
   */
  toggletip?: ReactNode;
  /**
   * There, but it cannot be chosen now (aria-disabled): it looks as a disabled one does, keeps its place in the
   * arrows' order and its focus ring, and a click, Space or an arrow onto it puts the choice back and says why,
   * with `reason`. Use `disabled` for one that cannot become available here.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, in a few plain words. Used only while `unavailable`. It is the radio's description,
   * after `description`, and shows under the row on hover, on keyboard focus and on a press (decisions/0038).
   */
  reason?: string;
  /** The row, for a product that places something by the choice. The input's is `ref`. */
  rowRef?: Ref<HTMLDivElement>;
};

/**
 * One choice of a group: a native radio, its label and, if it has them, a description under the label and a
 * toggletip's mark after it (decisions/0072). Give the radios of one choice one `name`; the browser makes them one
 * Tab stop with arrows. In a group, use `RadioGroup`, or `RadioList` for a long list across several groups.
 */
export function Radio({
  label, description, toggletip, unavailable, reason, rowRef, className, id, ref, onChange, onFocus, onBlur,
  'aria-describedby': describedBy, ...input
}: RadioProps) {
  // Keyboard focus, as React Aria tracks it: WebKit drops :focus-visible from a radio an arrow key moved to, so
  // the ring is also drawn from data-focus-visible (radio.css).
  const { focusProps, isFocusVisible } = useFocusRing();
  const row = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLInputElement>(null);
  const setRef = useCallback((node: HTMLInputElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const setRow = useCallback((node: HTMLDivElement | null) => {
    row.current = node;
    assignRef(rowRef, node);
  }, [rowRef]);
  const auto = useId();
  const inputId = id ?? auto;
  const descriptionId = `${inputId}-description`;
  const reasonId = `${inputId}-reason`;
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('Radio', unavailable, !!reason || !!describedBy);
  return (
    <div ref={setRow} className={cx('datum-radio', className)}>
      <input
        ref={setRef}
        type="radio"
        id={inputId}
        aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, description != null && descriptionId, why && reasonId)}
        data-focus-visible={isFocusVisible || undefined}
        {...mergeProps(focusProps, { onFocus, onBlur })}
        // The reason's tip cancels the press, which puts the choice back once the event is over; React
        // hears of it first, so an unavailable radio's change goes no further.
        onChange={(event: ChangeEvent<HTMLInputElement>) => { if (!unavailable) onChange?.(event); }}
        {...input}
      />
      <span className="datum-radio-label">
        <label htmlFor={inputId}>{label}</label>
        {toggletip}
      </span>
      {description != null ? <span id={descriptionId} className="datum-radio-description">{description}</span> : null}
      {/* After the label, not in it: the reason describes the radio and is no part of its name. An arrow
          key clicks the radio it moves to: that is arriving, so it opens the reason and says nothing. */}
      {why ? <ReasonTip id={reasonId} reason={why} control={own} hit={row} arrowsClick /> : null}
    </div>
  );
}
