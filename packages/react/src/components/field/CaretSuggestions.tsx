import { useCallback, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayPosition } from 'react-aria/useOverlayPosition';
import { useOverlayRoot } from '../../DatumRoot';
import { assignRef } from '../../internal';
import { OVERLAY_OFFSET } from '../../trigger';

export type CaretSuggestions = {
  /** The character that starts a reference, for example "[". */
  trigger: string;
  /** Match against the label. A string is both the label and the text inserted. */
  items: ReadonlyArray<string | { label: string; text: string }>;
  /** The plain text that replaced the trigger and query. The field's onChange receives the full value. */
  onInsert?: (text: string) => void;
  countLabel?: (count: number) => string;
};

type Query = { start: number; end: number; value: string; active: number };

// A textarea has no DOM range for its caret. Lay out the same text at its inner width, including
// the suffix (which can wrap the word at the caret). A final empty line needs a character of its own.
function caretRect(area: HTMLTextAreaElement) {
  const box = area.getBoundingClientRect();
  const style = getComputedStyle(area);
  const mirror = document.createElement('div');
  mirror.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box';
  for (const prop of ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'line-height', 'letter-spacing',
    'word-spacing', 'text-indent', 'text-transform', 'text-align', 'white-space', 'word-break', 'overflow-wrap',
    'line-break', 'direction', 'tab-size', 'padding']) {
    mirror.style.setProperty(prop, style.getPropertyValue(prop));
  }
  mirror.lang = area.closest('[lang]')?.getAttribute('lang') ?? '';
  mirror.style.width = `${area.clientWidth}px`;
  const text = mirror.appendChild(document.createTextNode(area.value + '\u200b'));
  document.body.append(mirror);
  const range = document.createRange();
  range.setStart(text, area.selectionStart);
  range.collapse(true);
  const caret = range.getBoundingClientRect?.();
  mirror.remove();
  if (!caret) return box;
  const height = parseFloat(style.lineHeight) || caret.height;
  const top = caret.top - (height - caret.height) / 2 - area.scrollTop;
  return new DOMRect(box.left + area.clientLeft + caret.left - area.scrollLeft,
    box.top + area.clientTop + Math.max(0, Math.min(top, area.clientHeight - height)), 1, height);
}

type Props = ComponentPropsWithRef<'textarea'> & { suggestions: CaretSuggestions; labelId: string };

