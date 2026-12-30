import { Children, cloneElement, Fragment, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from 'react';
import {
  Header,
  MenuItem as AriaMenuItem,
  MenuSection as AriaMenuSection,
  MenuTrigger,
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
import { leadSeparator } from '../../HelpLead';
import { ariaKeyShortcuts } from '../../keyshortcuts';
import { AnchoredTooltip, type AnchorRect } from '../../components/anchored-tooltip/AnchoredTooltip';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY, TOOLTIP_OFFSET } from '../../components/tooltip/Tooltip';
import { useOverlayRoot } from '../../DatumRoot';
import { quietFocusReturn, useInputTracking } from '../../focusReturn';
import { useOneOpenTip } from '../../interaction';
import { cx, ids, isGiven, isRtl } from '../../internal';
import { MenuActionContext, MenuLeaveContext, MenuList, MenuSayContext, MnemonicMark, type MenuAction, type MenuAnchor } from '../../menuList';
import { mnemonicOf } from '../../mnemonic';
import { OVERLAY_OFFSET, Opener, saysWhy, type Placement, type PressableElement } from '../../trigger';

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

/**
 * Commands and options in a popup (WAI-ARIA menu button): arrow keys, typeahead,
 * Escape closes and returns focus to the trigger. Not for navigation or for
 * choosing a form value; use links or a select for those.
 */
export function Menu(props: MenuProps) {
  return <OpenableMenu {...props} />;
}

/**
 * `Menu`, which a component of DATUM's own can also open from a key it hears elsewhere, such as a list's row: `opener`
 * is set to what does it, as Enter on the trigger would, with the focus on the first item.
 */
export function OpenableMenu({ label, trigger, tooltip, placement = 'bottom start', onAction, onOpenChange, opener, children }: MenuProps & { opener?: RefObject<(() => void) | null> }) {
  const root = useOverlayRoot();
  const triggerRef = useRef<HTMLElement>(null);
  useInputTracking();
  const action = useMemo(() => ({ onAction, anchor: () => triggerRef.current }), [onAction]);
  const [open, setOpen] = useState(false);
  const [called, setCalled] = useState(false);
  const told = useRef(onOpenChange);
  told.current = onOpenChange;
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setCalled(false);
    quietFocusReturn(next);
    told.current?.(next);
  };
  useLayoutEffect(() => {
    if (!opener) return undefined;
    opener.current = () => {
      // The menu gives the focus back to what had it as it opened.
      triggerRef.current?.focus({ preventScroll: true });
      setCalled(true);
      change(true);
    };
    return () => { opener.current = null; };
  }, [opener]);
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
          <MenuList label={label} autoFocus={called ? 'first' : undefined}>{children}</MenuList>
        </AriaPopover>
      </MenuTrigger>
      </MenuLeaveContext.Provider>
    </MenuActionContext.Provider>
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
  /**
   * How many the item stands for, such as the results a filter's value gives: at the item's end, where the counts of a
   * menu make one column, in tabular figures. Part of the item's name, after the label: "Goal 14". Typeahead leaves it
   * out. An item with a `shortcut` or `help` has those after it, so give a menu that is compared by its counts neither.
   */
  count?: ReactNode;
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
   * One letter or digit that moves the focus to the item while its menu is open, matched by the physical key
   * (`KeyF` for "F"), so it works under any keyboard layout and with an input method on: a label typeahead cannot
   * reach, such as 開く, is reached by O. It runs nothing, as typeahead does; Enter runs it. Drawn after a label
   * that does not start with it, as 開く(O), and not part of the name (decisions/0073).
   */
  mnemonic?: string;
  /**
   * Standing text on the item, a line under its name, and its accessible description, read after the
   * name and not as part of it. For a `disabled` item, which takes no focus and so has no other way
   * to say why, or where a product wants the text to stand. An `unavailable` item says why with `reason`.
   * Text, or text in elements, such as a `<span lang="ja">` round words in another language (WCAG 3.1.2).
   */
  note?: ReactNode;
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

/**
 * A note's elements with their words drawn from `data-text`, as a plain note is, so none is text in the item (#315). What
 * a component of the product's draws is not reached, and stays text.
 */
function drawn(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === 'string' || typeof child === 'number') return <span data-text={child} />;
    if (!isValidElement<{ children?: ReactNode }>(child) || (typeof child.type !== 'string' && child.type !== Fragment)) return child;
    const inner = drawn(child.props.children);
    return child.type === Fragment ? <>{inner}</> : cloneElement(child, { id: undefined } as object, inner);
  });
}

