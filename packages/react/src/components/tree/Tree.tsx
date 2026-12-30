import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { focusRowInView } from '../../interaction';
import { cx, isRtl, shortMeta } from '../../internal';
import { useRowWindow, WINDOW_FROM } from '../../windowing';

export type TreeNode<V extends string> = {
  value: V;
  label: ReactNode;
  /** The name typeahead matches. Needed when `label` is not a string. */
  textValue?: string;
  icon?: ReactNode;
  /** Trailing text, such as the element's kind. */
  meta?: ReactNode;
  /** A node with children is a branch; with none, or an empty array, a leaf. */
  children?: ReadonlyArray<TreeNode<V>>;
  /**
   * The one part of the row that can be selected on its own, such as the line that places it under its
   * parent in the diagram the tree outlines (decisions/0068). Alt+↑ reaches it from the row and Alt+↓
   * returns. A root's part is ignored: a root has no parent to be placed under.
   */
  part?: TreePart;
};

/** A row's selectable part: its accessible name, the product's words ("Supported by line, Goal G1 to Strategy S1"). */
export type TreePart = { label: string };

/** What a key or a menu acts on: a row, or its part. */
export type TreeTarget<V extends string> = { value: V; part: boolean };

/**
 * The row, or its part, that an element in a tree stands for: for a product's Delete key, from the key's
 * target, and for its context menu, from `useContextMenu`'s `onOpen` request (`target` and `source`). A pointer
 * is always on the row: the part is reached by keys only, so `source: 'pointer'` never gives the part.
 */
export function treeTarget<V extends string>(element: EventTarget | null, source?: 'pointer' | 'keyboard'): TreeTarget<V> | null {
  const item = element instanceof Element ? element.closest<HTMLElement>('[role="treeitem"]') : null;
  const value = item?.dataset.value;
  if (!item || value === undefined) return null;
  return { value: value as V, part: source !== 'pointer' && item.dataset.part === 'active' };
}

/** One visible row, in the order it is drawn. */
export type TreeRow<V extends string> = {
  node: TreeNode<V>;
  /** 1-based depth. */
  level: number;
  parent: V | null;
  branch: boolean;
  open: boolean;
  /** Position among its siblings, 1-based, and their count. */
  posInSet: number;
  setSize: number;
};

// Keep one cursor per level so even a deep chain fits outside the call stack.
// Visit siblings in order, descending into a node's children only when visit returns true.
function walkTree<V extends string>(
  nodes: ReadonlyArray<TreeNode<V>>,
  visit: (node: TreeNode<V>, parent: V | null, level: number, posInSet: number, setSize: number) => boolean,
) {
  const stack: { list: ReadonlyArray<TreeNode<V>>; parent: V | null; next: number }[] = [
    { list: nodes, parent: null, next: 0 },
  ];
  while (stack.length) {
    const frame = stack[stack.length - 1]!;
    if (frame.next === frame.list.length) {
      stack.pop();
      continue;
    }
    const node = frame.list[frame.next++]!;
    if (visit(node, frame.parent, stack.length, frame.next, frame.list.length) && node.children?.length) {
      stack.push({ list: node.children, parent: node.value, next: 0 });
    }
  }
}

/** The rows a tree shows for a set of open branches, in visible order. */
export function treeRows<V extends string>(nodes: ReadonlyArray<TreeNode<V>>, expanded: ReadonlySet<V>): TreeRow<V>[] {
  const rows: TreeRow<V>[] = [];
  walkTree(nodes, (node, parent, level, posInSet, setSize) => {
    const branch = !!node.children?.length;
    const open = branch && expanded.has(node.value);
    rows.push({ node, level, parent, branch, open, posInSet, setSize });
    return open;
  });
  return rows;
}

type TreeProps<V extends string> = {
  label: string;
  nodes: ReadonlyArray<TreeNode<V>>;
  /** The selected node. Selection is the application's, so it survives a rebuild. */
  selected: V | null;
  /**
   * The selected node's part is selected, not its row (decisions/0068). Set it to select a part from a
   * product's command, such as "Select Line": with the focus on that row, the focus moves to the part.
   */
  selectedPart?: boolean;
  /** A key or a click selects a row (`part` false) or a row's part (`part` true). */
  onSelect: (value: V, part: boolean) => void;
  /** Open branches. Also the application's. */
  expanded: ReadonlySet<V>;
  onExpandedChange: (expanded: Set<V>) => void;
  className?: string;
  /**
   * More visible rows than this, and only the rows in view are rendered (decisions/0043). 200
   * by default. `Infinity` renders every row, so find in page and a screen reader's browse mode
   * reach them all, at the cost of a slower tree when it is long.
   */
  windowFrom?: number;
  ref?: Ref<TreeHandle<V>>;
};

