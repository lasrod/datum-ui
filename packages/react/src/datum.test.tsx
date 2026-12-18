import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState, type ComponentProps } from 'react';
import { bindQuantityInput } from '@assurance-forge/datum-quantity';
import { CommitBar, DatumRoot, ReferenceLink, Subject, TimeContext, Menu, MenuItem, Popover, Toolbar, Tooltip, Button, nextIndex } from './index';

describe('nextIndex', () => {
  it('wraps, skips disabled items and supports Home/End', () => {
    const enabled = (i: number) => i !== 1;
    expect(nextIndex('ArrowRight', 0, 3, 'horizontal', enabled)).toBe(2);
    expect(nextIndex('ArrowRight', 2, 3, 'horizontal', enabled)).toBe(0);
    expect(nextIndex('ArrowLeft', 0, 3, 'horizontal', enabled)).toBe(2);
    expect(nextIndex('Home', 2, 3, 'horizontal')).toBe(0);
    expect(nextIndex('End', 0, 3, 'horizontal')).toBe(2);
    expect(nextIndex('ArrowDown', 0, 3, 'horizontal')).toBeNull();
  });

  it('mirrors horizontal arrows in RTL', () => {
    expect(nextIndex('ArrowLeft', 0, 3, 'horizontal', () => true, true)).toBe(1);
  });
});

