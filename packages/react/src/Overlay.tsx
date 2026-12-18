import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { mergeProps } from 'react-aria/mergeProps';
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
  SubmenuTrigger,
  Text,
  Tooltip as AriaTooltip,
  TooltipTrigger,
  useLocale,
  type Key,
  type Selection,
} from 'react-aria-components';
import { leadSeparator } from './HelpLead';
import { ariaKeyShortcuts } from './keyshortcuts';
import { AnchoredTooltip, type AnchorRect } from './components/anchored-tooltip/AnchoredTooltip';
import { useOverlayRoot } from './DatumRoot';
import { focusableIn, useNextInteraction, useOneOpenTip } from './interaction';
import { assignRef, cx, ids, isRtl, nextIndex, textOf } from './internal';
import { Said, useSaid } from './components/unavailable-with-a-reason/Reason';
import { nextTabStop } from './tabStops';

/** One element that accepts a ref and its press or focus props, usually a DATUM Button. */
type PressableElement = ComponentProps<typeof Pressable>['children'];
type FocusableElement = ComponentProps<typeof Focusable>['children'];

/* Focus returns to the trigger when an overlay closes, and a browser may show that
 * return as keyboard focus even after a mouse click. The ring is for keyboard users,
 * so after pointer input the trigger keeps focus without it, until a key is pressed. */
let lastInput: 'pointer' | 'keyboard' = 'keyboard';