export interface TreeHandle<V extends string> {
  /**
   * Scrolls the row that shows a node into view, the least distance that shows it: the node's
   * own row, or its nearest visible ancestor's while a branch above it is closed. It moves
   * neither focus nor selection. For a selection made elsewhere, such as on a diagram.
   */
  scrollToRow: (value: V) => void;
}

const TYPEAHEAD_MS = 500;

/**
 * Single-selection tree (WAI-ARIA tree): one Tab stop. Up and Down move and select,
 * Right opens a branch or moves to its first child, Left closes it or moves to the
 * parent, Home and End, `*` opens every sibling, and typing a name moves to it. Space
 * and Enter select the focused row, and Enter still bubbles for the application's own
 * action. The mark toggles a branch without selecting it, as a double click does.
 *
 * Rows are drawn flat, with aria-level, aria-setsize and aria-posinset, so the DOM has
 * the shape of what is on screen. A tree of more than `windowFrom` (200) visible rows renders
 * only those in view, their ancestors, and spacers for the rest; the focused row and the Tab
 * stop are always rendered, and every key works on the rows that are not (decisions/0043).
 * Find in page and a screen reader's browse mode then reach only the rendered rows; its focus
 * mode, in the tree, reaches every row.
 *
 * A row below the roots can carry one `part`, such as the line into it (decisions/0068). Alt+↑ moves from the
 * row to its part and selects it, Alt+↓ back to the row. The part takes the row's place, at its level and
 * position, named by `part.label`; the other keys act from it as from its row. `selectedPart` and `onSelect`'s
 * second argument say which is selected; `treeTarget` says which a Delete key or a context menu is for.
 * Keep `nodes` stable
 * between renders: rows that did not change then do not render again.
 */
