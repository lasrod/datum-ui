import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Section,
  Workspace,
  WorkspaceSizes,
  type WorkspaceChange,
  type WorkspaceDock,
  type WorkspaceHandle,
  type WorkspaceLayout,
  type WorkspaceMeasure,
} from '../../index';

const icons = { hide: <svg />, show: <svg /> };
const view = (id: string, label: string) => ({ id, label, content: <p>{label} content</p> });
const docks = (): { start: WorkspaceDock; end: WorkspaceDock; bottom: WorkspaceDock } => ({
  start: { name: 'Outliner', views: [view('outliner', 'Outliner')], min: 11, icons },
  end: { name: 'Inspector', views: [view('inspector', 'Inspector')], min: 17, icons },
  bottom: { name: 'Bottom dock', nameInText: 'bottom dock', views: [view('telemetry', 'Telemetry'), view('diagnostics', 'Diagnostics (2)')], min: 10, icons },
});
const ALL_OPEN: WorkspaceLayout = { open: { start: true, end: true, bottom: true }, size: {} };

/** The application holds the layout; the workspace only reports changes. */
function Demo({ initial = ALL_OPEN, onChange, onMeasure, handle, bottomSpan }: {
  initial?: WorkspaceLayout;
  onChange?: (next: WorkspaceLayout, change: WorkspaceChange) => void;
  onMeasure?: (measure: WorkspaceMeasure) => void;
  handle?: React.Ref<WorkspaceHandle>;
  bottomSpan?: 'centre' | 'full';
}) {
  const [layout, setLayout] = useState(initial);
  const [active, setActive] = useState<string>();
  const { start, end, bottom } = docks();
  return (
    <Workspace ref={handle} centreLabel="Viewport" layout={layout} bottomSpan={bottomSpan} onMeasure={onMeasure}
      onLayoutChange={(next, change) => { onChange?.(next, change); setLayout(next); }}
      start={start} end={end} bottom={{ ...bottom, activeView: active, onActiveViewChange: setActive }}>
      <canvas aria-label="Scene" />
    </Workspace>
  );
}

/** jsdom has no layout: give each region a size, in px, by its class or data-dock. */
function layoutOf(sizes: { root?: number; start?: number; end?: number; bottom?: number; surface?: [number, number]; views?: Record<string, number> }, mins: { surface?: [number, number] } = {}) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rect = (width: number, height: number) => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON() {} }) as DOMRect;
    if (this.classList.contains('datum-workspace')) return rect(sizes.root ?? 0, 600);
    if (this.classList.contains('datum-workspace-surface')) return rect(...(sizes.surface ?? [0, 0]));
    if (this.classList.contains('datum-workspace-stack-view')) return rect(0, sizes.views?.[this.dataset.view ?? ''] ?? 0);
    if (this.classList.contains('datum-workspace-dock')) {
      const dock = this.dataset.dock as 'start' | 'end' | 'bottom';
      return dock === 'bottom' ? rect(0, sizes.bottom ?? 0) : rect(sizes[dock] ?? 0, 0);
    }
    return rect(0, 0);
  });
  const real = window.getComputedStyle;
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element: Element, pseudo?: string | null) => {
    const style = real(element, pseudo);
    if (!(element as HTMLElement).classList?.contains('datum-workspace-surface') || !mins.surface) return style;
    const [minWidth, minHeight] = mins.surface;
    return new Proxy(style, { get: (target, key) => (key === 'minWidth' ? `${minWidth}px` : key === 'minHeight' ? `${minHeight}px` : Reflect.get(target, key)) });
  });
}

afterEach(() => vi.restoreAllMocks());