export function useInputTracking() {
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

/** `closed` is the overlay that closed, when it may turn out to be still there. */
export function quietFocusReturn(open: boolean, closed?: Element | null) {
  if (open || lastInput !== 'pointer') return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (closed?.isConnected) return;
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || !element.matches('.datum-button, .datum-statusbar-button, .datum-menubar-item, .datum-select, .datum-toggletip, .datum-field-label-action, .datum-list-row-action')) return;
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

/**
 * An unavailable control that says why shows its reason where its name tooltip would be, on the same
 * surface in the same place: the two never show together, and the name stays in `aria-label`.
 */
const saysWhy = (child: unknown) => {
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
function Opener({ trigger, tip, ref, ...given }: { trigger: PressableElement; tip?: string; ref?: Ref<HTMLElement> }) {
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
function repeatsName(trigger: unknown, tip: string | undefined) {
  if (!tip || !isValidElement(trigger)) return false;
  const props = trigger.props as { 'aria-label'?: string; 'aria-labelledby'?: string; children?: ReactNode };
  if (props['aria-labelledby']) return false;
  const name = props['aria-label'] ?? textOf(props.children);
  return !!name && spoken(name) === spoken(tip);
}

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

type Placement = 'top' | 'bottom' | 'start' | 'end' | 'top start' | 'top end' | 'bottom start' | 'bottom end';

/* --- Menu ------------------------------------------------------------------- */

/**
 * Where a menu's command came from, once the menu has closed and its item has gone: the menu's trigger,
 * a menu bar's title, or the point a context menu opened at. A consequence of the command is anchored
 * there, where focus also returns (decisions/0036, D7).
 */
export type MenuAnchor = Element | AnchorRect;

export type MenuAction = (id: string, anchor: MenuAnchor | null) => void;

type MenuProps = {
  /** Accessible name of the menu. */
  label: string;
  /** The button that opens it, usually a DATUM Button. */
  trigger: PressableElement;
  /** Shown on hover and focus: use with an icon-only trigger. */
  tooltip?: string;
  placement?: Placement;
  /** Every item's id, and the trigger, to anchor a consequence of the command. */
  onAction?: MenuAction;
  /** Called as it opens and closes, such as to mark what it is open for. */
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

/** The menu's `onAction`, for every item in it and in its submenus, and where the menu came from. */
const MenuActionContext = createContext<{ onAction?: MenuAction; anchor: () => MenuAnchor | null }>({ anchor: () => null });

/**
 * Commands and options in a popup (WAI-ARIA menu button): arrow keys, typeahead,
 * Escape closes and returns focus to the trigger. Not for navigation or for
 * choosing a form value; use links or a select for those.
 */
export function Menu({ label, trigger, tooltip, placement = 'bottom start', onAction, onOpenChange, children }: MenuProps) {
  const root = useOverlayRoot();
  const triggerRef = useRef<HTMLElement>(null);
  useInputTracking();
  const action = useMemo(() => ({ onAction, anchor: () => triggerRef.current }), [onAction]);
  const [open, setOpen] = useState(false);
  const told = useRef(onOpenChange);
  told.current = onOpenChange;
  const change = (next: boolean) => {
    setOpen(next);
    quietFocusReturn(next);
    told.current?.(next);
  };
  // A trigger that becomes unavailable or loading while its menu is open closes it, and the focus goes back to
  // it, where its reason is read: its commands were offered for a state that has gone (#245). Read from the
  // element, as `Opener` reads it, so a product's own trigger counts too. Only a change after the menu opened
  // counts. A trigger does not start loading because its menu opened: items that wait for an answer are
  // unavailable, with their reason, until it is in. Not native `disabled`, which cannot take the focus back: a
  // trigger that can change is unavailable, not disabled.
  useEffect(() => {
    const trigger = triggerRef.current;
    if (!open || !trigger) return undefined;
    const blocked = () => trigger.matches('[aria-disabled="true"], [aria-busy="true"]');
    let was = blocked();
    const watch = new MutationObserver(() => {
      const now = blocked();
      if (now && !was) {
        setOpen(false);
        quietFocusReturn(false);
        told.current?.(false);
      }
      was = now;
    });
    watch.observe(trigger, { attributes: true, attributeFilter: ['aria-disabled', 'aria-busy'] });
    return () => watch.disconnect();
  }, [open]);
  const leave = useMemo(() => ({ close: () => change(false), from: () => triggerRef.current }), []);
  return (
    <MenuActionContext.Provider value={action}>
      <MenuLeaveContext.Provider value={leave}>
      <MenuTrigger isOpen={open} onOpenChange={change}>
        {tooltip ? (
          <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY} isDisabled={saysWhy(trigger)}>
            <Pressable ref={triggerRef}><Opener trigger={trigger} tip={tooltip} /></Pressable>
            <AriaTooltip {...root} className="datum-tooltip" data-react-aria-top-layer="" offset={TOOLTIP_OFFSET}>{tooltip}</AriaTooltip>
          </TooltipTrigger>
        ) : <Pressable ref={triggerRef}><Opener trigger={trigger} /></Pressable>}
        <AriaPopover {...root} className="datum-popover" data-kind="menu" placement={placement} offset={OVERLAY_OFFSET}>
          <MenuList label={label}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
  );
}

/**
 * How Tab leaves an open menu (#273): `close` shuts the menu and every submenu of it, and `from` is where Tab
 * is counted from if the focus has gone nowhere once it closed, the trigger. With `fromFirst`, `from` counts
 * whenever it is there: a context menu is about what it was opened on, not about what had the focus before.
 */
type MenuLeave = { close: () => void; from: () => Element | null; fromFirst?: boolean };
const MenuLeaveContext = createContext<MenuLeave | null>(null);

/**
 * Tab and Shift+Tab in an open menu run no item: they close it and its submenus, and move the focus on from the
 * element it went back to, as the WAI-ARIA menu button does. Escape is the key that stays. Past the page's last
 * stop the focus stays on the trigger: React Aria gives the focus back after the key, so the browser's own Tab
 * cannot be let through to leave the page.
 */
function useTabLeaves(menu: RefObject<HTMLDivElement | null>) {
  const leave = useContext(MenuLeaveContext);
  useEffect(() => {
    const element = menu.current;
    if (!element || !leave) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      const backward = event.shiftKey;
      const fallback = leave.from();
      leave.close();
      // React Aria gives the focus back once the popover has gone, a frame or two later.
      let frames = 0;
      const step = () => {
        const active = document.activeElement;
        const back = !!active && active !== document.body && !active.closest('.datum-popover[data-kind="menu"]');
        if (!back && frames++ < 6) {
          requestAnimationFrame(step);
          return;
        }
        const anchor = fallback?.isConnected ? fallback : null;
        const at = leave.fromFirst && anchor ? anchor : back ? active : anchor;
        if (at) nextTabStop(at, backward)?.focus();
      };
      requestAnimationFrame(step);
    };
    element.addEventListener('keydown', onKey, true);
    return () => element.removeEventListener('keydown', onKey, true);
  }, [menu, leave]);
}

/** Says an unavailable item's reason when it is chosen, in the menu's own polite region. */
const MenuSayContext = createContext<(text: string | null) => void>(() => {});

/**
 * A menu's items, and beside them a polite region that is in the popover, empty, from the moment it
 * opens. React Aria hides what is outside an open menu's popover from assistive technology, the reason's
 * tooltip included, so a chosen unavailable item says why here (decisions/0038).
 */
function MenuList({ label, autoFocus, children }: { label?: string; autoFocus?: boolean | 'first' | 'last'; children: ReactNode }) {
  const [said, say] = useSaid();
  const menu = useRef<HTMLDivElement>(null);
  useTabLeaves(menu);
  return (
    <MenuSayContext.Provider value={say}>
      <AriaMenu ref={menu} aria-label={label} className="datum-menu" autoFocus={autoFocus}>
        {children}
      </AriaMenu>
      <Said said={said} />
    </MenuSayContext.Provider>
  );
}

type MenuItemProps = {
  id: string;
  children: ReactNode;
  /**
   * An `<svg>` before the label, decorative. Once any item in the menu has one, every label leaves its room, so
   * labels share one start (decisions/0064).
   */
  icon?: ReactNode;
  /**
   * The keyboard shortcut, shown as text. It does not bind the key. It describes the item, and its ARIA form
   * ("Ctrl+Z" is "Control+Z") is the item's `aria-keyshortcuts`. It is drawn, not text in the item, so a
   * checker does not count it in the item's visible name: the name is the label alone (#241).
   */
  shortcut?: string;
  /**
   * The shortcut's `aria-keyshortcuts`, where it is not read from `shortcut`: a localised one ("Strg+Z" is
   * "Control+Z"), or one with keys of its own. Key values joined by "+", several separated by a space.
   */
  keyshortcuts?: string;
  /** Destructive: says so in colour as well as in its wording. */
  danger?: boolean;
  /** Skipped by the arrow keys. Use it for an item that cannot become available here. */
  disabled?: boolean;
  /**
   * There, but not available now (aria-disabled): it keeps its place in the arrow-key order, so
   * its `reason` is read, and choosing it only says why. Like `Button`'s `unavailable`. Not for
   * an option in a `MenuSection` with `selection`: leave those out of reach with `disabled`.
   */
  unavailable?: boolean;
  /**
   * Why an `unavailable` item cannot be chosen now, in a few plain words. It is the item's description,
   * read when focus arrives, and shows beside the menu, level with the item, on the tooltip surface:
   * at once when the item is chosen (a click, Enter or Space), with the menu kept open, and after the
   * rest `help` waits. No line on the item and no mark, so the menu keeps its size. On an unavailable
   * item it takes `help`'s place (decisions/0038).
   */
  reason?: string;
  /** Reads the plain text of the item, for items with icons or a shortcut. */
  textValue?: string;
  /**
   * Standing text on the item, a line under its name, and its accessible description, read after the
   * name and not as part of it. For a `disabled` item, which takes no focus and so has no other way
   * to say why, or where a product wants the text to stand. An `unavailable` item says why with `reason`.
   */
  note?: string;
  /**
   * The note is an address or a path, such as the web address an "Open evidence" item opens: in mono, and
   * breaking between any two characters, so a long one wraps at the menu's widest (24rem, or the window less
   * 8px each side) rather than widening it (#123).
   */
  noteMono?: boolean;
  /**
   * What the command does that its name does not say, or a condition worth knowing before choosing it: a
   * toggletip's text, for an item (decisions/0036, D8). A mark at the item's end, not focusable; the text
   * is the item's description, and shows in a tooltip beside the menu while the item has focus or the
   * pointer. Plain text, no link: a route to a guideline is an item of its own.
   */
  help?: string;
  /** `warning` marks a condition with the warning glyph, and starts the text with `warningLead`. */
  helpVariant?: 'info' | 'warning';
  /**
   * The whole lead a warning's text starts with, punctuation and all: "Warning:", "注意：". It stays on
   * one line with the first word. Localise it.
   */
  warningLead?: string;
  /** Receives where the menu came from, to anchor a consequence of the command. */
  onAction?: (anchor: MenuAnchor | null) => void;
};

export function MenuItem({ id, children, icon, shortcut, keyshortcuts, danger, disabled, unavailable, textValue, note, noteMono, reason, help, helpVariant = 'info', warningLead = 'Warning:', onAction }: MenuItemProps) {
  const menu = useContext(MenuActionContext);
  const say = useContext(MenuSayContext);
  const item = useRef<HTMLDivElement>(null);
  // Which choice pinned the reason, counted so that choosing again says it again; 0 when none has.
  const [chosen, setChosen] = useState(0);
  const unpin = useCallback(() => {
    setChosen(0);
    say(null);
  }, [say]);
  const why = unavailable && reason ? reason : undefined;
  // On an unavailable item the reason is what there is to say: the help is about a command that cannot run.
  const about = why ? undefined : help;
  const lead = about && helpVariant === 'warning' ? warningLead : undefined;
  // The description is read, not laid out: a plain space after a Latin lead, none after full-width punctuation.
  const helpText = about ? (lead ? `${lead}${leadSeparator(lead) === '\u00a0' ? ' ' : ''}${about}` : about) : undefined;
  const hidden = why ?? helpText;
  // Not React Aria's description slot: it looks for that once, as the item is drawn, and an item can become
  // unavailable while its menu is open (#215).
  const textId = useId();
  const keyId = useId();
  const describedBy = ids(note || hidden ? textId : null, shortcut ? keyId : null);
  const keys = keyshortcuts ?? ariaKeyShortcuts(shortcut);
  const run = () => {
    const anchor = menu.anchor();
    onAction?.(anchor);
    menu.onAction?.(id, anchor);
  };
  // Choosing an unavailable item runs nothing and keeps the menu: it shows and says why.
  const explain = why ? () => {
    setChosen((n) => n + 1);
    say(why);
  } : undefined;
  return (
    <AriaMenuItem ref={item} id={id} className="datum-menu-item" data-tone={danger ? 'error' : undefined} isDisabled={disabled}
      aria-describedby={describedBy}
      shouldCloseOnSelect={unavailable ? false : undefined}
      // React Aria passes neither attribute on, so the item's element takes them here.
      render={unavailable || keys ? (props) => <div {...(props as ComponentProps<'div'>)} aria-disabled={unavailable ? 'true' : (props as ComponentProps<'div'>)['aria-disabled']} aria-keyshortcuts={keys} /> : undefined}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      onAction={unavailable ? explain : run}>
      {({ isFocused }) => (
        <>
          {icon}
          {/* The name is the label alone; the note, the reason or the help, and the shortcut describe it. */}
          <span className="datum-menu-item-label">
            <Text slot="label">{children}</Text>
            {note || hidden ? (
              <span id={textId} className={note ? cx('datum-menu-item-note', noteMono && 'datum-mono') : 'datum-visually-hidden'}
                data-break={note && noteMono ? 'anywhere' : undefined}>
                {note}{note && hidden ? <span className="datum-visually-hidden"> {hidden}</span> : null}{note ? null : hidden}
              </span>
            ) : null}
          </span>
          {/* The shortcut is drawn, from data-keys, and said in the item's description and aria-keyshortcuts. Its
              characters are not text in the item, so they are not counted in its visible name, which is the label
              alone: a shortcut is a hint, not part of the label (#241, WCAG 2.5.3). */}
          {shortcut ? <kbd className="datum-menu-shortcut" data-keys={shortcut} aria-hidden="true" /> : null}
          {shortcut ? <span id={keyId} className="datum-visually-hidden">{shortcut}</span> : null}
          {helpText ? <span className="datum-menu-item-help" data-variant={helpVariant === 'warning' ? 'warning' : undefined} aria-hidden="true" /> : null}
          {(why ?? about) && isFocused ? <MenuItemTip text={(why ?? about)!} lead={lead} item={item} chosen={why ? chosen : 0} onUnpin={unpin} /> : null}
        </>
      )}
    </AriaMenuItem>
  );
}

/** Room the tip needs beside the menu: below this, it goes under the menu (or over it), never across it. */
const MENU_HELP_SIDE = 192 + 12;
/** One line of a tooltip: the metadata line, its padding and its boundary. */
const MENU_TIP_LINE = 26;

/**
 * A menu item's help, or an unavailable item's reason, beside the menu on the side a submenu opens,
 * level with the item. It shows once the item has had focus or the pointer for the toggletip's delay,
 * and a reason also at once when its item is chosen. Where neither side has room for it, as on a narrow
 * screen, it is below the menu, or above where that does not fit: it never covers the menu, and so never
 * the item it explains.
 *
 * The first Escape is the tip's, however it opened, and goes no further: the tip lies over the page, so
 * it must go without focus moving (WCAG 1.4.13, decisions/0030). The next Escape is the menu's. Moving to
 * another item closes it: this is rendered only while its item has focus.
 *
 * Its side comes from the menu's own direction, not from the locale React Aria reads, so that a page
 * with `dir="rtl"` and no locale still gets it clear of the menu.
 */
function MenuItemTip({ text, lead, item, chosen, onUnpin }: { text: string; lead?: string; item: RefObject<HTMLDivElement | null>; chosen: number; onUnpin: () => void }) {
  const [placement, setPlacement] = useState<'right top' | 'left top' | 'bottom start'>('right top');
  const [rect, setRect] = useState<AnchorRect | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const place = useCallback(() => {
    const element = item.current;
    const menu = element?.closest('.datum-popover') ?? element;
    if (!element || !menu) return;
    const row = element.getBoundingClientRect();
    const edge = menu.getBoundingClientRect();
    const room = Math.max(edge.left, document.documentElement.clientWidth - edge.right);
    if (room < MENU_HELP_SIDE) {
      setPlacement('bottom start');
      setRect({ x: edge.left, y: edge.top, width: edge.width, height: edge.height });
      return;
    }
    const rtl = isRtl(element);
    setPlacement(rtl ? 'left top' : 'right top');
    // Level with the row's top; on a row taller than one line of the tip, as at touch density, the
    // tip's first line is centred on the row.
    const inset = Math.max(0, (row.height - MENU_TIP_LINE) / 2);
    // The whole menu's width: where the preferred side has no room, the flip is to the menu's other
    // side, never onto it.
    setRect({ x: edge.left, y: row.top + inset, width: edge.width, height: row.height - 2 * inset });
  }, [item]);
  useEffect(() => {
    const timer = setTimeout(place, MENU_HELP_DELAY);
    return () => clearTimeout(timer);
  }, [place]);
  // Chosen: at once, and again after an Escape closed it.
  useEffect(() => {
    if (chosen === 0) return;
    setDismissed(false);
    place();
  }, [chosen, place]);
  // Leaving the item unpins it: the next time focus comes, it waits as any other.
  const unpin = useRef(onUnpin);
  unpin.current = onUnpin;
  useEffect(() => () => unpin.current(), []);
  const open = !dismissed && rect !== null;
  const close = useCallback(() => {
    setDismissed(true);
    unpin.current();
  }, []);
  // One tip open at a time, with every other kind (decisions/0038).
  useOneOpenTip(open, close);
  return <AnchoredTooltip text={text} lead={lead} open={open} anchorRect={rect} placement={placement}
    onOpenChange={(next) => { if (!next) close(); }} />;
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

type SubmenuProps = {
  id: string;
  /** The item that opens it. It also names the submenu. */
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** The plain text of the label, when it is not a string. */
  textValue?: string;
  /** The submenu's items, sections and further submenus. */
  children: ReactNode;
};

/**
 * An item that opens a further menu beside it: → or Enter opens it and moves in, ← or Escape
 * returns to the item, and the pointer may cross to it diagonally. Its items report to the
 * same `onAction` as the menu's own. Keep to two levels where you can: each is a step further
 * from the command.
 */
export function Submenu({ id, label, icon, disabled, textValue, children }: SubmenuProps) {
  const root = useOverlayRoot();
  return (
    <SubmenuTrigger>
      <AriaMenuItem id={id} className="datum-menu-item" isDisabled={disabled} textValue={textValue ?? (typeof label === 'string' ? label : undefined)}>
        {icon}
        <span className="datum-menu-item-label">{label}</span>
      </AriaMenuItem>
      <AriaPopover {...root} className="datum-popover" data-kind="menu" offset={SUBMENU_OFFSET} crossOffset={SUBMENU_CROSS_OFFSET}>
        <MenuList>{children}</MenuList>
      </AriaPopover>
    </SubmenuTrigger>
  );
}

/* --- Menu bar ---------------------------------------------------------------- */

type MenuBarState = {
  /**
   * The id of the open menu. `focus` is set when the bar opened it for a neighbour's arrow key,
   * so it starts on its first item; a menu opened from its own title decides for itself.
   */
  open: { id: string; focus?: 'first' } | null;
  setOpen: (next: MenuBarState['open'] | ((current: MenuBarState['open']) => MenuBarState['open'])) => void;
};

const MenuBarContext = createContext<MenuBarState | null>(null);
const BAR_ITEMS = ':scope > .datum-menubar-item';

type MenuBarProps = {
  /** Accessible name, e.g. "Application". */
  label: string;
  /** `MenuBarMenu`s, in order. */
  children: ReactNode;
  className?: string;
};

/**
 * WAI-ARIA menu bar: the application's commands, grouped under titles that are always in
 * view. One Tab stop; ← and → move between titles, Home and End jump, and a letter moves to
 * the next title that starts with it. Enter, Space or ↓ opens a menu on its first item, ↑ on
 * its last. Inside an open menu, ← and → open the neighbouring menu, and Escape returns to
 * the title. With one menu open, pointing at another title opens that one instead.
 *
 * It is drawn in the page, not by the platform, so it is the same in a browser and in a
 * desktop shell. A shortcut on an item is text: binding the key is the application's.
 */
export function MenuBar({ label, children, className }: MenuBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<MenuBarState['open']>(null);
  useInputTracking();
  const items = () => [...(ref.current?.querySelectorAll<HTMLElement>(BAR_ITEMS) ?? [])];

  // One title is tabbable: the one last focused, else the first.
  useEffect(() => {
    const all = items();
    const stop = all.find((item) => item === lastFocused.current) ?? all[0];
    all.forEach((item) => (item.tabIndex = item === stop ? 0 : -1));
  });

  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.matches?.('.datum-menubar-item') || !ref.current?.contains(target)) return;
    lastFocused.current = target;
    items().forEach((item) => (item.tabIndex = item === target ? 0 : -1));
  };

  // Escape returns to the title of the menu that was open, which after ← or → is not the
  // title that focus left.
  const openId = open?.id;
  const previous = useRef<string | undefined>(undefined);
  // Only when focus has nowhere else to be: a command that opened a dialog or moved focus
  // into a panel keeps it.
  useEffect(() => {
    const active = document.activeElement;
    // Adrift: on nothing, on a title, or still in the menu that is closing.
    const adrift = !active || active === document.body || !!ref.current?.contains(active) || !!active.closest('.datum-popover[data-kind="menu"]');
    if (openId === undefined && previous.current !== undefined && adrift) items().find((item) => item.dataset.menu === previous.current)?.focus();
    previous.current = openId;
  }, [openId]);

  // With a menu open, the pointer over another title opens that one. The open menu's
  // surface covers the page, so the titles are found by where they are, not by an event on them.
  useEffect(() => {
    if (openId === undefined) return;
    // A title under an open menu is not under the pointer: titles wrap, and a menu may cover a row of them.
    const under = (event: PointerEvent) => ((event.target as Element | null)?.closest?.('.datum-popover') ? undefined : items().find((item) => {
      const box = item.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
    }));
    const onMove = (event: PointerEvent) => {
      const id = event.pointerType === 'touch' ? undefined : under(event)?.dataset.menu;
      if (id !== undefined && id !== openId) setOpen({ id });
    };
    // A touch has no hover: a tap on another title opens it in one step.
    const onDown = (event: PointerEvent) => {
      const id = under(event)?.dataset.menu;
      if (id !== undefined && id !== openId) setOpen({ id });
    };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerdown', onDown, true);
    };
  }, [openId]);

  // Keys reach here from the titles, and from an open menu, which is this bar's child in
  // React although it is drawn elsewhere. A key a title or a menu used itself never arrives:
  // Enter, Space, ↓ and ↑ on a title open its menu, and ← in a submenu closes it.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const bar = ref.current;
    if (!bar || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = items();
    const inBar = bar.contains(event.target as Node);
    if (!inBar) {
      // In a menu: ← and → open the neighbouring menu, on its first item.
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const current = all.findIndex((item) => item.dataset.menu === open?.id);
      const index = current < 0 ? null : nextIndex(event.key, current, all.length, 'horizontal', () => true, isRtl(bar));
      const id = index === null ? undefined : all[index]?.dataset.menu;
      if (id === undefined) return;
      event.preventDefault();
      setOpen({ id, focus: 'first' });
      return;
    }
    const current = all.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    let index = nextIndex(event.key, current, all.length, 'horizontal', () => true, isRtl(bar));
    if (index === null && event.key.length === 1 && event.key !== ' ') {
      // A letter: the next title that starts with it, after this one.
      const letter = event.key.toLocaleLowerCase();
      const order = all.map((_, i) => (current + 1 + i) % all.length);
      index = order.find((i) => all[i]!.textContent?.trim().toLocaleLowerCase().startsWith(letter)) ?? null;
    }
    if (index === null) return;
    event.preventDefault();
    all[index]?.focus();
  };

  return (
    <MenuBarContext.Provider value={{ open, setOpen }}>
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- a composite: its one Tab stop is a title */}
      <div ref={ref} role="menubar" aria-label={label} className={cx('datum-menubar', className)} onKeyDown={onKeyDown} onFocus={onFocus}>
        {children}
      </div>
    </MenuBarContext.Provider>
  );
}

