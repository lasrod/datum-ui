import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Button as AriaButton,
  Header,
  Label,
  ListBox as AriaListBox,
  ListBoxItem,
  ListBoxSection,
  Popover as AriaPopover,
  Select as AriaSelect,
  SelectStateContext,
  SelectValue,
  Text,
  Tooltip as AriaTooltip,
  TooltipTriggerStateContext,
  useLocale,
  type Key,
} from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { cx, ids, isRtl } from '../../internal';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY, TOOLTIP_OFFSET } from '../../components/tooltip/Tooltip';
import { quietFocusReturn, useInputTracking } from '../../focusReturn';
import { OVERLAY_OFFSET } from '../../trigger';
import type { Option } from '../../option';

export type SelectOption<V extends string> = Option<V> & {
  /**
   * Secondary text at the row's end, on one line, such as a count: "4 goals". Keep it short: the name wraps
   * around it. It is read after the name, as the option's description, and is not shown in the closed field.
   * Give it as text: text is drawn, so a checker does not count it in the option's visible name (#315); other
   * content is drawn as it is, and axe's label-content-name-mismatch then reports the option.
   */
  detail?: ReactNode;
  /** The plain text of the label, for typeahead, when the label is not a string. */
  textValue?: string;
};

export type SelectSection<V extends string> = {
  /** A heading above the group. Omit it to set the group apart by a rule alone. */
  title?: ReactNode;
  /** The group's accessible name, when it has no title. */
  label?: string;
  options: ReadonlyArray<SelectOption<V>>;
};

/** An option, or a group of them. A rule separates two groups; options outside a group form one. */
export type SelectItem<V extends string> = SelectOption<V> | SelectSection<V>;

export type SelectProps<V extends string> = {
  label: ReactNode;
  /** Hide the label visually; it remains the accessible name. Use inside property grids. */
  hideLabel?: boolean;
  /**
   * A `Toggletip` after the label's last word, beside the label, never inside it, so it does not join the
   * field's name. Not drawn with `hideLabel`: give a `FieldLabel` it in a grid's label cell instead.
   */
  toggletip?: ReactNode;
  options: ReadonlyArray<SelectItem<V>>;
  /** The chosen value, or `null` for none: the field then shows `placeholder`. */
  value: V | null;
  /** Called with an option that can be chosen. An unavailable or disabled one never arrives. */
  onChange: (value: V) => void;
  /** Shown while nothing is chosen. Localise it. */
  placeholder?: string;
  /** Helper text shown below the field. */
  hint?: ReactNode;
  /** Error text. Draws the error boundary, describes the field and replaces the hint. */
  error?: ReactNode;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** The whole field cannot be used. */
  disabled?: boolean;
  /** Form participation: a hidden native select carries the value under this name. */
  name?: string;
  id?: string;
  className?: string;
};

const isSection = <V extends string>(item: SelectItem<V>): item is SelectSection<V> => 'options' in item;
const textOf = <V extends string>(option: SelectOption<V>) =>
  option.textValue ?? (typeof option.label === 'string' || typeof option.label === 'number' ? String(option.label) : '');

/**
 * React Aria renders a Select's children twice, once out of sight to read its options, and what a toggletip
 * puts at the end of the page would then be there twice. Only the pass that is drawn has the Select's state.
 */
const Drawn = ({ children }: { children: ReactNode }) => (useContext(SelectStateContext) ? children : null);

/** One option in the arrow-key order, and whether a key may land on it. */
type Entry = { key: string; text: string; skip: boolean };

/**
 * React Aria's keyboard delegate, over the options in their order. The open list's skips only
 * disabled options, so an unavailable one is reached and its reason read; the closed field's
 * skips both, since there a key chooses at once. In the field, ← and → are mirrored right to left.
 */
function makeDelegate(entries: Entry[], collator: Intl.Collator, opts: { mirror?: () => boolean; list?: () => HTMLElement | null } = {}) {
  const index = (key: Key | null | undefined) => entries.findIndex((entry) => entry.key === key);
  const step = (from: number, by: 1 | -1) => {
    for (let i = from + by; i >= 0 && i < entries.length; i += by) if (!entries[i]!.skip) return entries[i]!.key;
    return null;
  };
  const first = () => step(-1, 1);
  const last = () => step(entries.length, -1);
  const below = (key: Key) => (index(key) < 0 ? first() : step(index(key), 1));
  const above = (key: Key) => (index(key) < 0 ? last() : step(index(key), -1));
  // A screenful from the option, as the list is laid out; the last reachable one inside it.
  const page = (key: Key, by: 1 | -1) => {
    const list = opts.list?.();
    const rowOf = (k: string) => list?.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"]`);
    const from = rowOf(String(key));
    const scroller = from?.closest<HTMLElement>('.datum-popover');
    if (!from || !scroller) return by > 0 ? last() : first();
    const limit = from.getBoundingClientRect().top + by * scroller.clientHeight;
    let found: string | null = null;
    for (let i = index(key) + by; i >= 0 && i < entries.length; i += by) {
      const entry = entries[i]!;
      if (entry.skip) continue;
      const top = rowOf(entry.key)?.getBoundingClientRect().top ?? limit;
      if (by > 0 ? top > limit : top < limit) break;
      found = entry.key;
    }
    return found ?? (by > 0 ? below(key) : above(key));
  };
  return {
    getFirstKey: first,
    getLastKey: last,
    getKeyBelow: (key: Key) => (opts.mirror?.() ? above(key) : below(key)),
    getKeyAbove: (key: Key) => (opts.mirror?.() ? below(key) : above(key)),
    getKeyPageBelow: (key: Key) => page(key, 1),
    getKeyPageAbove: (key: Key) => page(key, -1),
    getKeyForSearch(search: string, fromKey?: Key | null) {
      for (let i = Math.max(index(fromKey), 0); i < entries.length; i++) {
        const entry = entries[i]!;
        if (!entry.skip && collator.compare(entry.text.slice(0, search.length), search) === 0) return entry.key;
      }
      return null;
    },
  };
}

