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
import { Button } from './Button';
import { Panel, PropertyGrid, PropertyRow, ToolbarSpacer } from './Layout';
import { Tooltip } from './Overlay';
import { Tabs } from './Selection';
import { Rail, Splitter } from './Splitter';
import { cx } from './internal';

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
}

export interface WorkspaceDock {
  /** Its title, tab list, rail and View menu entry, e.g. "Outliner". */
  name: string;
  /** The name inside a sentence, where a language changes it: "Hide bottom dock". Defaults to `name`. */
  nameInText?: string;
  views: WorkspaceView[];
  /** The view shown when the dock has several. Without it the dock keeps its own. */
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
}

export interface WorkspaceChange {
  dock: WorkspaceDockId;
  kind: 'open' | 'close' | 'resize' | 'reset';
}

/** What the grid gave each dock this tier shows, in rem, measured rather than requested. */
export interface WorkspaceMeasure {
  tier: WorkspaceTier;
  /**
   * The docks this tier shows, in order, by the id whose layout they use: at the medium tier the
   * side docks are one, under `end`, and at the narrow tier every view is under `bottom`.
   */
  docks: Array<{ id: WorkspaceDockId; name: string; open: boolean; size: number; min: number; max: number }>;
  /** The centre surface, net of any bars above and below it. */
  centre: { inline: number; block: number };
}

export interface WorkspaceHandle {
  /** Moves focus into a dock after the next render: its selected tab or Hide, or its rail when closed. */
  focus: (dock: WorkspaceDockId) => void;
}

export interface WorkspaceCopy {
  hide: (name: string) => string;
  show: (name: string) => string;
  resize: (name: string) => string;
  splitterHint: string;
  /** The side docks as one, at the medium tier. */
  sideDock: string;
  sideDockInText: string;
}

const COPY: WorkspaceCopy = {
  hide: (name) => `Hide ${name}`,
  show: (name) => `Show ${name}`,
  resize: (name) => `Resize ${name}`,
  splitterHint: 'Drag to resize. Double-click to reset.',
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
  activeView?: string;
  onActiveViewChange?: (id: string) => void;
  min: number;
  icons: { hide: ReactNode; show: ReactNode };
  className?: string;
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
  return { ...merged, name: title, nameInText: inText, views: present.flatMap(([, dock]) => dock.views) };
}

function arrange(tier: WorkspaceTier, docks: Pick<WorkspaceProps, 'start' | 'end' | 'bottom'>, copy: WorkspaceCopy): Arrangement {
  const { start, end, bottom } = docks;
  if (tier === 'wide') {
    return { start: start && asHost('start', start), end: end && asHost('end', end), bottom: bottom && asHost('bottom', bottom) };
  }
  if (tier === 'medium') {
    const side = merge('end', [['end', end], ['start', start]], () => [copy.sideDock, copy.sideDockInText]);
    return { [side?.id === 'start' ? 'start' : 'end']: side, bottom: bottom && asHost('bottom', bottom) };
  }
  const all = merge('bottom', [['end', end], ['start', start], ['bottom', bottom]], () =>
    bottom ? [bottom.name, bottom.nameInText ?? bottom.name] : [copy.sideDock, copy.sideDockInText]);
  return { bottom: all };
}

/** Where focus goes when a tier change removes it, in order: the subject, then a view. */
const RESCUE = ['[data-tier-focus]', '[role="tab"][aria-selected="true"]', '.datum-quantity-input', '.datum-input', '.datum-list-item[tabindex="0"]', '[data-workspace-show]', '.datum-button[tabindex="0"]'];
/** Focus in an overlay counts as inside: an overlay is portalled out of the workspace. */
const OVERLAYS = '.datum-popover, .datum-dialog-scrim';

interface Box { size: number; min: number }
interface Measured {
  docks: Partial<Record<WorkspaceDockId, Box>>;
  surface: { inline: number; block: number; minInline: number; minBlock: number };
}
const NOTHING: Measured = { docks: {}, surface: { inline: 0, block: 0, minInline: 0, minBlock: 0 } };