type MenuBarMenuProps = {
  id: string;
  /** The title in the bar. It also names the menu. */
  label: string;
  /** Every item's id, and the title, to anchor a consequence of the command. */
  onAction?: MenuAction;
  /**
   * The menu has opened or closed, however that came about. Use it to ask what an item's availability needs
   * only when someone opens the menu: the item is `unavailable` with its reason until the answer is in. From
   * one menu to another, the one that closes says so first.
   */
  onOpenChange?: (open: boolean) => void;
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: ReactNode;
};

/** One title in a `MenuBar`, and the menu it opens. */
export function MenuBarMenu({ id, label, onAction, onOpenChange, children }: MenuBarMenuProps) {
  const bar = useContext(MenuBarContext);
  if (!bar) throw new Error('MenuBarMenu must be inside a MenuBar.');
  const root = useOverlayRoot();
  const title = useRef<HTMLButtonElement>(null);
  const action = useMemo(() => ({ onAction, anchor: () => title.current }), [onAction]);
  const isOpen = bar.open?.id === id;
  const { setOpen } = bar;
  // Closing clears only this menu: another may have opened in the same moment.
  const closed = (current: MenuBarState['open']) => (current?.id === id ? null : current);
  const change = (next: boolean) => {
    setOpen(next ? { id } : closed);
    quietFocusReturn(next);
  };
  // From the state, not from the events, as the bar opens menus too. React runs every cleanup before the new
  // effects, so the menu that closes says so before the next one opens, whichever is first in the bar.
  const tell = useRef(onOpenChange);
  tell.current = onOpenChange;
  useEffect(() => {
    if (!isOpen) return undefined;
    tell.current?.(true);
    return () => tell.current?.(false);
  }, [isOpen]);
  // A menu that leaves the bar while open does not leave the bar thinking one is open.
  useEffect(() => () => setOpen((current) => (current?.id === id ? null : current)), [id, setOpen]);
  const leave = useMemo(() => ({ close: () => change(false), from: () => title.current }), [id, setOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MenuActionContext.Provider value={action}>
      <MenuLeaveContext.Provider value={leave}>
      <MenuTrigger isOpen={isOpen} onOpenChange={change}>
        <Pressable>
          <button ref={title} type="button" role="menuitem" className="datum-menubar-item" data-menu={id} tabIndex={-1}>{label}</button>
        </Pressable>
        <AriaPopover {...root} className="datum-popover" data-kind="menu" placement="bottom start" offset={OVERLAY_OFFSET}>
          <MenuList label={label} autoFocus={isOpen ? bar.open?.focus : undefined}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
  );
}

/* --- Context menu ------------------------------------------------------------ */

/** A point in client pixels, as `clientX` and `clientY` give it: the viewport's, not a canvas's. */
export type ContextMenuPosition = { x: number; y: number };

/** What opened a context menu. One opened from the keyboard starts on its first item. */
export type ContextMenuSource = 'pointer' | 'keyboard';

export type ContextMenuProps = {
  /** Accessible name of the menu: what it is about, such as "Goal G3" or "Diagram". */
  label: string;
  open: boolean;
  /** Where it opens: the pointer, or a point the product chose, such as the selected node's. */
  position: ContextMenuPosition | null;
  /**
   * Called with `false` when it closes: Escape, a choice, a click outside, a wheel, a scroll of what
   * holds `anchor`, a window blur.
   */
  onOpenChange: (open: boolean) => void;
  /**
   * The element it was opened on: the row under the pointer, the canvas. Only a scroll that moves it
   * closes the menu, its own or an ancestor's, the page's included; another container's does not.
   * Without one, or once it has left the page, any scroll outside the menu closes it.
   */
  anchor?: Element | null;
  /** `keyboard` starts on the first item; `pointer` (the default) on the menu, as a click opens one. */
  openedBy?: ContextMenuSource;
  /**
   * Every item's id, as `Menu`'s, its submenus' included and never an unavailable one, and the point it
   * opened at as a rectangle, to anchor a consequence of the command.
   */
  onAction?: MenuAction;
  /** `MenuItem`, `MenuSection`, `MenuSeparator` and `Submenu`. */
  children: ReactNode;
};

/** The distance React Aria keeps an overlay from the viewport's edges. */
const VIEWPORT_EDGE = 12;
const within = (n: number, max: number) => Math.min(Math.max(n, 0), Math.max(max, 0));

/**
 * A menu opened at a point rather than from a button: the commands for what is under the pointer,
 * or for what has focus. Its items, keys and look are `Menu`'s: arrow keys, typeahead, Enter or
 * Space chooses, Escape closes and returns focus to where it was. It opens below and after the
 * point, and back from it near the end edge, and stays inside the viewport. A click outside it, a
 * wheel, a scroll of what holds the element it was opened on, and a window blur close it. A scroll of
 * another container does not, nor one the opening input caused (`useNextInteraction`).
 *
 * It is controlled: `useContextMenu` gives the props, and the handlers for the element it belongs
 * to. Render it beside that element, not inside it, so keys in the menu do not reach the element.
 */
export function ContextMenu({ label, open, position, onOpenChange, anchor = null, openedBy = 'pointer', onAction, children }: ContextMenuProps) {
  const root = useOverlayRoot();
  const { direction } = useLocale();
  const popover = useRef<HTMLElement>(null);
  const isOpen = open && position !== null;
  const x = position?.x ?? 0;
  const y = position?.y ?? 0;
  const change = useRef(onOpenChange);
  change.current = onOpenChange;
  const opened = useRef(anchor);
  opened.current = anchor;

  // What the menu was opened on has moved: a scroll of something that holds it. One of another
  // container moves nothing under the menu, and one in the two frames after it opened is the page's
  // answer to the opening, as when selecting a node scrolls its row into view.
  useNextInteraction(isOpen, () => change.current(false), {
    inside: (target) => !!target.closest('.datum-popover'),
    press: false,
    keys: false,
    wheel: false,
    blur: false,
    scroll: () => (opened.current?.isConnected ? opened.current : null),
  });

  // The point, kept inside the viewport. Where the menu would cross the end edge it opens back
  // from the point, as a platform's context menu does, rather than sliding under the pointer.
  const getTargetRect = useCallback(() => {
    const width = document.documentElement.clientWidth;
    const px = within(x, width);
    const py = within(y, document.documentElement.clientHeight);
    const size = popover.current?.offsetWidth ?? 0;
    const rtl = direction === 'rtl';
    const fits = rtl ? px - size >= VIEWPORT_EDGE : px + size <= width - VIEWPORT_EDGE;
    const fitsBack = rtl ? px + size <= width - VIEWPORT_EDGE : px - size >= VIEWPORT_EDGE;
    const back = !fits && fitsBack ? (rtl ? size : -size) : 0;
    return new DOMRect(px + back, py, 0, 0);
  }, [x, y, direction]);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => change.current(false);
    const inMenu = (target: EventTarget | null) => target instanceof Element && !!target.closest('.datum-popover');
    // A wheel may pan a canvas without scrolling anything.
    const onWheel = (event: Event) => { if (!inMenu(event.target)) close(); };
    // React Aria closes on a primary press outside. A secondary press closes it too, so a right
    // click elsewhere opens a menu there, this one or the browser's.
    const onDown = (event: MouseEvent) => { if ((event.button !== 0 || event.ctrlKey) && !inMenu(event.target)) close(); };
    // The browser's own menu never opens over this one, from the pointer or the key.
    const onContext = (event: MouseEvent) => { if (inMenu(event.target)) event.preventDefault(); };
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('contextmenu', onContext, true);
    window.addEventListener('blur', close);
    return () => {
      document.removeEventListener('wheel', onWheel, { capture: true });
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('contextmenu', onContext, true);
      window.removeEventListener('blur', close);
    };
  }, [isOpen]);

  const action = useMemo(() => ({ onAction, anchor: () => ({ x, y, width: 0, height: 0 }) }), [onAction, x, y]);
  const leave = useMemo(() => ({ close: () => change.current(false), from: () => opened.current, fromFirst: true }), []);
  return (
    <MenuActionContext.Provider value={action}>
      <MenuLeaveContext.Provider value={leave}>
      {/* A new point is a new menu: React Aria places a menu once, when it opens. */}
      <MenuTrigger key={`${x} ${y}`} isOpen={isOpen} onOpenChange={onOpenChange}>
        {/* React Aria places a menu from its trigger, and a context menu has none in the page. This
            stands in for one, never shown, and names the menu; the place comes from the point. */}
        <Pressable isDisabled>
          <button type="button" hidden tabIndex={-1} aria-hidden="true">{label}</button>
        </Pressable>
        <AriaPopover {...root} ref={popover} className="datum-popover" data-kind="menu" placement="bottom start" offset={0} getTargetRect={getTargetRect}>
          <MenuList label={label} autoFocus={openedBy === 'keyboard' ? 'first' : undefined}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
  );
}

