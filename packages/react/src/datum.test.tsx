import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, createRef, useState, type ComponentProps, type ReactNode } from 'react';
import { bindQuantityInput } from '@assurance-forge/datum-quantity';
import { CommitBar, DatumRoot, Dialog, Field, ReferenceLink, Subject, TimeContext, Menu, MenuItem, MenuSection, Popover, SegmentedControl, Tabs, Toggletip, Toolbar, Tooltip, Button, nextIndex } from './index';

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

describe('Field', () => {
  it('announces unit and error, and marks the input invalid', () => {
    render(<Field label="Lane width" unit="m" error="Must be at least 2.50 m" defaultValue="1" numeric />);
    const input = screen.getByLabelText('Lane width');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('m Error: Must be at least 2.50 m');
  });
});

describe('Tabs', () => {
  it('has one tab stop and moves selection with arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <Tabs
        label="Inspector"
        items={[
          { value: 'road', label: 'Road', panel: 'road panel' },
          { value: 'lane', label: 'Lane', panel: 'lane panel', disabled: true },
          { value: 'signal', label: 'Signal', panel: 'signal panel' },
        ]}
      />,
    );
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Road' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    const signal = screen.getByRole('tab', { name: 'Signal' });
    expect(signal).toHaveFocus();
    expect(signal).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('signal panel');
  });
});

