import { useLayoutEffect, useRef, type ComponentPropsWithRef } from 'react';
import { assignRef, cx } from '../../internal';

/**
 * The window's or region's status bar. It tells its parent how tall it is, as
 * `--datum-statusbar-block-size`, so a `Notice` beside it rests above it when it wraps to more rows (#72).
 */
export function StatusBar({ className, children, ref, ...rest }: ComponentPropsWithRef<'footer'>) {
  const own = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const bar = own.current;
    const host = bar?.parentElement;
    if (!bar || !host) return undefined;
    const publish = () => host.style.setProperty('--datum-statusbar-block-size', `${bar.getBoundingClientRect().height}px`);
    publish();
    if (typeof ResizeObserver === 'undefined') return () => host.style.removeProperty('--datum-statusbar-block-size');
    const observer = new ResizeObserver(publish);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      host.style.removeProperty('--datum-statusbar-block-size');
    };
  }, []);
  return (
    <footer ref={(node) => { own.current = node; assignRef(ref, node); }} className={cx('datum-statusbar', className)} {...rest}>
      {children}
    </footer>
  );
}

export function StatusBarSpacer() {
  return <span className="datum-statusbar-spacer" aria-hidden="true" />;
}