/** What a product learns when a context menu is asked for, before it opens. */
export type ContextMenuRequest = ContextMenuPosition & {
  source: ContextMenuSource;
  /** The element that has the trigger props: a canvas's host, a tree. */
  element: HTMLElement;
  /** What the event came to inside it: the row under the pointer, or the element with focus. */
  target: Element;
};

export type UseContextMenuOptions = {
  /**
   * Where the menu opens from the keyboard, in client pixels: on a canvas, the selected node. Return
   * `null` to leave it closed. By default, below the start of the element's active descendant or
   * focused child, else of the element, kept within the element's box.
   */
  keyboardPosition?: (element: HTMLElement) => ContextMenuPosition | null;
  /**
   * Called before it opens, to learn what it is about: hit-test a canvas at the point, select what is
   * there. Return `false` to leave it closed; a pointer then gets the browser's own menu.
   */
  onOpen?: (request: ContextMenuRequest) => boolean | void;
};

export type ContextMenuTrigger = {
  /** Spread onto the element the menu belongs to. Call them from its own handlers if it has some. */
  triggerProps: {
    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  };
  /** Spread onto `ContextMenu`. */
  menuProps: Pick<ContextMenuProps, 'open' | 'position' | 'anchor' | 'openedBy' | 'onOpenChange'>;
  /**
   * Opens it at a point, without an event: from a toolbar's More button, say. `anchor` is the element
   * at that point, if a scroll elsewhere should leave the menu open.
   */
  openAt: (position: ContextMenuPosition, source?: ContextMenuSource, anchor?: Element | null) => void;
  close: () => void;
};

