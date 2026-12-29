import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { Button } from '../button/Button';
import { Panel } from '../../components/panel-and-section/PanelAndSection';
import { PropertyGrid, PropertyRow } from '../../components/property-grid/PropertyGrid';
import { ToolbarSpacer } from '../../components/toolbar/Toolbar';
import { Tooltip } from '../../components/tooltip/Tooltip';
import { Tabs } from '../../components/tabs/Tabs';
import { tabbables } from '../../interaction';
import { Rail, Splitter } from '../../components/splitter-and-rail/Splitter';
import { cx } from '../../internal';
import { SectionMemory, SectionMemoryContext } from '../../sectionMemory';

export type WorkspaceDockId = 'start' | 'end' | 'bottom';
export type WorkspaceTier = 'wide' | 'medium' | 'narrow';

/** One view in a dock: a tab when the dock holds several, the whole dock when it holds one. */
export interface WorkspaceView {
  id: string;
  /** Its tab and its rail button. Put a count in it, "Diagnostics (2)", so both say it. */
  label: ReactNode;
  /** A heading for the view, such as its subject. Alone in a dock, it defaults to the dock's name. */
  title?: ReactNode;
  /** The region's accessible name when the title is a subject, e.g. "Inspector: Ego vehicle". */
  regionLabel?: string;
  /** Controls for the view, in its header beside Hide. */
  actions?: ReactNode;
  /** Stays in view below the scrolling body: commit actions, view preferences. */
  footer?: ReactNode;
  content: ReactNode;
  /**
   * The view's name inside a sentence, for its own Hide and seam in a stacked dock: "Hide case
   * explorer". Defaults to the label when that is text, and to the dock's name when it is not.
   */
  nameInText?: string;
  /** Its smallest size along a stacked dock, in rem. Default 8, or the CSS's. */
  min?: number;
}

export interface WorkspaceDock {
  /** Its title, tab list, rail and View menu entry, e.g. "Outliner". */
  name: string;
  /** The name inside a sentence, where a language changes it: "Hide bottom dock". Defaults to `name`. */
  nameInText?: string;
  views: WorkspaceView[];
  /**
   * How a dock shows several views. `tabs` (default) shows one at a time. `stacked` shows them
   * all along the dock, divided by splitters, each with its own header and Hide. Stacked is for
   * the wide tier: narrower, the views are tabs, as they are when docks merge.
   */
  arrangement?: 'tabs' | 'stacked';
  /** The view shown when the dock has several as tabs. Without it the dock keeps its own. */
  activeView?: string;
  onActiveViewChange?: (id: string) => void;
  /** Its smallest size in rem: a width at the side, a height at the bottom. */
  min: number;
  /** Hide in the dock's header, and the opening icon on its rail. */
  icons: { hide: ReactNode; show: ReactNode };
  /** On the dock's block, for the composition's own hooks. */
  className?: string;
}

/** Which docks are open, and the sizes people chose, in rem. Null or absent: the size the CSS gives. */
export interface WorkspaceLayout {
  open: Record<WorkspaceDockId, boolean>;
  size: Partial<Record<WorkspaceDockId, number | null>>;
  /** The views hidden in a stacked dock, by id. The others share the dock. */
  hidden?: string[];
  /**
   * The sizes people chose along a stacked dock, in rem, by view id. Null or absent: an equal
   * share. The last view showing takes what is left, whatever it has here.
   */
  viewSize?: Record<string, number | null>;
}

export interface WorkspaceChange {
  dock: WorkspaceDockId;
  kind: 'open' | 'close' | 'resize' | 'reset';
  /** The view in a stacked dock that was hidden, shown or resized. Absent: the dock itself. */
  view?: string;
}

/** A view in a stacked dock that has a seam after it, as measured. */
export interface WorkspaceViewMeasure {
  id: string;
  name: string;
  size: number;
  min: number;
  max: number;
}

/** What the grid gave each dock this tier shows, in rem, measured rather than requested. */
export interface WorkspaceMeasure {
  tier: WorkspaceTier;
  /**
   * The docks this tier shows, in order, by the id whose layout they use: at the medium tier the
   * side docks are one, under `end`, and at the narrow tier every view is under `bottom`.
   */
  docks: Array<{
    id: WorkspaceDockId;
    name: string;
    open: boolean;
    size: number;
    min: number;
    max: number;
    /**
     * The dock takes its content's height and cannot be sized, as at the narrow tier in a short workspace: it has no
     * splitter, and `min` and `max` are its `size` (#353).
     */
    fitsContent?: true;
    /**
     * The views this tier puts in the dock, in order, and whether each shows now: its dock is
     * open, and it is the selected tab, a stacked view that is not hidden, or the only view.
     */
    views: Array<{ id: string; shown: boolean }>;
    /** An open stacked dock: the views that can be resized, in order. The last one showing takes the rest. */
    resizable?: WorkspaceViewMeasure[];
  }>;
  /** The centre surface, net of any bars above and below it. */
  centre: { inline: number; block: number };
}

export interface WorkspaceHandle {
  /** Moves focus into a dock after the next render: its selected tab or Hide, or its rail when closed. */
  focus: (dock: WorkspaceDockId) => void;
  /**
   * Shows a view wherever this tier holds it, for a product's View menu: opens its dock, and
   * selects its tab or shows it in a stack. It goes through `onLayoutChange` and
   * `onActiveViewChange`, as the rail and the tab do, and does not move focus.
   */
  showView: (view: string) => void;
  /**
   * Hides a view that shows: a stacked view goes to its rail, and the last one showing, a selected
   * tab or an only view closes its dock, as Hide does. A tab that is not selected is left alone.
   */
  hideView: (view: string) => void;
}

export interface WorkspaceCopy {
  hide: (name: string) => string;
  show: (name: string) => string;
  resize: (name: string) => string;
  splitterHint: string;
  /** A splitter's size, said by a screen reader, from the size in rem, rounded. */
  splitterValue: (rem: number) => string;
  /** The side docks as one, at the medium tier. */
  sideDock: string;
  sideDockInText: string;
}

