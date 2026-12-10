import { useId, type CSSProperties, type ReactNode } from 'react';
import { Label, ProgressBar as AriaProgressBar } from 'react-aria-components';
import { cx } from '../../internal';

export interface ProgressBarProps {
  /** What is in progress, e.g. "Loading road network". Always visible. */
  label: ReactNode;
  value?: number;
  minValue?: number;
  maxValue?: number;
  /** No measurable value yet. The value text then reads `indeterminateLabel`. */
  indeterminate?: boolean;
  /**
   * Text for the value instead of the formatted percentage, e.g. "Step 2 of 5".
   * Screen readers announce this too.
   */
  valueLabel?: string;
  /**
   * The longest text the value will take, e.g. "12 of 12 checked". Its width is reserved, so
   * nothing beside the value moves as it changes. Without it the value reserves "100%".
   */
  longestValueLabel?: string;
  /** Shown while indeterminate. Copy is a prop: pass the translation. */
  indeterminateLabel?: string;
  /** A second line: the current step, a file name, or — with tone="error" — what failed. */
  detail?: ReactNode;
  /** Failed: the fill turns to the error colour. Start `detail` with a text prefix such as "Error:". */
  tone?: 'error';
  /** Label, track and value on one row, for status bars and table cells. Hides `detail`. */
  inline?: boolean;
  className?: string;
  id?: string;
}

/**
 * Progress of a long operation. Behaviour (role, value range, the
 * locale-formatted value text) comes from React Aria Components; the look is
 * `.datum-progress` in @assurance-forge/datum-css.
 */
export function ProgressBar({
  label,
  value = 0,
  minValue = 0,
  maxValue = 100,
  indeterminate = false,
  valueLabel,
  longestValueLabel,
  indeterminateLabel = 'Loading',
  detail,
  tone,
  inline = false,
  className,
  id,
}: ProgressBarProps) {
  const baseId = useId();
  const valueId = `${baseId}-value`;
  const detailId = `${baseId}-detail`;
  const showDetail = Boolean(detail) && !inline;
  // Children of role="progressbar" are presentational, so anything beyond the
  // value has to be linked to be read: the detail, and "Loading" (which is not a value).
  const describedBy = cx(indeterminate && valueId, showDetail && detailId) || undefined;
  return (
    <AriaProgressBar
      id={id}
      value={value}
      minValue={minValue}
      maxValue={maxValue}
      isIndeterminate={indeterminate}
      valueLabel={valueLabel}
      aria-describedby={describedBy}
      className={cx('datum-progress', className)}
      data-indeterminate={indeterminate || undefined}
      data-tone={tone}
      data-inline={inline || undefined}
    >
      {({ percentage, valueText }) => (
        <>
          <Label className="datum-progress-label">{label}</Label>
          {longestValueLabel ? (
            <span className="datum-progress-value">
              <span className="datum-progress-value-sizer" aria-hidden="true">{longestValueLabel}</span>
              <span id={valueId}>{indeterminate ? indeterminateLabel : valueText}</span>
            </span>
          ) : (
            <span id={valueId} className="datum-progress-value">{indeterminate ? indeterminateLabel : valueText}</span>
          )}
          <span className="datum-progress-track">
            <span
              className="datum-progress-fill"
              style={indeterminate ? undefined : ({ '--datum-progress': `${percentage ?? 0}%` } as CSSProperties)}
            />
          </span>
          {showDetail ? <span id={detailId} className="datum-progress-detail">{detail}</span> : null}
        </>
      )}
    </AriaProgressBar>
  );
}