/** A keyboard's context-menu key, and Shift+F10, which Windows and Linux use for it. */
const isMenuKey = (event: KeyboardEvent) =>
  !event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'));

/** How long after the menu key a `contextmenu` event still belongs to it. */
const KEY_TO_EVENT_MS = 1000;

/** What has focus in the element: its active descendant, else its focused child, else itself. */
function focusIn(element: HTMLElement): Element {
  const descendant = element.getAttribute('aria-activedescendant');
  const active = document.activeElement;
  return (descendant && document.getElementById(descendant))
    || (active instanceof Element && active !== element && element.contains(active) ? active : element);
}

/** The rows a context menu can be about: a list's options and a tree's items. */
const CONTEXT_ROW = '[role="option"], [role="treeitem"]';

/**
 * The row a menu is opened for, inside the element (#252): the one under the pointer, or the one with the
 * focus or that is the active descendant. None on a canvas, or anywhere outside a row.
 */
function contextRow(element: HTMLElement, from: Element): Element | null {
  // The keyboard's `from` is already the active descendant (focusIn); a pointer's is what it is on, so a
  // right click on a list's empty space marks no row, whatever the active descendant (found in review).
  const row = from.closest(CONTEXT_ROW);
  return row && element.contains(row) ? row : null;
}

/** Below the start of what has focus in the element, kept within the element's box. */
function belowFocus(element: HTMLElement): ContextMenuPosition {
  const focus = focusIn(element);
  const box = focus.getBoundingClientRect();
  const bounds = element.getBoundingClientRect();
  return {
    x: Math.min(Math.max(isRtl(element) ? box.right : box.left, bounds.left), bounds.right),
    y: Math.min(Math.max(box.bottom, bounds.top), bounds.bottom),
  };
}

