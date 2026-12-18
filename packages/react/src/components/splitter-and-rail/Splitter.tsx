import { useRef, useState, type ComponentPropsWithRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cx, isRtl } from '../../internal';
import { Tooltip } from '../../components/tooltip/Tooltip';

type SplitterProps = {
  /** Names the panel it resizes, e.g. "Resize outliner". */
  label: string;
  /** The direction of the line: `vertical` sits between columns, `horizontal` between rows. */
  orientation: 'vertical' | 'horizontal';
  /** The panel's size, and its limits, in rem. */
  value: number;
  min: number;
  max: number;
  /** Which way enlarges the panel: `forward` (panel before the line) or `backward` (after it). */
  grow?: 'forward' | 'backward';
  onChange: (value: number) => void;
  /** Close the panel: Enter, or dragging well past its minimum. */
  onCollapse?: () => void;
  /** Back to the default size: double-click. */
  onReset?: () => void;
  /** The id of the panel it resizes. */
  controls?: string;
  /** How to use it, shown on hover and focus. Localise it. */
  hint?: string;
  /** The size said by a screen reader, from the size in rem, rounded (copy: pass the translation). */
  valueText?: (rem: number) => string;
  className?: string;
  /** Hooks for a composition's placement, such as `data-dock` in a workspace. */
  [data: `data-${string}`]: string | undefined;
};

/** rem per arrow key press, and with Shift. */
const STEP = 1;
const LARGE_STEP = 4;
/** rem past the minimum that a drag must go to close the panel. */
const COLLAPSE_PAST = 3;

/**
 * WAI-ARIA window splitter: one Tab stop on the line between two regions. Arrow
 * keys resize, Shift takes bigger steps, Home and End go to the limits, and Enter
 * closes the panel. Sizes are in rem, so they follow the text size.
 */
export function Splitter({ label, orientation, value, min, max, grow = 'forward', onChange, onCollapse, onReset, controls, hint, valueText = (rem) => `${rem} rem`, className, ...data }: SplitterProps) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ from: number; size: number; rem: number; sign: number; reached: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);
  const vertical = orientation === 'vertical';
  const clamp = (next: number) => Math.max(min, Math.min(max, next));

  // Which way enlarges the panel on screen, after any right-to-left mirroring.
  const direction = () => (grow === 'forward' ? 1 : -1) * (vertical && isRtl(ref.current) ? -1 : 1);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      from: vertical ? event.clientX : event.clientY,
      size: value,
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
      sign: direction(),
      reached: value,
    };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const travelled = ((vertical ? event.clientX : event.clientY) - state.from) / state.rem;
    state.reached = state.size + travelled * state.sign;
    setClosing(!!onCollapse && state.reached < min - COLLAPSE_PAST);
    onChange(clamp(state.reached));
  };

  const onPointerEnd = () => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    setClosing(false);
    if (state && state.reached < min - COLLAPSE_PAST) onCollapse?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? LARGE_STEP : STEP;
    const [less, more] = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    let next: number | null = null;
    if (event.key === less) next = value - step * direction();
    else if (event.key === more) next = value + step * direction();
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else if (event.key === 'Enter' && onCollapse) {
      event.preventDefault();
      onCollapse();
      return;
    }
    if (next === null) return;
    event.preventDefault();
    onChange(clamp(next));
  };

  const shown = clamp(value);
  const line = (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a focusable separator is a widget, moved by its arrow keys (APG window splitter)
    <div
      {...data}
      ref={ref}
      role="separator"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable separator is a widget, moved by its arrow keys (APG window splitter)
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={Math.round(shown)}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(Math.max(min, max))}
      aria-valuetext={valueText(Math.round(shown))}
      aria-controls={controls}
      className={cx('datum-splitter', className)}
      data-orientation={orientation}
      data-dragging={dragging ? '' : undefined}
      data-closing={closing ? '' : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    />
  );
  return hint ? <Tooltip text={hint}>{line}</Tooltip> : line;
}

type RailProps = ComponentPropsWithRef<'div'> & {
  /** Accessible name of the group of buttons. */
  label: string;
  orientation?: 'vertical' | 'horizontal';
};

/**
 * What stays of a closed panel: a strip at the same edge, with buttons that open it
 * again. A vertical rail turns its labels, so a closed side panel still says what it is.
 */
export function Rail({ label, orientation = 'vertical', className, ...rest }: RailProps) {
  return <div role="group" aria-label={label} className={cx('datum-rail', className)} data-orientation={orientation} {...rest} />;
}
