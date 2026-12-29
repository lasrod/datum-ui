import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Checkbox, DatumRoot, Dialog, SegmentedControl, StatusBar, StatusBarButton, Toggletip, Tooltip } from '../../index';
import { TOOLTIP_CLOSE_DELAY } from '../../components/tooltip/Tooltip';
import { REASON_DELAY } from './Reason';

const WHY = 'Connect a runtime first';

/** The control hears the pointer itself, on the element; jsdom keeps no pointerType of its own. */
function pointer(element: Element, type: 'enter' | 'leave', pointerType = 'mouse') {
  const event = new MouseEvent(`pointer${type}`, { bubbles: false });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(element, event);
}
/** The surface is React's: its pointer enter and leave come from pointerover and pointerout. */
function over(element: Element, type: 'over' | 'out') {
  const event = new MouseEvent(`pointer${type}`, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  fireEvent(element, event);
}

const tip = () => document.querySelector<HTMLElement>('.datum-tooltip[data-reason]');
/** With the test's own clock, the surface leaves a frame after it closes. */
const settle = () => act(() => { vi.advanceTimersByTime(50); });
/** The polite region a press fills: the element after the description. */
const regionOf = (control: HTMLElement) => document.getElementById(control.getAttribute('aria-describedby')!.split(' ').pop()!)!.nextElementSibling as HTMLElement;

describe('Button, unavailable with a reason', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('is described by its reason, in the page from the start, with an empty polite region and no surface', () => {
    render(<DatumRoot theme="light" density="touch" lang="en"><Button unavailable reason={WHY}>Run on device</Button></DatumRoot>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription(WHY);
    const region = regionOf(button);
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toBeEmptyDOMElement();
    expect(tip()).toBeNull();
    // The description is beside the button, not in it: the name is the label alone.
    expect(button).toHaveTextContent(/^Run on device$/);
  });

  it('says nothing while it is available, and keeps a description the product gave', () => {
    const { rerender } = render(<><Button reason={WHY} aria-describedby="more">Run on device</Button><p id="more">Uses the last build</p></>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    expect(button).toHaveAccessibleDescription('Uses the last build');
    rerender(<><Button unavailable reason={WHY} aria-describedby="more">Run on device</Button><p id="more">Uses the last build</p></>);
    // The same element: focus stays on a button that becomes unavailable.
    expect(screen.getByRole('button', { name: 'Run on device' })).toBe(button);
    expect(button).toHaveAccessibleDescription(`Uses the last build ${WHY}`);
  });

  it('opens on keyboard focus, through the overlay root, hidden from assistive technology, and closes on blur', async () => {
    const user = userEvent.setup();
    render(<DatumRoot theme="light" density="touch" lang="en"><Button unavailable reason={WHY}>Run on device</Button><Button>Next</Button></DatumRoot>);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Run on device' })).toHaveFocus();
    expect(tip()).toHaveTextContent(WHY);
    expect(tip()).toHaveAttribute('aria-hidden', 'true');
    expect(tip()).toHaveAttribute('data-datum-theme', 'light');
    expect(tip()).toHaveAttribute('data-datum-density', 'touch');
    // Arriving is read from the description: the region stays empty until a press.
    expect(regionOf(screen.getByRole('button', { name: 'Run on device' }))).toBeEmptyDOMElement();
    await user.tab();
    expect(tip()).toBeNull();
  });

  it('opens and pins on a click, Enter and Space, says the reason in the region each time, and does nothing else', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Button type="submit" unavailable reason={WHY} onClick={onClick}>Run on device</Button></form>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    const region = regionOf(button);
    await user.click(button);
    expect(tip()).toHaveTextContent(WHY);
    expect(region).toHaveTextContent(WHY);
    const first = region.firstElementChild;
    await user.keyboard('{Enter}');
    // Emptied, then filled: the same words put back at once are not announced (#411).
    expect(region).toBeEmptyDOMElement();
    await waitFor(() => expect(region).toHaveTextContent(WHY));
    expect(region.firstElementChild).not.toBe(first);
    await user.keyboard(' ');
    expect(tip()).toHaveTextContent(WHY);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it('closes on Escape, which goes no further, and empties the region', async () => {
    const user = userEvent.setup();
    const onKey = vi.fn();
    render(<div onKeyDown={onKey}><Button unavailable reason={WHY}>Run on device</Button></div>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    await user.click(button);
    onKey.mockClear();
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    expect(regionOf(button)).toBeEmptyDOMElement();
    expect(onKey).not.toHaveBeenCalled();
    // The next Escape is whoever's it is.
    await user.keyboard('{Escape}');
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it('closes a pinned one on a press outside and on a wheel, and not on a press on its own text', async () => {
    const user = userEvent.setup();
    render(<><Button unavailable reason={WHY}>Run on device</Button><p>Elsewhere</p></>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    await user.click(button);
    fireEvent.pointerDown(tip()!);
    expect(tip()).not.toBeNull();
    fireEvent.pointerDown(screen.getByText('Elsewhere'));
    expect(tip()).toBeNull();
    await user.click(button);
    expect(tip()).not.toBeNull();
    fireEvent.wheel(document.body);
    expect(tip()).toBeNull();
  });

  it('opens after the pointer rests 300 ms, stays while it is on the text, and closes 200 ms after it leaves both', () => {
    vi.useFakeTimers();
    render(<Button unavailable reason={WHY}>Run on device</Button>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    pointer(button, 'enter');
    act(() => { vi.advanceTimersByTime(REASON_DELAY - 1); });
    expect(tip()).toBeNull();
    act(() => { vi.advanceTimersByTime(1); });
    expect(tip()).toHaveTextContent(WHY);
    // Hover alone says nothing in the region.
    expect(regionOf(button)).toBeEmptyDOMElement();
    pointer(button, 'leave');
    act(() => { vi.advanceTimersByTime(TOOLTIP_CLOSE_DELAY - 1); });
    over(tip()!, 'over');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(tip()).not.toBeNull();
    over(tip()!, 'out');
    act(() => { vi.advanceTimersByTime(TOOLTIP_CLOSE_DELAY); });
    settle();
    expect(tip()).toBeNull();
  });

  it('opens at once within 300 ms of another closing, and a touch does not hover', () => {
    vi.useFakeTimers();
    render(<><Button unavailable reason={WHY}>Run on device</Button><Button unavailable reason="Nothing to undo">Undo</Button></>);
    const run = screen.getByRole('button', { name: 'Run on device' });
    const undo = screen.getByRole('button', { name: 'Undo' });
    pointer(undo, 'enter', 'touch');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(tip()).toBeNull();
    pointer(run, 'enter');
    act(() => { vi.advanceTimersByTime(REASON_DELAY); });
    pointer(run, 'leave');
    act(() => { vi.advanceTimersByTime(TOOLTIP_CLOSE_DELAY); });
    settle();
    expect(tip()).toBeNull();
    pointer(undo, 'enter');
    act(() => { vi.advanceTimersByTime(0); });
    expect(tip()).toHaveTextContent('Nothing to undo');
  });

  it('takes the place of an icon-only button\'s name tooltip, and gives it back when the button is available', async () => {
    const user = userEvent.setup();
    function Undo() {
      const [past, setPast] = useState(0);
      return (
        <>
          <Tooltip text="Undo"><Button iconOnly icon={<svg />} aria-label="Undo" unavailable={past === 0} reason="Nothing to undo" /></Tooltip>
          <Button onClick={() => setPast(1)}>Edit</Button>
        </>
      );
    }
    render(<Undo />);
    await user.tab();
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo).toHaveFocus();
    expect(document.querySelectorAll('.datum-tooltip')).toHaveLength(1);
    expect(tip()).toHaveTextContent('Nothing to undo');
    await user.tab();
    await user.keyboard('{Enter}');
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Undo' })).toBe(undo);
    expect(tip()).toBeNull();
    expect(document.querySelector('.datum-tooltip')).toHaveTextContent('Undo');
  });

  it('in a dialog, the first Escape closes the reason and the second the dialog', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog title="Add an away goal" open onOpenChange={onOpenChange}
        actions={() => <Button variant="primary" unavailable reason="Choose a goal first">Add</Button>}>
        <p>Pick a goal.</p>
      </Dialog>,
    );
    const add = screen.getByRole('button', { name: 'Add' });
    await user.click(add);
    expect(tip()).toHaveTextContent('Choose a goal first');
    expect(regionOf(add)).toHaveTextContent('Choose a goal first');
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('StatusBarButton, unavailable with a reason', () => {
  it('says why as a button does', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<StatusBar><StatusBarButton unavailable reason="No review is running" onClick={onClick}>Review R2</StatusBarButton></StatusBar>);
    const button = screen.getByRole('button', { name: 'Review R2' });
    expect(button).toHaveAccessibleDescription('No review is running');
    await user.tab();
    expect(tip()).toHaveTextContent('No review is running');
    await user.keyboard('{Enter}');
    expect(regionOf(button)).toHaveTextContent('No review is running');
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Checkbox, unavailable', () => {
  const WHY_NOT = 'Snapping needs a validated map';

  it('keeps its Tab stop, its state and its mark, and is described by its reason, which is not in its name', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Snap to grid" defaultChecked unavailable reason={WHY_NOT} />);
    const box = screen.getByRole('checkbox', { name: 'Snap to grid' });
    expect(box).toHaveAttribute('aria-disabled', 'true');
    expect(box).not.toBeDisabled();
    expect(box).toBeChecked();
    expect(box).toHaveAccessibleDescription(WHY_NOT);
    expect(box.closest('label')).toHaveTextContent(/^Snap to grid$/);
    await user.tab();
    expect(box).toHaveFocus();
    expect(tip()).toHaveTextContent(WHY_NOT);
  });

  it('cancels a click on the box, a click on the label and Space, and says why', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="Snap to grid" checked onChange={onChange} unavailable reason={WHY_NOT} />);
    const box = screen.getByRole('checkbox', { name: 'Snap to grid' });
    await user.click(box);
    expect(box).toBeChecked();
    expect(regionOf(box)).toHaveTextContent(WHY_NOT);
    await user.click(screen.getByText('Snap to grid'));
    expect(box).toBeChecked();
    // A click on the label moves focus to the box, so Escape and Tab go on from it.
    expect(box).toHaveFocus();
    await user.keyboard(' ');
    expect(box).toBeChecked();
    expect(tip()).toHaveTextContent(WHY_NOT);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the mixed state through a press', async () => {
    const user = userEvent.setup();
    render(<Checkbox label="Snap to grid" indeterminate unavailable reason={WHY_NOT} />);
    const box = screen.getByRole('checkbox', { name: 'Snap to grid' }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
    await user.click(box);
    await user.keyboard(' ');
    expect(box.indeterminate).toBe(true);
    expect(box).not.toBeChecked();
  });

  it('does nothing on a press without a reason either', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="Snap to grid" unavailable onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Snap to grid' });
    await user.click(screen.getByText('Snap to grid'));
    await user.click(box);
    expect(box).not.toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps a toggletip beside the label, after the reason', () => {
    render(<Checkbox label="Snap to grid" unavailable reason={WHY_NOT} toggletip={<Toggletip>Points snap to the nearest 0.5 m.</Toggletip>} />);
    const group = document.querySelector('.datum-checkbox-group')!;
    expect(group.querySelector('label + .datum-visually-hidden')).toHaveTextContent(WHY_NOT);
    expect(group.lastElementChild).toHaveClass('datum-toggletip');
    expect(screen.getByRole('checkbox')).toHaveAccessibleName('Snap to grid');
  });
});

describe('One tip open at a time', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('closes a pinned toggletip when a reason opens on hover, and a reason when a toggletip is pinned', () => {
    vi.useFakeTimers();
    render(
      <>
        <span>Snap<Toggletip label="More information: Snap">Points snap to the nearest 0.5 m.</Toggletip></span>
        <Button unavailable reason={WHY}>Run on device</Button>
      </>,
    );
    const mark = screen.getByRole('button', { name: 'More information: Snap' });
    const run = screen.getByRole('button', { name: 'Run on device' });
    fireEvent.click(mark);
    expect(mark).toHaveAttribute('aria-expanded', 'true');
    // Hover is not a press, so nothing but the shared record closes the pinned toggletip.
    pointer(run, 'enter');
    act(() => { vi.advanceTimersByTime(REASON_DELAY); });
    expect(tip()).toHaveTextContent(WHY);
    expect(mark).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(run);
    expect(tip()).not.toBeNull();
    fireEvent.click(mark);
    expect(mark).toHaveAttribute('aria-expanded', 'true');
    expect(tip()).toBeNull();
  });

  it('closes a reason when a segment\'s opens', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Button unavailable reason={WHY}>Run on device</Button>
        <SegmentedControl legend="Camera" value="chase" onChange={() => {}}
          options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Run on device' }));
    expect(tip()).toHaveTextContent(WHY);
    await user.click(screen.getByRole('radio', { name: 'Cockpit' }));
    const open = document.querySelectorAll('.datum-tooltip');
    expect(open).toHaveLength(1);
    expect(open[0]).toHaveTextContent('Needs the 3D view.');
  });
});

describe('SegmentedControl, unavailable option pressed', () => {
  it('says its reason in a polite region on a click and on Space, and not on arriving by arrow key', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Camera" value="chase" onChange={onChange}
      options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />);
    const cockpit = screen.getByRole('radio', { name: 'Cockpit' });
    const region = cockpit.closest('label')!.querySelector('[role="status"]')!;
    expect(region).toBeEmptyDOMElement();
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(cockpit).toHaveFocus();
    expect(region).toBeEmptyDOMElement();
    await user.keyboard(' ');
    expect(region).toHaveTextContent('Needs the 3D view.');
    await user.keyboard('{Escape}');
    expect(region).toBeEmptyDOMElement();
    await user.click(cockpit);
    expect(region).toHaveTextContent('Needs the 3D view.');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the same tip a button does: hidden from assistive technology, and open on arriving', async () => {
    const user = userEvent.setup();
    render(<SegmentedControl legend="Camera" value="chase" onChange={() => {}}
      options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />);
    await user.tab();
    await user.keyboard('{ArrowRight}');
    expect(tip()).toHaveTextContent('Needs the 3D view.');
    expect(tip()).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(tip()).toBeNull();
  });

  it('in a dialog, the first Escape closes the reason and the dialog stays', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <Dialog title="View" open onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>Close</Button>}>
        <SegmentedControl legend="Camera" value="chase" onChange={() => {}}
          options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />
      </Dialog>,
    );
    await user.click(screen.getByRole('radio', { name: 'Cockpit' }));
    expect(tip()).toHaveTextContent('Needs the 3D view.');
    await user.keyboard('{Escape}');
    expect(tip()).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('A control that becomes unavailable while it has keyboard focus', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('opens its reason, and says it once the region is in the page', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Button reason="Nothing to undo">Undo</Button>);
    await user.tab();
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo).toHaveFocus();
    expect(tip()).toBeNull();
    vi.useFakeTimers();
    rerender(<Button unavailable reason="Nothing to undo">Undo</Button>);
    expect(undo).toHaveFocus();
    expect(tip()).toHaveTextContent('Nothing to undo');
    expect(regionOf(undo)).toBeEmptyDOMElement();
    act(() => { vi.advanceTimersByTime(150); });
    expect(regionOf(undo)).toHaveTextContent('Nothing to undo');
  });

  it('says nothing if focus moves on before the region is in the page (#288)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<><Button reason="The list is full">Add</Button><input aria-label="New item" /></>);
    await user.tab();
    const add = screen.getByRole('button', { name: 'Add' });
    vi.useFakeTimers();
    rerender(<><Button unavailable reason="The list is full">Add</Button><input aria-label="New item" /></>);
    act(() => { screen.getByRole('textbox', { name: 'New item' }).focus(); });
    act(() => { vi.advanceTimersByTime(150); });
    expect(regionOf(add)).toBeEmptyDOMElement();
  });
});