/**
 * The pointer and keyboard handling a context menu needs, which React Aria does not have: a
 * `contextmenu` event (a right click, Ctrl+click, a long press where the platform sends one) opens it
 * at the pointer, and the context-menu key or Shift+F10 at `keyboardPosition`. It works on any
 * element, a canvas included, since the product decides what is under the point in `onOpen`.
 * Before opening, it focuses the element if it takes focus, so Escape returns there.
 *
 * While it is open, the list option or tree item it was opened for has `data-context-target` (#252,
 * decisions/0065): the row under the pointer, or for the key the row with the focus or the active
 * descendant. list.css outlines it when it is not the selected row. Nothing is marked where there is no
 * such row, as on a canvas, nor by `openAt`.
 */
export function useContextMenu(options: UseContextMenuOptions = {}): ContextMenuTrigger {
  const [state, setState] = useState<{ position: ContextMenuPosition; openedBy: ContextMenuSource; anchor: Element | null; row: Element | null } | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const isOpen = useRef(false);
  isOpen.current = state !== null;
  const keyed = useRef(-Infinity);

  const request = useCallback((element: HTMLElement, target: EventTarget, position: ContextMenuPosition | null, source: ContextMenuSource) => {
    if (!position) return false;
    const on = target instanceof Element ? target : element;
    // Before anything moves the focus: from the key, the row is the one that has it.
    const row = contextRow(element, source === 'keyboard' ? focusIn(element) : on);
    if (latest.current.onOpen?.({ ...position, source, element, target: on }) === false) return false;
    if (element.tabIndex >= 0 && !element.contains(document.activeElement)) element.focus({ preventScroll: true });
    setState({ position, openedBy: source, anchor: on, row });
    return true;
  }, []);

  // The row it is open for is marked while it is open, and no longer once it closes, opens on another
  // row, or the hook's component goes. Before paint, so no frame shows the menu without its row.
  const row = state?.row ?? null;
  useLayoutEffect(() => {
    if (!row) return;
    row.setAttribute('data-context-target', '');
    return () => row.removeAttribute('data-context-target');
  }, [row]);
  const keyboardAt = (element: HTMLElement) => (latest.current.keyboardPosition ?? belowFocus)(element);

  const triggerProps = useMemo<ContextMenuTrigger['triggerProps']>(() => ({
    onKeyDown(event) {
      // An open menu rendered inside the element sends its keys here through React's tree.
      if (event.defaultPrevented || !isMenuKey(event) || !event.currentTarget.contains(event.target as Node)) return;
      keyed.current = performance.now();
      if (request(event.currentTarget, event.target, keyboardAt(event.currentTarget), 'keyboard')) event.preventDefault();
    },
    onContextMenu(event) {
      if (event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
      // The key sends this event too, after its keydown, on some platforms; Chromium marks one from
      // a key with no pointer type.
      const type = (event.nativeEvent as MouseEvent & { pointerType?: string }).pointerType;
      const fromKey = type === '' || (type === undefined && performance.now() - keyed.current < KEY_TO_EVENT_MS);
      keyed.current = -Infinity;
      if (fromKey && isOpen.current) { event.preventDefault(); return; }
      const position = fromKey ? keyboardAt(event.currentTarget) : { x: event.clientX, y: event.clientY };
      if (request(event.currentTarget, event.target, position, fromKey ? 'keyboard' : 'pointer')) event.preventDefault();
    },
  }), [request]);

  const close = useCallback(() => setState(null), []);
  const openAt = useCallback((position: ContextMenuPosition, source: ContextMenuSource = 'pointer', anchor: Element | null = null) => setState({ position, openedBy: source, anchor, row: null }), []);
  return {
    triggerProps,
    menuProps: {
      open: state !== null,
      position: state?.position ?? null,
      anchor: state?.anchor ?? null,
      openedBy: state?.openedBy ?? 'pointer',
      onOpenChange: (next: boolean) => { if (!next) close(); },
    },
    openAt,
    close,
  };
}

/* --- Tooltip ---------------------------------------------------------------- */

export const TOOLTIP_DELAY = 600;
/** Long enough to move the pointer onto the tooltip, which keeps it open (WCAG 1.4.13). */
export const TOOLTIP_CLOSE_DELAY = 200;
export const TOOLTIP_OFFSET = 4;
export const OVERLAY_OFFSET = 4;
/**
 * A submenu shares its parent's boundary, and its first item is level with the item that opened
 * it: the menu's 4px padding from the item, and its padding and 1px boundary across.
 */
const SUBMENU_OFFSET = 4;
const SUBMENU_CROSS_OFFSET = -5;
/** A menu item's help, and an unavailable item's reason, wait as long as a toggletip's hover (decisions/0036, 0038). */
const MENU_HELP_DELAY = 300;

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

/* --- Popover ---------------------------------------------------------------- */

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

/** Whether a description was given: `cond && text` gives none when `cond` is false. */
const isGiven = (description: ReactNode) => description !== undefined && description !== null && description !== false;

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

/* --- Dialog ----------------------------------------------------------------- */

type DialogProps = {
  title: ReactNode;
  /**
   * A `Toggletip` after the title's last word: what the dialog is for, read when someone asks. It is beside the
   * heading, never inside it, so it joins neither the dialog's name nor its description, and Tab goes from
   * it to the body.
   */
  toggletip?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Buttons, in reading order, with the main action last. Receives `close`. */
  actions: (close: () => void) => ReactNode;
  /** `alertdialog` for a consequence that needs a decision: it cannot be dismissed by clicking away. */
  role?: 'dialog' | 'alertdialog';
  /**
   * A sentence or two that says what the dialog is for, or its whole message, drawn as the body's first
   * paragraph. It alone is the dialog's description, read as it opens. Without one a `dialog` has no
   * description, since a form or a list read out whole is no help (decisions/0053); an `alertdialog` is
   * described by the paragraphs (`<p>`) straight inside its body, or by the body when it has none.
   */
  description?: ReactNode;
  /**
   * What has focus as it opens: a ref, or the id of an element in the dialog. The element itself if it takes
   * focus, else the first control inside it. Without it, an `alertdialog` with a `danger` action starts on
   * the first action that is not one, and any other dialog on itself (decisions/0055).
   */
  initialFocus?: RefObject<HTMLElement | null> | string;
  /**
   * Where focus goes when it closes and what had focus before it has left the page or can no longer take it
   * (disabled, hidden), or nothing had focus: the element itself if it takes focus, else the first control inside it. Give the region the person was
   * working in, or what replaced the control; a dialog that takes another's place gives what opened the
   * first. Read as it closes. Without it, focus is left on the page's body.
   */
  returnFocus?: () => HTMLElement | null;
  children?: ReactNode;
  className?: string;
};

/** Whether an element can take focus: it is in the page, and not disabled, hidden or behind a modal. */
const takesFocus = (element: Element) =>
  element.isConnected && !element.matches(':disabled') && !element.closest('[inert], [hidden], [aria-hidden="true"]') && (element.checkVisibility?.() ?? true);

/** Overlays whose going hands their own opener on: a menu's command opens a dialog, and the menu closes. */
const FOCUS_OVERLAY = '.datum-popover, .datum-dialog';

/**
 * When the page behind a dialog can take focus again. React Aria makes it inert while the dialog is open, and
 * frees it in an effect's cleanup. After a press that comes before the frame in which focus returns; after
 * awaited work it can come later, and focus given to an inert element goes nowhere (#226).
 */
type PageFree = { free: boolean; then: (() => void) | null };

/**
 * React Aria's `restoreFocus`. With `returnFocus`, it remembers what had focus as the dialog opened, as React
 * Aria does, to know whether that has gone by itself: then `returnFocus` goes before React Aria's own choice,
 * the first control of the dialog around this one. When it went with a menu or dialog it was in, React Aria
 * knows what had opened that, and focus goes there. Where focus goes is settled once the page is free.
 */
function useReturnFocus(open: boolean, returnFocus: DialogProps['returnFocus']) {
  const from = useRef<{ open: boolean; element: Element | null; overlay: Element | null }>({ open: false, element: null, overlay: null });
  const page = useRef<PageFree>({ free: true, then: null });
  if (!open) from.current.open = false; // what it remembers is read after this, as the dialog is taken away
  else if (!from.current.open && typeof document !== 'undefined') {
    const element = document.activeElement === document.body ? null : document.activeElement;
    from.current = { open, element, overlay: element?.closest(FOCUS_OVERLAY) ?? null };
  }
  type Target = (Element & HTMLOrSVGElement) | null;
  const choose = (defaultTarget: Target): Target => {
    if (!returnFocus) return defaultTarget;
    const { element, overlay } = from.current;
    const handedOn = element?.isConnected || (overlay && !overlay.isConnected);
    if (defaultTarget && handedOn && takesFocus(defaultTarget)) return defaultTarget;
    return focusableIn(returnFocus()) ?? defaultTarget;
  };
  const restoreFocus = ({ defaultTarget }: { defaultTarget: Target }) => {
    if (page.current.free) return choose(defaultTarget);
    page.current.then = () => {
      // Something else has taken focus since: the product, or the dialog that came next.
      if (document.activeElement === document.body) choose(defaultTarget)?.focus({ preventScroll: true });
    };
    // React Aria then does nothing. Its type leaves `false` out; taken as `null`, it would try what cannot take focus yet.
    return false as unknown as null;
  };
  return { restoreFocus, page };
}

/**
 * Modal: focus is held inside, Escape closes it, and focus returns to what opened
 * it. Use it when work must stop for a decision; otherwise prefer a Popover.
 */
export function Dialog({ title, toggletip, open, onOpenChange, actions, role = 'dialog', description, initialFocus, returnFocus, children, className }: DialogProps) {
  const root = useOverlayRoot();
  const descriptionId = useId();
  const described = isGiven(description);
  const { restoreFocus, page } = useReturnFocus(open, returnFocus);
  useInputTracking();
  return (
    <ModalOverlay {...root} className="datum-dialog-scrim" isOpen={open} onOpenChange={onOpenChange} isDismissable={role === 'dialog'} restoreFocus={restoreFocus}>
      <Modal className={cx('datum-dialog', className)}>
        <AriaDialog role={role} aria-describedby={described ? descriptionId : undefined} className="datum-dialog-content">
          {({ close }) => (
            <>
              {toggletip ? (
                <div className="datum-dialog-title-row">
                  <Heading slot="title" className="datum-dialog-title">{title}</Heading>
                  {toggletip}
                </div>
              ) : <Heading slot="title" className="datum-dialog-title">{title}</Heading>}
              <DialogBody alert={role === 'alertdialog' && !described}>
                {described && <p id={descriptionId}>{description}</p>}
                {children}
              </DialogBody>
              <DialogActions initialFocus={initialFocus} page={page} alert={role === 'alertdialog'}>{actions(close)}</DialogActions>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * A dialog's buttons, and where focus starts. That waits for an effect, when React Aria knows the dialog: a
 * dialog around this one would take back a focus from before that. It is inside React Aria's dialog, so its
 * effect comes before the one in which that takes focus itself, which it does only when none is inside.
 * However the dialog goes, closed or taken away, focus returns without a ring after a press (#174), and the
 * page is free once the cleanups of which this is one have run (#226).
 */
function DialogActions({ initialFocus, page, alert, children }: { initialFocus: DialogProps['initialFocus']; page: RefObject<PageFree>; alert: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // One for each time it mounts: StrictMode mounts twice, and the first going frees nothing.
    const mine: PageFree = { free: false, then: null };
    page.current = mine;
    return () => queueMicrotask(() => {
      mine.free = true;
      mine.then?.();
    });
  }, [page]);
  useEffect(() => {
    const row = ref.current;
    const dialog = row?.closest('.datum-dialog-content');
    if (!row || !dialog) return undefined;
    const wanted = typeof initialFocus === 'string' ? document.getElementById(initialFocus) : initialFocus?.current ?? null;
    let start = wanted && dialog.contains(wanted) ? focusableIn(wanted) : null;
    if (!start && alert && !dialog.contains(document.activeElement) && row.querySelector('.datum-button[data-variant="danger"]')) {
      start = row.querySelector<HTMLElement>('.datum-button:not([data-variant="danger"], :disabled, [aria-disabled="true"])');
    }
    start?.focus();
    return () => quietFocusReturn(false, row);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, as it opens
  return <div ref={ref} className="datum-dialog-actions">{children}</div>;
}

/** A paragraph's words, without the controls in it, or the joiner a toggletip puts before its mark. A link's are words. */
function wordsOf(paragraph: Element) {
  const copy = paragraph.cloneNode(true) as Element;
  copy.querySelectorAll('button, input, select, textarea, [aria-hidden="true"], [hidden]').forEach((element) => element.remove());
  copy.querySelectorAll('br').forEach((element) => element.replaceWith(' '));
  copy.querySelectorAll('img[alt]').forEach((element) => element.replaceWith(element.getAttribute('alt')!));
  return copy.textContent!.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * A dialog's body. In an alert dialog with no `description`, its paragraphs describe the dialog: the
 * message is read as it opens, and a checkbox or a field under it is not (#159). Set on the elements,
 * since the paragraphs are the product's, and again whenever they change: at each render, and when a
 * component inside the body adds or removes one by itself. An element keeps the id it was given, and no id
 * is given twice, so a paragraph put before another does not take its place.
 *
 * Where a paragraph has a control in it, such as a toggletip's mark, the paragraphs' words without it are
 * kept in a hidden element that describes the dialog instead (#175): an id takes all that is under it.
 */
function DialogBody({ alert, children }: { alert: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const id = useId();
  const given = useRef(0);
  useLayoutEffect(() => {
    const body = ref.current;
    const dialog = body?.closest('[role="alertdialog"]');
    if (!alert || !body || !dialog) return;
    let ids = '';
    const describe = () => {
      const paragraphs = [...body.querySelectorAll(':scope > p')];
      const copy = paragraphs.some((paragraph) => paragraph.querySelector('button, input, select, textarea')) ? words.current : null;
      if (copy) copy.textContent = paragraphs.map(wordsOf).join(' ');
      const by = copy ? [copy] : paragraphs.length > 0 ? paragraphs : [body];
      for (const element of by) element.id ||= `${id}-${given.current++}`;
      ids = by.map((element) => element.id).join(' ');
      dialog.setAttribute('aria-describedby', ids);
    };
    describe();
    const observer = new MutationObserver(describe);
    observer.observe(body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      // Nothing is left behind when it stops being an alert dialog, or is given a description.
      if (dialog.getAttribute('aria-describedby') === ids) dialog.removeAttribute('aria-describedby');
    };
  });
  return (
    <>
      <div ref={ref} className="datum-dialog-body">{children}</div>
      {alert ? <span ref={words} hidden /> : null}
    </>
  );
}
