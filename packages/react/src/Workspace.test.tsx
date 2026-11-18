import { createRef, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Workspace,
  WorkspaceSizes,
  type WorkspaceChange,
  type WorkspaceDock,
  type WorkspaceHandle,
  type WorkspaceLayout,
  type WorkspaceMeasure,
} from './index';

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
function layoutOf(sizes: { root?: number; start?: number; end?: number; bottom?: number; surface?: [number, number] }, mins: { surface?: [number, number] } = {}) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const rect = (width: number, height: number) => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON() {} }) as DOMRect;
    if (this.classList.contains('datum-workspace')) return rect(sizes.root ?? 0, 600);
    if (this.classList.contains('datum-workspace-surface')) return rect(...(sizes.surface ?? [0, 0]));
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

describe('WorkspaceSizes', () => {
  const measure: WorkspaceMeasure = {
    tier: 'wide',
    docks: [
      { id: 'start', name: 'Outliner', open: true, size: 11, min: 11, max: 20 },
      { id: 'end', name: 'Inspector', open: false, size: 0, min: 17, max: 0 },
      { id: 'bottom', name: 'Bottom dock', open: true, size: 14, min: 10, max: 15 },
    ],
    centre: { inline: 40, block: 20 },
  };

  it('steps each open dock within its limits, with no dragging', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<WorkspaceSizes measure={measure} layout={ALL_OPEN} onLayoutChange={onChange} icons={{ smaller: <svg />, larger: <svg /> }} />);
    expect(screen.queryByRole('button', { name: 'Make Inspector larger' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make Outliner smaller' })).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('button', { name: 'Make Outliner larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ open: ALL_OPEN.open, size: { start: 13 } }, { dock: 'start', kind: 'resize' });
    await user.click(screen.getByRole('button', { name: 'Make Bottom dock larger' }));
    expect(onChange).toHaveBeenLastCalledWith({ open: ALL_OPEN.open, size: { bottom: 15 } }, { dock: 'bottom', kind: 'resize' });
  });
});