describe('Workspace', () => {
  it('puts the centre in a named region, and each dock behind its own header', () => {
    render(<Demo />);
    expect(screen.getByRole('region', { name: 'Viewport' })).toContainElement(screen.getByLabelText('Scene'));
    expect(screen.getByRole('heading', { name: 'Outliner' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Bottom dock' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide Outliner' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Hide bottom dock' })).toBeInTheDocument();
  });

  it('only reports a close: the application decides', async () => {
    const user = userEvent.setup();
    const changes: Array<[WorkspaceLayout, WorkspaceChange]> = [];
    const { start, end, bottom } = docks();
    render(<Workspace centreLabel="Viewport" layout={ALL_OPEN} onLayoutChange={(next, change) => changes.push([next, change])} start={start} end={end} bottom={bottom}>x</Workspace>);
    await user.click(screen.getByRole('button', { name: 'Hide Outliner' }));
    expect(changes).toEqual([[{ open: { start: false, end: true, bottom: true }, size: {} }, { dock: 'start', kind: 'close' }]]);
    expect(screen.getByRole('heading', { name: 'Outliner' })).toBeInTheDocument();
  });

  it('closes to a rail that keeps the name, and focus moves to it; the rail opens it again', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Hide Outliner' }));
    const rail = screen.getByRole('group', { name: 'Outliner' });
    const reopen = within(rail).getByRole('button', { name: 'Outliner' });
    expect(reopen).toHaveAttribute('aria-expanded', 'false');
    expect(reopen).toHaveFocus();

    await user.click(reopen);
    expect(screen.getByRole('button', { name: 'Hide Outliner' })).toHaveFocus();
  });

  it('keeps a button per view on a closed bottom dock, and opens on the one chosen', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Hide bottom dock' }));
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show bottom dock' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Diagnostics (2)' }));
    const tab = screen.getByRole('tab', { name: 'Diagnostics (2)' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(tab).toHaveFocus();
  });

  it('resizes from its splitter by keys, closes with Enter and resets on double-click', async () => {
    const user = userEvent.setup();
    layoutOf({ root: 1600, start: 224, surface: [800, 600] });
    const onChange = vi.fn();
    render(<Demo onChange={onChange} />);
    const splitter = screen.getByRole('separator', { name: 'Resize Outliner' });
    expect(splitter).toHaveAttribute('aria-valuenow', '14');

    act(() => splitter.focus());
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ size: { start: 15 } }), { dock: 'start', kind: 'resize' });

    fireEvent.doubleClick(splitter);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ size: { start: null } }), { dock: 'start', kind: 'reset' });

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: { start: false, end: true, bottom: true } }), { dock: 'start', kind: 'close' });
    expect(screen.getByRole('button', { name: 'Outliner' })).toHaveFocus();
  });

  it('lets a dock grow only by what the centre can give up', () => {
    // 16px rem: the surface is 40rem wide with a 36rem minimum, and 25rem tall with 13rem.
    layoutOf({ root: 1600, start: 224, end: 336, bottom: 224, surface: [640, 400] }, { surface: [576, 208] });
    render(<Demo />);
    const outliner = screen.getByRole('separator', { name: 'Resize Outliner' });
    expect(outliner).toHaveAttribute('aria-valuenow', '14');
    expect(outliner).toHaveAttribute('aria-valuemin', '11');
    expect(outliner).toHaveAttribute('aria-valuemax', '18');
    const dock = screen.getByRole('separator', { name: 'Resize bottom dock' });
    expect(dock).toHaveAttribute('aria-orientation', 'horizontal');
    expect(dock).toHaveAttribute('aria-valuemax', '26');
  });

  it('never claims a size below the minimum when the grid gave less', () => {
    layoutOf({ root: 1600, start: 160, surface: [576, 208] }, { surface: [576, 208] });
    render(<Demo />);
    const outliner = screen.getByRole('separator', { name: 'Resize Outliner' });
    expect(Number(outliner.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(outliner.getAttribute('aria-valuemin')));
    expect(outliner).toHaveAttribute('aria-valuemax', '10');
  });

  it('reports what each dock measures, for steppers and menus', () => {
    layoutOf({ root: 1600, start: 224, end: 336, bottom: 224, surface: [640, 400] }, { surface: [576, 208] });
    const onMeasure = vi.fn();
    render(<Demo onMeasure={onMeasure} />);
    const measure = onMeasure.mock.lastCall![0] as WorkspaceMeasure;
    expect(measure.tier).toBe('wide');
    expect(measure.docks.map((dock) => [dock.id, dock.name, dock.size, dock.max])).toEqual([
      ['start', 'Outliner', 14, 18], ['end', 'Inspector', 21, 25], ['bottom', 'Bottom dock', 14, 26],
    ]);
    expect(measure.centre).toEqual({ inline: 40, block: 25 });
  });

  it('reports the centre surface in CSS pixels with the pixel ratio, for a canvas', () => {
    layoutOf({ root: 1600, surface: [800, 500] });
    const onCentreSize = vi.fn();
    render(<Workspace centreLabel="Viewport" layout={ALL_OPEN} onLayoutChange={() => {}} onCentreSize={onCentreSize}>x</Workspace>);
    expect(onCentreSize).toHaveBeenCalledWith({ inline: 800, block: 500, dpr: window.devicePixelRatio || 1 });
  });

  it('at the medium tier, puts both side docks in one, with the end dock first', () => {
    layoutOf({ root: 50 * 16 });
    render(<Demo />);
    expect(screen.getByRole('tablist', { name: 'Side dock' })).toBeInTheDocument();
    expect(within(screen.getByRole('tablist', { name: 'Side dock' })).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Inspector', 'Outliner']);
    expect(screen.getByRole('button', { name: 'Hide side dock' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Outliner' })).not.toBeInTheDocument();
  });

  it('at the narrow tier, puts every view in the dock below, and removes none', () => {
    layoutOf({ root: 30 * 16 });
    render(<Demo />);
    const tabs = within(screen.getByRole('tablist', { name: 'Bottom dock' })).getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Inspector', 'Outliner', 'Telemetry', 'Diagnostics (2)']);
    expect(screen.queryByRole('separator', { name: 'Resize Outliner' })).not.toBeInTheDocument();
  });

  it('runs the bottom dock under the side docks when asked', () => {
    const { container } = render(<Demo bottomSpan="full" />);
    expect(container.querySelector('.datum-workspace')).toHaveAttribute('data-bottom-span', 'full');
  });

  it('moves focus into a dock on request, after the application opens it', async () => {
    const handle = createRef<WorkspaceHandle>();
    render(<Demo handle={handle} />);
    act(() => handle.current!.focus('bottom'));
    expect(screen.getByRole('tab', { name: 'Telemetry' })).toHaveFocus();
  });
});

/** A start dock that stacks two views, as Assurance Forge's left column does. */
function Stacked({ initial = ALL_OPEN, onChange, onMeasure, handle }: {
  initial?: WorkspaceLayout;
  onChange?: (next: WorkspaceLayout, change: WorkspaceChange) => void;
  onMeasure?: (measure: WorkspaceMeasure) => void;
  handle?: React.Ref<WorkspaceHandle>;
}) {
  const [layout, setLayout] = useState(initial);
  const { end, bottom } = docks();
  return (
    <Workspace ref={handle} centreLabel="Diagram" layout={layout} onMeasure={onMeasure}
      onLayoutChange={(next, change) => { onChange?.(next, change); setLayout(next); }}
      start={{ name: 'Explorer', arrangement: 'stacked', min: 14, icons,
        views: [{ ...view('cases', 'Case explorer'), nameInText: 'case explorer' }, view('arguments', 'Argument navigator')] }}
      end={end} bottom={bottom}>
      x
    </Workspace>
  );
}

describe('Workspace, a dock that stacks its views', () => {
  it('shows every view at once, each behind its own header with Hide, and no tabs', () => {
    render(<Stacked />);
    expect(screen.queryByRole('tablist', { name: 'Explorer' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Case explorer' })).toHaveTextContent('Case explorer content');
    expect(screen.getByRole('region', { name: 'Argument navigator' })).toHaveTextContent('Argument navigator content');
    expect(screen.getByRole('button', { name: 'Hide case explorer' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Hide Argument navigator' })).toBeInTheDocument();
  });

  it('says a splitter\'s size in the product\'s words (#312)', () => {
    layoutOf({ root: 1600, start: 224, surface: [800, 600] });
    const { start, end, bottom } = docks();
    render(<Workspace centreLabel="Viewport" layout={ALL_OPEN} onLayoutChange={() => {}} copy={{ splitterValue: (rem) => `${rem} レム` }}
      start={start} end={end} bottom={bottom}><canvas aria-label="Scene" /></Workspace>);
    expect(screen.getByRole('separator', { name: 'Resize Outliner' })).toHaveAttribute('aria-valuetext', '14 レム');
  });

  it('puts a splitter on the seam between two views, and none after the last', () => {
    render(<Stacked />);
    const seam = screen.getByRole('separator', { name: 'Resize case explorer' });
    expect(seam).toHaveAttribute('aria-orientation', 'horizontal');
    expect(document.getElementById(seam.getAttribute('aria-controls')!)).toContainElement(screen.getByRole('region', { name: 'Case explorer' }));
    expect(screen.queryByRole('separator', { name: 'Resize Argument navigator' })).not.toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'Resize Explorer' })).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('hides one view to a rail in its place, gives the other the dock, and shows it again', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Stacked onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Hide Argument navigator' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: ['arguments'] }, { dock: 'start', kind: 'close', view: 'arguments' });
    expect(screen.queryByRole('region', { name: 'Argument navigator' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Case explorer' })).toBeInTheDocument();
    expect(screen.queryByRole('separator', { name: 'Resize case explorer' })).not.toBeInTheDocument();

    // One button named by its view: no group around it to repeat a name.
    expect(screen.queryByRole('group', { name: 'Explorer' })).not.toBeInTheDocument();
    const reopen = screen.getByRole('button', { name: 'Argument navigator' });
    expect(reopen.closest('.datum-rail')).toHaveAttribute('data-view', 'arguments');
    expect(reopen).toHaveAttribute('aria-expanded', 'false');
    expect(reopen).toHaveFocus();

    await user.click(reopen);
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: [] }, { dock: 'start', kind: 'open', view: 'arguments' });
    expect(screen.getByRole('button', { name: 'Hide Argument navigator' })).toHaveFocus();
  });

  it('closes the dock when the last view showing is hidden, and its rail opens on the view chosen', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Stacked initial={{ ...ALL_OPEN, hidden: ['cases'] }} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Hide Argument navigator' }));
    expect(onChange).toHaveBeenLastCalledWith({ open: { start: false, end: true, bottom: true }, size: {}, hidden: ['cases'] }, { dock: 'start', kind: 'close' });
    const rail = screen.getByRole('group', { name: 'Explorer' });
    expect(within(rail).getAllByRole('button').map((button) => button.textContent)).toEqual(['Case explorer', 'Argument navigator']);
    expect(within(rail).getByRole('button', { name: 'Argument navigator' })).toHaveFocus();

    await user.click(within(rail).getByRole('button', { name: 'Case explorer' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: [] }, { dock: 'start', kind: 'open' });
    expect(screen.getByRole('button', { name: 'Hide case explorer' })).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Argument navigator' })).toBeInTheDocument();
  });

  it('resizes a view from its seam by keys, within what the other can give up, and resets and hides', async () => {
    const user = userEvent.setup();
    // 16px rem: the views are 12rem and 20rem, and each keeps 8rem.
    layoutOf({ root: 1600, start: 224, surface: [800, 600], views: { cases: 192, arguments: 320 } });
    const onChange = vi.fn();
    render(<Stacked onChange={onChange} />);
    const seam = screen.getByRole('separator', { name: 'Resize case explorer' });
    expect(seam).toHaveAttribute('aria-valuenow', '12');
    expect(seam).toHaveAttribute('aria-valuemin', '8');
    expect(seam).toHaveAttribute('aria-valuemax', '24');

    act(() => seam.focus());
    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ viewSize: { cases: 13 } }), { dock: 'start', kind: 'resize', view: 'cases' });
    expect(document.querySelector<HTMLElement>('[data-view="cases"]')!.style.getPropertyValue('--datum-workspace-view-size')).toBe('13rem');
    expect(document.querySelector('[data-view="cases"]')).toHaveAttribute('data-sized');
    expect(document.querySelector('.datum-workspace-stack-view[data-view="arguments"]')).not.toHaveAttribute('data-sized');

    fireEvent.doubleClick(seam);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ viewSize: { cases: null } }), { dock: 'start', kind: 'reset', view: 'cases' });

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ hidden: ['cases'] }), { dock: 'start', kind: 'close', view: 'cases' });
    expect(screen.getByRole('button', { name: 'Case explorer' })).toHaveFocus();
  });

  it('reports the views that can be resized, for steppers', () => {
    layoutOf({ root: 1600, start: 224, surface: [800, 600], views: { cases: 192, arguments: 320 } });
    const onMeasure = vi.fn();
    render(<Stacked onMeasure={onMeasure} />);
    const measure = onMeasure.mock.lastCall![0] as WorkspaceMeasure;
    expect(measure.docks[0]!.resizable).toEqual([{ id: 'cases', name: 'Case explorer', size: 12, min: 8, max: 24 }]);
    expect(measure.docks[1]!.resizable).toBeUndefined();
  });

  it('with three views, a seam moves only the end of its view: the ones before keep what they measure', async () => {
    const user = userEvent.setup();
    layoutOf({ root: 1600, start: 224, surface: [800, 600], views: { a: 160, b: 160, c: 320 } });
    const onChange = vi.fn();
    render(
      <Workspace centreLabel="Diagram" layout={ALL_OPEN} onLayoutChange={onChange}
        start={{ name: 'Explorer', arrangement: 'stacked', min: 14, icons, views: [view('a', 'A'), view('b', 'B'), view('c', 'C')] }}>x</Workspace>,
    );
    const seam = screen.getByRole('separator', { name: 'Resize B' });
    // B may take what C can give up, and nothing from A, which is before it.
    expect(seam).toHaveAttribute('aria-valuemax', '22');
    act(() => seam.focus());
    await user.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ viewSize: { a: 10, b: 11 } }), { dock: 'start', kind: 'resize', view: 'b' });
    fireEvent.doubleClick(seam);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ viewSize: { b: null } }), { dock: 'start', kind: 'reset', view: 'b' });
  });

  it('when every view is listed as hidden, shows the first, and showing another does not hide it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Stacked initial={{ ...ALL_OPEN, hidden: ['cases', 'arguments'] }} onChange={onChange} />);
    expect(screen.getByRole('region', { name: 'Case explorer' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Argument navigator' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: [] }, { dock: 'start', kind: 'open', view: 'arguments' });
    expect(screen.getByRole('region', { name: 'Case explorer' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Argument navigator' })).toBeInTheDocument();
  });

  it('falls back to tabs below the wide tier, with every view, hidden or not', () => {
    layoutOf({ root: 50 * 16 });
    render(<Stacked initial={{ ...ALL_OPEN, hidden: ['arguments'] }} />);
    const tabs = within(screen.getByRole('tablist', { name: 'Side dock' })).getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs).toEqual(['Inspector', 'Case explorer', 'Argument navigator']);
    expect(screen.queryByRole('separator', { name: 'Resize case explorer' })).not.toBeInTheDocument();
  });

  it('moves focus into the dock on request: the first view showing', () => {
    const handle = createRef<WorkspaceHandle>();
    render(<Stacked handle={handle} initial={{ ...ALL_OPEN, hidden: ['cases'] }} />);
    act(() => handle.current!.focus('start'));
    expect(screen.getByRole('button', { name: 'Hide Argument navigator' })).toHaveFocus();
  });
});

describe('Workspace, for a product\'s View menu', () => {
  const shownOf = (measure: WorkspaceMeasure) => Object.fromEntries(measure.docks.map((dock) => [dock.id, dock.views.map((v) => `${v.id}:${v.shown}`).join(' ')]));

  it('reports which dock holds each view at this tier, and whether it shows', () => {
    layoutOf({ root: 1600 });
    const onMeasure = vi.fn();
    render(<Stacked onMeasure={onMeasure} initial={{ ...ALL_OPEN, hidden: ['arguments'], open: { start: true, end: false, bottom: true } }} />);
    expect(shownOf(onMeasure.mock.lastCall![0])).toEqual({
      start: 'cases:true arguments:false', end: 'inspector:false', bottom: 'telemetry:true diagnostics:false',
    });
  });

  it('reports the merged docks below the wide tier: a tab shows only while it is selected', () => {
    layoutOf({ root: 50 * 16 });
    const onMeasure = vi.fn();
    render(<Stacked onMeasure={onMeasure} initial={{ ...ALL_OPEN, hidden: ['arguments'] }} />);
    expect(shownOf(onMeasure.mock.lastCall![0])).toEqual({ end: 'inspector:true cases:false arguments:false', bottom: 'telemetry:true diagnostics:false' });
  });

  it('shows and hides a stacked view on request, as its rail and its Hide do, without taking focus', () => {
    layoutOf({ root: 1600 });
    const handle = createRef<WorkspaceHandle>();
    const onChange = vi.fn();
    render(<><button type="button">Menu</button><Stacked handle={handle} onChange={onChange} /></>);
    screen.getByRole('button', { name: 'Menu' }).focus();
    act(() => handle.current!.hideView('arguments'));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: ['arguments'] }, { dock: 'start', kind: 'close', view: 'arguments' });
    expect(screen.queryByRole('region', { name: 'Argument navigator' })).not.toBeInTheDocument();
    act(() => handle.current!.hideView('cases'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: { start: false, end: true, bottom: true } }), { dock: 'start', kind: 'close' });
    act(() => handle.current!.showView('arguments'));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: [] }, { dock: 'start', kind: 'open' });
    expect(screen.getByRole('region', { name: 'Argument navigator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus();
  });

  it('shows a tab by opening its dock and selecting it, and hides it by closing the dock only while it is selected', () => {
    layoutOf({ root: 1600 });
    const handle = createRef<WorkspaceHandle>();
    const onChange = vi.fn();
    render(<Demo handle={handle} onChange={onChange} initial={{ ...ALL_OPEN, open: { start: true, end: true, bottom: false } }} />);
    act(() => handle.current!.showView('diagnostics'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: { start: true, end: true, bottom: true } }), { dock: 'bottom', kind: 'open' });
    expect(screen.getByRole('tab', { name: 'Diagnostics (2)' })).toHaveAttribute('aria-selected', 'true');
    onChange.mockClear();
    act(() => handle.current!.hideView('telemetry'));
    expect(onChange).not.toHaveBeenCalled();
    act(() => handle.current!.hideView('diagnostics'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: { start: true, end: true, bottom: false } }), { dock: 'bottom', kind: 'close' });
  });

  it('below the wide tier, shows a view in the dock that holds it there, and tells the dock it belongs to', () => {
    layoutOf({ root: 50 * 16 });
    const handle = createRef<WorkspaceHandle>();
    const onChange = vi.fn();
    const onStartView = vi.fn();
    const { end, bottom } = docks();
    function Medium() {
      const [layout, setLayout] = useState<WorkspaceLayout>({ ...ALL_OPEN, open: { start: true, end: false, bottom: true } });
      return (
        <Workspace ref={handle} centreLabel="Diagram" layout={layout} onLayoutChange={(next, change) => { onChange(next, change); setLayout(next); }}
          start={{ name: 'Explorer', arrangement: 'stacked', min: 14, icons, onActiveViewChange: onStartView, views: [view('cases', 'Case explorer'), view('arguments', 'Argument navigator')] }}
          end={end} bottom={bottom}>x</Workspace>
      );
    }
    render(<Medium />);
    act(() => handle.current!.showView('arguments'));
    // The side docks are one at this tier, under the end dock's layout.
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: { start: true, end: true, bottom: true } }), { dock: 'end', kind: 'open' });
    expect(onStartView).toHaveBeenLastCalledWith('arguments');
    expect(screen.getByRole('tab', { name: 'Argument navigator' })).toHaveAttribute('aria-selected', 'true');
  });

  it('is one handle for the workspace\'s life, with the layout as it is now, so it may be kept in state (#424)', () => {
    layoutOf({ root: 1600 });
    const given = vi.fn();
    const onChange = vi.fn();
    function InState() {
      const [workspace, setWorkspace] = useState<WorkspaceHandle | null>(null);
      given(workspace);
      return <Stacked handle={setWorkspace} onChange={onChange} />;
    }
    render(<InState />);
    const first = given.mock.lastCall![0] as WorkspaceHandle;
    act(() => first.hideView('arguments'));
    expect(screen.queryByRole('region', { name: 'Argument navigator' })).not.toBeInTheDocument();
    // The same handle, after the layout changed: it shows what is hidden now.
    act(() => first.showView('arguments'));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, hidden: [] }, { dock: 'start', kind: 'open', view: 'arguments' });
    expect(screen.getByRole('region', { name: 'Argument navigator' })).toBeInTheDocument();
    expect(new Set(given.mock.calls.map(([handle]) => handle).filter((handle) => handle !== null)).size).toBe(1);
  });

  it('gives an inline ref that keeps it in state the same handle each time (#424)', () => {
    layoutOf({ root: 1600 });
    const given = vi.fn();
    function Inline() {
      const [, setWorkspace] = useState<WorkspaceHandle | null>(null);
      return <Stacked handle={(handle) => { if (handle) given(handle); setWorkspace(handle); }} />;
    }
    const { rerender } = render(<Inline />);
    rerender(<Inline />);
    expect(new Set(given.mock.calls.map(([handle]) => handle as unknown)).size).toBe(1);
  });

  it('gives the handle to a ref that does not change once, over several renders (#424)', () => {
    layoutOf({ root: 1600 });
    const given = vi.fn();
    const { rerender } = render(<Stacked handle={given} />);
    rerender(<Stacked handle={given} />);
    rerender(<Stacked handle={given} />);
    expect(given).toHaveBeenCalledTimes(1);
  });
});