/**
 * One value from a list (WAI-ARIA select-only combobox, as React Aria's Select): a field-like
 * button that opens a listbox. Enter, Space, ↓ or ↑ open it on the chosen option; ↑/↓, Home/End,
 * PageUp/PageDown and typing a name move; Enter, Space or a click chooses and closes; Escape closes;
 * focus returns to the field. On the closed field, typing a name or ← and → choose at once.
 *
 * An `unavailable` option stays in the list's arrow-key order with its reason on a line under its
 * name, which is also its description, and choosing it does nothing; a `disabled` one is skipped.
 * The field takes its container's width; a value too long for it ends in an ellipsis, and shows
 * whole in a tooltip on hover and keyboard focus. Options wrap. Not for commands: use a Menu.
 */
export function Select<V extends string>({
  label,
  hideLabel,
  toggletip,
  options,
  value,
  onChange,
  placeholder = 'Select…',
  hint,
  error,
  errorLabel = 'Error',
  disabled,
  name,
  id,
  className,
}: SelectProps<V>) {
  const root = useOverlayRoot();
  const { direction } = useLocale();
  useInputTracking();
  const trigger = useRef<HTMLButtonElement>(null);
  const valueText = useRef<HTMLSpanElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Right to left in the page, measured when it opens: React Aria places by its locale's direction.
  const [rtl, setRtl] = useState(false);

  const flat = useMemo(() => options.flatMap((item) => (isSection(item) ? item.options : [item])), [options]);
  const chosen = flat.find((option) => option.value === value) ?? null;
  const blocked = useMemo(() => flat.filter((option) => option.disabled || option.unavailable).map((option) => option.value), [flat]);
  const delegates = useMemo(() => {
    const collator = new Intl.Collator(root.lang, { usage: 'search', sensitivity: 'base' });
    const entries = (skipUnavailable: boolean) => flat.map((option) => ({
      key: option.value as string, text: textOf(option), skip: !!option.disabled || (skipUnavailable && !!option.unavailable),
    }));
    return {
      field: makeDelegate(entries(true), collator, { mirror: () => isRtl(trigger.current) }),
      list: makeDelegate(entries(false), collator, { list: () => list.current }),
    };
  }, [flat, root.lang]);

  // React Aria's Select has a keyboard delegate and a disabled behaviour, and does not type them:
  // `selection` keeps an option it cannot choose in reach of the keys, where the list's own
  // delegate decides which are skipped.
  const selectBehaviour = { keyboardDelegate: delegates.field, disabledBehavior: 'selection' } as object;
  const listBehaviour = { keyboardDelegate: delegates.list } as object;

  // The tooltip that shows a cut value whole: after the tooltip delay on hover, at once on keyboard
  // focus, and never while the list is open.
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cut = () => !!valueText.current && valueText.current.scrollWidth > valueText.current.clientWidth;
  const showTip = (delay: number) => {
    clearTimeout(timer.current);
    if (open || !cut()) return;
    if (delay === 0) setTip(true);
    else timer.current = setTimeout(() => setTip(cut()), delay);
  };
  const hideTip = (delay = 0) => {
    clearTimeout(timer.current);
    if (delay === 0) setTip(false);
    else timer.current = setTimeout(() => setTip(false), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Escape dismisses it wherever focus is: it may be open from hovering (WCAG 1.4.13). A layout
  // effect, so it listens from the moment the tooltip is drawn (#152).
  useLayoutEffect(() => {
    if (!tip) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hideTip(); };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [tip]);

  const change = (next: boolean) => {
    if (next) setRtl(isRtl(trigger.current));
    hideTip();
    setOpen(next);
    quietFocusReturn(next);
  };

  // Options outside a group form one, so a rule can set the groups apart.
  const groups = useMemo(() => {
    const out: Array<SelectSection<V>> = [];
    let loose: SelectOption<V>[] | null = null;
    for (const item of options) {
      if (isSection(item)) {
        out.push(item);
        loose = null;
      } else {
        if (!loose) out.push({ options: (loose = []) });
        loose.push(item);
      }
    }
    return out;
  }, [options]);
  const grouped = options.some(isSection);

  const message = error ?? hint;
  const detailBase = useId();
  const row = (option: SelectOption<V>) => {
    const out = !!option.disabled || !!option.unavailable;
    const detailId = option.detail != null ? `${detailBase}-${flat.indexOf(option)}` : undefined;
    const detailText = typeof option.detail === 'string' || typeof option.detail === 'number' ? String(option.detail) : undefined;
    return (
      <ListBoxItem key={option.value} id={option.value} textValue={textOf(option)} className="datum-select-option"
        render={out || detailId ? ({ 'aria-describedby': reasonId, ...props }) => (
          <div {...(props as ComponentProps<'div'>)} aria-disabled={out || undefined} aria-describedby={ids(reasonId, detailId)} />
        ) : undefined}>
        {option.icon}
        {/* The name is the label alone, as the closed field reads it; the reason and the detail describe it (#213).
            Both are drawn from data-text, so their characters are not text in the option and a checker does not
            count them in its visible name, and said in a visually hidden description (#315, as a menu's shortcut, #241). */}
        <span className="datum-select-option-label">
          <Text slot="label">{option.label}</Text>
          {option.unavailable ? <span className="datum-select-option-note" data-text={option.unavailable} aria-hidden="true" /> : null}
          {option.unavailable ? <Text slot="description" className="datum-visually-hidden">{option.unavailable}</Text> : null}
        </span>
        {detailId && detailText != null ? (
          <>
            <span className="datum-select-option-detail" data-text={detailText} aria-hidden="true" />
            <span id={detailId} className="datum-visually-hidden">{detailText}</span>
          </>
        ) : detailId ? <span id={detailId} className="datum-select-option-detail">{option.detail}</span> : null}
      </ListBoxItem>
    );
  };

  return (
    <>
      <AriaSelect id={id} name={name} className={cx('datum-field', className)} placeholder={placeholder}
        selectedKey={value} onSelectionChange={(key) => { if (key != null && !blocked.includes(key as V)) onChange(key as V); }}
        disabledKeys={blocked} isDisabled={disabled} isInvalid={!!error} isOpen={open} onOpenChange={change}
        {...selectBehaviour}>
        {toggletip && !hideLabel ? (
          <div className="datum-field-label-row">
            <Label className="datum-field-label">{label}</Label>
            <Drawn>{toggletip}</Drawn>
          </div>
        ) : <Label className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'}>{label}</Label>}
        <AriaButton ref={trigger} className="datum-select" data-invalid={error ? '' : undefined}
          onHoverStart={() => showTip(TOOLTIP_DELAY)} onHoverEnd={() => hideTip(TOOLTIP_CLOSE_DELAY)}
          onFocus={() => { if (trigger.current?.matches(':focus-visible')) showTip(0); }} onBlur={() => hideTip()}>
          <SelectValue className="datum-select-value">
            {() => (chosen ? (
              <>
                {chosen.icon}
                <span ref={valueText} className="datum-select-value-text">{chosen.label}</span>
              </>
            ) : <span ref={valueText} className="datum-select-value-text">{placeholder}</span>)}
          </SelectValue>
        </AriaButton>
        {message ? (
          <Text slot={error ? 'errorMessage' : 'description'} className="datum-field-message" data-tone={error ? 'error' : undefined}>
            {error ? <strong>{errorLabel}: </strong> : null}
            {message}
          </Text>
        ) : null}
        <AriaPopover {...root} className="datum-popover" data-kind="listbox" placement={rtl !== (direction === 'rtl') ? 'bottom end' : 'bottom start'} offset={OVERLAY_OFFSET}>
          <AriaListBox ref={list} dir={rtl ? 'rtl' : 'ltr'} className="datum-select-list" {...listBehaviour}>
            {grouped
              ? groups.map((group, i) => (
                <ListBoxSection key={i} id={`section-${i}`} className="datum-select-section" aria-label={group.title ? undefined : group.label}>
                  {group.title ? <Header className="datum-select-heading">{group.title}</Header> : null}
                  {group.options.map(row)}
                </ListBoxSection>
              ))
              : flat.map(row)}
          </AriaListBox>
        </AriaPopover>
      </AriaSelect>
      {/* Outside the Select: it renders its children twice, once hidden to build its collection,
          and a tooltip portalled from that pass would show twice. */}
      <TooltipTriggerStateContext.Provider value={{ isOpen: tip && !open, open: () => showTip(0), close: () => hideTip(TOOLTIP_CLOSE_DELAY), shouldSkipAnimation: false }}>
        <AriaTooltip {...root} triggerRef={trigger} className="datum-tooltip" placement="bottom" offset={TOOLTIP_OFFSET}>
          {chosen?.label ?? placeholder}
        </AriaTooltip>
      </TooltipTriggerStateContext.Provider>
    </>
  );
}