describe('A press on the reason\'s own text', () => {
  it('does not close it, though the press takes focus from the control', async () => {
    const user = userEvent.setup();
    render(<Button unavailable reason={WHY}>Run on device</Button>);
    const button = screen.getByRole('button', { name: 'Run on device' });
    await user.click(button);
    fireEvent.pointerDown(tip()!);
    act(() => { button.blur(); });
    expect(tip()).toHaveTextContent(WHY);
    fireEvent.pointerUp(tip()!);
    // The next press outside closes it, wherever focus went.
    await user.click(document.body);
    expect(tip()).toBeNull();
  });
});

describe('Unavailable with nothing to say why', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('warns in development, for a button, a status-bar button and a checkbox', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <>
        <Button unavailable>Run</Button>
        <StatusBar><StatusBarButton unavailable>Review R2</StatusBarButton></StatusBar>
        <Checkbox label="Snap" unavailable onChange={() => {}} />
      </>,
    );
    const said = warn.mock.calls.map(([message]) => String(message));
    expect(said).toHaveLength(3);
    expect(said[0]).toMatch(/unavailable Button says why with `reason`/);
    expect(said[1]).toMatch(/unavailable StatusBarButton/);
    expect(said[2]).toMatch(/unavailable Checkbox/);
  });

  it('says nothing with a reason, with a description, or while available', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <>
        <Button unavailable reason={WHY}>Run</Button>
        <Button unavailable aria-describedby="why">Apply</Button><p id="why">No changes</p>
        <Button>Save</Button>
        <Checkbox label="Snap" unavailable reason={WHY} onChange={() => {}} />
      </>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