describe('Toolbar', () => {
  it('keeps a single tab stop for its buttons', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Button>Stop</Button>
        <Button>Restart</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('is one tab stop from the start, before any arrow key', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('starts on the first available button', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Edit">
        <Button unavailable>Undo</Button>
        <Button>Save</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('is not fooled by a tooltip wrapper giving a later button tabindex="0"', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Tooltip text="Restart"><Button>Restart</Button></Tooltip>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
  });

  it('returns to the last focused button, including one reached by pointer', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await user.click(screen.getByRole('button', { name: 'After' }));
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
  });

  it('keeps one tab stop when a button is enabled after mount', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [ready, setReady] = useState(false);
      return (
        <>
          <Toolbar label="Edit">
            <Button onClick={() => setReady(true)}>Enable</Button>
            <Button disabled={!ready}>Undo</Button>
          </Toolbar>
          <Button>After</Button>
        </>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Enable' }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });
});

describe('A product\'s palette (#82)', () => {
  it('is on the root, on the roots inside it, and on an overlay in a portal; without one there is none', async () => {
    const user = userEvent.setup();
    const menu = <Menu label="View" trigger={<Button>View</Button>}><MenuItem id="one">One</MenuItem></Menu>;
    const { rerender } = render(<DatumRoot palette="blue" data-testid="outer"><DatumRoot theme="light" data-testid="inner">{menu}</DatumRoot></DatumRoot>);
    expect(screen.getByTestId('outer')).toHaveAttribute('data-datum-palette', 'blue');
    expect(screen.getByTestId('inner')).toHaveAttribute('data-datum-palette', 'blue');
    await user.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByRole('menu').closest('.datum-popover')).toHaveAttribute('data-datum-palette', 'blue');
    await user.keyboard('{Escape}');
    rerender(<DatumRoot palette="blue" data-testid="outer"><DatumRoot palette="moss" data-testid="inner">{menu}</DatumRoot></DatumRoot>);
    expect(screen.getByTestId('inner')).toHaveAttribute('data-datum-palette', 'moss');
    rerender(<DatumRoot data-testid="outer">{null}</DatumRoot>);
    expect(screen.getByTestId('outer')).not.toHaveAttribute('data-datum-palette');
  });
});

describe('A trigger that is unavailable or loading (#225)', () => {
  const overlays = {
    menu: (trigger: ComponentProps<typeof Menu>['trigger']) => <Menu label="Repairs" trigger={trigger}><MenuItem id="one">One</MenuItem></Menu>,
    'menu with a tooltip': (trigger: ComponentProps<typeof Menu>['trigger']) => <Menu label="Repairs" tooltip="Repairs" trigger={trigger}><MenuItem id="one">One</MenuItem></Menu>,
    popover: (trigger: ComponentProps<typeof Popover>['trigger']) => <Popover label="Repairs" trigger={trigger}><Button>Inside</Button></Popover>,
  };
  const opened = () => document.querySelector('.datum-popover');

  it.each(Object.keys(overlays) as Array<keyof typeof overlays>)('opens no %s by pointer or key, keeps the focus, and opens it once it can', async (kind) => {
    const user = userEvent.setup();
    const heard: string[] = [];
    const still = { unavailable: { unavailable: true, reason: 'Checking the case' }, loading: { loading: true }, ready: {} };
    const page = (state: keyof typeof still) => overlays[kind](<Button {...still[state]} onKeyDown={(event) => heard.push(event.key)}>Repair</Button>);
    const { rerender } = render(page('unavailable'));
    const trigger = screen.getByRole('button', { name: 'Repair' });
    for (const state of ['unavailable', 'loading'] as const) {
      rerender(page(state));
      await user.click(trigger);
      expect(opened()).toBeNull();
      await user.keyboard('{Enter}{ }{ArrowDown}');
      expect(opened()).toBeNull();
      fireEvent.click(trigger); // a screen reader's press: a click and nothing before it
      expect(opened()).toBeNull();
      expect(trigger).toHaveFocus();
    }
    expect(heard).toEqual(['Enter', ' ', 'ArrowDown', 'Enter', ' ', 'ArrowDown']);
    rerender(page('ready'));
    await user.keyboard('{Enter}');
    expect(opened()).not.toBeNull();
  });

  it('says the reason on Enter and on a click', async () => {
    const user = userEvent.setup();
    render(overlays.menu(<Button unavailable reason="Checking the case">Repair</Button>));
    const said = () => [...document.querySelectorAll('[role="status"]')].map((region) => region.textContent).join('');
    await user.tab();
    expect(said()).toBe('');
    await user.keyboard('{Enter}');
    expect(said()).toBe('Checking the case');
    await user.keyboard('{Escape}');
    expect(said()).toBe('');
    await user.click(screen.getByRole('button', { name: 'Repair' }));
    expect(said()).toBe('Checking the case');
  });

  it('gives the trigger its own ref and id, and an open menu closes by itself when its trigger starts loading (#245)', async () => {
    const user = userEvent.setup();
    const ref = createRef<HTMLButtonElement>();
    const { rerender } = render(overlays.menu(<Button ref={ref} id="repair">Repair</Button>));
    expect(ref.current).toBe(screen.getByRole('button', { name: 'Repair' }));
    expect(ref.current).toHaveAttribute('id', 'repair');
    await user.click(ref.current!);
    expect(opened()).not.toBeNull();
    rerender(overlays.menu(<Button ref={ref} id="repair" loading>Repair</Button>));
    await waitFor(() => expect(opened()).toBeNull());
    await waitFor(() => expect(ref.current).toHaveFocus());
  });

  it('closes an open menu when its trigger becomes unavailable, its own or a product\'s, and keeps it closed (#245)', async () => {
    const user = userEvent.setup();
    const page = (unavailable: boolean) => overlays.menu(<Button unavailable={unavailable} reason="Checking the case">Repair</Button>);
    const { rerender } = render(page(false));
    const trigger = screen.getByRole('button', { name: 'Repair' });
    await user.keyboard('{Tab}{Enter}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    rerender(page(true));
    await waitFor(() => expect(opened()).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
    // A product's own trigger that sets the attribute itself, with no re-render of the menu.
    rerender(page(false));
    await user.keyboard('{Enter}');
    await waitFor(() => expect(opened()).not.toBeNull());
    act(() => trigger.setAttribute('aria-busy', 'true'));
    await waitFor(() => expect(opened()).toBeNull());
    // Ready again, it opens as before.
    act(() => trigger.removeAttribute('aria-busy'));
    await user.click(trigger);
    expect(opened()).not.toBeNull();
  });
});

describe('the shared editing patterns', () => {
  it('Subject names a set as well as an object, and can take focus', () => {
    render(<h2><Subject name="3 vehicles" /></h2>);
    expect(screen.getByText('3 vehicles')).toHaveAttribute('tabindex', '-1');
  });

  it('CommitBar keeps unavailable actions focusable, and says why', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={onApply} onRevert={() => {}} />);
    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(apply).toHaveAttribute('aria-disabled', 'true');
    expect(apply).toHaveAccessibleDescription('No changes');
    await user.click(apply);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('ReferenceLink is a button with the visible text in its name', () => {
    render(<ReferenceLink mono onClick={() => {}}>road_0412</ReferenceLink>);
    expect(screen.getByRole('button', { name: 'road_0412' })).toHaveClass('datum-reference', 'datum-mono');
  });

  it('ReferenceLink in a heading is part of its text and its name', () => {
    render(<h2>Details of <ReferenceLink inline onClick={() => {}}>G7</ReferenceLink></h2>);
    expect(screen.getByRole('heading', { name: 'Details of G7' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'G7' })).toHaveAttribute('data-inline');
  });

  it('TimeContext says its state', () => {
    const { container } = render(<TimeContext state="inspected" label="Inspecting" time="00:24.40" />);
    expect(container.firstChild).toHaveAttribute('data-state', 'inspected');
  });
});

describe('bindQuantityInput governed by its page', () => {
  const lane = { unit: 'm', displayDecimals: 1, min: 0, minExclusive: true, step: 0.5 };

  function bound(options: Partial<Parameters<typeof bindQuantityInput>[1]> = {}) {
    const input = document.createElement('input');
    const message = document.createElement('p');
    document.body.append(input, message);
    const onCommit = vi.fn();
    const handle = bindQuantityInput(input, { def: lane, value: 1, onCommit, message, ...options });
    return { input, message, onCommit, handle };
  }

  const type = (input: HTMLInputElement, text: string) => {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('holds accepted text, and remembers it once committed', () => {
    const { input, onCommit } = bound({ acceptText: (text) => text.startsWith('$') });
    type(input, '$Top');
    input.blur();
    expect(onCommit).toHaveBeenCalledWith(null, '$Top');
    expect(input.value).toBe('$Top');
    expect(input).not.toHaveAttribute('aria-invalid');
    input.focus();
    input.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('keeps an entry the page refuses, with the reason', () => {
    const { input, message } = bound({ onCommit: () => 'Overlaps the next lane.' });
    type(input, '2');
    input.blur();
    expect(input.value).toBe('2.0');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(message).toHaveTextContent('Overlaps the next lane.');
  });

  it('shows an outside error, and takes a text value', () => {
    const { input, message, handle } = bound();
    handle.setError('Overlaps the next lane.');
    expect(message).toHaveTextContent('Overlaps the next lane.');
    handle.setError(undefined);
    expect(input).not.toHaveAttribute('aria-invalid');
    handle.setValue({ state: 'text', text: '$Low' });
    expect(input.value).toBe('$Low');
  });

  it('keeps aria-valuetext with the text, and asks for a text keyboard when text is accepted', () => {
    const { input, handle } = bound({ acceptText: (text) => text.startsWith('$') });
    expect(input).toHaveAttribute('inputmode', 'text');
    expect(input).toHaveAttribute('aria-valuetext', '1.0');
    handle.setValue({ state: 'text', text: '$Top' });
    expect(input).toHaveAttribute('aria-valuetext', '$Top');
    expect(input).not.toHaveAttribute('aria-valuenow');
    handle.setValue(null);
    expect(input).toHaveAttribute('aria-valuetext', 'No value');
  });

  it('shows an unavailable value read-only with its reason, and commits nothing over it', () => {
    const { input, message, onCommit, handle } = bound({ value: { state: 'unavailable', reason: 'Not loaded yet.' } });
    expect(input).toHaveValue('Unavailable');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveAttribute('aria-valuetext', 'Unavailable');
    expect(message).toHaveTextContent('Not loaded yet.');
    type(input, '3');
    input.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('Unavailable');
    handle.setValue(1);
    expect(input).not.toHaveAttribute('readonly');
    type(input, '3');
    handle.setValue({ state: 'unavailable' });
    input.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('Unavailable');
  });

  it('holds arrow steps, and leaves out aria-valuemin for an exclusive minimum', () => {
    const { input, onCommit } = bound({ commitSteps: false });
    expect(input).not.toHaveAttribute('aria-valuemin');
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(onCommit).not.toHaveBeenCalled();
    input.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(1.5, '1.5');
  });
});
