import { useEffect, useId, type ComponentProps, type ReactNode } from 'react';
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Focusable,
  Header,
  Heading,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover as AriaPopover,
  Pressable,
  Separator,
  Tooltip as AriaTooltip,
  TooltipTrigger,
  type Key,
  type Selection,
} from 'react-aria-components';
import { useOverlayRoot } from './DatumRoot';
import { cx } from './internal';

/** One element that accepts a ref and its press or focus props, usually a DATUM Button. */
type PressableElement = ComponentProps<typeof Pressable>['children'];
type FocusableElement = ComponentProps<typeof Focusable>['children'];

/* Focus returns to the trigger when an overlay closes, and a browser may show that
 * return as keyboard focus even after a mouse click. The ring is for keyboard users,
 * so after pointer input the trigger keeps focus without it, until a key is pressed. */
let lastInput: 'pointer' | 'keyboard' = 'keyboard';

function useInputTracking() {
  useEffect(() => {
    const pointer = () => { lastInput = 'pointer'; };
    const keyboard = () => { lastInput = 'keyboard'; };
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, []);
}

function quietFocusReturn(open: boolean) {
  if (open || lastInput !== 'pointer') return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || !element.matches('.datum-button, .datum-statusbar-button')) return;
    element.dataset.quietFocus = '';
    const clear = () => {
      delete element.dataset.quietFocus;
      element.removeEventListener('keydown', clear);
      element.removeEventListener('blur', clear);
    };
    element.addEventListener('keydown', clear);
    element.addEventListener('blur', clear);
  }));
}

type Placement = 'top' | 'bottom' | 'start' | 'end' | 'top start' | 'top end' | 'bottom start' | 'bottom end';

/* --- Menu ------------------------------------------------------------------- */

type MenuProps = {
  /** Accessible name of the menu. */
  label: string;
  /** The button that opens it, usually a DATUM Button. */
  trigger: PressableElement;
  /** Shown on hover and focus: use with an icon-only trigger. */
  tooltip?: string;
  placement?: Placement;
  onAction?: (id: string) => void;
  children: ReactNode;
};

/**
 * Commands and options in a popup (WAI-ARIA menu button): arrow keys, typeahead,
 * Escape closes and returns focus to the trigger. Not for navigation or for
 * choosing a form value; use links or a select for those.
 */
export function Menu({ label, trigger, tooltip, placement = 'bottom start', onAction, children }: MenuProps) {
  const root = useOverlayRoot();
  useInputTracking();
  return (
    <MenuTrigger onOpenChange={quietFocusReturn}>
      {tooltip ? (
        <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY}>
          <Pressable>{trigger}</Pressable>
          <AriaTooltip {...root} className="datum-tooltip" offset={TOOLTIP_OFFSET}>{tooltip}</AriaTooltip>
        </TooltipTrigger>
      ) : <Pressable>{trigger}</Pressable>}
      <AriaPopover {...root} className="datum-popover" data-kind="menu" placement={placement} offset={OVERLAY_OFFSET}>
        <AriaMenu aria-label={label} className="datum-menu" onAction={onAction ? (key: Key) => onAction(String(key)) : undefined}>
          {children}
        </AriaMenu>
      </AriaPopover>
    </MenuTrigger>
  );
}

type MenuItemProps = {
  id: string;
  children: ReactNode;
  icon?: ReactNode;
  /** The keyboard shortcut, shown as text. It does not bind the key. */
  shortcut?: string;
  /** Destructive: says so in colour as well as in its wording. */
  danger?: boolean;
  disabled?: boolean;
  /** Reads the plain text of the item, for items with icons or a shortcut. */
  textValue?: string;
  /** Why it is disabled. A reason is content: it stays readable on a disabled item. */
  note?: string;
  onAction?: () => void;
};

export function MenuItem({ id, children, icon, shortcut, danger, disabled, textValue, note, onAction }: MenuItemProps) {
  return (
    <AriaMenuItem id={id} className="datum-menu-item" data-tone={danger ? 'error' : undefined} isDisabled={disabled}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)} onAction={onAction}>
      {icon}
      <span className="datum-menu-item-label">
        {children}
        {note ? <span className="datum-menu-item-note">{note}</span> : null}
      </span>
      {shortcut ? <kbd className="datum-menu-shortcut">{shortcut}</kbd> : null}
    </AriaMenuItem>
  );
}