describe('WorkspaceSizes', () => {
  const measure: WorkspaceMeasure = {
    tier: 'wide',
    docks: [
      { id: 'start', name: 'Outliner', open: true, size: 11, min: 11, max: 20, views: [{ id: 'outliner', shown: true }] },
      { id: 'end', name: 'Inspector', open: false, size: 0, min: 17, max: 0, views: [{ id: 'inspector', shown: false }] },
      { id: 'bottom', name: 'Bottom dock', open: true, size: 14, min: 10, max: 15, views: [{ id: 'telemetry', shown: true }, { id: 'diagnostics', shown: false }] },
    ],
    centre: { inline: 40, block: 20 },
  };

  it('steps each open dock within its limits, with no dragging', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<WorkspaceSizes measure={measure} layout={ALL_OPEN} onLayoutChange={onChange} icons={{ smaller: <svg />, larger: <svg /> }} />);
    expect(screen.queryByRole('button', { name: 'Make Inspector larger' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make Outliner smaller' })).toHaveAttribute('aria-disabled', 'true');
    // At its limit a step says why (decisions/0038).
    expect(screen.getByRole('button', { name: 'Make Outliner smaller' })).toHaveAccessibleDescription('Already at its smallest');

    await user.click(screen.getByRole('button', { name: 'Make Outliner larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ open: ALL_OPEN.open, size: { start: 13 } }, { dock: 'start', kind: 'resize' });
    await user.click(screen.getByRole('button', { name: 'Make Bottom dock larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ open: ALL_OPEN.open, size: { bottom: 15 } }, { dock: 'bottom', kind: 'resize' });
  });

  it('says why a dock that takes its content\'s height cannot be sized, and steps nothing (#353)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const short: WorkspaceMeasure = { ...measure, tier: 'narrow', docks: [{ ...measure.docks[2]!, size: 49.88, min: 49.88, max: 49.88, fitsContent: true }] };
    render(<WorkspaceSizes measure={short} layout={ALL_OPEN} onLayoutChange={onChange} icons={{ smaller: <svg />, larger: <svg /> }} />);
    for (const name of ['Make Bottom dock smaller', 'Make Bottom dock larger']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAccessibleDescription('Its height follows its content in a window this short');
      await user.click(button);
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('steps a stacked dock\'s views too, after their dock', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const stacked: WorkspaceMeasure = {
      ...measure,
      docks: [{ ...measure.docks[0]!, name: 'Explorer', resizable: [{ id: 'cases', name: 'Case explorer', size: 12, min: 8, max: 13 }] }, ...measure.docks.slice(1)],
    };
    const { container } = render(<WorkspaceSizes measure={stacked} layout={ALL_OPEN} onLayoutChange={onChange} icons={{ smaller: <svg />, larger: <svg /> }} />);
    expect([...container.querySelectorAll('dt')].map((term) => term.textContent)).toEqual(['Explorer', 'Case explorer', 'Bottom dock']);
    await user.click(screen.getByRole('button', { name: 'Make Case explorer larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, viewSize: { cases: 13 } }, { dock: 'start', kind: 'resize', view: 'cases' });
  });

  it('holds the views before the one stepped at what they measure, so only its own seam moves', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const stacked: WorkspaceMeasure = {
      ...measure,
      docks: [{ ...measure.docks[0]!, resizable: [{ id: 'a', name: 'A', size: 10, min: 8, max: 14 }, { id: 'b', name: 'B', size: 10, min: 8, max: 14 }] }, ...measure.docks.slice(1)],
    };
    render(<WorkspaceSizes measure={stacked} layout={ALL_OPEN} onLayoutChange={onChange} icons={{ smaller: <svg />, larger: <svg /> }} />);
    await user.click(screen.getByRole('button', { name: 'Make B larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ALL_OPEN, viewSize: { a: 10, b: 12 } }, { dock: 'start', kind: 'resize', view: 'b' });
  });
});

describe('Workspace, focus across a tier change (#153)', () => {
  const observers = new Set<(entries: unknown[]) => void>();
  beforeEach(() => {
    observers.clear();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly measure: (entries: unknown[]) => void) {}
      observe() { observers.add(this.measure); }
      unobserve() {}
      disconnect() { observers.delete(this.measure); }
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const widen = (rem: number) => {
    vi.restoreAllMocks();
    layoutOf({ root: rem * 16 });
    act(() => [...observers].forEach((measure) => measure([])));
  };

  const withFields = (id: string, label: string) => ({ id, label, content: <><input aria-label={`Find in ${label}`} defaultValue="brake" /><button type="button">{`Open in ${label}`}</button></> });
  function Case({ open = ALL_OPEN.open }: { open?: WorkspaceLayout['open'] }) {
    const [layout, setLayout] = useState<WorkspaceLayout>({ open, size: {} });
    const [view, setView] = useState('log');
    return (
      <Workspace centreLabel="Diagram" layout={layout} onLayoutChange={setLayout}
        start={{ name: 'Explorer', arrangement: 'stacked', min: 14, icons, views: [withFields('cases', 'Cases'), withFields('outline', 'Outline')] }}
        end={{ name: 'Review', min: 17, icons, views: [{ ...withFields('review', 'Review'), title: 'G2', actions: <button type="button">Refresh</button> }] }}
        bottom={{ name: 'Bottom dock', min: 10, icons, activeView: view, onActiveViewChange: setView, views: [withFields('log', 'Log'), withFields('problems', 'Problems')] }}>
        <input className="datum-input" aria-label="Zoom" />
      </Workspace>
    );
  }
  const focused = () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent;

  it('keeps the view and the control that had it, at every tier and back', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    act(() => screen.getByRole('button', { name: 'Open in Outline' }).focus());
    widen(50);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Open in Outline');
    widen(30);
    expect(focused()).toBe('Open in Outline');
    widen(100);
    expect(focused()).toBe('Open in Outline');
  });

  it('keeps a view of the bottom dock, and one whose header has controls of its own', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    act(() => screen.getByRole('textbox', { name: 'Find in Log' }).focus());
    widen(30);
    expect(screen.getByRole('tab', { name: 'Log' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Find in Log');
    widen(100);
    act(() => screen.getByRole('button', { name: 'Open in Review' }).focus());
    widen(50);
    expect(focused()).toBe('Open in Review');
  });

  it('keeps the caret of a text field', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Find in Review' });
    act(() => { field().focus(); field().setSelectionRange(1, 3); });
    widen(50);
    expect(field()).toHaveFocus();
    expect([field().selectionStart, field().selectionEnd]).toEqual([1, 3]);
  });

  it('leaves the view chosen in another dock as it was', () => {
    layoutOf({ root: 50 * 16 });
    render(<Case />);
    fireEvent.click(screen.getByRole('tab', { name: 'Outline' }));
    // Chosen without the focus in it: kept where that tier's dock holds it too.
    act(() => document.body.focus());
    act(() => (document.activeElement as HTMLElement).blur());
    widen(30);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    widen(50);
    act(() => screen.getByRole('textbox', { name: 'Find in Log' }).focus());
    widen(30);
    expect(screen.getByRole('tab', { name: 'Log' })).toHaveAttribute('aria-selected', 'true');
    widen(50);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Find in Log');
  });

  it('keeps a Hide a Hide and a tab a tab', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    act(() => screen.getByRole('button', { name: 'Hide Outline' }).focus());
    widen(50);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Hide side dock');
    act(() => screen.getByRole('tab', { name: 'Outline' }).focus());
    widen(30);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveFocus();
  });

  it('leaves a closed dock closed, with the focus on the rail button of the view', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case open={{ start: true, end: false, bottom: true }} />);
    act(() => screen.getByRole('textbox', { name: 'Find in Outline' }).focus());
    widen(50);
    expect(screen.queryByRole('tab', { name: 'Outline' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
  });

  it('gives the focus back to the control it left on its way through a closed dock (#200)', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case open={{ start: true, end: false, bottom: false }} />);
    act(() => screen.getByRole('button', { name: 'Open in Outline' }).focus());
    for (const closed of [30, 50, 30]) {
      widen(closed);
      expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
    }
    widen(100);
    expect(focused()).toBe('Open in Outline');
    act(() => screen.getByRole('button', { name: 'Hide Outline' }).focus());
    widen(30);
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
    widen(100);
    expect(focused()).toBe('Hide Outline');
  });

  it('takes the focus on a rail button to its view when the next tier shows it', () => {
    layoutOf({ root: 30 * 16 });
    render(<Case open={{ start: true, end: true, bottom: false }} />);
    act(() => screen.getByRole('button', { name: 'Outline' }).focus());
    widen(50);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Find in Outline');
  });

  it('keeps the view that was on when its dock is hidden before the change', () => {
    layoutOf({ root: 30 * 16 });
    render(<Case />);
    fireEvent.click(screen.getByRole('tab', { name: 'Outline' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hide Bottom dock' }));
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
    widen(50);
    expect(screen.getByRole('tab', { name: 'Outline' })).toHaveAttribute('aria-selected', 'true');
    expect(focused()).toBe('Find in Outline');
  });

  it('closes a stacked dock to the button of a view that showed, not of a hidden one', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Cases' }));
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize Explorer' }), { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
  });

  it('never takes the focus into a workspace inside it', () => {
    layoutOf({ root: 100 * 16 });
    const dock = (name: string) => ({ name, min: 10, icons, views: [withFields(name, name)] });
    render(
      <Workspace centreLabel="Outer" layout={{ open: { start: false, end: false, bottom: false }, size: {} }} onLayoutChange={() => {}} bottom={dock('Log')}>
        <Workspace centreLabel="Inner" layout={ALL_OPEN} onLayoutChange={() => {}} bottom={dock('Notes')}>x</Workspace>
      </Workspace>,
    );
    act(() => screen.getByRole('button', { name: 'Log' }).focus());
    widen(50);
    expect(screen.getByRole('button', { name: 'Log' })).toHaveFocus();
  });

  it('leaves the focus on a rail button that the next tier still has', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case open={{ start: true, end: true, bottom: false }} />);
    act(() => screen.getByRole('button', { name: 'Problems' }).focus());
    widen(30);
    expect(screen.getByRole('button', { name: 'Problems' })).toHaveFocus();
    widen(100);
    expect(screen.getByRole('button', { name: 'Problems' })).toHaveFocus();
    widen(30);
    act(() => screen.getByRole('button', { name: 'Show Bottom dock' }).focus());
    widen(100);
    expect(screen.getByRole('button', { name: 'Show Bottom dock' })).toHaveFocus();
    // It stands for the dock, so no other dock's view changes.
    widen(50);
    expect(screen.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the focus on the button of a view hidden in its stacked dock, and takes it back to the view', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Outline' }));
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
    widen(50);
    expect(focused()).toBe('Find in Outline');
    act(() => screen.getByRole('button', { name: 'Open in Outline' }).focus());
    widen(100);
    expect(screen.getByRole('button', { name: 'Outline' })).toHaveFocus();
    widen(50);
    expect(focused()).toBe('Open in Outline');
  });

  it('chooses nothing when the focus was elsewhere', () => {
    layoutOf({ root: 100 * 16 });
    render(<><Case /><button type="button">Outside</button></>);
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());
    widen(50);
    expect(screen.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });
});

describe('Workspace, sections across a tier change (#386)', () => {
  const observers = new Set<(entries: unknown[]) => void>();
  beforeEach(() => {
    observers.clear();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly measure: (entries: unknown[]) => void) {}
      observe() { observers.add(this.measure); }
      unobserve() {}
      disconnect() { observers.delete(this.measure); }
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const widen = (rem: number) => {
    vi.restoreAllMocks();
    layoutOf({ root: rem * 16 });
    act(() => [...observers].forEach((measure) => measure([])));
  };
  function Case({ subject = 'one', twice = false }: { subject?: string; twice?: boolean }) {
    const content = (
      <>
        <Section title="Position" key={`${subject}-position`}><input aria-label="Heading" /></Section>
        <Section title={<>Events ({2})</>} defaultOpen={false} key={`${subject}-events`}><p>Braked</p></Section>
        {twice ? <Section title="Position" key="twice"><p>Another</p></Section> : null}
      </>
    );
    return (
      <Workspace centreLabel="Diagram" layout={ALL_OPEN} onLayoutChange={() => {}}
        start={{ name: 'Explorer', min: 14, icons, views: [{ id: 'cases', label: 'Cases', content: <Section title="Position"><p>Its own</p></Section> }] }}
        end={{ name: 'Inspector', min: 17, icons, views: [{ id: 'inspector', label: 'Inspector', content }] }}>
        <p>Canvas</p>
      </Workspace>
    );
  }
  const inspector = () => within(screen.getByRole('button', { name: 'Events (2)' }).closest<HTMLElement>('.datum-panel-body, .datum-tab-panel')!);
  const states = () => inspector().getAllByRole('button').map((button) => button.getAttribute('aria-expanded')).join();

  it('stay as they were, at every tier and back', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case />);
    act(() => inspector().getByRole('button', { name: 'Events (2)' }).focus());
    fireEvent.click(inspector().getByRole('button', { name: 'Position' }));
    fireEvent.click(inspector().getByRole('button', { name: 'Events (2)' }));
    expect(states()).toBe('false,true');
    for (const rem of [50, 30, 100]) {
      widen(rem);
      expect(states()).toBe('false,true');
      expect(document.activeElement).toBe(inspector().getByRole('button', { name: 'Events (2)' }));
    }
  });

  it('of another subject open as they say themselves', () => {
    layoutOf({ root: 100 * 16 });
    const { rerender } = render(<Case />);
    act(() => inspector().getByRole('button', { name: 'Position' }).focus());
    fireEvent.click(inspector().getByRole('button', { name: 'Position' }));
    widen(50);
    expect(states()).toBe('false,false');
    rerender(<Case subject="two" />);
    expect(states()).toBe('true,false');
  });

  it('with the same title, and not alike, open as they say themselves', () => {
    layoutOf({ root: 100 * 16 });
    render(<Case twice />);
    act(() => inspector().getAllByRole('button')[0]!.focus());
    fireEvent.click(inspector().getAllByRole('button', { name: 'Position' })[0]!);
    widen(50);
    expect(states()).toBe('true,false,true');
  });
});