const COPY: WorkspaceCopy = {
  hide: (name) => `Hide ${name}`,
  show: (name) => `Show ${name}`,
  resize: (name) => `Resize ${name}`,
  splitterHint: 'Drag to resize. Double-click to reset.',
  splitterValue: (rem) => `${rem} rem`,
  sideDock: 'Side dock',
  sideDockInText: 'side dock',
};

export type WorkspaceProps = {
  /** Names the centre region, e.g. "Viewport". */
  centreLabel: string;
  /** The work surface. A canvas in it at position: absolute; inset: 0 follows its size. */
  children: ReactNode;
  /** Bars above and below the surface, in the same block: a playback strip. */
  centreHeader?: ReactNode;
  centreFooter?: ReactNode;
  start?: WorkspaceDock;
  end?: WorkspaceDock;
  bottom?: WorkspaceDock;
  layout: WorkspaceLayout;
  onLayoutChange: (next: WorkspaceLayout, change: WorkspaceChange) => void;
  /** `centre` runs the bottom dock between the side docks; `full` runs it under them. */
  bottomSpan?: 'centre' | 'full';
  /** What the centre surface keeps, in rem. Defaults 36 wide, 24 at the medium tier, 13 tall. */
  centreMin?: { inline?: number; inlineMedium?: number; block?: number };
  /** The bottom dock's minimum at the narrow tier, where it holds every view. Default 18rem, or the CSS's. */
  stackedMin?: number;
  /** Widths in rem at which the layout changes. Default 70 (both side docks) and 44 (one). */
  tiers?: { wide: number; medium: number };
  onMeasure?: (measure: WorkspaceMeasure) => void;
  /** The surface's size in CSS pixels, and the device pixel ratio, for a canvas's backing store. */
  onCentreSize?: (size: { inline: number; block: number; dpr: number }) => void;
  copy?: Partial<WorkspaceCopy>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<WorkspaceHandle>;
};

/** A dock as one tier shows it: one product dock, or several merged into one. */
interface Host {
  id: WorkspaceDockId;
  name: string;
  nameInText: string;
  views: WorkspaceView[];
  arrangement?: 'tabs' | 'stacked';
  activeView?: string;
  onActiveViewChange?: (id: string) => void;
  min: number;
  icons: { hide: ReactNode; show: ReactNode };
  className?: string;
  /** Holds the views of several docks at this tier. */
  merged?: boolean;
}

type Position = 'start' | 'end' | 'bottom';
type Arrangement = Partial<Record<Position, Host>>;

const asHost = (id: WorkspaceDockId, dock: WorkspaceDock): Host => ({ ...dock, id, nameInText: dock.nameInText ?? dock.name });

/**
 * Merges docks that no longer fit beside the centre. The end dock leads, because it usually
 * holds the subject's properties, which a tier opens on; then the start dock, then the bottom.
 */
function merge(id: WorkspaceDockId, docks: Array<[WorkspaceDockId, WorkspaceDock | undefined]>, name: () => [string, string]): Host | undefined {
  const present = docks.filter((entry): entry is [WorkspaceDockId, WorkspaceDock] => !!entry[1]);
  const host = present.find(([dockId]) => dockId === id) ?? present[0];
  if (!host) return undefined;
  const merged = asHost(host[0], host[1]);
  if (present.length === 1) return merged;
  const [title, inText] = name();
  return { ...merged, name: title, nameInText: inText, views: present.flatMap(([, dock]) => dock.views), merged: true };
}

/** Below the wide tier a dock's views are tabs, whether or not it merged with another. */
const asTabs = (host: Host | undefined): Host | undefined => host && { ...host, arrangement: 'tabs' };

function arrange(tier: WorkspaceTier, docks: Pick<WorkspaceProps, 'start' | 'end' | 'bottom'>, copy: WorkspaceCopy): Arrangement {
  const { start, end, bottom } = docks;
  if (tier === 'wide') {
    return { start: start && asHost('start', start), end: end && asHost('end', end), bottom: bottom && asHost('bottom', bottom) };
  }
  if (tier === 'medium') {
    const side = merge('end', [['end', end], ['start', start]], () => [copy.sideDock, copy.sideDockInText]);
    return { [side?.id === 'start' ? 'start' : 'end']: asTabs(side), bottom: asTabs(bottom && asHost('bottom', bottom)) };
  }
  const all = merge('bottom', [['end', end], ['start', start], ['bottom', bottom]], () =>
    bottom ? [bottom.name, bottom.nameInText ?? bottom.name] : [copy.sideDock, copy.sideDockInText]);
  return { bottom: asTabs(all) };
}

/** Where focus goes when a tier change removes it, in order: the subject, then a view. */
const RESCUE = ['[data-tier-focus]', '[role="tab"][aria-selected="true"]', '.datum-quantity-input', '.datum-input', '.datum-list-item[tabindex="0"]', '[data-workspace-show]', '.datum-button[tabindex="0"]'];
/** What the workspace puts in a dock itself: the rest of a dock's Tab stops are its view's, the same at every tier. */
const ITS_HIDE = '[data-workspace-hide], [data-workspace-hide-view]';
const ITS_TAB = '.datum-workspace-tabs > .datum-tabs-bar [role="tab"]';
const ITS_OWN = `${ITS_HIDE}, ${ITS_TAB}, .datum-workspace-tabs > .datum-tab-panel`;
const controlsOf = (box: Element) => tabbables(box).filter((element) => !element.matches(ITS_OWN));
/** What had the focus in a dock: a view's control, by its place among the view's Tab stops, the tab, or Hide. */
interface Held { view: string; on: 'control' | 'tab' | 'hide'; index: number; element: Element }