type MenuSectionProps = {
  /** Heading of the group. Omit for a group with no heading, and name it with `label`. */
  title?: ReactNode;
  label?: string;
  /** One choice (radio items), or independent options (checkbox items). */
  selection?: 'single' | 'multiple';
  selected?: readonly string[];
  onSelectionChange?: (selected: string[]) => void;
  children: ReactNode;
};

export function MenuSection({ title, label, selection, selected, onSelectionChange, children }: MenuSectionProps) {
  const change = (keys: Selection) => {
    if (keys !== 'all') onSelectionChange?.([...keys].map(String));
  };
  return (
    <AriaMenuSection className="datum-menu-section" aria-label={label} selectionMode={selection}
      selectedKeys={selected as Iterable<Key> | undefined} onSelectionChange={selection ? change : undefined}>
      {title ? <Header className="datum-menu-heading">{title}</Header> : null}
      {children}
    </AriaMenuSection>
  );
}

export function MenuSeparator() {
  return <Separator className="datum-menu-separator" />;
}

/* --- Tooltip ---------------------------------------------------------------- */

const TOOLTIP_DELAY = 600;
/** Long enough to move the pointer onto the tooltip, which keeps it open (WCAG 1.4.13). */
export const TOOLTIP_CLOSE_DELAY = 200;
const TOOLTIP_OFFSET = 4;
const OVERLAY_OFFSET = 4;

type TooltipProps = {
  /** Plain text only. Anything interactive belongs in a Popover. */
  text: string;
  /** One focusable element, usually a DATUM Button. */
  children: FocusableElement;
  placement?: Placement;
};

/**
 * Names or explains a control, on hover and on keyboard focus; Escape dismisses it.
 * It is never the only route to essential information.
 */
export function Tooltip({ text, children, placement = 'bottom' }: TooltipProps) {
  const root = useOverlayRoot();
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY}>
      <Focusable>{children}</Focusable>
      <AriaTooltip {...root} className="datum-tooltip" placement={placement} offset={TOOLTIP_OFFSET}>{text}</AriaTooltip>
    </TooltipTrigger>
  );
}

/* --- Popover ---------------------------------------------------------------- */

type PopoverProps = {
  /** Accessible name of the content. */
  label: string;
  /** The button that opens it. */
  trigger: PressableElement;
  placement?: Placement;
  /** The content, or a function that receives `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
};

/**
 * Anchored, non-modal content that can hold controls. Focus moves in and returns
 * to the trigger; Escape or a click outside closes it.
 */
export function Popover({ label, trigger, placement = 'bottom start', children }: PopoverProps) {
  const root = useOverlayRoot();
  useInputTracking();
  return (
    <DialogTrigger onOpenChange={quietFocusReturn}>
      <Pressable>{trigger}</Pressable>
      <AriaPopover {...root} className="datum-popover" placement={placement} offset={OVERLAY_OFFSET}>
        <AriaDialog aria-label={label} className="datum-popover-content">
          {({ close }) => (typeof children === 'function' ? children(close) : children)}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}

/* --- Dialog ----------------------------------------------------------------- */

type DialogProps = {
  title: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Buttons, in reading order, with the main action last. Receives `close`. */
  actions: (close: () => void) => ReactNode;
  /** `alertdialog` for a consequence that needs a decision: it cannot be dismissed by clicking away. */
  role?: 'dialog' | 'alertdialog';
  children: ReactNode;
  className?: string;
};

/**
 * Modal: focus is held inside, Escape closes it, and focus returns to what opened
 * it. Use it when work must stop for a decision; otherwise prefer a Popover.
 */
export function Dialog({ title, open, onOpenChange, actions, role = 'dialog', children, className }: DialogProps) {
  const root = useOverlayRoot();
  const bodyId = useId();
  useInputTracking();
  const change = (next: boolean) => {
    quietFocusReturn(next);
    onOpenChange(next);
  };
  return (
    <ModalOverlay {...root} className="datum-dialog-scrim" isOpen={open} onOpenChange={change} isDismissable={role === 'dialog'}>
      <Modal className={cx('datum-dialog', className)}>
        <AriaDialog role={role} aria-describedby={bodyId} className="datum-dialog-content">
          {({ close }) => (
            <>
              <Heading slot="title" className="datum-dialog-title">{title}</Heading>
              <div id={bodyId} className="datum-dialog-body">{children}</div>
              <div className="datum-dialog-actions">{actions(close)}</div>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