const remOf = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const round = (value: number) => Math.round(value * 100) / 100;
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
  const hadFocus = useRef(false);
  const arranged = arrange(tier, { start, end, bottom }, copy);
  const hosts = (['start', 'end', 'bottom'] as const).flatMap((position) => {
    const host = arranged[position];
    return host ? [{ position, host }] : [];
  });
  const isOpen = (host: Host) => layout.open[host.id];
  const axisOf = (position: Position) => (position === 'bottom' ? 'block' : 'inline');

  // The tier, from the width the workspace actually has: a comparison column is narrower
  // than the window. Because a tier change remounts regions, note whether focus was inside.
  const { wide, medium } = tiers;
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const width = element.getBoundingClientRect().width / remOf();
      const active = document.activeElement;
      hadFocus.current = element.contains(active) || !!active?.closest(OVERLAYS);
      if (width > 0) setTier(width >= wide ? 'wide' : width >= medium ? 'medium' : 'narrow');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [wide, medium]);

  // A tier change that dropped focus on <body> hands it on, if it was inside at the time.
  useEffect(() => {
    if (!hadFocus.current || document.activeElement !== document.body) return;
    for (const selector of RESCUE) {
      const target = root.current?.querySelector<HTMLElement>(selector);
      if (target) {
        target.focus();
        return;
      }
    }
  }, [tier]);

  // What each region measures, read from the regions rather than from what was asked for:
  // the grid may have given a dock less. Every region is observed, not only the frame,
  // because a region can change size while the frame does not.
  const regionKey = hosts.map(({ position, host }) => `${position}:${host.id}:${isOpen(host)}`).join(' ');
  const centreSize = useRef(onCentreSize);
  centreSize.current = onCentreSize;
  const fallbackMin = useRef<Partial<Record<WorkspaceDockId, number>>>({});
  fallbackMin.current = Object.fromEntries(hosts.map(({ host }) => [host.id, tier === 'narrow' ? stackedMin ?? 18 : host.min]));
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
        docks[id] = { size: round((block ? box.height : box.width) / rem), min: round(Number.isFinite(min) ? min : fallbackMin.current[id] ?? 0) };
      });
      const area = surface.current;
      const box = area?.getBoundingClientRect();
      const style = area ? getComputedStyle(area) : null;
      const next: Measured = {
        docks,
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
    element.querySelectorAll(':scope > .datum-workspace-dock, .datum-workspace-surface').forEach((region) => observer.observe(region));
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
    const min = box?.min ?? fallbackMin.current[host.id] ?? 0;
    return { size, min, max: size + spare[axisOf(position)] };
  };

  const measure: WorkspaceMeasure = {
    tier,
    docks: hosts.map(({ position, host }) => ({ id: host.id, name: host.name, open: isOpen(host), ...boundsOf(position, host) })),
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
  const [focusTarget, setFocusTarget] = useState<{ dock: WorkspaceDockId } | null>(null);
  useEffect(() => {
    const element = root.current;
    if (!focusTarget || !element) return;
    const { dock } = focusTarget;
    const target = element.querySelector<HTMLElement>(`:scope > .datum-workspace-dock[data-dock="${dock}"] [role="tab"][aria-selected="true"]`)
      ?? element.querySelector<HTMLElement>(`[data-workspace-hide="${dock}"]`)
      ?? element.querySelector<HTMLElement>(`[data-workspace-show="${dock}"]`);
    target?.focus();
  }, [focusTarget]);

  // The dock that shows a product dock's views at this tier.
  const hostOf = (dock: WorkspaceDockId) => (tier === 'narrow' ? arranged.bottom
    : tier === 'medium' && dock !== 'bottom' ? arranged.end ?? arranged.start : arranged[dock]);
  useImperativeHandle(ref, () => ({
    focus: (dock) => {
      const host = hostOf(dock);
      if (host) setFocusTarget({ dock: host.id });
    },
  }));

  const change = (dock: WorkspaceDockId, kind: WorkspaceChange['kind'], next: { open?: boolean; size?: number | null }) =>
    onLayoutChange({
      open: next.open === undefined ? layout.open : { ...layout.open, [dock]: next.open },
      size: next.size === undefined ? layout.size : { ...layout.size, [dock]: next.size },
    }, { dock, kind });
  const open = (host: Host, view?: string) => {
    if (view) select(host, view);
    setFocusTarget({ dock: host.id });
    change(host.id, 'open', { open: true });
  };
  const close = (host: Host) => {
    setFocusTarget({ dock: host.id });
    change(host.id, 'close', { open: false });
  };
  const resize = (host: Host, value: number | null) => change(host.id, value === null ? 'reset' : 'resize', { size: value });

  const activeOf = (host: Host) => {
    const chosen = host.activeView ?? ownViews[host.id];
    return host.views.some((view) => view.id === chosen) ? chosen! : host.views[0]?.id ?? '';
  };
  function select(host: Host, view: string) {
    if (host.onActiveViewChange) host.onActiveViewChange(view);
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

  const panelOf = (view: WorkspaceView, title: ReactNode, actions: ReactNode) => (
    <Panel title={title} actions={actions} footer={view.footer}
      {...(view.regionLabel ? { 'aria-label': view.regionLabel, 'aria-labelledby': undefined } : {})}>
      {view.content}
    </Panel>
  );

  // In a tab, a view with a title keeps its own header; one without shows its body, and its footer below.
  const inTab = (view: WorkspaceView) => {
    if (view.title !== undefined || view.actions !== undefined) return panelOf(view, view.title ?? view.label, view.actions);
    if (view.footer === undefined) return view.content;
    return (
      <div className="datum-workspace-view">
        <div className="datum-workspace-view-body">{view.content}</div>
        <footer className="datum-panel-footer">{view.footer}</footer>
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
        <div id={id} className={cx('datum-workspace-dock', host.className)} data-dock={host.id}>
          {only ? (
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
        grow={position === 'start' ? 'forward' : 'backward'} controls={controls} hint={copy.splitterHint}
        value={bounds.size} min={Math.min(bounds.min, bounds.size)} max={bounds.max}
        onChange={(value) => resize(host, value)} onCollapse={() => close(host)} onReset={() => resize(host, null)} />
    );
  }

  const railOf = (position: Position, host: Host) => {
    if (position !== 'bottom') {
      return (
        <Rail label={host.name} data-dock={host.id}>
          {host.views.map((view, i) => (
            <Button key={view.id} variant="ghost" icon={i === 0 ? host.icons.show : undefined} aria-expanded={false}
              data-workspace-show={i === 0 ? host.id : undefined} onClick={() => open(host, view.id)}>{view.label}</Button>
          ))}
        </Rail>
      );
    }
    const text = copy.show(host.nameInText);
    return (
      <Rail label={host.name} orientation="horizontal" data-dock={host.id}>
        {host.views.map((view, i) => (
          <Button key={view.id} variant="ghost" aria-expanded={false} data-workspace-show={i === 0 ? host.id : undefined}
            onClick={() => open(host, view.id)}>{view.label}</Button>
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
  const rem = (value: number | null | undefined) => (value === null || value === undefined ? undefined : `${value}rem`);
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
  /** The size as shown between the buttons. */
  size: (rem: number) => string;
}

const SIZES_COPY: WorkspaceSizesCopy = {
  smaller: (name) => `Make ${name} smaller`,
  larger: (name) => `Make ${name} larger`,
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
 * Sizes each open dock with single clicks: the route that needs no dragging (WCAG 2.5.7), and
 * the equivalent for the splitter's 8px hit area at compact density (WCAG 2.5.8). The product
 * hosts it, in its own dialog or menu.
 */
export function WorkspaceSizes({ measure, layout, onLayoutChange, step = 2, icons, copy: copyProp }: WorkspaceSizesProps) {
  const copy = { ...SIZES_COPY, ...copyProp };
  const docks = measure?.docks.filter((dock) => dock.open) ?? [];
  return (
    <PropertyGrid>
      {docks.map((dock) => {
        const set = (by: number) => {
          const value = Math.max(dock.min, Math.min(dock.max, dock.size + by));
          onLayoutChange({ open: layout.open, size: { ...layout.size, [dock.id]: value } }, { dock: dock.id, kind: 'resize' });
        };
        return (
          <PropertyRow key={dock.id} label={dock.name}>
            <span className="datum-workspace-stepper">
              <Button iconOnly icon={icons.smaller} aria-label={copy.smaller(dock.name)} unavailable={dock.size <= dock.min} onClick={() => set(-step)} />
              <output className="datum-num">{copy.size(Math.round(dock.size))}</output>
              <Button iconOnly icon={icons.larger} aria-label={copy.larger(dock.name)} unavailable={dock.size >= dock.max} onClick={() => set(step)} />
            </span>
          </PropertyRow>
        );
      })}
    </PropertyGrid>
  );
}
