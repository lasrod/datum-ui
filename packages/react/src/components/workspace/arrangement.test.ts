import { describe, expect, it } from 'vitest';
import {
  activeView, arrange, dockBounds, findView, heldBefore, hiddenAsDrawn, hostFor, hostsOf, shownViews, tierFor, viewBounds,
  type Docks, type Host, type Measured,
} from './arrangement';
import type { WorkspaceCopy, WorkspaceDock, WorkspaceDockId, WorkspaceLayout, WorkspaceTier } from './Workspace';

const copy = { sideDock: 'Side dock', sideDockInText: 'side dock' } as WorkspaceCopy;
const dock = (name: string, ids: string, more: Partial<WorkspaceDock> = {}): WorkspaceDock =>
  ({ name, views: [...ids].map((id) => ({ id, label: id, content: null })), min: 10, icons: { hide: null, show: null }, ...more });
const START = dock('Explorer', 'ab', { arrangement: 'stacked' });
const END = dock('Review', 'r');
const BOTTOM = dock('Bottom dock', 'lp', { nameInText: 'bottom dock' });
const layout = (more: Partial<WorkspaceLayout> = {}): WorkspaceLayout => ({ open: { start: true, end: true, bottom: true }, size: {}, ...more });
const stack = (ids: string): Host => ({ ...dock('Stack', ids, { arrangement: 'stacked' }), id: 'start', nameInText: 'Stack' });
/** A dock as "position=id:views", with "tabs", "stacked" or nothing, and + where docks merged. */
const drawn = (tier: WorkspaceTier, docks: Docks) => hostsOf(arrange(tier, docks, copy)).map(({ position, host }) =>
  `${position}=${host.id}:${host.views.map((view) => view.id).join('')}${host.merged ? '+' : ''} ${host.arrangement ?? '-'} "${host.nameInText}"`);

describe('tierFor', () => {
  it.each<[number, WorkspaceTier]>([[120, 'wide'], [70, 'wide'], [69.99, 'medium'], [44, 'medium'], [43.99, 'narrow'], [1, 'narrow']])('%s rem is %s', (width, tier) =>
    expect(tierFor(width, { wide: 70, medium: 44 })).toBe(tier));
});

describe('arrange', () => {
  it.each<[string, WorkspaceTier, Docks, string[]]>([
    ['every dock, wide', 'wide', { start: START, end: END, bottom: BOTTOM }, ['start=start:ab stacked "Explorer"', 'end=end:r - "Review"', 'bottom=bottom:lp - "bottom dock"']],
    ['every dock, medium', 'medium', { start: START, end: END, bottom: BOTTOM }, ['end=end:rab+ tabs "side dock"', 'bottom=bottom:lp tabs "bottom dock"']],
    ['every dock, narrow', 'narrow', { start: START, end: END, bottom: BOTTOM }, ['bottom=bottom:rablp+ tabs "bottom dock"']],
    ['no start, medium', 'medium', { end: END, bottom: BOTTOM }, ['end=end:r tabs "Review"', 'bottom=bottom:lp tabs "bottom dock"']],
    ['no start, narrow', 'narrow', { end: END, bottom: BOTTOM }, ['bottom=bottom:rlp+ tabs "bottom dock"']],
    ['no end, medium: the start dock stays on its side', 'medium', { start: START, bottom: BOTTOM }, ['start=start:ab tabs "Explorer"', 'bottom=bottom:lp tabs "bottom dock"']],
    ['no bottom, medium', 'medium', { start: START, end: END }, ['end=end:rab+ tabs "side dock"']],
    ['no bottom, narrow: the end dock leads, below', 'narrow', { start: START, end: END }, ['bottom=end:rab+ tabs "side dock"']],
    ['only a start dock, narrow', 'narrow', { start: START }, ['bottom=start:ab tabs "Explorer"']],
    ['only a bottom dock, medium', 'medium', { bottom: BOTTOM }, ['bottom=bottom:lp tabs "bottom dock"']],
    ['no docks, wide', 'wide', {}, []],
    ['no docks, medium', 'medium', {}, []],
    ['no docks, narrow', 'narrow', {}, []],
  ])('%s', (_, tier, docks, expected) => expect(drawn(tier, docks)).toEqual(expected));

  it('loses no view and shows none twice, whichever docks there are', () => {
    for (let which = 0; which < 8; which++) {
      const docks: Docks = { ...(which & 1 ? { start: START } : {}), ...(which & 2 ? { end: END } : {}), ...(which & 4 ? { bottom: BOTTOM } : {}) };
      const all = Object.values(docks).flatMap((one) => one.views.map((view) => view.id)).sort();
      for (const tier of ['wide', 'medium', 'narrow'] as const) {
        expect(hostsOf(arrange(tier, docks, copy)).flatMap(({ host }) => host.views.map((view) => view.id)).sort()).toEqual(all);
      }
    }
  });
});

