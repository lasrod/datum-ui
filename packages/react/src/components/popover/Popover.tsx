import { useId, type ReactNode } from 'react';
import { Dialog as AriaDialog, DialogTrigger, Popover as AriaPopover, Pressable } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { quietFocusReturn, useInputTracking } from '../../focusReturn';
import { isGiven } from '../../internal';
import { OVERLAY_OFFSET, Opener, type Placement, type PressableElement } from '../../trigger';

type PopoverProps = {
  /** Accessible name of the content. */
  label: string;
  /** The button that opens it. */
  trigger: PressableElement;
  placement?: Placement;
  /**
   * A sentence or two that says what it is about, or its whole message, drawn as its first paragraph. It is the
   * popover's description, read as focus moves in. Without one it has none, as a `Dialog` (decisions/0053).
   */
  description?: ReactNode;
  /** The content, or a function that receives `close`. Optional where the `description` is all of it. */
  children?: ReactNode | ((close: () => void) => ReactNode);
};

/**
 * Anchored, non-modal content that can hold controls. Focus moves in and returns
 * to the trigger; Escape or a click outside closes it.
 */
export function Popover({ label, trigger, placement = 'bottom start', description, children }: PopoverProps) {
  const root = useOverlayRoot();
  const descriptionId = useId();
  const described = isGiven(description);
  useInputTracking();
  return (
    <DialogTrigger onOpenChange={quietFocusReturn}>
      <Pressable><Opener trigger={trigger} /></Pressable>
      <AriaPopover {...root} className="datum-popover" placement={placement} offset={OVERLAY_OFFSET}>
        <AriaDialog aria-label={label} aria-describedby={described ? descriptionId : undefined} className="datum-popover-content">
          {({ close }) => (
            <>
              {described && <p id={descriptionId}>{description}</p>}
              {typeof children === 'function' ? children(close) : children}
            </>
          )}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}
