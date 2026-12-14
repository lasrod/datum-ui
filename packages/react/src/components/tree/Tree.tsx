import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { focusRowInView } from '../../interaction';
import { cx, isRtl } from '../../internal';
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
};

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

/** The rows a tree shows for a set of open branches, in visible order. */
export function treeRows<V extends string>(nodes: ReadonlyArray<TreeNode<V>>, expanded: ReadonlySet<V>): TreeRow<V>[] {
  const rows: TreeRow<V>[] = [];
  const walk = (list: ReadonlyArray<TreeNode<V>>, level: number, parent: V | null) => {
    list.forEach((node, index) => {
      const branch = !!node.children?.length;
      const open = branch && expanded.has(node.value);
      rows.push({ node, level, parent, branch, open, posInSet: index + 1, setSize: list.length });
      if (open) walk(node.children!, level + 1, node.value);
    });
  };
  walk(nodes, 1, null);
  return rows;
}

type TreeProps<V extends string> = {
  label: string;
  nodes: ReadonlyArray<TreeNode<V>>;
  /** The selected node. Selection is the application's, so it survives a rebuild. */
  selected: V | null;
  onSelect: (value: V) => void;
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
 * mode, in the tree, reaches every row. Keep `nodes` stable
 * between renders: rows that did not change then do not render again.
 */
export function Tree<V extends string>({ label, nodes, selected, onSelect, expanded, onExpandedChange, className, windowFrom = WINDOW_FROM, ref: handle }: TreeProps<V>) {
  const ref = useRef<HTMLUListElement>(null);
  const rows = useMemo(() => treeRows(nodes, expanded), [nodes, expanded]);
  const indexOf = useMemo(() => new Map(rows.map((row, index) => [row.node.value, index])), [rows]);
  const parentOf = useMemo(() => {
    const map = new Map<V, V | null>();
    const walk = (list: ReadonlyArray<TreeNode<V>>, parent: V | null) => list.forEach((node) => {
      map.set(node.value, parent);
      if (node.children) walk(node.children, node.value);
    });
    walk(nodes, null);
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

  const latest = useRef({ expanded, onExpandedChange, onSelect });
  latest.current = { expanded, onExpandedChange, onSelect };

  const rowElement = (value: V) => ref.current?.querySelector<HTMLElement>(`[role="treeitem"][data-value="${CSS.escape(value)}"]`);

  // A row to focus or bring into view that is not rendered yet: it is rendered, then reached.
  const [target, setTarget] = useState<{ value: V; focus: boolean } | null>(null);
  const keys = useMemo(() => rows.map((row) => row.node.value), [rows]);
  const keep = [tabStop, target?.value].flatMap((value) => (value != null && indexOf.has(value) ? [indexOf.get(value)!] : []));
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
  useLayoutEffect(() => {
    if (!target) return;
    setTarget(null);
    reach(target.value, target.focus);
  });
  useImperativeHandle(handle, () => ({
    scrollToRow: (value) => {
      const row = shown(value);
      if (row !== null && !reach(row, false)) setTarget({ value: row, focus: false });
    },
  }));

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
  const select = useCallback((value: V) => latest.current.onSelect(value), []);

  const moveTo = (index: number) => {
    const row = rows[index];
    if (!row) return;
    onSelect(row.node.value);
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
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const item = (event.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]');
    const current = item ? indexOf.get(item.dataset.value as V) : undefined;
    if (current === undefined) return;
    const row = rows[current]!;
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
      if (!event.repeat && row.node.value !== selected) onSelect(row.node.value);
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
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !ref.current?.contains(event.relatedTarget as Node)) {
          focused.current = null;
          setWithin(null);
        }
      }}>
      {/* One flat list of keyed rows and spacers, so a row keeps its element, and the focus, as the view moves. */}
      {(view.slices ?? [{ kind: 'rows', start: 0, end: rows.length }]).flatMap((slice) => slice.kind === 'gap'
        ? [<li key={`s${slice.start}`} className="datum-list-spacer" aria-hidden="true"
          style={{ '--datum-list-spacer-size': `${view.span(slice.start, slice.end)}px` } as CSSProperties} />]
        : rows.slice(slice.start, slice.end).map((row) => (
          <TreeItem key={`r${row.node.value}`} row={row} selected={row.node.value === selected}
            tabbable={row.node.value === tabStop} onSelect={select} onToggle={toggle} />
        )))}
    </ul>
  );
}

type TreeItemProps<V extends string> = {
  row: TreeRow<V>;
  selected: boolean;
  tabbable: boolean;
  onSelect: (value: V) => void;
  onToggle: (value: V) => void;
};

const keepFocus = (event: MouseEvent) => event.preventDefault();

const TreeItem = memo(function TreeItem<V extends string>({ row, selected, tabbable, onSelect, onToggle }: TreeItemProps<V>) {
  const { node, level, branch, open, posInSet, setSize } = row;
  return (
    <li
      role="treeitem"
      className="datum-list-item"
      data-value={node.value}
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
        onDoubleClick={branch ? (event) => event.stopPropagation() : undefined} />
      {node.icon}
      <span className="datum-list-item-label">{node.label}</span>
      {node.meta ? <span className="datum-list-item-meta">{node.meta}</span> : null}
    </li>
  );
}, (a, b) =>
  a.selected === b.selected && a.tabbable === b.tabbable && a.onSelect === b.onSelect && a.onToggle === b.onToggle &&
  a.row.node === b.row.node && a.row.level === b.row.level && a.row.open === b.row.open && a.row.branch === b.row.branch &&
  a.row.posInSet === b.row.posInSet && a.row.setSize === b.row.setSize,
) as <V extends string>(props: TreeItemProps<V>) => ReactNode;