export function SuggestTextarea({ suggestions, labelId, ref, onInput, onSelect, onKeyDown, onBlur,
  onCompositionStart, onCompositionEnd, ...props }: Props) {
  const root = useOverlayRoot();
  const field = useRef<HTMLTextAreaElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const setField = useCallback((node: HTMLTextAreaElement | null) => {
    field.current = node;
    assignRef(ref, node);
  }, [ref]);
  const composing = useRef(false);
  const composingQuery = useRef<number | null>(null);
  const inserting = useRef(false);
  const [query, setQuery] = useState<Query | null>(null);
  const { trigger, items, countLabel } = suggestions;
  const listId = `${props.id}-suggestions`;
  const locked = props.disabled || props.readOnly;
  const current = query && !locked && (props.value === undefined || props.value === query.value)
    && query.value.startsWith(trigger, query.start) ? query : null;
  const needle = current?.value.slice(current.start + trigger.length, current.end).toLocaleLowerCase();
  const matches = needle === undefined ? [] : items.map((item) => typeof item === 'string' ? { label: item, text: item } : item)
    .filter((item) => item.label.toLocaleLowerCase().includes(needle));
  const open = matches.length > 0;
  const active = Math.min(current?.active ?? 0, matches.length - 1);

  const update = (area: HTMLTextAreaElement, data: string | null) => {
    if (inserting.current || composing.current || locked) return;
    const { value, selectionStart: end, selectionEnd } = area;
    const start = value.slice(0, end).lastIndexOf(trigger);
    // A dismissed reference stays literal until another trigger is typed.
    if (!current && composingQuery.current !== start && !value.slice(Math.max(0, end - (data?.length ?? trigger.length)), end).includes(trigger)) return;
    if (!trigger || start < 0 || end !== selectionEnd || value.slice(start, end).includes('\n')) {
      setQuery(null);
      return;
    }
    setQuery({ start, end, value, active: 0 });
  };

  const { overlayProps, updatePosition } = useOverlayPosition({
    targetRef: field, overlayRef: popup, isOpen: open, onClose: null,
    getTargetRect: () => caretRect(field.current!), placement: 'bottom start', offset: OVERLAY_OFFSET, containerPadding: 8,
  });
  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const scroll = (event: Event) => {
      if (event.target === field.current || (event.target instanceof Node && event.target.contains(field.current))) updatePosition();
    };
    document.addEventListener('scroll', scroll, true);
    return () => document.removeEventListener('scroll', scroll, true);
  }, [open, current?.end, current?.value, updatePosition]);

  useLayoutEffect(() => {
    const list = popup.current;
    const row = list?.querySelector<HTMLElement>('[data-active]');
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
  }, [active, matches.length]);

  const choose = (text: string) => {
    const area = field.current;
    if (!area || composing.current || !current || area.value !== current.value) return;
    setQuery(null);
    inserting.current = true;
    try {
      area.setSelectionRange(current.start, current.end);
      // A native edit keeps browser undo. setRangeText needs its own input event.
      if (!document.execCommand?.('insertText', false, text)) {
        area.setRangeText(text, current.start, current.end, 'end');
        area.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } finally {
      inserting.current = false;
    }
    suggestions.onInsert?.(text);
  };

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { key } = event;
    if (current && !composing.current && !event.nativeEvent.isComposing && event.keyCode !== 229
      && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
      && (key === 'Escape' || (open && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(key)))) {
      event.preventDefault();
      event.stopPropagation();
      if (key === 'Escape') setQuery(null);
      else if (key === 'Enter' || key === 'Tab') choose(matches[active]!.text);
      else setQuery({ ...current, active: (active + (key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length });
      return;
    }
    onKeyDown?.(event);
  };

  return (
    <>
      <textarea {...props} ref={setField} aria-autocomplete="list" aria-haspopup="listbox"
        aria-controls={open ? listId : undefined} aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onKeyDown={keyDown}
        onInput={(event) => {
          const input = event.nativeEvent as InputEvent;
          if (input.isComposing) setQuery(null);
          else {
            update(event.currentTarget, input.data);
            composingQuery.current = null;
          }
          onInput?.(event);
        }}
        onCompositionStart={(event) => {
          composing.current = true;
          composingQuery.current = current?.start ?? null;
          setQuery(null);
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          // Firefox says the words are done before it says the value changed. The owner of a controlled value does not
          // have them yet, and drawing now would put its old value back over them: the input event that follows does it.
          if (props.value === undefined || props.value === event.currentTarget.value) {
            update(event.currentTarget, event.data);
            composingQuery.current = null;
          }
          onCompositionEnd?.(event);
        }}
        onSelect={(event) => {
          const area = event.currentTarget;
          if (current && (area.selectionStart !== current.end || area.selectionEnd !== current.end)) setQuery(null);
          onSelect?.(event);
        }}
        onBlur={(event) => { setQuery(null); onBlur?.(event); }} />
      <span className="datum-visually-hidden" role="status">{current
        ? countLabel?.(matches.length) ?? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : null}</span>
      {open && createPortal(
        <div {...root} {...overlayProps} ref={popup} className="datum-popover" data-kind="listbox" data-caret="" data-react-aria-top-layer="">
          <div className="datum-select-list" role="listbox" id={listId} aria-labelledby={labelId} lang={props.lang}>
            {matches.map(({ label, text }, index) => (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- textarea keeps focus and handles the keys
              <div key={index} id={`${listId}-${index}`} role="option" className="datum-select-option"
                aria-selected={index === active} data-active={index === active ? '' : undefined}
                onMouseDown={(event) => event.preventDefault()} onClick={() => choose(text)}>
                <span className="datum-select-option-label">{label}</span>
              </div>
            ))}
          </div>
        </div>, document.body)}
    </>
  );
}
