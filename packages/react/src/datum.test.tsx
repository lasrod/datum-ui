import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { DatumRoot, Dialog, Field, ListBox, Menu, MenuItem, MenuSection, Popover, Rail, SegmentedControl, Splitter, Tabs, Toolbar, Tooltip, Button, PropertyGrid, PropertyRow, ProgressBar, Steps, TimeSeriesChart, ChartGroup, nextIndex } from './index';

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
    expect(screen.getByRole('group', { name: 'Camera' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Free' }));
    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();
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

describe('Splitter', () => {
  function Demo({ onCollapse, grow }: { onCollapse?: () => void; grow?: 'forward' | 'backward' }) {
    const [size, setSize] = useState(14);
    return <Splitter label="Resize outliner" orientation="vertical" grow={grow} value={size} min={10} max={20} onChange={setSize} onCollapse={onCollapse} />;
  }

  it('is a focusable separator that states its size and limits', () => {
    render(<Demo />);
    const splitter = screen.getByRole('separator', { name: 'Resize outliner' });
    expect(splitter).toHaveAttribute('aria-orientation', 'vertical');
    expect(splitter).toHaveAttribute('aria-valuenow', '14');
    expect(splitter).toHaveAttribute('aria-valuemin', '10');
    expect(splitter).toHaveAttribute('aria-valuemax', '20');
  });

  it('resizes with arrow keys, in bigger steps with Shift, within its limits', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const splitter = screen.getByRole('separator');
    await user.tab();
    expect(splitter).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(splitter).toHaveAttribute('aria-valuenow', '15');
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(splitter).toHaveAttribute('aria-valuenow', '11');
    await user.keyboard('{Home}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{ArrowLeft}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{End}');
    expect(splitter).toHaveAttribute('aria-valuenow', '20');
  });

  it('follows the panel: on the far side of the line, the arrow towards it enlarges it', async () => {
    const user = userEvent.setup();
    render(<Demo grow="backward" />);
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '15');
  });

  it('never reports a value outside its limits', () => {
    render(<Splitter label="Resize dock" orientation="horizontal" value={8} min={9} max={8} onChange={() => {}} />);
    const splitter = screen.getByRole('separator');
    expect(Number(splitter.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(Number(splitter.getAttribute('aria-valuemax'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(splitter).toHaveAttribute('aria-valuetext', '9 rem');
  });

  it('closes the panel with Enter', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(<Demo onCollapse={() => { closed = true; }} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(closed).toBe(true);
  });
});

describe('Rail', () => {
  it('is a named group', () => {
    render(<Rail label="Closed panels"><Button>Outliner</Button></Rail>);
    expect(screen.getByRole('group', { name: 'Closed panels' })).toBeInTheDocument();
  });
});

describe('ListBox', () => {
  it('selects with arrow keys', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<string | null>('a');
      return <ListBox label="Entities" value={v} onChange={setV}
        items={[{ value: 'a', label: 'Ego' }, { value: 'b', label: 'Target' }]} />;
    }
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Target' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('PropertyRow', () => {
  it('announces a missing value', () => {
    render(<PropertyGrid><PropertyRow label="Heading" unit="°" /></PropertyGrid>);
    expect(screen.getByText('No value')).toBeInTheDocument();
  });
});

describe('ProgressBar', () => {
  it('exposes the value and a custom value label', () => {
    render(<ProgressBar label="Loading road network" value={2} maxValue={5} valueLabel="Step 2 of 5" />);
    const bar = screen.getByRole('progressbar', { name: 'Loading road network' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 5');
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
  });

  it('links the detail, so an error is read with the value', () => {
    render(<ProgressBar label="Connecting" value={28} tone="error" detail="Error: no answer" />);
    expect(screen.getByRole('progressbar', { name: 'Connecting' })).toHaveAccessibleDescription('Error: no answer');
  });

  it('has no value while indeterminate, but still says so in text', () => {
    render(<ProgressBar label="Connecting" indeterminate indeterminateLabel="Waiting" />);
    const bar = screen.getByRole('progressbar', { name: 'Connecting' });
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-indeterminate');
    expect(screen.getByText('Waiting')).toBeInTheDocument();
    expect(bar).toHaveAccessibleDescription('Waiting');
  });
});

describe('TimeSeriesChart', () => {
  const series = [{ label: 'Ego' }, { label: 'Target 1' }];
  const initialSamples = [0, 1, 2, 3].map((t) => ({ t, values: [40 + t, 50 - t] }));

  it('speaks the latest values as soon as it has focus, and steps earlier by key', async () => {
    const user = userEvent.setup();
    render(<TimeSeriesChart title="Velocity" unit="km/h" series={series} initialSamples={initialSamples} window={3} />);
    const plot = screen.getByRole('slider', { name: 'Velocity' });
    await user.tab();
    expect(plot).toHaveFocus();
    expect(plot).toHaveAttribute('aria-valuetext', '00:03.00: Ego 43.0 km/h, Target 1 47.0 km/h');
    await user.keyboard('{Home}');
    expect(plot).toHaveAttribute('aria-valuetext', '00:00.00: Ego 40.0 km/h, Target 1 50.0 km/h');
    await user.keyboard('{Escape}');
    expect(plot.getAttribute('aria-valuetext')).toMatch(/^Latest: /);
  });

  it('shows one series without a legend name', () => {
    render(<TimeSeriesChart title="Acceleration" series={[{ label: 'Ego' }]} />);
    expect(screen.queryByText('Ego')).not.toBeInTheDocument();
    expect(screen.getByText('Waiting for data')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Acceleration' })).toHaveAttribute('aria-valuetext', 'Waiting for data');
    expect(screen.getByText('No value')).toBeInTheDocument();
  });

  it('keeps the same moment when Tab moves between charts in a group', async () => {
    const user = userEvent.setup();
    render(
      <ChartGroup>
        <TimeSeriesChart title="Velocity" series={[{ label: 'Ego' }]} initialSamples={initialSamples} window={3} />
        <TimeSeriesChart title="Acceleration" series={[{ label: 'Ego' }]} initialSamples={initialSamples} window={3} />
      </ChartGroup>,
    );
    await user.tab();
    await user.keyboard('{Home}');
    await user.tab();
    expect(screen.getByRole('slider', { name: 'Acceleration' }).getAttribute('aria-valuetext')).toMatch(/^00:00\.00/);
  });

  it('refuses a fourth series', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ChartGroup><TimeSeriesChart title="Too many" series={[...series, ...series]} /></ChartGroup>)).toThrow(/at most 3/);
    quiet.mockRestore();
  });
});

describe('Steps', () => {
  it('marks the current step and gives every state a word', () => {
    render(<Steps aria-label="Startup" steps={[{ label: 'Load', state: 'done' }, { label: 'Connect', state: 'current' }, { label: 'Compile', state: 'waiting' }]} />);
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('LoadDone');
    expect(items[2]).toHaveTextContent('CompileWaiting');
  });
});