export function Tree<V extends string>({ label, nodes, selected, selectedPart = false, onSelect, expanded, onExpandedChange, className, windowFrom = WINDOW_FROM, ref: handle }: TreeProps<V>) {
  const ref = useRef<HTMLUListElement>(null);
  const rows = useMemo(() => treeRows(nodes, expanded), [nodes, expanded]);
  const indexOf = useMemo(() => new Map(rows.map((row, index) => [row.node.value, index])), [rows]);
  const parentOf = useMemo(() => {
    const map = new Map<V, V | null>();
    walkTree(nodes, (node, parent) => {
      map.set(node.value, parent);
      return true;
    });
    return map;
  }, [nodes]);

  /** The row that shows a node: itself, or its nearest visible ancestor. */
  const shown = useCallback((value: V | null): V | null => {
    let current = value;
    while (current !== null && current !== undefined) {
      if (indexOf.has(current)) return current;
      current = parentOf.get(current) ?? null;
    }
    return null;
  }, [indexOf, parentOf]);

  // While focus is in the tree, the focused row keeps the Tab stop, so Tab leaves the tree
  // from where it is. Otherwise the Tab stop shows the selection.
  const [within, setWithin] = useState<V | null>(null);
  const tabStop = (within !== null && indexOf.has(within) ? within : null) ?? shown(selected) ?? rows[0]?.node.value ?? null;

  // The row whose part stands in its place (decisions/0068): set by Alt+↑, and by a selection of a part from
  // outside, so a product's "Select Line" moves the focus there; let go by Alt+↓, a move, a click, or a
  // selection of a row.
  const [partOf, setPartOf] = useState<V | null>(selectedPart ? selected : null);
  const selection = selected === null ? null : `${selectedPart ? 'p' : 'r'}${selected}`;
  const [seen, setSeen] = useState(selection);
  if (seen !== selection) {
    setSeen(selection);
    setPartOf(selectedPart ? selected : null);
  }
  const hasPart = (row: TreeRow<V> | undefined) => !!row?.node.part && row.parent !== null;

  const latest = useRef({ expanded, onExpandedChange, onSelect });
  latest.current = { expanded, onExpandedChange, onSelect };

  // A row and its part are two elements in one place, so a screen reader announces the one that takes the
  // focus. When the focused one goes for the other, the focus follows it, never to <body>.
  // A ref is also let go while its element stays (React's development checks do that), so only an element that
  // has left the page counts.
  const lost = useRef<{ value: V; element: Element } | null>(null);
  const onLost = useCallback((value: V, element: Element) => { lost.current = { value, element }; }, []);
  useLayoutEffect(() => {
    const was = lost.current;
    if (was === null) return;
    lost.current = null;
    const active = document.activeElement;
    if (was.element.isConnected || (active && active !== document.body)) return;
    rowElement(was.value)?.focus({ preventScroll: true });
  });

  const rowElement = (value: V) => ref.current?.querySelector<HTMLElement>(`[role="treeitem"][data-value="${CSS.escape(value)}"]`);

  // A row to focus or bring into view that is not rendered yet: it is rendered, then reached.
  const [target, setTarget] = useState<{ value: V; focus: boolean } | null>(null);
  const keys = useMemo(() => rows.map((row) => row.node.value), [rows]);
  // The active part stays rendered too: its menu, opened by key, gives the focus back to it.
  const keep = [tabStop, target?.value, partOf].flatMap((value) => (value != null && indexOf.has(value) ? [indexOf.get(value)!] : []));
  const ancestors = useCallback((index: number) => {
    const chain: number[] = [];
    for (let parent = rows[index]?.parent ?? null; parent !== null; parent = rows[indexOf.get(parent)!]?.parent ?? null) chain.push(indexOf.get(parent)!);
    return chain;
  }, [rows, indexOf]);
  const view = useRowWindow({ list: ref, keys, attribute: 'data-value', keep, ancestors, enabled: rows.length > windowFrom });
  const reach = (value: V, focus: boolean) => {
    const element = rowElement(value);
    if (!element) return false;
    if (focus) focusRowInView(element);
    else element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    view.update();
    return true;
  };
  const focusRow = (value: V) => {
    if (!reach(value, true)) setTarget({ value, focus: true });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs after every render on purpose, and sets state only behind its guard
  useLayoutEffect(() => {
    if (!target) return;
    setTarget(null);
    reach(target.value, target.focus);
  });
  // One handle for the tree's life, so a `ref` that keeps it in state is set once. Its method is the latest.
  const methods = useRef<TreeHandle<V>>(null);
  methods.current = {
    scrollToRow: (value) => {
      const row = shown(value);
      if (row !== null && !reach(row, false)) setTarget({ value: row, focus: false });
    },
  };
  // The same object for a `ref` that changes too: React makes the handle again for each new `ref`, as an inline one is.
  const [stable] = useState<TreeHandle<V>>(() => ({ scrollToRow: (value) => methods.current?.scrollToRow(value) }));
  useImperativeHandle(handle, () => stable, [stable]);

  // If a branch closes over the focused row, focus moves to the branch. If new data removed the
  // row, it moves to its parent if that remains, else to the nearest row that remains, after it
  // and then before it, as they were drawn; the Tab stop only if none does. Never to <body>.
  const focused = useRef<V | null>(null);
  const previous = useRef({ keys, parentOf });
  useLayoutEffect(() => {
    const value = focused.current;
    if (value === null || indexOf.has(value)) return;
    const active = document.activeElement;
    if (active && active !== document.body && ref.current?.contains(active)) return;
    if (active && active !== document.body) { focused.current = null; return; }
    const before = previous.current;
    let replacement: V | null = null;
    if (parentOf.has(value)) replacement = shown(value);
    else {
      const parent = before.parentOf.get(value) ?? null;
      if (parent !== null && parentOf.has(parent)) replacement = shown(parent);
      else {
        const at = before.keys.indexOf(value);
        for (let i = at + 1; at >= 0 && i < before.keys.length && replacement === null; i++) if (indexOf.has(before.keys[i]!)) replacement = before.keys[i]!;
        for (let i = at - 1; i >= 0 && replacement === null; i--) if (indexOf.has(before.keys[i]!)) replacement = before.keys[i]!;
      }
    }
    replacement ??= tabStop;
    focused.current = replacement;
    if (replacement !== null) focusRow(replacement);
  });
  // What the rows were, for the rescue above when new data has removed the focused one.
  useLayoutEffect(() => {
    previous.current = { keys, parentOf };
  });

  const setOpen = useCallback((value: V, open: boolean) => {
    const { expanded: current, onExpandedChange: change } = latest.current;
    if (current.has(value) === open) return;
    const next = new Set(current);
    if (open) next.add(value); else next.delete(value);
    change(next);
  }, []);

  const toggle = useCallback((value: V) => setOpen(value, !latest.current.expanded.has(value)), [setOpen]);
  const select = useCallback((value: V) => {
    setPartOf(null);
    latest.current.onSelect(value, false);
  }, []);

  const moveTo = (index: number) => {
    const row = rows[index];
    if (!row) return;
    setPartOf(null);
    onSelect(row.node.value, false);
    focused.current = row.node.value;
    focusRow(row.node.value);
  };

  const typed = useRef({ text: '', at: 0 });
  const typeahead = (key: string, from: number) => {
    const now = Date.now();
    const text = (now - typed.current.at > TYPEAHEAD_MS ? '' : typed.current.text) + key.toLocaleLowerCase();
    typed.current = { text, at: now };
    // A repeated single letter cycles through the names that start with it.
    const query = [...text].every((c) => c === text[0]) ? text[0]! : text;
    const start = query.length === 1 ? from + 1 : from;
    for (let i = 0; i < rows.length; i++) {
      const index = (start + i) % rows.length;
      const node = rows[index]!.node;
      const name = node.textValue ?? (typeof node.label === 'string' ? node.label : '');
      if (name.toLocaleLowerCase().startsWith(query)) return index;
    }
    return null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
    const current = item ? indexOf.get(item.dataset.value as V) : undefined;
    if (current === undefined) return;
    const row = rows[current]!;
    const onPart = item!.dataset.part === 'active';
    // Alt+↑ from a row to its part, Alt+↓ back (decisions/0068). A root, or a row with no part, ignores it.
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      const value = row.node.value;
      if (event.key === 'ArrowUp' && !onPart && hasPart(row)) {
        setPartOf(value);
        focused.current = value;
        onSelect(value, true);
        event.preventDefault();
      } else if (event.key === 'ArrowDown' && onPart) {
        setPartOf(null);
        focused.current = value;
        onSelect(value, false);
        event.preventDefault();
      }
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = isRtl(ref.current);
    const key = rtl && event.key === 'ArrowRight' ? 'ArrowLeft' : rtl && event.key === 'ArrowLeft' ? 'ArrowRight' : event.key;
    let handled = true;
    if (event.key.length !== 1) typed.current.text = '';
    if (key === 'ArrowDown') moveTo(current + 1);
    else if (key === 'ArrowUp') moveTo(current - 1);
    else if (key === 'Home') moveTo(0);
    else if (key === 'End') moveTo(rows.length - 1);
    else if (key === 'ArrowRight') {
      if (row.branch && !row.open) setOpen(row.node.value, true);
      else if (row.open) moveTo(current + 1);
    } else if (key === 'ArrowLeft') {
      if (row.open) setOpen(row.node.value, false);
      else if (row.parent !== null) moveTo(indexOf.get(row.parent)!);
    } else if (key === '*') {
      const next = new Set(expanded);
      rows.filter((r) => r.parent === row.parent && r.branch).forEach((r) => next.add(r.node.value));
      if (next.size !== expanded.size) onExpandedChange(next);
    } else if (event.key === ' ' || event.key === 'Enter') {
      const chosen = row.node.value === selected && (onPart ? selectedPart : !selectedPart);
      if (!event.repeat && !chosen) onSelect(row.node.value, onPart);
      handled = event.key === ' ';
    } else if (event.key.length === 1) {
      const index = typeahead(event.key, current);
      if (index !== null && index !== current) moveTo(index);
    } else handled = false;
    if (handled) event.preventDefault();
  };

  return (
    <ul ref={ref} role="tree" aria-label={label} className={cx('datum-list', 'datum-tree', className)}
      data-windowed={view.slices ? '' : undefined} onKeyDown={onKeyDown}
      onFocus={(event) => {
        const item = (event.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
        if (!item) return;
        focused.current = item.dataset.value as V;
        setWithin(focused.current);
        // Focus on another row, however it came (Tab, Shift+Tab, a script), makes the part its row again for good,
        // so it does not stand in its row's place the next time the focus leaves the tree.
        if (partOf !== null && focused.current !== partOf) setPartOf(null);
      }}
      onBlur={(event) => {
        // Focus that leaves the tree forgets the row it was on, so the Tab stop shows the selection again: for
        // another element, and for none, as a click on a button leaves it in WebKit, which focuses no button
        // (#63). A row removed with the focus on it is not left: onLost moves the focus to the Tab stop.
        const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
        if (next ? !ref.current?.contains(next) : (event.target as Element).isConnected) {
          focused.current = null;
          setWithin(null);
        }
      }}>
      {/* One flat list of keyed rows and spacers, so a row keeps its element, and the focus, as the view moves. */}
      {(view.slices ?? [{ kind: 'rows', start: 0, end: rows.length }]).flatMap((slice) => slice.kind === 'gap'
        ? [<li key={`s${slice.start}`} className="datum-list-spacer" aria-hidden="true"
          style={{ '--datum-list-spacer-size': `${view.span(slice.start, slice.end)}px` } as CSSProperties} />]
        : rows.slice(slice.start, slice.end).map((row) => {
          const value = row.node.value;
          const part = hasPart(row);
          const partSelected = part && selectedPart && value === selected;
          // The part stands in its row's place while it is the active part and the focus is on it, or has left the
          // tree, Tab stop or not: focus that leaves for a menu opened on it (in a portal, outside the tree) must find
          // it there when it comes back. Focus on another row makes it the row again.
          const active = part && partOf === value && (within === null || within === value);
          // The part is a new element in the row's place, so the focus moving to it is announced.
          return (
            <TreeItem key={`${active ? 'p' : 'r'}${value}`} row={row} part={active ? 'active' : partSelected ? 'selected' : undefined}
              hasPart={part} selected={active ? partSelected : value === selected && !partSelected}
              tabbable={value === tabStop} onSelect={select} onToggle={toggle} onLost={onLost} />
          );
        }))}
    </ul>
  );
}

type TreeItemProps<V extends string> = {
  row: TreeRow<V>;
  /** The element stands for the row's part (`active`), or for the row while its part is selected. */
  part: 'active' | 'selected' | undefined;
  /** The row can carry a part: its toggle holds the part's drawing. */
  hasPart: boolean;
  selected: boolean;
  tabbable: boolean;
  onSelect: (value: V) => void;
  onToggle: (value: V) => void;
  /** Called as the element goes while it has the focus, so the focus can follow to what replaces it. */
  onLost: (value: V, element: Element) => void;
};

const keepFocus = (event: MouseEvent) => event.preventDefault();

const TreeItem = memo(function TreeItem<V extends string>({ row, part, hasPart, selected, tabbable, onSelect, onToggle, onLost }: TreeItemProps<V>) {
  const { node, level, branch, open, posInSet, setSize } = row;
  const value = node.value;
  // A ref's cleanup runs while the element is still in the page, so it can tell whether it had the focus.
  const watch = useCallback((element: HTMLLIElement | null) => () => {
    if (element && element === document.activeElement) onLost(value, element);
  }, [onLost, value]);
  const active = part === 'active';
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a press on the row; its keys are the tree's, on the treeitem
    <li
      ref={watch}
      role="treeitem"
      className="datum-list-item"
      data-value={value}
      data-part={part}
      aria-label={active ? node.part!.label : undefined}
      aria-level={level}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      aria-expanded={branch ? open : undefined}
      aria-selected={selected}
      tabIndex={tabbable ? 0 : -1}
      style={level > 1 ? ({ '--datum-level': level } as CSSProperties) : undefined}
      onClick={() => onSelect(node.value)}
      onDoubleClick={branch ? () => onToggle(node.value) : undefined}
    >
      <span className="datum-tree-toggle" aria-hidden="true"
        onMouseDown={branch ? keepFocus : undefined}
        onClick={branch ? (event) => { event.stopPropagation(); onToggle(node.value); } : undefined}
        onDoubleClick={branch ? (event) => event.stopPropagation() : undefined}>
        {hasPart ? <span className="datum-tree-part" /> : null}
      </span>
      {node.icon}
      <span className="datum-list-item-label">{node.label}</span>
      {node.meta ? <span className="datum-list-item-meta" {...shortMeta(node.meta)}>{node.meta}</span> : null}
    </li>
  );
}, (a, b) =>
  a.selected === b.selected && a.tabbable === b.tabbable && a.onSelect === b.onSelect && a.onToggle === b.onToggle &&
  a.part === b.part && a.hasPart === b.hasPart && a.onLost === b.onLost &&
  a.row.node === b.row.node && a.row.level === b.row.level && a.row.open === b.row.open && a.row.branch === b.row.branch &&
  a.row.posInSet === b.row.posInSet && a.row.setSize === b.row.setSize,
) as <V extends string>(props: TreeItemProps<V>) => ReactNode;