/** What an unavailable item says and when: its reason is pinned as it is chosen, and unpinned as it is left. */
function useWhy(unavailable: boolean | undefined, reason: string | undefined) {
  const say = useContext(MenuSayContext);
  // Which choice pinned the reason, counted so that choosing again says it again; 0 when none has.
  const [chosen, setChosen] = useState(0);
  const unpin = useCallback(() => {
    setChosen(0);
    say(null);
  }, [say]);
  const why = unavailable && reason ? reason : undefined;
  // Choosing an unavailable item runs nothing and keeps the menu: it shows and says why.
  const explain = why ? () => {
    setChosen((n) => n + 1);
    say(why);
  } : undefined;
  return { why, chosen, unpin, explain };
}

export function MenuItem({ id, children, icon, count, shortcut, keyshortcuts, danger, disabled, unavailable, textValue, mnemonic, note, noteMono, reason, help, helpVariant = 'info', warningLead = 'Warning:', onAction }: MenuItemProps) {
  const menu = useContext(MenuActionContext);
  const item = useRef<HTMLDivElement>(null);
  const { why, chosen, unpin, explain } = useWhy(unavailable, reason);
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
  const countId = useId();
  const counted = isGiven(count);
  const describedBy = ids(note || hidden ? textId : null, shortcut ? keyId : null);
  const keys = keyshortcuts ?? ariaKeyShortcuts(shortcut);
  const text = textValue ?? (typeof children === 'string' ? children : undefined);
  const key = mnemonicOf(mnemonic);
  const run = () => {
    const anchor = menu.anchor();
    onAction?.(anchor);
    menu.onAction?.(id, anchor);
  };
  return (
    <AriaMenuItem ref={item} id={id} className="datum-menu-item" data-tone={danger ? 'error' : undefined} isDisabled={disabled}
      data-mnemonic={key} aria-describedby={describedBy}
      shouldCloseOnSelect={unavailable ? false : undefined}
      // React Aria passes none of these on, so the item's element takes them here. Its name is the label, and the count after it.
      render={unavailable || keys || counted ? (props) => {
        const own = props as ComponentProps<'div'>;
        return <div {...own} aria-disabled={unavailable ? 'true' : own['aria-disabled']} aria-keyshortcuts={keys} aria-labelledby={counted ? ids(own['aria-labelledby'], countId) : own['aria-labelledby']} />;
      } : undefined}
      textValue={text}
      onAction={unavailable ? explain : run}>
      {({ isFocused }) => (
        <>
          {icon}
          {/* The name is the label alone; the note, the reason or the help, and the shortcut describe it. The note
              is drawn from data-text, as the shortcut is, so its characters are not text in the item and a checker
              does not count them in its visible name; it is said in the visually hidden description (#315). */}
          <span className="datum-menu-item-label">
            <Text slot="label">{children}</Text>
            <MnemonicMark label={text} mnemonic={key} />
            {note ? (
              <span className={cx('datum-menu-item-note', noteMono && 'datum-mono')} data-break={noteMono ? 'anywhere' : undefined}
                data-text={typeof note === 'string' ? note : undefined} aria-hidden="true">{typeof note === 'string' ? null : drawn(note)}</span>
            ) : null}
            {note || hidden ? <span id={textId} className="datum-visually-hidden">{note && hidden ? (typeof note === 'string' ? `${note} ${hidden}` : <>{note} {hidden}</>) : note || hidden}</span> : null}
          </span>
          {counted ? <span id={countId} className="datum-menu-item-count">{count}</span> : null}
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
/** A menu item's help, and an unavailable item's reason, wait as long as a toggletip's hover (decisions/0036, 0038). */
const MENU_HELP_DELAY = 300;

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

/**
 * A submenu shares its parent's boundary, and its first item is level with the item that opened
 * it: the menu's 4px padding from the item, and its padding and 1px boundary across.
 */
const SUBMENU_OFFSET = 4;
const SUBMENU_CROSS_OFFSET = -5;
/** The distance React Aria keeps an overlay from the window's edges. */
const WINDOW_EDGE = 12;

/**
 * What a submenu is placed beside: its item, or, where it fits on neither side of it, as at 320px, a line under the item
 * from which it lies in the window, over its parent. The item it opened from stays in view above it.
 */
function submenuRect(item: DOMRect, size: number, rtl: boolean): { rect: DOMRect; over: boolean } {
  const width = document.documentElement.clientWidth;
  const room = size + SUBMENU_OFFSET + WINDOW_EDGE;
  if (item.right + room <= width || item.left - room >= 0) return { rect: item, over: false };
  // As far to the side it opens as the window lets it be; one nearly as wide as the window, in its middle.
  const slack = Math.min(WINDOW_EDGE, Math.max((width - size) / 2, 0));
  const x = rtl ? slack + size + SUBMENU_OFFSET : width - slack - size - SUBMENU_OFFSET;
  return { rect: new DOMRect(x, item.bottom - SUBMENU_CROSS_OFFSET, 0, 0), over: true };
}

/** Tells the item which side its submenu came to, and that it has gone. */
function SubmenuSide({ side, tell }: { side: string | null; tell: (side: string | null) => void }) {
  useLayoutEffect(() => {
    tell(side);
    return () => tell(null);
  }, [side, tell]);
  return null;
}

type SubmenuProps = {
  id: string;
  /** The item that opens it. It also names the submenu. */
  label: ReactNode;
  icon?: ReactNode;
  /** Skipped by the arrow keys. Use it for a submenu that cannot become available here. */
  disabled?: boolean;
  /**
   * There, but not available now, as `MenuItem`'s: it keeps its place in the arrow-key order and its mark, and opens
   * nothing. Choosing it, resting on it, or the arrow key that would open it only says why.
   */
  unavailable?: boolean;
  /** Why an `unavailable` submenu cannot be opened now, in a few plain words, shown and said as `MenuItem`'s is. */
  reason?: string;
  /** The plain text of the label, when it is not a string. */
  textValue?: string;
  /** Moves the focus to the item that opens it, as `MenuItem`'s does. */
  mnemonic?: string;
  /** The submenu's items, sections and further submenus. */
  children: ReactNode;
};

/**
 * An item that opens a further menu beside it: → or Enter opens it and moves in, ← or Escape
 * returns to the item, and the pointer may cross to it diagonally. Where it fits on neither side it lies over its
 * menu, under the item. Its items report to the
 * same `onAction` as the menu's own. Keep to two levels where you can: each is a step further
 * from the command.
 */
export function Submenu({ unavailable, reason, ...props }: SubmenuProps) {
  // Set as an open submenu that has the focus goes because its item became unavailable: the item takes the focus.
  const left = useRef(false);
  // Unavailable, it has no trigger behind it, so no key, press or hover opens it.
  return unavailable ? <UnavailableSubmenu {...props} reason={reason} left={left} /> : <OpeningSubmenu {...props} left={left} />;
}

/** Inside an item that has just been drawn: gives it the focus its submenu had. */
function TakeFocus({ item, left }: { item: RefObject<HTMLDivElement | null>; left: RefObject<boolean> }) {
  useEffect(() => {
    if (!left.current) return;
    left.current = false;
    item.current?.focus({ preventScroll: true });
  }, [item, left]);
  return null;
}

function UnavailableSubmenu({ id, label, icon, disabled, reason, textValue, mnemonic, left }: Omit<SubmenuProps, 'unavailable'> & { left: RefObject<boolean> }) {
  const item = useRef<HTMLDivElement>(null);
  const { why, chosen, unpin, explain } = useWhy(true, reason);
  const { direction } = useLocale();
  const textId = useId();
  const text = textValue ?? (typeof label === 'string' ? label : undefined);
  const key = mnemonicOf(mnemonic);
  const opens = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  return (
    <AriaMenuItem ref={item} id={id} className="datum-menu-item" isDisabled={disabled} textValue={text} data-mnemonic={key}
      aria-describedby={why ? textId : undefined} shouldCloseOnSelect={false} onAction={explain}
      render={(props) => {
        const own = props as ComponentProps<'div'>;
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- React Aria's props make it a focusable menuitem
        return <div {...own} aria-disabled="true" aria-haspopup="menu" aria-expanded="false" onKeyDown={(event) => {
          // The key that would open it says why, and goes no further: in a menu bar it would move to the next menu.
          if (explain && !disabled && event.key === opens && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
            event.preventDefault();
            event.stopPropagation();
            explain();
          } else own.onKeyDown?.(event);
        }} />;
      }}>
      {({ isFocused }) => (
        <>
          {icon}
          <span className="datum-menu-item-label">
            <Text slot="label">{label}</Text>
            <MnemonicMark label={text} mnemonic={key} />
            {why ? <span id={textId} className="datum-visually-hidden">{why}</span> : null}
          </span>
          <TakeFocus item={item} left={left} />
          {why && isFocused ? <MenuItemTip text={why} item={item} chosen={chosen} onUnpin={unpin} /> : null}
        </>
      )}
    </AriaMenuItem>
  );
}

function OpeningSubmenu({ id, label, icon, disabled, textValue, mnemonic, children, left }: Omit<SubmenuProps, 'unavailable' | 'reason'> & { left: RefObject<boolean> }) {
  const root = useOverlayRoot();
  const text = textValue ?? (typeof label === 'string' ? label : undefined);
  const key = mnemonicOf(mnemonic);
  const { direction } = useLocale();
  const popover = useRef<HTMLElement>(null);
  const over = useRef(false);
  const [side, setSide] = useState<string | null>(null);
  useLayoutEffect(() => () => {
    // The popover as it is when this goes, not as it was when this came.
    left.current = popover.current?.contains(document.activeElement) ?? false;
  }, [left]);
  const rtl = direction === 'rtl';
  const getTargetRect = useCallback((item: Element) => {
    const at = submenuRect(item.getBoundingClientRect(), popover.current?.offsetWidth ?? 0, rtl);
    over.current = at.over;
    return at.rect;
  }, [rtl]);
  return (
    <SubmenuTrigger>
      <AriaMenuItem id={id} className="datum-menu-item" isDisabled={disabled} textValue={text} data-mnemonic={key}
        // The mark points where the submenu is: back, where it had no room on the other side.
        data-opens={side === (rtl ? 'right' : 'left') ? 'start' : undefined}>
        {icon}
        <span className="datum-menu-item-label">{label}<MnemonicMark label={text} mnemonic={key} /></span>
      </AriaMenuItem>
      <AriaPopover {...root} ref={popover} className="datum-popover" data-kind="menu" offset={SUBMENU_OFFSET} crossOffset={SUBMENU_CROSS_OFFSET} getTargetRect={getTargetRect}>
        {({ placement }) => (
          <>
            <MenuList>{children}</MenuList>
            <SubmenuSide side={over.current ? null : placement} tell={setSide} />
          </>
        )}
      </AriaPopover>
    </SubmenuTrigger>
  );
}