/** A text field drawn anew keeps its caret or selection, where it holds the same text. The old one still says where. */
function sameCaret(from: Element, to: Element) {
  const isText = (element: Element): element is HTMLInputElement | HTMLTextAreaElement => element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
  if (from === to || !isText(from) || !isText(to) || from.selectionStart === null || to.selectionStart === null) return;
  const { value, selectionStart, selectionEnd, selectionDirection } = from;
  const give = () => {
    if (to.value !== value) return false;
    to.setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
    return true;
  };
  // A quantity shows its decimals until it has the focus, and what was typed after: 267.0, then 267 (#386).
  if (!give()) requestAnimationFrame(() => { if (document.activeElement === to) give(); });
}

/** Focus in an overlay counts as inside: an overlay is portalled out of the workspace. */
const OVERLAYS = '.datum-popover, .datum-dialog-scrim';

interface Box { size: number; min: number }
interface Measured {
  /** `fits`: the CSS gives the dock its content's height and hides its splitter. */
  docks: Partial<Record<WorkspaceDockId, Box & { fits?: true }>>;
  /** The views showing in stacked docks, by id, along their dock. */
  views: Record<string, Box>;
  surface: { inline: number; block: number; minInline: number; minBlock: number };
}
const NOTHING: Measured = { docks: {}, views: {}, surface: { inline: 0, block: 0, minInline: 0, minBlock: 0 } };

const remOf = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const round = (value: number) => Math.round(value * 100) / 100;
/** A stacked view's minimum along its dock, in rem, when the CSS gives none to read. */
const VIEW_MIN = 8;
/** An element of this workspace, not of one nested inside it. */
const byAttribute = (root: Element, attribute: string, value: string) =>
  [...root.querySelectorAll<HTMLElement>(`[${attribute}]`)]
    .find((element) => element.getAttribute(attribute) === value && element.closest('.datum-workspace') === root);
const STACK_VIEWS = ':scope > .datum-workspace-dock > .datum-workspace-stack > .datum-workspace-stack-view';
const lengthOf = (value: string, rem: number) => {
  const px = parseFloat(value);
  return Number.isFinite(px) ? px / rem : NaN;
};

/**
 * A centre surface with docks at its start, end and bottom (decisions/0022). Which docks are
 * open and their sizes come from the application and go back through `onLayoutChange`, so each
 * product keeps its own persistence. The component draws the docks' headers with Hide, the
 * splitters on the seams, and the rails a closed dock leaves.
 *
 * Panels ask, the grid decides: a size someone chose is a track's maximum, so the centre keeps
 * its minimum, and each splitter states what was measured. The layout follows the width the
 * workspace has, in rem: wide, both side docks; medium, one side dock holding both as tabs; narrow,
 * one dock below holding every view. Nothing is removed at any tier.
 *
 * A dock with `arrangement: 'stacked'` shows its views along its length at the wide tier, each
 * a block with its own header and Hide, with a splitter on each seam (decisions/0024). A hidden
 * view leaves a rail in its place; hiding the last one closes the dock.
 */
