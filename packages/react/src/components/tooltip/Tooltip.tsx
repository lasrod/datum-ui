import { cloneElement, useCallback, type ComponentProps, type Ref } from 'react';
import { mergeProps } from 'react-aria/mergeProps';
import { Focusable, Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { assignRef } from '../../internal';
import { repeatsName, saysWhy, type Placement } from '../../trigger';

/** One element that accepts a ref and its focus props, usually a DATUM Button. */
type FocusableElement = ComponentProps<typeof Focusable>['children'];

export const TOOLTIP_DELAY = 600;
/** Long enough to move the pointer onto the tooltip, which keeps it open (WCAG 1.4.13). */
export const TOOLTIP_CLOSE_DELAY = 200;
export const TOOLTIP_OFFSET = 4;

/** A tooltip's trigger, without the description React Aria gives it when the tooltip repeats its name. */
function Undescribed({ child, tip, ref, ...given }: { child: FocusableElement; tip: string; ref?: Ref<HTMLElement> }) {
  const props: Record<string, unknown> = { ...given };
  if (repeatsName(child, tip)) delete props['aria-describedby'];
  const own = (child.props as { ref?: Ref<HTMLElement> }).ref;
  const setRef = useCallback((node: HTMLElement | null) => {
    assignRef(own, node);
    assignRef(ref, node);
  }, [own, ref]);
  return cloneElement(child, { ...mergeProps(props, child.props as object), ref: setRef } as object);
}

type TooltipProps = {
  /** Plain text only. Anything interactive belongs in a Popover. */
  text: string;
  /** One focusable element, usually a DATUM Button. */
  children: FocusableElement;
  placement?: Placement;
};

/**
 * Names or explains a control, on hover and on keyboard focus; Escape dismisses it.
 * It is never the only route to essential information. Round an unavailable `Button` with a
 * `reason` it stays closed: the reason shows in its place, and the name is still the `aria-label`.
 */
export function Tooltip({ text, children, placement = 'bottom' }: TooltipProps) {
  const root = useOverlayRoot();
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY} isDisabled={saysWhy(children)}>
      <Focusable><Undescribed child={children} tip={text} /></Focusable>
      {/* Kept out of what React Aria makes inert behind a modal, as its own top-layer elements are: in
          a Dialog the pointer can reach the tooltip, so it stays while it is read (WCAG 1.4.13). */}
      <AriaTooltip {...root} className="datum-tooltip" data-react-aria-top-layer="" placement={placement} offset={TOOLTIP_OFFSET}>{text}</AriaTooltip>
    </TooltipTrigger>
  );
}