describe('SegmentedControl', () => {
  it('is a named radio group', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'chase' | 'free'>('chase');
      return (
        <SegmentedControl legend="Camera" value={v} onChange={setV}
          options={[{ value: 'chase', label: 'Chase' }, { value: 'free', label: 'Free' }]} />
      );
    }
    render(<Demo />);
    expect(screen.getByRole('radiogroup', { name: 'Camera' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Free' }));
    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();
  });

  const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;

  it('has no value: no radio is checked, and a choice arrives', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Include G4?" value={null} onChange={onChange} options={ANSWERS} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).not.toHaveAttribute('aria-required');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).not.toHaveAttribute('aria-describedby');
    await user.click(screen.getByRole('radio', { name: 'Leave out' }));
    expect(onChange).toHaveBeenCalledWith('leave-out');
  });

  it('reaches a group with no value by Tab, and an arrow key chooses', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'include' | 'leave-out' | null>(null);
      return <SegmentedControl legend="Include G4?" value={v} onChange={setV} options={ANSWERS} />;
    }
    render(<Demo />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Include' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Include' })).not.toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Leave out' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Leave out' })).toHaveFocus();
  });

  it('is required, and described by the text it is about', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated');
  });

  it('says it is invalid with a prefixed message, read after its own description', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4"
        hint="Optional in the pattern" error="Choose Include or Leave out." errorLabel="Fel" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated Fel: Choose Include or Leave out.');
    // The error replaces the hint.
    expect(screen.queryByText('Optional in the pattern')).not.toBeInTheDocument();
  });

  it('shows a hint, which describes the group', () => {
    render(<SegmentedControl legend="Units" value="metric" onChange={() => {}} hint="Applies to every panel"
      options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Units' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Applies to every panel');
  });

  it('takes a toggletip after a shown legend, and keeps it out of the group\'s name (#247)', () => {
    render(<SegmentedControl legend="Split" showLegend value="at" onChange={() => {}} disabled
      toggletip={<Toggletip label="More information: Split">Where the diagram is cut into pages.</Toggletip>}
      options={[{ value: 'at', label: 'At goals' }, { value: 'none', label: 'None' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Split' });
    const mark = screen.getByRole('button', { name: 'More information: Split' });
    // One legend, a label row: the text, then the mark beside it.
    const legends = group.querySelectorAll('legend');
    expect(legends).toHaveLength(1);
    expect(legends[0]).toHaveClass('datum-field-label-row');
    expect(mark.parentElement).toBe(legends[0]);
    expect(screen.getByText('Split').compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Named by the legend's text alone: a legend's name takes in all it holds, the mark's name too, in a browser.
    const named = document.getElementById(group.getAttribute('aria-labelledby') ?? '');
    expect(named).toHaveTextContent(/^Split$/);
    expect(named).not.toContainElement(mark);
    // In the first legend, the mark is not disabled with the group: it can still be read.
    expect(mark).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'At goals' })).toBeDisabled();
  });

  it('draws no toggletip for a hidden legend, and names the group by its legend without one', () => {
    const { rerender } = render(<SegmentedControl legend="Split" value="at" onChange={() => {}}
      toggletip={<Toggletip label="More information: Split">Background.</Toggletip>}
      options={[{ value: 'at', label: 'At goals' }]} />);
    expect(screen.queryByRole('button', { name: 'More information: Split' })).not.toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'Split' })).not.toHaveAttribute('aria-labelledby');
    rerender(<SegmentedControl legend="Split" showLegend value="at" onChange={() => {}} options={[{ value: 'at', label: 'At goals' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Split' });
    expect(group).not.toHaveAttribute('aria-labelledby');
    expect(group.querySelector('legend')).toHaveClass('datum-field-label');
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

describe('Menu', () => {
  function Demo({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <Menu label="View" onAction={onAction} trigger={<Button>View</Button>}>
        <MenuItem id="one">One</MenuItem>
        <MenuItem id="two" disabled>Two</MenuItem>
        <MenuItem id="three">Three</MenuItem>
      </Menu>
    );
  }

  // The menu button's chevron and open surface are drawn from these attributes alone (decisions/0070).
  it('gives its trigger aria-haspopup for a menu, and aria-expanded that follows it', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'View' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens from the keyboard, skips disabled items and returns focus on Escape', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'View' });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu', { name: 'View' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Three' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('reports the chosen item and closes', async () => {
    const user = userEvent.setup();
    const chosen: string[] = [];
    render(<Demo onAction={(id) => chosen.push(id)} />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Three' }));
    expect(chosen).toEqual(['three']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('exposes options as checkbox and radio items with their state', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Layout" trigger={<Button>Layout</Button>}>
        <MenuSection title="Panels" selection="multiple" selected={['a']}><MenuItem id="a">A</MenuItem><MenuItem id="b">B</MenuItem></MenuSection>
        <MenuSection title="Sizes" selection="single" selected={['c']}><MenuItem id="c">C</MenuItem></MenuSection>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Layout' }));
    expect(screen.getByRole('menuitemcheckbox', { name: 'A' })).toBeChecked();
    expect(screen.getByRole('menuitemcheckbox', { name: 'B' })).not.toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'C' })).toBeChecked();
  });

  it('carries the theme of the root that opened it into the portal', async () => {
    const user = userEvent.setup();
    render(
      <DatumRoot theme="light" density="touch" lang="ja">
        <Menu label="View" trigger={<Button>View</Button>}><MenuItem id="one">One</MenuItem></Menu>
      </DatumRoot>,
    );
    await user.click(screen.getByRole('button', { name: 'View' }));
    const surface = screen.getByRole('menu').closest('.datum-popover')!;
    expect(surface).toHaveAttribute('data-datum-theme', 'light');
    expect(surface).toHaveAttribute('data-datum-density', 'touch');
    expect(surface).toHaveAttribute('lang', 'ja');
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

describe('Tooltip', () => {
  it('appears on keyboard focus, describes the control, and Escape dismisses it', async () => {
    const user = userEvent.setup();
    render(<Tooltip text="Nothing to undo"><Button unavailable>Undo</Button></Tooltip>);
    await user.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Nothing to undo');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription('Nothing to undo');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('Popover', () => {
  it('gives its trigger no menu popup, so it draws no menu button chevron (decisions/0070)', () => {
    render(<Popover label="Details" trigger={<Button>Details</Button>}><Button>Inside</Button></Popover>);
    const haspopup = screen.getByRole('button', { name: 'Details' }).getAttribute('aria-haspopup');
    expect(haspopup === 'true' || haspopup === 'menu').toBe(false);
  });

  it('moves focus in, and Escape returns it to the trigger', async () => {
    const user = userEvent.setup();
    render(<Popover label="Details" trigger={<Button>Details</Button>}><Button>Inside</Button></Popover>);
    const trigger = screen.getByRole('button', { name: 'Details' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('is described by its description alone, drawn first, and by nothing without one (#205)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Popover label="Read-only" trigger={<Button>Read-only</Button>} description="Changes are not kept."><Button>Import</Button></Popover>);
    await user.click(screen.getByRole('button', { name: 'Read-only' }));
    const popover = screen.getByRole('dialog', { name: 'Read-only' });
    expect(popover).toHaveAccessibleDescription('Changes are not kept.');
    expect(popover.firstElementChild).toHaveTextContent('Changes are not kept.');
    rerender(<Popover label="Read-only" trigger={<Button>Read-only</Button>}><Button>Import</Button></Popover>);
    expect(popover).not.toHaveAttribute('aria-describedby');
  });
});

describe('Dialog', () => {
  function Demo({ role }: { role?: 'dialog' | 'alertdialog' }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Dialog role={role} title="Delete Target 2?" open={open} onOpenChange={setOpen}
          actions={(close) => <><Button autoFocus onClick={close}>Cancel</Button><Button onClick={close}>Delete</Button></>}>
          <p>Body</p>
        </Dialog>
      </>
    );
  }

  it('is named by its title, starts on the safe choice and keeps focus inside', async () => {
    const user = userEvent.setup();
    render(<Demo role="alertdialog" />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete Target 2?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('takes a toggletip after its title, outside its name and its description, before the body (#95)', async () => {
    const user = userEvent.setup();
    const dialog = (props: Partial<ComponentProps<typeof Dialog>>) => (
      <Dialog title="Add an away goal" open onOpenChange={() => {}} actions={() => <Button>Cancel</Button>}
        toggletip={<Toggletip label="More information: Add an away goal">A goal argued in another module.</Toggletip>} {...props}>
        <p>Pick the goal.</p><Field label="Filter" />
      </Dialog>
    );
    const { rerender } = render(dialog({ description: 'Cite a goal.' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Add an away goal');
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Cite a goal.');
    expect(screen.getByRole('heading')).toHaveAccessibleName('Add an away goal');
    const mark = screen.getByRole('button', { name: 'More information: Add an away goal' });
    expect(mark).not.toHaveFocus();
    await user.tab();
    expect(mark).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Filter' })).toHaveFocus();
    rerender(dialog({ role: 'alertdialog' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName('Add an away goal');
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Pick the goal.');
  });

  describe('where focus starts and returns (#125, #174)', () => {
    const frames = () => act(() => new Promise<void>((done) => { setTimeout(done, 80); }));
    const asking = (props: Partial<ComponentProps<typeof Dialog>> = {}) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}}
        actions={(close) => <><Button variant="danger" onClick={close}>Delete</Button><Button id="keep" onClick={close}>Cancel</Button><Button onClick={close}>Later</Button></>}
        {...props}>{props.children ?? <p>Body</p>}</Dialog>
    );

    it('an alert dialog with a danger action starts on the first action that is not one', () => {
      render(asking());
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('in a dialog inside another, starts on the safe action, or on `initialFocus`', async () => {
      const inside = (props: Partial<ComponentProps<typeof Dialog>>) => (
        <Dialog title="Scenes" open onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
          <button>First</button>
          {asking(props)}
        </Dialog>
      );
      const { rerender } = render(inside({ open: false }));
      screen.getByRole('button', { name: 'First' }).focus();
      rerender(inside({}));
      await frames();
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
      rerender(inside({ open: false }));
      await frames();
      expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
      rerender(inside({ role: 'dialog', initialFocus: 'keep' }));
      await frames();
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('does not start on an unavailable action while another is safe', () => {
      render(asking({ actions: () => <><Button unavailable reason="Nothing to go back to">Back</Button><Button>Cancel</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('skips a disabled action, and starts on the dialog itself when no action is safe', () => {
      const { unmount } = render(asking({ actions: () => <><Button disabled>Cancel</Button><Button>Keep</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus();
      unmount();
      render(asking({ actions: () => <Button variant="danger">Delete</Button> }));
      expect(screen.getByRole('alertdialog')).toHaveFocus();
    });

    it('leaves a dialog, and an alert dialog with no danger action, to start on itself', () => {
      const { unmount } = render(asking({ role: 'dialog' }));
      expect(screen.getByRole('dialog')).toHaveFocus();
      unmount();
      render(asking({ actions: () => <Button>Close</Button> }));
      expect(screen.getByRole('alertdialog')).toHaveFocus();
    });

    it('leaves focus where an `autoFocus` inside it put it', () => {
      render(asking({ actions: () => <><Button>Cancel</Button><Button autoFocus>Later</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Later' })).toHaveFocus();
    });

    it('starts on `initialFocus`, by id or by ref, or the first control inside it', () => {
      const ref = createRef<HTMLDivElement>();
      const { unmount } = render(asking({ role: 'dialog', initialFocus: 'keep' }));
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
      unmount();
      render(asking({ initialFocus: ref, children: <div ref={ref}><input aria-label="Name" /></div> }));
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    });

    it('starts as it would without one when `initialFocus` finds nothing in the dialog', () => {
      render(<><button id="outside">Outside</button>{asking({ initialFocus: 'outside' })}</>);
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('does not take focus back when it renders again', async () => {
      const { rerender } = render(asking());
      screen.getByRole('button', { name: 'Later' }).focus();
      rerender(asking({ title: 'Delete Target 3?' }));
      expect(screen.getByRole('button', { name: 'Later' })).toHaveFocus();
    });

    function Page({ origin, dialog, where = true }: { origin: boolean; dialog: ReactNode; where?: boolean }) {
      return <>{origin && <button>Origin</button>}{where && <div data-testid="where"><button>Region</button></div>}{dialog}</>;
    }
    const region = () => screen.queryByTestId('where');

    it('returns focus to what opened it, not to `returnFocus`, while that is in the page', async () => {
      const { rerender } = render(<Page origin dialog={asking({ open: false })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      rerender(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={asking({ open: false, returnFocus: region })} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Origin' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when what opened it has gone', async () => {
      const { rerender } = render(<Page origin dialog={asking({ open: false })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      rerender(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin={false} dialog={asking({ open: false, returnFocus: region })} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when nothing had focus as it opened, and it is taken away whole', async () => {
      const { rerender } = render(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={null} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('leaves focus alone when the product has moved it, or `returnFocus` gives nothing', async () => {
      const { rerender } = render(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={asking({ open: false, returnFocus: region })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      await frames();
      expect(screen.getByRole('button', { name: 'Origin' })).toHaveFocus();
      act(() => (document.activeElement as HTMLElement).blur());
      rerender(<Page origin where={false} dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin where={false} dialog={asking({ open: false, returnFocus: region })} />);
      await frames();
      expect(document.body).toHaveFocus();
    });

    it('a dialog opened in another returns to its `returnFocus`, not the other dialog\'s first control, when its row has gone', async () => {
      const list = (rows: string[], asked: boolean) => (
        <Dialog title="Scenes" open onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
          <button>First</button>
          {rows.map((row) => <button key={row} id={row}>{row}</button>)}
          {asking({ open: asked, returnFocus: () => document.getElementById('B') })}
        </Dialog>
      );
      const { rerender } = render(list(['A', 'B'], false));
      screen.getByRole('button', { name: 'A' }).focus();
      rerender(list(['A', 'B'], true));
      await frames(); // the other dialog sees focus go into this one
      rerender(list(['B'], false));
      await waitFor(() => expect(screen.getByRole('button', { name: 'B' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when what opened it is now disabled', async () => {
      const page = (open: boolean, left: boolean) => (
        <><button disabled={!left}>Delete selected</button><div data-testid="where"><button>Region</button></div>{asking({ open, returnFocus: region })}</>
      );
      const { rerender } = render(page(false, true));
      screen.getByRole('button', { name: 'Delete selected' }).focus();
      rerender(page(true, true));
      rerender(page(false, false));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('a dialog that takes another\'s place inside a third returns to its `returnFocus`, not behind the third', async () => {
      const page = (outer: boolean, step: number) => (
        <>
          <button>Behind</button>
          <Dialog title="Scenes" open={outer} onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
            <button>First</button><button id="opener">Opener</button>
            {step > 0 && asking({ key: step, returnFocus: () => document.getElementById('opener') } as Partial<ComponentProps<typeof Dialog>>)}
          </Dialog>
        </>
      );
      const { rerender } = render(page(false, 0));
      screen.getByRole('button', { name: 'Behind' }).focus();
      rerender(page(true, 0));
      await frames();
      screen.getByRole('button', { name: 'Opener' }).focus();
      for (const step of [1, 2, 0]) { rerender(page(true, step)); await frames(); }
      expect(screen.getByRole('button', { name: 'Opener' })).toHaveFocus();
    });

    it('a dialog that a menu opened returns to the menu\'s trigger, not to `returnFocus`', async () => {
      const user = userEvent.setup();
      function Demo() {
        const [open, setOpen] = useState(false);
        return (
          <Page origin={false} dialog={<>
            <Menu label="Object" trigger={<Button>Object</Button>}><MenuItem id="delete" onAction={() => setOpen(true)}>Delete…</MenuItem></Menu>
            {asking({ open, onOpenChange: setOpen, returnFocus: region })}
          </>} />
        );
      }
      render(<Demo />);
      await user.click(screen.getByRole('button', { name: 'Object' }));
      await user.click(screen.getByRole('menuitem', { name: 'Delete…' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Object' })).toHaveFocus());
    });

    describe('when the page is still inert in the frame after it closes, as after awaited work (#226)', () => {
      // The frame comes before React's passive effects here, so before React Aria frees the page: Firefox and WebKit do so about half of the time.
      const close = async (change: () => void) => {
        const acting = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
        const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => { queueMicrotask(() => run(0)); return 0; });
        acting.IS_REACT_ACT_ENVIRONMENT = false;
        try {
          change();
          await new Promise((done) => { setTimeout(done, 60); });
        } finally {
          acting.IS_REACT_ACT_ENVIRONMENT = true;
          frame.mockRestore();
        }
      };
      /** A dialog beside `children`, taken away whole from outside React's events. With `open` false React Aria frees the page first. */
      let set: (open: boolean) => void = () => {};
      function Awaited({ children, ...props }: Partial<ComponentProps<typeof Dialog>>) {
        const [open, setOpen] = useState(false);
        set = setOpen;
        return <>{children}{open && asking(props)}</>;
      }
      it.each([['with', region], ['without', undefined]] as const)('returns focus to what opened it, %s `returnFocus`', async (_, returnFocus) => {
        render(<StrictMode><Awaited returnFocus={returnFocus}><button>Origin</button><div data-testid="where"><button>Region</button></div></Awaited></StrictMode>);
        const origin = screen.getByRole('button', { name: 'Origin' });
        await userEvent.setup().tab(); // by a key: React Aria waits longer after a focus that nobody's key or press gave
        expect(origin).toHaveFocus();
        act(() => set(true));
        await frames();
        expect(origin).not.toHaveFocus();
        const focused: string[] = [];
        const note = (event: FocusEvent) => focused.push((event.target as HTMLElement).textContent!);
        // jsdom gives focus to an inert element, and a browser does not.
        const focus = HTMLElement.prototype.focus;
        const given = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function give(this: HTMLElement) {
          if (!this.closest('[inert], [aria-hidden="true"]')) focus.call(this);
        });
        document.addEventListener('focusin', note);
        await close(() => set(false));
        document.removeEventListener('focusin', note);
        given.mockRestore();
        expect(origin).toHaveFocus();
        expect(focused).toEqual(['Origin']);
      });

      it('leaves focus alone when something else has taken it', async () => {
        render(<Awaited returnFocus={region}><button>Origin</button><div data-testid="where"><button>Region</button></div><button>Next</button></Awaited>);
        screen.getByRole('button', { name: 'Origin' }).focus();
        act(() => set(true));
        await frames();
        await close(() => { set(false); setTimeout(() => screen.getByRole('button', { name: 'Next' }).focus(), 30); });
        expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
      });
    });

    it('returns focus without a ring after a press, also when the product closes it or takes it away (#174)', async () => {
      const user = userEvent.setup();
      function Demo({ gone }: { gone: boolean }) {
        const [open, setOpen] = useState(false);
        return (
          <>
            <Button onClick={() => setOpen(true)}>Open</Button>
            {(!gone || open) && asking({ open, actions: () => <Button onClick={() => setOpen(false)}>Done</Button> })}
          </>
        );
      }
      for (const gone of [false, true]) {
        const { unmount } = render(<Demo gone={gone} />);
        await user.click(screen.getByRole('button', { name: 'Open' }));
        await user.click(screen.getByRole('button', { name: 'Done' }));
        const open = screen.getByRole('button', { name: 'Open' });
        await waitFor(() => expect(open).toHaveFocus());
        await waitFor(() => expect(open).toHaveAttribute('data-quiet-focus'));
        unmount();
      }
    });
  });

  it('has no description by default, so a form or a list is not read out as it opens (#159)', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
  });

  it('an alert dialog is described by its body\'s paragraphs, never its controls (#159)', () => {
    render(
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
        <p id="own">You can undo this.</p>
        <label><input type="checkbox" /> Do not ask again</label>
      </Dialog>,
    );
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene. You can undo this.');
    expect(screen.getByText('You can undo this.')).toHaveAttribute('id', 'own');
  });

  it('an alert dialog\'s description has its paragraphs\' words, not a control inside them (#175)', async () => {
    const asking = (when: string) => (
      <Dialog role="alertdialog" title="Restore this copy?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>The file has changed {when}. <Toggletip label="About restoring over a changed file">The copy replaces it.</Toggletip></p>
        <p>See<br /><a href="https://example.com/log">the log</a>.<span hidden> Draft.</span></p>
      </Dialog>
    );
    const { rerender } = render(asking('since'));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveAccessibleDescription('The file has changed since. See the log.');
    rerender(asking('twice'));
    expect(dialog).toHaveAccessibleDescription('The file has changed twice. See the log.');
    // Also when a component inside the paragraph changes by itself.
    dialog.querySelector('.datum-dialog-body > p')!.firstChild!.textContent = 'The file was deleted ';
    await waitFor(() => expect(dialog).toHaveAccessibleDescription('The file was deleted twice. See the log.'));
  });

  it('an alert dialog\'s description follows its paragraphs as they change', () => {
    const asking = (more: boolean) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
        {more ? <p>Its route goes too.</p> : null}
      </Dialog>
    );
    const { rerender } = render(asking(false));
    rerender(asking(true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene. Its route goes too.');
  });

  it('an alert dialog\'s description keeps its order when a paragraph comes before another, or after none', () => {
    const asking = (before: boolean, message: boolean) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        {before ? <p>It is in use.</p> : null}
        {message ? <p>It is removed from the scene.</p> : null}
        <label><input type="checkbox" /> Do not ask again</label>
      </Dialog>
    );
    const { rerender } = render(asking(false, false));
    rerender(asking(false, true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene.');
    rerender(asking(true, true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is in use. It is removed from the scene.');
  });

  it('an alert dialog\'s description follows a paragraph that a component inside it draws later', async () => {
    let loaded!: (value: boolean) => void;
    function Consequences() {
      const [done, setDone] = useState(false);
      loaded = setDone;
      return done ? <p key="done">3 routes go too.</p> : <p key="wait">Looking for routes…</p>;
    }
    render(
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <Consequences />
      </Dialog>,
    );
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Looking for routes…');
    await act(async () => loaded(true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('3 routes go too.');
  });

  it('a dialog that stops being an alert dialog loses the description it had', () => {
    const asking = (role: 'dialog' | 'alertdialog') => (
      <Dialog role={role} title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
      </Dialog>
    );
    const { rerender } = render(asking('alertdialog'));
    expect(screen.getByRole('alertdialog')).toHaveAttribute('aria-describedby');
    rerender(asking('dialog'));
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
  });

  it('an alert dialog whose body has no paragraph is described by its body', () => {
    render(<Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>You can undo this.</Dialog>);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('You can undo this.');
  });

  it('needs no children when its description is its whole message (#159)', () => {
    render(<Dialog role="alertdialog" title="Not saved" description="The disk is full." open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Close</Button>} />);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('The disk is full.');
  });

  it('is described by its description alone when it has one, drawn first in the body (#37)', async () => {
    const user = userEvent.setup();
    function Long() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open</Button>
          <Dialog title="Add an away goal" description="Choose a goal from another module to cite." open={open} onOpenChange={setOpen}
            actions={(close) => <Button onClick={close}>Cancel</Button>}>
            <ul>{['G1', 'G2', 'G3'].map((g) => <li key={g}>{g}</li>)}</ul>
          </Dialog>
        </>
      );
    }
    render(<Long />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an away goal' });
    expect(dialog).toHaveAccessibleDescription('Choose a goal from another module to cite.');
    const description = screen.getByText('Choose a goal from another module to cite.');
    expect(description.tagName).toBe('P');
    expect(description.parentElement?.firstElementChild).toBe(description);
  });

  it('returns focus to what opened it', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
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

it('keeps a segment\'s label of several nodes as one item beside its icon (#211)', () => {
  render(<SegmentedControl legend="Split" value="at" onChange={() => {}} options={[
    { value: 'at', icon: <svg />, label: <>Split at <span lang="en">“G3”</span> and below</> },
  ]} />);
  const row = screen.getByRole('radio', { name: 'Split at “G3” and below' }).nextElementSibling!;
  expect([...row.childNodes].map((node) => node.textContent)).toEqual(['', 'Split at “G3” and below']);
});

describe('SegmentedControl, unavailable option', () => {
  it('stays in the group with its reason, and choosing it changes nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Camera" value="chase" onChange={onChange}
      options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />);
    const cockpit = screen.getByRole('radio', { name: 'Cockpit' });
    expect(cockpit).toHaveAttribute('aria-disabled', 'true');
    expect(cockpit).not.toBeDisabled();
    expect(cockpit).toHaveAccessibleDescription('Needs the 3D view.');
    await user.click(cockpit);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Chase' })).toBeChecked();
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
