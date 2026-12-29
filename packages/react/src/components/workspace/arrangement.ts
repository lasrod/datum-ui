import type { ReactNode } from 'react';
import type { WorkspaceCopy, WorkspaceDock, WorkspaceDockId, WorkspaceLayout, WorkspaceTier, WorkspaceView } from './Workspace';

/*
 * What a workspace shows, worked out from its docks, its layout and what was measured. Nothing here
 * reads the page or holds state, so every case is a row in a table (arrangement.test.ts).
 */

/** A dock as one tier shows it: one product dock, or several merged into one. */
export interface Host {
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

/** The product's docks. */
export type Docks = Partial<Record<WorkspaceDockId, WorkspaceDock>>;
export type Position = 'start' | 'end' | 'bottom';
export type Arrangement = Partial<Record<Position, Host>>;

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

export function arrange(tier: WorkspaceTier, docks: Docks, copy: WorkspaceCopy): Arrangement {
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

export interface Box { size: number; min: number }
export interface Measured {
  /** `fits`: the CSS gives the dock its content's height and hides its splitter. */
  docks: Partial<Record<WorkspaceDockId, Box & { fits?: true }>>;
  /** The views showing in stacked docks, by id, along their dock. */
  views: Record<string, Box>;
  surface: { inline: number; block: number; minInline: number; minBlock: number };
}

export const round = (value: number) => Math.round(value * 100) / 100;
/** A stacked view's minimum along its dock, in rem, when the CSS gives none to read. */
export const VIEW_MIN = 8;

/** The tier for the width a workspace has, in rem. */
export const tierFor = (width: number, tiers: { wide: number; medium: number }): WorkspaceTier =>
  (width >= tiers.wide ? 'wide' : width >= tiers.medium ? 'medium' : 'narrow');

/** The docks a tier shows, in the order they are drawn and reported. */
export const hostsOf = (arranged: Arrangement) => (['start', 'end', 'bottom'] as const).flatMap((position) => {
  const host = arranged[position];
  return host ? [{ position, host }] : [];
});

/** The dock that shows a product dock's views at a tier. */
export const hostFor = (tier: WorkspaceTier, arranged: Arrangement, dock: WorkspaceDockId) => (tier === 'narrow' ? arranged.bottom
  : tier === 'medium' && dock !== 'bottom' ? arranged.end ?? arranged.start : arranged[dock]);

/** A view by its id, with the dock that holds it. */
export function findView(arranged: Arrangement, id: string) {
  for (const { host } of hostsOf(arranged)) {
    const view = host.views.find((candidate) => candidate.id === id);
    if (view) return { host, view };
  }
  return undefined;
}

export const isStacked = (host: Host) => host.arrangement === 'stacked' && host.views.length > 1;

/** The views a stacked dock shows. One always shows: an open dock is never empty. */
export function shownViews(host: Host, hidden: WorkspaceLayout['hidden']) {
  const shown = host.views.filter((view) => !hidden?.includes(view.id));
  return shown.length > 0 ? shown : host.views.slice(0, 1);
}

/**
 * What is hidden, as it is drawn: a view that shows only because every view of its dock was
 * listed is not hidden, so the next change does not hide it.
 */
export function hiddenAsDrawn(arranged: Arrangement, hidden: WorkspaceLayout['hidden'] = []) {
  const kept = hostsOf(arranged).flatMap(({ host }) => (isStacked(host) && host.views.every((view) => hidden.includes(view.id)) ? host.views.slice(0, 1) : []));
  return hidden.filter((id) => !kept.some((view) => view.id === id));
}

/** The views chosen where the product names none: per dock, and in docks that merged, the last one at the end. */
export interface Chosen {
  own: Partial<Record<WorkspaceDockId, string>>;
  merged: string[];
}

/** The view a dock is on. In merged docks it is the last one chosen of those it holds: the medium tier's does not hold all the narrow tier's does. */
export function activeView(host: Host, { own, merged }: Chosen) {
  const holds = (id: string | undefined) => host.views.some((view) => view.id === id);
  const chosen = host.merged ? merged.filter(holds).at(-1) ?? host.activeView : host.activeView ?? own[host.id];
  return holds(chosen) ? chosen! : host.views[0]?.id ?? '';
}

/** A dock's size and limits: it may grow only by what the centre can give up. */
export function dockBounds(position: Position, id: WorkspaceDockId, { docks, surface }: Measured, fallbackMin = 0) {
  const box = docks[id];
  const size = box?.size ?? 0;
  if (box?.fits) return { size, min: size, max: size, fitsContent: true as const };
  const spare = position === 'bottom' ? surface.block - surface.minBlock : surface.inline - surface.minInline;
  return { size, min: box?.min ?? fallbackMin, max: size + Math.max(0, spare) };
}

/**
 * A stacked view's size and limits. A seam moves the end of the view before it, so that view may grow only by what the
 * views after it that flex can give up: the last one showing, and any that nobody has sized.
 */
export function viewBounds(host: Host, view: WorkspaceView, layout: WorkspaceLayout, views: Measured['views']) {
  const shown = shownViews(host, layout.hidden);
  const boxOf = (one: WorkspaceView): Box => views[one.id] ?? { size: 0, min: one.min ?? VIEW_MIN };
  const flexes = (one: WorkspaceView) => shown[shown.length - 1] === one || (layout.viewSize?.[one.id] ?? null) === null;
  const { size, min } = boxOf(view);
  const give = shown.slice(shown.indexOf(view) + 1).filter(flexes)
    .reduce((sum, other) => sum + Math.max(0, boxOf(other).size - boxOf(other).min), 0);
  return { size, min, max: round(size + give) };
}

/** The sizes the views before a seam keep while it moves: what nobody has sized would give up room too. */
export const heldBefore = (before: string[], layout: WorkspaceLayout, sizeOf: (id: string) => number | undefined): Record<string, number> =>
  Object.fromEntries(before.flatMap((id) => {
    const size = (layout.viewSize?.[id] ?? null) === null ? sizeOf(id) : undefined;
    return size === undefined ? [] : [[id, size]];
  }));
