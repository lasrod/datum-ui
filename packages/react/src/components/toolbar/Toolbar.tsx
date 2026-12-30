import { useCallback, useEffect, useRef, type ComponentPropsWithRef, type FocusEvent, type KeyboardEvent } from 'react';
import { assignRef, cx, isRtl, nextIndex } from '../../internal';

const TOOLBAR_ITEMS = '.datum-button:not(:disabled)';

type ToolbarProps = ComponentPropsWithRef<'div'> & {
  /** Accessible name, e.g. "Scenario". Required: a page usually has several toolbars. */
  label: string;
};

/**
 * WAI-ARIA toolbar: one Tab stop for its buttons, arrow keys move between them.
 * Other controls inside (segmented, fields) keep their own keyboard behaviour
 * and their own Tab stop.
 */
export function Toolbar({ label, className, children, onKeyDown, onFocus, ref, ...rest }: ToolbarProps) {
  const own = useRef<HTMLDivElement>(null);
  const setRef = useCallback((node: HTMLDivElement | null) => {
    own.current = node;
    assignRef(ref, node);
  }, [ref]);
  const lastFocused = useRef<HTMLElement | null>(null);

  // Keep exactly one button tabbable: the one last focused, else the first available.
  // This remembers the focus itself: an attribute cannot say, because a wrapper such
  // as a tooltip may put tabindex="0" on any button.
  useEffect(() => {
    const root = own.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS)];
    const stop = items.find((item) => item === lastFocused.current)
      ?? items.find((item) => item.getAttribute('aria-disabled') !== 'true')
      ?? items[0];
    items.forEach((item) => (item.tabIndex = item === stop ? 0 : -1));
  });

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    const root = own.current;
    const target = event.target as HTMLElement;
    if (!root || !target.matches(TOOLBAR_ITEMS)) return;
    lastFocused.current = target;
    root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS).forEach((item) => (item.tabIndex = item === target ? 0 : -1));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const root = own.current;
    if (event.defaultPrevented || !root) return;
    const items = [...root.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS)];
    const current = items.indexOf(document.activeElement as HTMLElement);
    if (current < 0) return;
    const index = nextIndex(event.key, current, items.length, 'horizontal', () => true, isRtl(root));
    if (index === null) return;
    event.preventDefault();
    items[index]?.focus();
  };

  return (
    <div
      ref={setRef}
      role="toolbar"
      aria-label={label}
      className={cx('datum-toolbar', className)}
      onKeyDown={handleKeyDown}
      onFocus={handleFocus}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * A run of a toolbar's controls, parted from the next by space. Named (`aria-label`, or `aria-labelledby` naming a
 * `.datum-toolbar-label` in it), it is a group a screen reader says as focus enters it; unnamed, it is only layout,
 * with no role, since a group with no name says nothing but "group".
 */
export function ToolbarGroup({ className, ...rest }: ComponentPropsWithRef<'div'>) {
  const named = Boolean(rest['aria-label'] || rest['aria-labelledby']);
  return <div role={named ? 'group' : undefined} className={cx('datum-toolbar-group', className)} {...rest} />;
}

export function ToolbarSpacer() {
  return <div className="datum-toolbar-spacer" aria-hidden="true" />;
}
