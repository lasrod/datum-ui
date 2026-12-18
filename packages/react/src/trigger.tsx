import { cloneElement, isValidElement, useCallback, type ComponentProps, type ReactElement, type ReactNode, type Ref, type SyntheticEvent } from 'react';
import { mergeProps } from 'react-aria/mergeProps';
import type { Pressable } from 'react-aria-components';
import { assignRef, textOf } from './internal';

/*
 * An overlay's trigger: the element it takes, where the overlay opens from it, and a press that opens nothing
 * while the trigger cannot act. The menu, the tooltip and the popover share it, and the menu bar and the
 * select the offset.
 */

/** One element that accepts a ref and its press or focus props, usually a DATUM Button. */
export type PressableElement = ComponentProps<typeof Pressable>['children'];

export type Placement = 'top' | 'bottom' | 'start' | 'end' | 'top start' | 'top end' | 'bottom start' | 'bottom end';

export const OVERLAY_OFFSET = 4;

/**
 * An unavailable control that says why shows its reason where its name tooltip would be, on the same
 * surface in the same place: the two never show together, and the name stays in `aria-label`.
 */
export const saysWhy = (child: unknown) => {
  if (!isValidElement(child)) return false;
  const props = child.props as { unavailable?: boolean; reason?: string };
  return !!props.unavailable && !!props.reason;
};

/** What a press starts with, which is where React Aria opens an overlay: before the click, which is all a button ignores. */
const PRESS_STARTS = ['onPointerDown', 'onMouseDown', 'onTouchStart', 'onKeyDown', 'onClick'] as const;

/**
 * A trigger that is unavailable or loading opens nothing, by pointer or key (#225): a press says its reason,
 * or does nothing while it loads. Read from the element as the press comes, so a product's own component that
 * ends in a DATUM button counts too. It is `Pressable`'s child: what React Aria gives it goes on to the trigger,
 * and the trigger's own handlers are called either way.
 */
export function Opener({ trigger, tip, ref, ...given }: { trigger: PressableElement; tip?: string; ref?: Ref<HTMLElement> }): ReactElement {
  const guarded: Record<string, unknown> = { ...given };
  if (repeatsName(trigger, tip)) delete guarded['aria-describedby'];
  for (const name of PRESS_STARTS) {
    const open = guarded[name];
    if (typeof open !== 'function') continue;
    guarded[name] = (event: SyntheticEvent) => {
      if (!event.currentTarget.matches('[aria-disabled="true"], [aria-busy="true"]')) open(event);
    };
  }
  const own = (trigger.props as { ref?: Ref<HTMLElement> }).ref;
  const setRef = useCallback((node: HTMLElement | null) => {
    assignRef(own, node);
    assignRef(ref, node);
  }, [own, ref]);
  return cloneElement(trigger, { ...mergeProps(guarded, trigger.props as object), ref: setRef } as object);
}

/** Words as a screen reader compares them: case and spacing aside. */
const spoken = (text: string) => text.replace(/\s+/g, ' ').trim().toLocaleLowerCase();

/**
 * True when a tooltip says only its trigger's name, as an icon-only button's does: the trigger is then not
 * described by it, or the name is read twice (#268). The name is the trigger's `aria-label`, or its text.
 */
export function repeatsName(trigger: unknown, tip: string | undefined) {
  if (!tip || !isValidElement(trigger)) return false;
  const props = trigger.props as { 'aria-label'?: string; 'aria-labelledby'?: string; children?: ReactNode };
  if (props['aria-labelledby']) return false;
  const name = props['aria-label'] ?? textOf(props.children);
  return !!name && spoken(name) === spoken(tip);
}
