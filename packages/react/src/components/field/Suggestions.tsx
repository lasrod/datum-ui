import { useEffect, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent, type Ref } from 'react';
import { Popover as AriaPopover, useLocale } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { assignRef, isComposing, isRtl } from '../../internal';
import { OVERLAY_OFFSET } from '../../trigger';

/** Puts a text in the field as typing does, so `onChange` hears it and Ctrl+Z takes it back (as `ChoiceField`, #187). */
export function typeOver(field: HTMLInputElement, text: string) {
  field.focus();
  if (field.value === text) return;
  field.select();
  if (typeof document.execCommand === 'function' && document.execCommand(text ? 'insertText' : 'delete', false, text)) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text);
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

type SuggestInputProps = Omit<ComponentPropsWithRef<'input'>, 'size'> & {
  suggestions: ReadonlyArray<string>;
  /** The id of the field's label, which names the list and its button too. */
  labelId: string;
};

/**
 * A single line that takes any text and offers a few usual ones (`Field`'s `suggestions`, decisions/0081): the WAI-ARIA
 * editable combobox with a listbox, where the list is the same whatever is typed. It opens only when asked for. A
 * suggestion chosen is typed for the person: the field's own `onChange`, `onKeyDown` and `onBlur` hear it as text.
 *
 * Its own keys, not React Aria's ComboBox: that keeps a chosen key beside the text, clears one of the two on Enter,
 * Escape and leaving, and lets an Escape that closes the list go on to the dialog around it.
 */
export function SuggestInput({ suggestions, labelId, ref, onKeyDown, onBlur, onInput, ...input }: SuggestInputProps) {
  const root = useOverlayRoot();
  const { direction } = useLocale();
  const group = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [rtl, setRtl] = useState(false);
  const locked = !!input.disabled || !!input.readOnly;
  const listId = `${input.id}-suggestions`;
  const last = suggestions.length - 1;

  const show = (from: 'first' | 'last' | 'none') => {
    if (locked) return;
    const value = field.current?.value ?? '';
    const match = suggestions.indexOf(value);
    setText(value);
    setRtl(isRtl(group.current));
    setActive(from === 'none' ? null : match >= 0 ? match : from === 'first' ? 0 : last);
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    setActive(null);
  };
  const choose = (suggestion: string) => {
    hide();
    if (field.current) typeOver(field.current, suggestion);
  };

  useEffect(() => {
    if (open && active !== null) list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // A key of an input method's composition is the input method's: Enter there chooses its words, not ours.
    if (!isComposing(event) && !event.ctrlKey && !event.metaKey && !event.shiftKey && handled(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onKeyDown?.(event);
  };
  /** Does what the key does here, and says whether it was used: an unused key goes on to the product. */
  const handled = (event: KeyboardEvent<HTMLInputElement>): boolean => {
    const { key, altKey } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (locked) return false;
      const down = key === 'ArrowDown';
      if (altKey) {
        if (down && !open) show('none');
        else if (!down && open) hide();
      } else if (!open) show(down ? 'first' : 'last');
      else setActive((now) => (now === null ? (down ? 0 : last) : (now + (down ? 1 : last)) % suggestions.length));
      return true;
    }
    if (!open || altKey) return false;
    if (key === 'Escape') {
      hide();
      return true;
    }
    if (key === 'Enter') {
      if (active !== null) {
        choose(suggestions[active]!);
        return true;
      }
      hide();
      return false;
    }
    // Along the text: the person is editing it, so no suggestion is about to be chosen.
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') setActive(null);
    return false;
  };

  const setField = useRef((node: HTMLInputElement | null) => { field.current = node; });
  return (
    <div ref={group} className="datum-input-group">
      <input ref={useMergedRef(ref, setField.current)} role="combobox" aria-autocomplete="none" aria-haspopup="listbox" autoComplete="off" {...input}
        aria-expanded={open} aria-controls={open ? listId : undefined} aria-activedescendant={open && active !== null ? `${listId}-${active}` : undefined}
        onKeyDown={onKey}
        onInput={(event) => {
          setText(event.currentTarget.value);
          setActive(null);
          onInput?.(event);
        }}
        onBlur={(event) => {
          hide();
          onBlur?.(event);
        }} />
      {/* The keys open the list from the field, so this is no Tab stop. A press on it keeps the focus in the field: leaving would commit a text half typed. */}
      <button type="button" className="datum-input-suggest" tabIndex={-1} aria-labelledby={labelId} aria-haspopup="listbox" aria-expanded={open}
        disabled={locked} onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          field.current?.focus();
          if (open) hide();
          else show('none');
        }} />
      <AriaPopover {...root} triggerRef={group} isOpen={open} onOpenChange={(next) => { if (!next) hide(); }} isNonModal className="datum-popover" data-kind="listbox"
        placement={rtl !== (direction === 'rtl') ? 'bottom end' : 'bottom start'} offset={OVERLAY_OFFSET}>
        <div ref={list} id={listId} className="datum-select-list" role="listbox" aria-labelledby={labelId} lang={input.lang} dir={rtl ? 'rtl' : 'ltr'}>
          {suggestions.map((suggestion, i) => (
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- the focus stays in the field, whose keys choose
            <div key={suggestion} id={`${listId}-${i}`} role="option" className="datum-select-option" aria-selected={suggestion === text} data-active={active === i ? '' : undefined}
              onMouseDown={(event) => event.preventDefault()} onClick={() => choose(suggestion)}>
              <span className="datum-select-option-label">{suggestion}</span>
            </div>
          ))}
        </div>
      </AriaPopover>
    </div>
  );
}

/** One callback for the caller's ref and this component's own. It changes only when the caller's does. */
function useMergedRef(ref: Ref<HTMLInputElement> | undefined, own: (node: HTMLInputElement | null) => void) {
  const merged = useRef<{ ref: typeof ref; set: (node: HTMLInputElement | null) => void }>(undefined);
  if (!merged.current || merged.current.ref !== ref) {
    merged.current = { ref, set: (node) => { own(node); assignRef(ref, node); } };
  }
  return merged.current.set;
}
