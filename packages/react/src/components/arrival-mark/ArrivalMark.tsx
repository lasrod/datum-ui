import { useCallback, useEffect, useRef, type ComponentPropsWithRef } from 'react';
import { assignRefs, cx } from '../../internal';

/** Changes this close to a marked one are part of it, in milliseconds. */
const ONE_ARRIVAL = 1000;

export type ArrivalMarkProps = ComponentPropsWithRef<'span'> & {
  /**
   * What arrives, such as a count. Each change of it marks the text, a fall too: where only more is an arrival,
   * give the number that have come so far, which never falls. Give the part a `key` of the subject it counts
   * for, so that another subject's count is a first showing and not an arrival.
   */
  value: string | number;
};

/**
 * An inline text whose ground fades once when its value changes: something has just arrived (decisions/0099).
 * Nothing when it is first shown. It is not announced: say what came in the product's own polite region, where
 * it must be heard.
 */
export function ArrivalMark({ value, className, ref, ...rest }: ArrivalMarkProps) {
  const own = useRef<HTMLSpanElement>(null);
  const setRef = useCallback((node: HTMLSpanElement | null) => assignRefs(node, own, ref), [ref]);
  const last = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const element = own.current;
    if (Object.is(last.current, value)) return;
    last.current = value;
    if (!element || timer.current !== undefined) return;
    // On the element, not in state: the mark is no reason to render what is inside it again.
    element.setAttribute('data-arrived', '');
    timer.current = setTimeout(() => {
      timer.current = undefined;
      element.removeAttribute('data-arrived');
    }, ONE_ARRIVAL);
  }, [value]);

  // Apart from the effect above, whose clean-up runs at every change and would end the second early.
  useEffect(() => {
    const element = own.current;
    return () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      element?.removeAttribute('data-arrived');
    };
  }, []);

  return <span {...rest} ref={setRef} className={cx('datum-arrival', className)} />;
}