describe('hostFor', () => {
  it.each<[WorkspaceTier, WorkspaceDockId, Docks, WorkspaceDockId | undefined]>([
    ['wide', 'start', { start: START, end: END }, 'start'],
    ['wide', 'bottom', { start: START, end: END }, undefined],
    ['medium', 'start', { start: START, end: END }, 'end'],
    ['medium', 'end', { start: START }, 'start'],
    ['medium', 'bottom', { start: START, bottom: BOTTOM }, 'bottom'],
    ['medium', 'bottom', { start: START }, undefined],
    ['narrow', 'start', { start: START, end: END, bottom: BOTTOM }, 'bottom'],
    ['narrow', 'bottom', { start: START, end: END }, 'end'],
    ['narrow', 'end', {}, undefined],
  ])('%s, asked for %s', (tier, id, docks, expected) => expect(hostFor(tier, arrange(tier, docks, copy), id)?.id).toBe(expected));
});

describe('findView', () => {
  const docks = { start: START, end: END, bottom: BOTTOM };
  it.each<[WorkspaceTier, string, WorkspaceDockId | undefined]>([['wide', 'b', 'start'], ['medium', 'b', 'end'], ['narrow', 'b', 'bottom'], ['wide', 'gone', undefined]])(
    '%s, view %s', (tier, id, expected) => expect(findView(arrange(tier, docks, copy), id)?.host.id).toBe(expected));
});

describe('what a stacked dock shows', () => {
  it.each<[string, string[] | undefined, string, string[]]>([
    ['nothing hidden', undefined, 'abc', []],
    ['the middle one hidden', ['b'], 'ac', ['b']],
    ['every one listed: the first shows, and is not hidden', ['a', 'b', 'c'], 'a', ['b', 'c']],
    ['a view of another dock', ['x'], 'abc', ['x']],
  ])('%s', (_, hidden, shown, drawnHidden) => {
    const host = stack('abc');
    expect(shownViews(host, hidden).map((view) => view.id).join('')).toBe(shown);
    expect(hiddenAsDrawn({ start: host }, hidden)).toEqual(drawnHidden);
  });
  it('leaves the list alone where the views are tabs', () => expect(hiddenAsDrawn({ start: { ...stack('ab'), arrangement: 'tabs' } }, ['a', 'b'])).toEqual(['a', 'b']));
});

describe('activeView', () => {
  const host = stack('abc');
  it.each<[string, Partial<Host>, { own?: string; merged?: string[] }, string]>([
    ['the first, with nothing chosen', {}, {}, 'a'],
    ['the one the product names', { activeView: 'b' }, { own: 'c' }, 'b'],
    ['the one chosen here, where the product names none', {}, { own: 'c' }, 'c'],
    ['the first, where the one named is gone', { activeView: 'gone' }, {}, 'a'],
    ['merged: the last one chosen', { merged: true, activeView: 'a' }, { merged: ['b', 'c'] }, 'c'],
    ['merged: the last one chosen that it holds', { merged: true }, { merged: ['b', 'x'] }, 'b'],
    ['merged: the one named, with nothing chosen', { merged: true, activeView: 'c' }, { own: 'b' }, 'c'],
    ['nothing, in a dock with no views', { views: [] }, {}, ''],
  ])('%s', (_, more, { own, merged = [] }, expected) => expect(activeView({ ...host, ...more }, { own: { start: own }, merged })).toBe(expected));
});

describe('dockBounds', () => {
  const measured: Measured = { docks: { start: { size: 20, min: 11 }, bottom: { size: 9, min: 5, fits: true } }, views: {}, surface: { inline: 50, block: 10, minInline: 36, minBlock: 13 } };
  it.each<[string, 'start' | 'end' | 'bottom', Measured, object]>([
    ['grows by what the centre can give', 'start', measured, { size: 20, min: 11, max: 34 }],
    ['not at all, where the centre is at its least', 'bottom', { ...measured, docks: { bottom: { size: 9, min: 5 } } }, { size: 9, min: 5, max: 9 }],
    ['is fixed, where it takes its content\'s height', 'bottom', measured, { size: 9, min: 9, max: 9, fitsContent: true }],
    ['has its own minimum before it is measured', 'end', measured, { size: 0, min: 17, max: 14 }],
  ])('%s', (_, position, from, expected) => expect(dockBounds(position, position, from, 17)).toEqual(expected));
});

describe('viewBounds', () => {
  const views = { a: { size: 10, min: 8 }, b: { size: 12, min: 8 }, c: { size: 20, min: 8 } };
  it.each<[string, string, Partial<WorkspaceLayout>, number]>([
    ['every view after it gives', 'a', {}, 26],
    ['a sized one does not', 'a', { viewSize: { b: 12 } }, 22],
    ['the last one gives though it is sized', 'b', { viewSize: { c: 20 } }, 24],
    ['a hidden one is not there', 'a', { hidden: ['c'] }, 14],
    ['the last has nothing after it', 'c', {}, 20],
  ])('%s', (_, id, more, max) => {
    const host = stack('abc');
    const view = host.views.find((one) => one.id === id)!;
    expect(viewBounds(host, view, layout(more), views)).toEqual({ ...views[id as 'a'], max });
  });
});

describe('heldBefore', () => {
  it('keeps what the unsized views measure, and leaves the sized and the unmeasured', () =>
    expect(heldBefore(['a', 'b', 'c'], layout({ viewSize: { b: 12 } }), (id) => ({ a: 10, b: 13 })[id])).toEqual({ a: 10 }));
});
