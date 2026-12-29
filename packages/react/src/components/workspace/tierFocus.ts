import { tabbables } from '../../interaction';
import { isStacked, type Host } from './arrangement';
import type { WorkspaceDockId } from './Workspace';

/*
 * Where a workspace's focus is, and where it goes when a tier change draws its regions anew. These read
 * the page and move the focus; which view shows where is decided in arrangement.ts.
 */

/** Where focus goes when a tier change removes it, in order: the subject, then a view. */
const RESCUE = ['[data-tier-focus]', '[role="tab"][aria-selected="true"]', '.datum-quantity-input', '.datum-input', '.datum-list-item[tabindex="0"]', '[data-workspace-show]', '.datum-button[tabindex="0"]'];
/** What the workspace puts in a dock itself: the rest of a dock's Tab stops are its view's, the same at every tier. */
const ITS_HIDE = '[data-workspace-hide], [data-workspace-hide-view]';
const ITS_TAB = '.datum-workspace-tabs > .datum-tabs-bar [role="tab"]';
const ITS_OWN = `${ITS_HIDE}, ${ITS_TAB}, .datum-workspace-tabs > .datum-tab-panel`;
const controlsOf = (box: Element) => tabbables(box).filter((element) => !element.matches(ITS_OWN));
/** What had the focus in a dock: a view's control, by its place among the view's Tab stops, the tab, or Hide. */
export interface Held { view: string; on: 'control' | 'tab' | 'hide'; index: number; element: Element }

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
export const OVERLAYS = '.datum-popover, .datum-dialog-scrim';

/** An element of this workspace, not of one nested inside it. */
const byAttribute = (root: Element, attribute: string, value: string) =>
  [...root.querySelectorAll<HTMLElement>(`[${attribute}]`)]
    .find((element) => element.getAttribute(attribute) === value && element.closest('.datum-workspace') === root);

const dockElement = (root: Element, dock: WorkspaceDockId) => root.querySelector<HTMLElement>(`:scope > .datum-workspace-dock[data-dock="${dock}"]`);
/** The rail a closed dock leaves. */
const railElement = (root: Element, dock: WorkspaceDockId) => root.querySelector<HTMLElement>(`:scope > .datum-rail[data-dock="${dock}"]`);

/** Where a view is drawn: its block in a stacked dock, else its dock. */
function boxOf(root: Element, host: Host, view: string) {
  const dock = dockElement(root, host.id);
  if (!dock || !isStacked(host)) return dock;
  return [...dock.querySelectorAll<HTMLElement>(':scope > .datum-workspace-stack > .datum-workspace-stack-view')].find((block) => block.dataset.view === view);
}

/** The control that stands for a dock or a view in it: the view's Hide, the selected tab, the dock's Hide, or a rail button. */
export function standsFor(root: Element, dock: WorkspaceDockId, view?: string): HTMLElement | null | undefined {
  const ofView = view === undefined ? undefined
    : byAttribute(root, 'data-workspace-hide-view', view) ?? byAttribute(root, 'data-workspace-show-view', view);
  return ofView
    ?? root.querySelector<HTMLElement>(`:scope > .datum-workspace-dock[data-dock="${dock}"] [role="tab"][aria-selected="true"]`)
    ?? byAttribute(root, 'data-workspace-hide', dock)
    ?? (view === undefined ? undefined : byAttribute(root, 'data-workspace-rail-view', view))
    ?? byAttribute(root, 'data-workspace-show', dock);
}

/** What a tier change put on the button that stands for a view, for the next change to give back (#200). */
export interface StandIn { element: Element; was: Held }

/** What has the focus in the docks now, before a tier change. */
export function heldNow(root: Element, hosts: Host[], isOpen: (host: Host) => boolean, activeOf: (host: Host) => string, standIn: StandIn | null): Held | null {
  const active = document.activeElement;
  const from = hosts.find((host) => (dockElement(root, host.id) ?? railElement(root, host.id))?.contains(active));
  if (!active || !from) return null;
  // A rail button holds the focus for its view.
  const view = !isOpen(from) ? (active as HTMLElement).dataset.workspaceRailView
    : isStacked(from) ? active.closest<HTMLElement>('.datum-workspace-stack-view, .datum-workspace-stack > .datum-rail')?.dataset.view
      : activeOf(from);
  if (view === undefined) return null;
  if (standIn?.element === active && standIn.was.view === view) return standIn.was;
  const box = boxOf(root, from, view);
  return {
    view,
    on: active.matches(ITS_HIDE) ? 'hide' : active.matches(ITS_TAB) ? 'tab' : 'control',
    index: box ? controlsOf(box).indexOf(active as HTMLElement) : -1,
    element: active,
  };
}

/**
 * After a tier change that dropped the focus on <body>, or left it on an element React now uses for another view, hands
 * it on: to the same control of the same view, else that view's subject or first control, else what stands for the view
 * (its tab, Hide or rail button). Where no view had it, to the first of RESCUE. Returns what stands in for the view now,
 * or `keep` where that did not change.
 */
export function returnFocus(root: Element | null, was: Held | null, host: Host | undefined, activeOf: (host: Host) => string, keep: StandIn | null): StandIn | null {
  const box = root && was && host && (isStacked(host) || activeOf(host) === was.view) ? boxOf(root, host, was.view) : undefined;
  const strayed = !!was && !!host && document.activeElement === was.element && !box?.contains(was.element);
  if (!root || (document.activeElement !== document.body && !strayed)) return keep;
  if (was && host) {
    const controls = box && was.on === 'control' ? controlsOf(box) : [];
    const same = controls[was.index];
    const kept = same?.tagName === was.element.tagName ? same : undefined;
    const inside = kept
      ?? (was.on === 'control' ? box?.querySelector<HTMLElement>('[data-tier-focus]') ?? controls[0] : undefined)
      ?? (was.on === 'hide' ? box?.querySelector<HTMLElement>(ITS_HIDE) : undefined);
    const target = inside ?? standsFor(root, host.id, was.view);
    if (target) {
      target.focus();
      if (kept) sameCaret(was.element, kept);
      return inside ? null : { element: target, was };
    }
  }
  for (const selector of RESCUE) {
    const target = root.querySelector<HTMLElement>(selector);
    if (target) {
      target.focus();
      break;
    }
  }
  return keep;
}
