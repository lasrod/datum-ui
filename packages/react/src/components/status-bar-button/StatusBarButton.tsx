import { useCallback, useId, useRef, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { assignRef, cx, ids, useUnavailableWarning } from '../../internal';
import { ReasonTip } from '../../components/unavailable-with-a-reason/Reason';
import type { Tone } from '../../components/status/Status';

export type StatusBarButtonTone = Exclude<Tone, 'info'>;

/** A count beside the label, as a fill and as words. */
export type StatusBarButtonProgress = {
  value: number;
  /** The value at which it is complete. 100 unless given. */
  max?: number;
  /** The count in words, e.g. "3 of 5 checked". Visible, and part of the button's name. */
  valueLabel: string;
  /**
   * The longest text `valueLabel` will take, e.g. "5 of 5 checked". Its width is reserved,
   * so the button is the same width at every count.
   */
  longestValueLabel?: string;
};

export type StatusBarButtonProps = Omit<ComponentPropsWithRef<'button'>, 'children'> & {
  /**
   * The label: the state in words. It carries the line that says the button opens something.
   * It must say the condition itself ("2 errors", "Review R3 stalled"): `tone` is a glyph and a
   * colour, which are not in the accessibility tree.
   */
  children: ReactNode;
  /** A status glyph inside the target, and its colour. It only repeats what the label says. Neutral draws none. */
  tone?: StatusBarButtonTone;
  /** A 48px track and a count after the label. */
  progress?: StatusBarButtonProgress;
  /**
   * Unavailable but still focusable and announced (aria-disabled), as `Button`'s is: a press does
   * nothing but say why, with `reason`.
   */
  unavailable?: boolean;
  /**
   * Why it is unavailable, as `Button`'s: the button's description, shown under it on hover, keyboard
   * focus and a press (decisions/0038). Used only while `unavailable`.
   */
  reason?: string;
};

/**
 * A standing state in the status bar that opens the panel holding it (decisions/0037). A native
 * button: pass `aria-expanded` when it opens a popover or a panel, or use it as an overlay's
 * trigger, which sets it. With `progress` the track is hidden from assistive technology and the
 * count is text in the button, so its name reads "Review R2 3 of 5 checked".
 *
 * A changed count is not announced by the button. Say it in the bar's `StatusBarMessage` or in the
 * product's own polite region, on the person's own action or at a milestone (complete, stalled),
 * never on every tick, and say what happened ("Checked G3"), not the count again: it is in the
 * button's name for whoever goes to it.
 */
export function StatusBarButton({ tone = 'neutral', progress, unavailable, reason, className, children, type = 'button', onClick, ref, 'aria-describedby': describedBy, ...rest }: StatusBarButtonProps) {
  const share = progress ? Math.min(1, Math.max(0, progress.value / (progress.max ?? 100))) : 0;
  const own = useRef<HTMLButtonElement>(null);
  const setRef = useCallback((node: HTMLButtonElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const reasonId = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('StatusBarButton', unavailable, !!reason || !!describedBy);
  return (
    <>
      <button
        ref={setRef}
        type={type}
        className={cx('datum-statusbar-button', className)}
        data-tone={tone === 'neutral' ? undefined : tone}
        aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, why && reasonId)}
        onClick={unavailable ? (event) => event.preventDefault() : onClick}
        {...rest}
      >
        <span className="datum-statusbar-button-label">{children}</span>
        {progress ? (
          <>
            <span className="datum-progress-track" aria-hidden="true">
              <span className="datum-progress-fill" style={{ '--datum-progress': `${share * 100}%` } as CSSProperties} />
            </span>
            {' '}
            <span className="datum-statusbar-button-count">
              {progress.longestValueLabel ? <span className="datum-statusbar-button-sizer" aria-hidden="true">{progress.longestValueLabel}</span> : null}
              <span>{progress.valueLabel}</span>
            </span>
          </>
        ) : null}
      </button>
      {why ? <ReasonTip id={reasonId} reason={why} control={own} /> : null}
    </>
  );
}