export function Workspace({
  centreLabel,
  children,
  centreHeader,
  centreFooter,
  start,
  end,
  bottom,
  layout,
  onLayoutChange,
  bottomSpan = 'centre',
  centreMin,
  stackedMin,
  tiers = { wide: 70, medium: 44 },
  onMeasure,
  onCentreSize,
  copy: copyProp,
  className,
  style,
  ref,
}: WorkspaceProps) {
  const copy = { ...COPY, ...copyProp };
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const [tier, setTier] = useState<WorkspaceTier>('wide');
  const [measured, setMeasured] = useState<Measured>(NOTHING);
  const [ownViews, setOwnViews] = useState<Partial<Record<WorkspaceDockId, string>>>({});
  const [mergedViews, setMergedViews] = useState<string[]>([]);
  const hadFocus = useRef(false);
  const held = useRef<Held | null>(null);
  // What a tier change put on the button that stands for a view, for the next change to give back (#200).
  const standIn = useRef<{ element: Element; was: Held } | null>(null);
  const arranged = arrange(tier, { start, end, bottom }, copy);
  const hosts = (['start', 'end', 'bottom'] as const).flatMap((position) => {
    const host = arranged[position];
    return host ? [{ position, host }] : [];
  });
  const isOpen = (host: Host) => layout.open[host.id];
  const isStacked = (host: Host) => host.arrangement === 'stacked' && host.views.length > 1;
  /** The views a stacked dock shows. One always shows: an open dock is never empty. */
  const shownOf = (host: Host) => {
    const shown = host.views.filter((view) => !layout.hidden?.includes(view.id));
    return shown.length > 0 ? shown : host.views.slice(0, 1);
  };
  // What is hidden, as it is drawn: a view that shows only because every view of its dock was
  // listed is not hidden, so the next change does not hide it.
  const hiddenNow = () => {
    const kept = hosts.flatMap(({ host }) => (isStacked(host) && host.views.every((view) => layout.hidden?.includes(view.id)) ? host.views.slice(0, 1) : []));
    return (layout.hidden ?? []).filter((id) => !kept.some((view) => view.id === id));
  };
  const viewName = (host: Host, view: WorkspaceView) => view.nameInText ?? (typeof view.label === 'string' ? view.label : host.nameInText);
  const axisOf = (position: Position) => (position === 'bottom' ? 'block' : 'inline');

  // The tier, from the width the workspace actually has: a comparison column is narrower
  // than the window. Because a tier change remounts regions, note whether focus was inside, and where.
  const { wide, medium } = tiers;
  // What each view's sections were, for the ones drawn at the next tier.
  const memories = useRef(new Map<string, SectionMemory>());
  const memoryOf = (view: string) => {
    const known = memories.current.get(view) ?? new SectionMemory();
    memories.current.set(view, known);
    return known;
  };
  const leaving = useRef<(next: WorkspaceTier) => void>(() => {});
  // The view that has the focus goes with it: it is the one chosen where it is next, if that is open (#153).
  leaving.current = (next) => {
    if (next === tier) return;
    memories.current.forEach((memory) => memory.hold());
    held.current = heldNow();
    const view = held.current?.view;
    const to = Object.values(arrange(next, { start, end, bottom }, copy)).find((host) => host?.views.some((other) => other.id === view));
    if (view !== undefined && to && isOpen(to) && !isStacked(to) && activeOf(to) !== view) select(to, view);
  };
  function heldNow(): Held | null {
    const active = document.activeElement;
    const from = hosts.find(({ host }) => (dockElement(host.id) ?? railElement(host.id))?.contains(active))?.host;
    if (!active || !from) return null;
    // A rail button holds the focus for its view.
    const view = !isOpen(from) ? (active as HTMLElement).dataset.workspaceRailView
      : isStacked(from) ? active.closest<HTMLElement>('.datum-workspace-stack-view, .datum-workspace-stack > .datum-rail')?.dataset.view
        : activeOf(from);
    if (view === undefined) return null;
    if (standIn.current?.element === active && standIn.current.was.view === view) return standIn.current.was;
    const box = boxOf(from, view);
    return {
      view,
      on: active.matches(ITS_HIDE) ? 'hide' : active.matches(ITS_TAB) ? 'tab' : 'control',
      index: box ? controlsOf(box).indexOf(active as HTMLElement) : -1,
      element: active,
    };
  }
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const width = element.getBoundingClientRect().width / remOf();
      const active = document.activeElement;
      hadFocus.current = element.contains(active) || !!active?.closest(OVERLAYS);
      if (width <= 0) return;
      const next = width >= wide ? 'wide' : width >= medium ? 'medium' : 'narrow';
      leaving.current(next);
      setTier(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wide, medium]);

  // A tier change that dropped focus on <body>, or left it on an element React now uses for another view,
  // hands it on, if it was inside at the time: to the same control of the same view, else that view's
  // subject or first control, else what stands for the view (its tab, Hide or rail button). Where no view
  // had it, to the first of RESCUE.
  useEffect(() => {
    memories.current.forEach((memory) => memory.release());
    const was = held.current;
    held.current = null;
    if (!hadFocus.current) return;
    const found = was && holding(was.view);
    const box = found && (isStacked(found.host) || activeOf(found.host) === was.view) ? boxOf(found.host, was.view) : undefined;
    const strayed = !!found && document.activeElement === was.element && !box?.contains(was.element);
    if (document.activeElement !== document.body && !strayed) return;
    if (found) {
      const controls = box && was.on === 'control' ? controlsOf(box) : [];
      const same = controls[was.index];
      const kept = same?.tagName === was.element.tagName ? same : undefined;
      const inside = kept
        ?? (was.on === 'control' ? box?.querySelector<HTMLElement>('[data-tier-focus]') ?? controls[0] : undefined)
        ?? (was.on === 'hide' ? box?.querySelector<HTMLElement>(ITS_HIDE) : undefined);
      const target = inside ?? standsFor(found.host.id, was.view);
      if (target) {
        standIn.current = inside ? null : { element: target, was };
        target.focus();
        if (kept) sameCaret(was.element, kept);
        return;
      }
    }
    for (const selector of RESCUE) {
      const target = root.current?.querySelector<HTMLElement>(selector);
      if (target) {
        target.focus();
        return;
      }
    }
  }, [tier]); // eslint-disable-line react-hooks/exhaustive-deps

  // What each region measures, read from the regions rather than from what was asked for:
  // the grid may have given a dock less. Every region is observed, not only the frame,
  // because a region can change size while the frame does not.
  const regionKey = hosts.map(({ position, host }) =>
    `${position}:${host.id}:${isOpen(host)}:${isStacked(host) ? shownOf(host).map((view) => view.id).join(',') : ''}`).join(' ');
  const centreSize = useRef(onCentreSize);
  centreSize.current = onCentreSize;
  const fallbackMin = useRef<Partial<Record<WorkspaceDockId, number>>>({});
  fallbackMin.current = Object.fromEntries(hosts.map(({ host }) => [host.id, tier === 'narrow' ? stackedMin ?? 18 : host.min]));
  const viewMin = useRef<Record<string, number>>({});
  viewMin.current = Object.fromEntries(hosts.flatMap(({ host }) => host.views.map((view) => [view.id, view.min ?? VIEW_MIN])));
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    let reported = '';
    const measure = () => {
      const rem = remOf();
      const docks: Measured['docks'] = {};
      element.querySelectorAll<HTMLElement>(':scope > .datum-workspace-dock').forEach((dock) => {
        const id = dock.dataset.dock as WorkspaceDockId;
        const block = id === 'bottom' || dock.parentElement?.dataset.tier === 'narrow';
        const box = dock.getBoundingClientRect();
        const style = getComputedStyle(dock);
        const min = lengthOf(block ? style.minHeight : style.minWidth, rem);
        const splitter = element.querySelector(`:scope > .datum-splitter[data-dock="${id}"]`);
        docks[id] = {
          size: round((block ? box.height : box.width) / rem),
          min: round(Number.isFinite(min) ? min : fallbackMin.current[id] ?? 0),
          ...(splitter && getComputedStyle(splitter).display === 'none' ? { fits: true as const } : {}),
        };
      });
      const views: Measured['views'] = {};
      element.querySelectorAll<HTMLElement>(STACK_VIEWS).forEach((view) => {
        const id = view.dataset.view ?? '';
        const block = view.parentElement?.dataset.axis !== 'inline';
        const box = view.getBoundingClientRect();
        const style = getComputedStyle(view);
        const min = lengthOf(block ? style.minHeight : style.minWidth, rem);
        views[id] = { size: round((block ? box.height : box.width) / rem), min: round(Number.isFinite(min) ? min : viewMin.current[id] ?? VIEW_MIN) };
      });
      const area = surface.current;
      const box = area?.getBoundingClientRect();
      const style = area ? getComputedStyle(area) : null;
      const next: Measured = {
        docks,
        views,
        surface: {
          inline: round((box?.width ?? 0) / rem),
          block: round((box?.height ?? 0) / rem),
          minInline: round(lengthOf(style?.minWidth ?? '', rem) || 0),
          minBlock: round(lengthOf(style?.minHeight ?? '', rem) || 0),
        },
      };
      setMeasured((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
      if (box && centreSize.current) {
        const size = { inline: box.width, block: box.height, dpr: window.devicePixelRatio || 1 };
        const key = `${size.inline}x${size.block}@${size.dpr}`;
        if (key !== reported) {
          reported = key;
          centreSize.current(size);
        }
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll(`:scope > .datum-workspace-dock, :scope > .datum-workspace-centre > .datum-workspace-surface, ${STACK_VIEWS}`).forEach((region) => observer.observe(region));
    return () => observer.disconnect();
  }, [regionKey, tier]);

  // Each dock may grow only by what the centre can give up.
  const spare = {
    inline: Math.max(0, measured.surface.inline - measured.surface.minInline),
    block: Math.max(0, measured.surface.block - measured.surface.minBlock),
  };
  const boundsOf = (position: Position, host: Host) => {
    const box = measured.docks[host.id];
    const size = box?.size ?? 0;
    if (box?.fits) return { size, min: size, max: size, fitsContent: true as const };
    const min = box?.min ?? fallbackMin.current[host.id] ?? 0;
    return { size, min, max: size + spare[axisOf(position)] };
  };

  // A seam moves the end of the view before it, so that view may grow only by what the views
  // after it that flex can give up: the last one showing, and any that nobody has sized.
  const flexes = (host: Host, view: WorkspaceView) => {
    const shown = shownOf(host);
    return shown[shown.length - 1] === view || (layout.viewSize?.[view.id] ?? null) === null;
  };
  const viewBoxOf = (view: WorkspaceView) => measured.views[view.id] ?? { size: 0, min: view.min ?? VIEW_MIN };
  const viewBoundsOf = (host: Host, view: WorkspaceView) => {
    const shown = shownOf(host);
    const { size, min } = viewBoxOf(view);
    const give = shown.slice(shown.indexOf(view) + 1).filter((other) => flexes(host, other))
      .reduce((sum, other) => sum + Math.max(0, viewBoxOf(other).size - viewBoxOf(other).min), 0);
    return { size, min, max: round(size + give) };
  };
  const showsNow = (host: Host, view: WorkspaceView) => isOpen(host)
    && (isStacked(host) ? shownOf(host).includes(view) : host.views.length === 1 || activeOf(host) === view.id);
  /** The views with a seam after them: all that show but the last. */
  const sizable = (host: Host) => (isStacked(host) && isOpen(host) ? shownOf(host).slice(0, -1) : []);

  const measure: WorkspaceMeasure = {
    tier,
    docks: hosts.map(({ position, host }) => ({
      id: host.id,
      name: host.name,
      open: isOpen(host),
      ...boundsOf(position, host),
      views: host.views.map((view) => ({ id: view.id, shown: showsNow(host, view) })),
      ...(isStacked(host) && isOpen(host)
        ? { resizable: sizable(host).map((view) => ({ id: view.id, name: typeof view.label === 'string' ? view.label : viewName(host, view), ...viewBoundsOf(host, view) })) }
        : {}),
    })),
    centre: { inline: measured.surface.inline, block: measured.surface.block },
  };
  const measureKey = JSON.stringify(measure);
  const lastMeasure = useRef('');
  const report = useRef(onMeasure);
  report.current = onMeasure;
  useEffect(() => {
    if (measureKey === lastMeasure.current) return;
    lastMeasure.current = measureKey;
    report.current?.(JSON.parse(measureKey) as WorkspaceMeasure);
  }, [measureKey]);

  // Opening or closing removes the button that was pressed, so focus moves to the one that
  // replaced it. An object, because the same target can repeat.
  // In a stacked dock the same holds for one view: its Hide, or the rail it left.
  const [focusTarget, setFocusTarget] = useState<{ dock: WorkspaceDockId; view?: string } | null>(null);
  useEffect(() => {
    if (focusTarget) standsFor(focusTarget.dock, focusTarget.view)?.focus();
  }, [focusTarget]);
  /** The control that stands for a dock or a view in it: the view's Hide, the selected tab, the dock's Hide, or a rail button. */
  function standsFor(dock: WorkspaceDockId, view?: string): HTMLElement | null | undefined {
    const element = root.current;
    if (!element) return null;
    const ofView = view === undefined ? undefined
      : byAttribute(element, 'data-workspace-hide-view', view) ?? byAttribute(element, 'data-workspace-show-view', view);
    return ofView
      ?? element.querySelector<HTMLElement>(`:scope > .datum-workspace-dock[data-dock="${dock}"] [role="tab"][aria-selected="true"]`)
      ?? byAttribute(element, 'data-workspace-hide', dock)
      ?? (view === undefined ? undefined : byAttribute(element, 'data-workspace-rail-view', view))
      ?? byAttribute(element, 'data-workspace-show', dock);
  }
  function dockElement(dock: WorkspaceDockId) {
    return root.current?.querySelector<HTMLElement>(`:scope > .datum-workspace-dock[data-dock="${dock}"]`);
  }
  /** The rail a closed dock leaves. */
  function railElement(dock: WorkspaceDockId) {
    return root.current?.querySelector<HTMLElement>(`:scope > .datum-rail[data-dock="${dock}"]`);
  }
  /** Where a view is drawn: its block in a stacked dock, else its dock. */
  function boxOf(host: Host, view: string) {
    const dock = dockElement(host.id);
    if (!dock || !isStacked(host)) return dock;
    return [...dock.querySelectorAll<HTMLElement>(':scope > .datum-workspace-stack > .datum-workspace-stack-view')].find((block) => block.dataset.view === view);
  }

  // The dock that shows a product dock's views at this tier.
  const hostOf = (dock: WorkspaceDockId) => (tier === 'narrow' ? arranged.bottom
    : tier === 'medium' && dock !== 'bottom' ? arranged.end ?? arranged.start : arranged[dock]);
  const holding = (id: string) => {
    for (const { host } of hosts) {
      const view = host.views.find((candidate) => candidate.id === id);
      if (view) return { host, view };
    }
    return undefined;
  };
  useImperativeHandle(ref, () => ({
    focus: (dock) => {
      const host = hostOf(dock);
      if (host) setFocusTarget({ dock: host.id });
    },
    showView: (id) => {
      const found = holding(id);
      if (!found || showsNow(found.host, found.view)) return;
      if (isOpen(found.host) && isStacked(found.host)) showView(found.host, found.view, false);
      else if (isOpen(found.host)) select(found.host, id);
      else open(found.host, id, false);
    },
    hideView: (id) => {
      const found = holding(id);
      if (!found || !showsNow(found.host, found.view)) return;
      if (isStacked(found.host)) hideView(found.host, found.view, false);
      else close(found.host, undefined, false);
    },
  }));

  const change = (dock: WorkspaceDockId, kind: WorkspaceChange['kind'], next: { open?: boolean; size?: number | null; hidden?: string[] }, view?: string) =>
    onLayoutChange({
      ...layout,
      open: next.open === undefined ? layout.open : { ...layout.open, [dock]: next.open },
      size: next.size === undefined ? layout.size : { ...layout.size, [dock]: next.size },
      ...(next.hidden === undefined ? {} : { hidden: next.hidden }),
    }, view === undefined ? { dock, kind } : { dock, kind, view });
  const without = (view: string) => hiddenNow().filter((id) => id !== view);
  // Opening a stacked dock from a view's rail button shows that view with it. `focus` is false
  // when the application asked, through the handle: its own control keeps focus.
  const open = (host: Host, view?: string, focus = true) => {
    const stacked = isStacked(host);
    if (view && !stacked) select(host, view);
    if (focus) setFocusTarget({ dock: host.id, view: stacked ? view : undefined });
    change(host.id, 'open', { open: true, hidden: stacked && view && layout.hidden?.includes(view) ? without(view) : undefined });
  };
  const close = (host: Host, view?: string, focus = true) => {
    if (focus) setFocusTarget({ dock: host.id, view });
    change(host.id, 'close', { open: false });
  };
  const resize = (host: Host, value: number | null) => change(host.id, value === null ? 'reset' : 'resize', { size: value });
  // Hiding the last view showing closes the dock: its rail then has a button per view.
  const hideView = (host: Host, view: WorkspaceView, focus = true) => {
    if (shownOf(host).length <= 1) {
      close(host, view.id, focus);
      return;
    }
    if (focus) setFocusTarget({ dock: host.id, view: view.id });
    change(host.id, 'close', { hidden: [...without(view.id), view.id] }, view.id);
  };
  const showView = (host: Host, view: WorkspaceView, focus = true) => {
    if (focus) setFocusTarget({ dock: host.id, view: view.id });
    change(host.id, 'open', { hidden: without(view.id) }, view.id);
  };
  // A seam moves the end of its view only. The views before it that nobody has sized would
  // otherwise give up room too, and the seam would lag the pointer: they keep what they measure.
  const resizeView = (host: Host, view: WorkspaceView, value: number | null) => {
    const shown = shownOf(host);
    const held = value === null ? [] : shown.slice(0, shown.indexOf(view))
      .filter((before) => (layout.viewSize?.[before.id] ?? null) === null && measured.views[before.id])
      .map((before) => [before.id, measured.views[before.id]!.size] as const);
    onLayoutChange({ ...layout, viewSize: { ...layout.viewSize, ...Object.fromEntries(held), [view.id]: value } },
      { dock: host.id, kind: value === null ? 'reset' : 'resize', view: view.id });
  };

  // A dock that holds several docks' views keeps its own selected tab, and tells the dock
  // the view belongs to: no one dock's `activeView` can name a view of another.
  const ownersOf = (id: string) => [start, end, bottom].find((dock) => dock?.views.some((view) => view.id === id));
  // It is the last one chosen of those it holds: the medium tier's does not hold all the narrow tier's does.
  function activeOf(host: Host) {
    const holds = (id: string | undefined) => host.views.some((view) => view.id === id);
    const chosen = host.merged ? mergedViews.filter(holds).at(-1) ?? host.activeView : host.activeView ?? ownViews[host.id];
    return holds(chosen) ? chosen! : host.views[0]?.id ?? '';
  }
  function select(host: Host, view: string) {
    if (host.merged) {
      setMergedViews((current) => [...current.filter((id) => id !== view), view]);
      ownersOf(view)?.onActiveViewChange?.(view);
    } else if (host.onActiveViewChange) host.onActiveViewChange(view);
    else setOwnViews((current) => ({ ...current, [host.id]: view }));
  }

  const hideButton = (host: Host) => {
    const text = copy.hide(host.nameInText);
    return (
      <Tooltip text={text}>
        <Button variant="ghost" iconOnly icon={host.icons.hide} aria-label={text} aria-expanded data-workspace-hide={host.id} onClick={() => close(host)} />
      </Tooltip>
    );
  };

  const contentOf = (view: WorkspaceView) => (
    <SectionMemoryContext.Provider value={memoryOf(view.id)}>{view.content}</SectionMemoryContext.Provider>
  );

  const panelOf = (view: WorkspaceView, title: ReactNode, actions: ReactNode) => (
    <Panel title={title} actions={actions} footer={view.footer}
      {...(view.regionLabel ? { 'aria-label': view.regionLabel, 'aria-labelledby': undefined } : {})}>
      {contentOf(view)}
    </Panel>
  );

  // In a tab, a view with a title keeps its own header; one without shows its body, and its footer below.
  const inTab = (view: WorkspaceView) => {
    if (view.title !== undefined || view.actions !== undefined) return panelOf(view, view.title ?? view.label, view.actions);
    if (view.footer === undefined) return contentOf(view);
    return (
      <div className="datum-workspace-view">
        <div className="datum-workspace-view-body">{contentOf(view)}</div>
        <footer className="datum-panel-footer">{view.footer}</footer>
      </div>
    );
  };

  // Stacked: every view is its own block along the dock, with a seam after each one that has
  // another showing after it. A hidden view leaves a rail where it was, across the dock.
  const stackOf = (position: Position, host: Host) => {
    const shown = shownOf(host);
    const last = shown[shown.length - 1];
    const along = position === 'bottom' ? 'inline' : 'block';
    return (
      <div className="datum-workspace-stack" data-axis={along}>
        {host.views.map((view) => {
          const name = viewName(host, view);
          if (!shown.includes(view)) {
            // One button, named by its view: a group around it would only repeat a name.
            return (
              <Rail key={view.id} label="" role={undefined} aria-label={undefined} orientation={along === 'block' ? 'horizontal' : 'vertical'} data-view={view.id}>
                <Button variant="ghost" icon={host.icons.show} aria-expanded={false} data-workspace-show-view={view.id}
                  onClick={() => showView(host, view)}>{view.label}</Button>
              </Rail>
            );
          }
          const id = `${baseId}-view-${view.id}`;
          const text = copy.hide(name);
          const sized = view !== last && (layout.viewSize?.[view.id] ?? null) !== null;
          const bounds = viewBoundsOf(host, view);
          const vars = {
            '--datum-workspace-view-min': rem(view.min),
            '--datum-workspace-view-size': sized ? rem(layout.viewSize?.[view.id]) : undefined,
          } as CSSProperties;
          return [
            <div key={view.id} id={id} className="datum-workspace-stack-view" data-view={view.id} data-sized={sized ? '' : undefined} style={vars}>
              {panelOf(view, view.title ?? view.label, (
                <>
                  {view.actions}
                  <Tooltip text={text}>
                    <Button variant="ghost" iconOnly icon={host.icons.hide} aria-label={text} aria-expanded data-workspace-hide-view={view.id}
                      data-workspace-hide={view === shown[0] ? host.id : undefined} onClick={() => hideView(host, view)} />
                  </Tooltip>
                </>
              ))}
            </div>,
            view === last ? null : (
              <Splitter key={`${view.id}-seam`} data-view={view.id} label={copy.resize(name)} orientation={along === 'block' ? 'horizontal' : 'vertical'}
                controls={id} hint={copy.splitterHint} valueText={copy.splitterValue} value={bounds.size} min={Math.min(bounds.min, bounds.size)} max={bounds.max}
                onChange={(value) => resizeView(host, view, value)} onCollapse={() => hideView(host, view)} onReset={() => resizeView(host, view, null)} />
            ),
          ];
        })}
      </div>
    );
  };

  const dockOf = (position: Position, host: Host) => {
    const id = `${baseId}-${host.id}`;
    const bounds = boundsOf(position, host);
    const only = host.views.length === 1 ? host.views[0]! : null;
    return (
      <>
        {position === 'start' ? null : splitterOf(position, host, id, bounds)}
        <div id={id} className={cx('datum-workspace-dock', host.className)} data-dock={host.id} data-arrangement={isStacked(host) ? 'stacked' : undefined}>
          {isStacked(host) ? stackOf(position, host) : only ? (
            panelOf(only, only.title ?? host.name, <>{only.actions}{hideButton(host)}</>)
          ) : (
            <Tabs label={host.name} className="datum-workspace-tabs" value={activeOf(host)} onChange={(view) => select(host, view)}
              actions={hideButton(host)} items={host.views.map((view) => ({ value: view.id, label: view.label, panel: inTab(view) }))} />
          )}
        </div>
        {position === 'start' ? splitterOf(position, host, id, bounds) : null}
      </>
    );
  };

  function splitterOf(position: Position, host: Host, controls: string, bounds: { size: number; min: number; max: number }) {
    return (
      <Splitter data-dock={host.id} label={copy.resize(host.nameInText)} orientation={position === 'bottom' ? 'horizontal' : 'vertical'}
        grow={position === 'start' ? 'forward' : 'backward'} controls={controls} hint={copy.splitterHint} valueText={copy.splitterValue}
        value={bounds.size} min={Math.min(bounds.min, bounds.size)} max={bounds.max}
        onChange={(value) => resize(host, value)} onCollapse={() => close(host)} onReset={() => resize(host, null)} />
    );
  }

  // Focus that comes to a closed dock goes to the button of the view it was on, as it opens on that one.
  const railOf = (position: Position, host: Host) => {
    const shown = isStacked(host) ? shownOf(host) : host.views;
    const active = (shown.find((view) => view.id === activeOf(host)) ?? shown[0])?.id;
    if (position !== 'bottom') {
      return (
        <Rail label={host.name} data-dock={host.id}>
          {host.views.map((view, i) => (
            <Button key={view.id} variant="ghost" icon={i === 0 ? host.icons.show : undefined} aria-expanded={false}
              data-workspace-show={view.id === active ? host.id : undefined} data-workspace-rail-view={view.id} onClick={() => open(host, view.id)}>{view.label}</Button>
          ))}
        </Rail>
      );
    }
    const text = copy.show(host.nameInText);
    return (
      <Rail label={host.name} orientation="horizontal" data-dock={host.id}>
        {host.views.map((view) => (
          <Button key={view.id} variant="ghost" aria-expanded={false} data-workspace-show={view.id === active ? host.id : undefined}
            data-workspace-rail-view={view.id} onClick={() => open(host, view.id)}>{view.label}</Button>
        ))}
        <ToolbarSpacer />
        <Tooltip text={text}>
          <Button variant="ghost" iconOnly icon={host.icons.show} aria-label={text} aria-expanded={false} onClick={() => open(host)} />
        </Tooltip>
      </Rail>
    );
  };

  const region = (position: Position) => {
    const host = arranged[position];
    if (!host) return null;
    return isOpen(host) ? dockOf(position, host) : railOf(position, host);
  };

  const state = (position: Position) => {
    const host = arranged[position];
    return host ? (isOpen(host) ? 'open' : 'closed') : undefined;
  };
  function rem(value: number | null | undefined) {
    return value === null || value === undefined ? undefined : `${value}rem`;
  }
  const sizeOf = (position: Position) => {
    const host = arranged[position];
    return host ? rem(layout.size[host.id]) : undefined;
  };
  const vars = {
    '--datum-workspace-start-min': rem(arranged.start?.min),
    '--datum-workspace-end-min': rem(arranged.end?.min),
    '--datum-workspace-bottom-min': tier === 'narrow' ? undefined : rem(arranged.bottom?.min),
    '--datum-workspace-start-size': sizeOf('start'),
    '--datum-workspace-end-size': sizeOf('end'),
    '--datum-workspace-bottom-size': sizeOf('bottom'),
    '--datum-workspace-centre-min-inline': rem(centreMin?.inline),
    '--datum-workspace-centre-min-inline-medium': rem(centreMin?.inlineMedium),
    '--datum-workspace-centre-min-block': rem(centreMin?.block),
    '--datum-workspace-stacked-min': rem(stackedMin),
    ...style,
  } as CSSProperties;

  return (
    <div ref={root} className={cx('datum-workspace', className)} style={vars} data-tier={tier} data-bottom-span={bottomSpan}
      data-start={state('start')} data-end={state('end')} data-bottom={state('bottom')}>
      {region('start')}
      <section className="datum-workspace-centre" aria-label={centreLabel}>
        {centreHeader ? <div className="datum-workspace-centre-header">{centreHeader}</div> : null}
        <div ref={surface} className="datum-workspace-surface">{children}</div>
        {centreFooter ? <div className="datum-workspace-centre-footer">{centreFooter}</div> : null}
      </section>
      {region('end')}
      {region('bottom')}
    </div>
  );
}

export interface WorkspaceSizesCopy {
  smaller: (name: string) => string;
  larger: (name: string) => string;
  /** Why the smaller button cannot be used: the size is at its least. Shown and read as a button's reason (decisions/0038). */
  smallest: string;
  /** Why the larger button cannot be used: the size is at its most. */
  largest: string;
  /** Why neither button can be used: the dock takes its content's height, in a window too short to size it (#353). */
  fitsContent: string;
  /** The size as shown between the buttons. */
  size: (rem: number) => string;
}

const SIZES_COPY: WorkspaceSizesCopy = {
  smaller: (name) => `Make ${name} smaller`,
  larger: (name) => `Make ${name} larger`,
  smallest: 'Already at its smallest',
  largest: 'Already at its largest',
  fitsContent: 'Its height follows its content in a window this short',
  size: (rem) => `${rem} rem`,
};

export type WorkspaceSizesProps = {
  /** From the workspace's `onMeasure`: what each open dock measures, and its limits. */
  measure: WorkspaceMeasure | null;
  layout: WorkspaceLayout;
  onLayoutChange: (next: WorkspaceLayout, change: WorkspaceChange) => void;
  /** rem per press. */
  step?: number;
  icons: { smaller: ReactNode; larger: ReactNode };
  copy?: Partial<WorkspaceSizesCopy>;
};

/**
 * Sizes each open dock, and each view in a stacked one, with single clicks: the route that needs no dragging (WCAG 2.5.7), and
 * the equivalent for the splitter's 8px hit area at compact density (WCAG 2.5.8). The product
 * hosts it, in its own dialog or menu.
 */
export function WorkspaceSizes({ measure, layout, onLayoutChange, step = 2, icons, copy: copyProp }: WorkspaceSizesProps) {
  const copy = { ...SIZES_COPY, ...copyProp };
  const docks = measure?.docks.filter((dock) => dock.open) ?? [];
  return (
    <PropertyGrid className="datum-workspace-sizes">
      {docks.flatMap((dock) => {
        const to = (item: { size: number; min: number; max: number }, by: number) => Math.max(item.min, Math.min(item.max, item.size + by));
        const row = (key: string, item: { name: string; size: number; min: number; max: number; fitsContent?: true }, set: (by: number) => void) => (
          <PropertyRow key={key} label={item.name}>
            <span className="datum-workspace-stepper">
              <Button iconOnly icon={icons.smaller} aria-label={copy.smaller(item.name)} unavailable={item.size <= item.min} reason={item.fitsContent ? copy.fitsContent : copy.smallest} onClick={() => set(-step)} />
              <output className="datum-num">{copy.size(Math.round(item.size))}</output>
              <Button iconOnly icon={icons.larger} aria-label={copy.larger(item.name)} unavailable={item.size >= item.max} reason={item.fitsContent ? copy.fitsContent : copy.largest} onClick={() => set(step)} />
            </span>
          </PropertyRow>
        );
        return [
          row(dock.id, dock, (by) => onLayoutChange({ ...layout, size: { ...layout.size, [dock.id]: to(dock, by) } }, { dock: dock.id, kind: 'resize' })),
          // A stacked dock's seams, after the dock they are in.
          // A step moves the end of its view only, so the views before it keep what they measure.
          ...(dock.resizable ?? []).map((view, i, all) => row(`${dock.id}-${view.id}`, view, (by) => {
            const held = all.slice(0, i).filter((before) => (layout.viewSize?.[before.id] ?? null) === null).map((before) => [before.id, before.size] as const);
            onLayoutChange({ ...layout, viewSize: { ...layout.viewSize, ...Object.fromEntries(held), [view.id]: to(view, by) } }, { dock: dock.id, kind: 'resize', view: view.id });
          })),
        ];
      })}
    </PropertyGrid>
  );
}
