import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Field, ListBox, SegmentedControl, Tabs, Toolbar, Button, PropertyGrid, PropertyRow, ProgressBar, Steps, TimeSeriesChart, ChartGroup, nextIndex } from './index';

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
