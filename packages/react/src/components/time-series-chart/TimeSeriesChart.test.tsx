import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChartGroup, TimeSeriesChart } from '../../index';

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
    // An earlier moment is said after "Inspecting", as the latest is after "Latest" (#312).
    expect(plot).toHaveAttribute('aria-valuetext', 'Inspecting: 00:00.00: Ego 40.0 km/h, Target 1 50.0 km/h');
    await user.keyboard('{Escape}');
    expect(plot.getAttribute('aria-valuetext')).toMatch(/^Latest: /);
  });

  it('says the product\'s word before an earlier moment', async () => {
    const user = userEvent.setup();
    render(<TimeSeriesChart title="Velocity" unit="km/h" series={series} initialSamples={initialSamples} window={3} inspectingLabel="確認中" />);
    await user.tab();
    await user.keyboard('{Home}');
    expect(screen.getByRole('slider', { name: 'Velocity' }).getAttribute('aria-valuetext')).toMatch(/^確認中: 00:00\.00/);
  });

  it('names its series and says when there is no data', () => {
    render(<TimeSeriesChart title="Acceleration" series={[{ label: 'Ego' }]} />);
    expect(screen.getByText('Ego', { selector: '.datum-chart-name' })).toBeInTheDocument();
    expect(screen.getByText('Waiting for data')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Acceleration' })).toHaveAttribute('aria-valuetext', 'Waiting for data');
    expect(screen.getByText('No value')).toBeInTheDocument();
  });

  it('shows a reference by what it is, with the value it was given', () => {
    const { container } = render(<TimeSeriesChart title="Speed" series={series} initialSamples={initialSamples}
      references={[{ value: 60, label: 'Limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target' }]} />);
    expect(container.querySelector('[data-reference="limit"]')).toHaveTextContent('Limit60');
    expect(container.querySelector('[data-reference="target"]')).toHaveTextContent('Set speed50.0');
  });

  it('gives only the last chart of a stack the time axis, by default', () => {
    render(
      <ChartGroup>
        <TimeSeriesChart title="A" series={[{ label: 'Ego' }]} />
        <TimeSeriesChart title="B" series={[{ label: 'Ego' }]} />
      </ChartGroup>,
    );
    expect(screen.getAllByRole('slider')).toHaveLength(2);
  });

  it('replaces its history when the revision changes', async () => {
    const { rerender } = render(<TimeSeriesChart title="Speed" series={[{ label: 'Ego' }]} initialSamples={initialSamples} revision={1} window={3} />);
    const plot = screen.getByRole('slider', { name: 'Speed' });
    const moved = initialSamples.map(({ t, values }) => ({ t, values: [values[0]! + 100] }));
    rerender(<TimeSeriesChart title="Speed" series={[{ label: 'Ego' }]} initialSamples={moved} revision={2} window={3} />);
    await userEvent.setup().tab();
    await waitFor(() => expect(plot.getAttribute('aria-valuetext')).toContain('143.0'));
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
    expect(screen.getByRole('slider', { name: 'Acceleration' }).getAttribute('aria-valuetext')).toMatch(/^Inspecting: 00:00\.00/);
  });

  it('refuses a fourth series', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ChartGroup><TimeSeriesChart title="Too many" series={[...series, ...series]} /></ChartGroup>)).toThrow(/at most 3/);
    quiet.mockRestore();
  });
});
