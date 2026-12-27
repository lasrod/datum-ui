import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { focusRowInView } from '../../interaction';
import { Button } from '../button/Button';
import { Said, useSaid } from '../unavailable-with-a-reason/Reason';
import { ListBox, type ListItem } from './List';

export type ReorderableListProps<V extends string> = {
  label: string;
  /** Fixed and disabled rows stay in their slots. Other rows cannot cross them. */
  items: ReadonlyArray<ListItem<V> & { fixed?: boolean }>;
  value: V | null;
  onChange: (value: V) => void;
  /** Request a move to a zero-based final index. Return the new order in items, or keep it to refuse. */
  onMove: (value: V, toIndex: number) => void;
  moveUpLabel?: string;
  moveDownLabel?: string;
  /** The position spoken after a move, one-based and including fixed rows. */
  positionLabel?: (position: number, count: number) => string;
};

const positionOf = (position: number, count: number) => `${position} of ${count}`;

/** A short selection list. Alt+Up/Down move the focused item. The buttons move the selection. */
export function ReorderableList<V extends string>({
  label, items, value, onChange, onMove, moveUpLabel = 'Move up', moveDownLabel = 'Move down', positionLabel = positionOf,
}: ReorderableListProps<V>) {
  const root = useRef<HTMLDivElement>(null);
  const rows = () => root.current?.querySelectorAll<HTMLElement>('.datum-list > [role="option"]');
  const selected = items.findIndex((item) => item.value === value);
  const movable = (index: number) => {
    const item = items[index];
    return item && !item.disabled && !item.fixed;
  };
  const canStep = (from: number, step: number) => movable(from) && movable(from + step);
  const [said, say] = useSaid();
  const [pending, setPending] = useState<{ value: V; to: number } | null>(null);
  const request = (from: number, to: number) => {
    const item = items[from];
    if (!item || from === to) return;
    setPending({ value: item.value, to });
    say(null);
    onMove(item.value, to);
  };

  // Announce only a position the consumer has actually drawn. No optimistic order to undo on refusal.
  useLayoutEffect(() => {
    if (!pending) return;
    setPending(null);
    if (items[pending.to]?.value !== pending.value) return;
    say(positionLabel(pending.to + 1, items.length));
    const option = rows()?.[pending.to];
    if (option && document.activeElement === option) focusRowInView(option);
  }, [pending, items, positionLabel, say]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.nativeEvent.isComposing) return;
    const target = event.target as HTMLElement;
    if (!target.matches('[role="option"]')) return;
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const from = Number(target.dataset.index);
    if (!drag && canStep(from, step)) request(from, from + step);
  };

  // Capture on the grip only. A touch anywhere else can still scroll or select the row.
  const [drag, setDrag] = useState<{ pointer: number; source: V; to: number; start: number } | null>(null);
  const suppressClick = useRef(false);
  const from = drag ? items.findIndex((item) => item.value === drag.source) : -1;
  // Removing the captured grip can send lostpointercapture to the document instead of the grip.
  if (drag && !movable(from)) setDrag(null);
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick.current = true;
      setDrag(null);
    };
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, [dragging]);

  // Crossing a neighbour's centre changes the final index. Stop at a fixed row in either direction.
  const destination = (event: PointerEvent) => {
    const options = rows();
    if (!options || !drag || !movable(from)) return from;
    const box = event.currentTarget.closest('[role="listbox"]')!.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) return from;
    const step = event.clientY < drag.start ? -1 : 1;
    let to = from;
    while (canStep(to, step)) {
      const row = options[to + step]!.getBoundingClientRect();
      if ((event.clientY - (row.top + row.height / 2)) * step < 0) break;
      to += step;
    }
    return to;
  };
  const grip = (index: number, item: ListItem<V>) => {
    const enabled = canStep(index, -1) || canStep(index, 1);
    return (
      <span className="datum-list-grip" aria-hidden="true" data-movable={enabled ? '' : undefined}
        data-dragging={from === index ? '' : undefined}
        data-drop={drag && drag.to === index && index !== from ? (index < from ? 'before' : 'after') : undefined}
        onPointerDown={(event) => {
          if (drag || !event.isPrimary || event.button !== 0) return;
          suppressClick.current = false;
          if (!enabled) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          setDrag({ source: item.value, pointer: event.pointerId, to: index, start: event.clientY });
        }}
        onPointerMove={(event) => {
          if (!drag || drag.pointer !== event.pointerId) return;
          const to = destination(event);
          if (to !== from || Math.abs(event.clientY - drag.start) > 4) suppressClick.current = true;
          if (to !== drag.to) setDrag({ ...drag, to });
        }}
        onPointerUp={(event) => {
          if (!drag || drag.pointer !== event.pointerId) return;
          const to = destination(event);
          setDrag(null);
          if (from === to) return;
          suppressClick.current = true;
          request(from, to);
        }}
        onLostPointerCapture={(event) => {
          if (drag?.pointer === event.pointerId) setDrag(null);
        }}
        onPointerCancel={(event) => {
          if (drag?.pointer === event.pointerId) setDrag(null);
        }}
        onClick={(event) => {
          if (suppressClick.current) event.stopPropagation();
        }}
      />
    );
  };
  const moveButton = (step: number, text: string) => (
    <Button disabled={!canStep(selected, step)} aria-keyshortcuts={step < 0 ? 'Alt+ArrowUp' : 'Alt+ArrowDown'}
      onClick={() => {
        focusRowInView(rows()?.[selected]);
        request(selected, selected + step);
      }}>{text}</Button>
  );

  return (
    <div className="datum-reorderable-list" ref={root} onKeyDownCapture={onKeyDown}>
      <ListBox label={label} value={value} onChange={onChange}
        items={items.map((item, index) => ({ ...item, icon: <>{grip(index, item)}{item.icon}</> }))} />
      <div className="datum-list-moves">
        {moveButton(-1, moveUpLabel)}
        {moveButton(1, moveDownLabel)}
      </div>
      <Said said={said} />
    </div>
  );
}
