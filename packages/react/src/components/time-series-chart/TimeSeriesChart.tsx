import {
  Children,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  createTimeSeriesChart,
  formatClock,
  formatNumber,
  type Cursor,
  type Inspection,
  type Reference,
  type Sample,
  type TimeSeriesChart as ChartApi,
} from '@assurance-forge/datum-charts';
import { cssValue, cx } from '../../internal';

/* --- Time context --------------------------------------------------------- */

export interface TimeContextProps {
  /** latest: following the newest sample. inspected: showing a moment in the past. */
  state: 'latest' | 'inspected';
  /** The word for the state, e.g. "Latest" or "Inspected". Copy is a prop. */
  label: string;
  /** The moment the numbers on screen belong to, formatted. */
  time: string;
  className?: string;
}

/**
 * Says which moment the numbers around it belong to. It takes one line whatever its
 * state, so moving between latest and inspected moves nothing else. Inspected also
 * gains a boundary: the state must not depend on the colour of a word.
 */
export function TimeContext({ state, label, time, className }: TimeContextProps) {
  return (
    <p className={cx('datum-time-context', className)} data-state={state}>
      <span className="datum-time-context-state">{label}</span>
      <span className="datum-mono">{time}</span>
    </p>
  );
}

/* --- Group: one cursor across charts that share a time axis ---------------- */

/**
 * Thresholds in rem, so enlarging text moves to the simpler arrangement. A column below
 * 13rem cannot hold a title, unit and reading on one line. A row is preferred down to
 * there because a stack shares one time axis, which a short region would scroll away.
 */
const CHART_COLUMN_MIN = 13;
/** Two lines and a wrapped legend: the most a full header takes. */
const HEADER_FULL = 3.5;
const PLOT_MIN = 3.5;
const CONTEXT_LINE = 1.25;

type GroupLayout = 'stack' | 'row';

interface GroupState {
  cursor: Cursor | null;
  setCursor: (cursor: Cursor | null) => void;
  /** The widest value labels in the group: every plot starts there, so time lines up. */
  gutter: number;
  reportGutter: (id: string, width: number) => void;
  contains: (element: Element | null) => boolean;
  reportInspection: (t: number | null) => void;
  layout: GroupLayout;
  fill: boolean;
  compact: boolean;
}

const ChartGroupContext = createContext<GroupState | null>(null);
/** Whether this chart is the group's last, which carries the time axis of a stack. */
const ChartLastContext = createContext(true);

export interface ChartGroupProps {
  /**
   * stack: one above the other, sharing the time axis. row: side by side, e.g. in a
   * wide dock. auto: whichever the measured space allows.
   */
  layout?: GroupLayout | 'auto';
  /**
   * Take all the height the parent gives, and hand it to the plots. Headers and the
   * time context take what they need first. Needs a parent with a definite height.
   */
  fill?: boolean;
  /** Says which moment the values belong to, in one line above the charts. */
  timeContext?: {
    latestLabel: string;
    inspectedLabel: string;
    /** The time of the newest sample. */
    time: number;
    formatTime: (t: number) => string;
  };
  className?: string;
  children: ReactNode;
}

/**
 * Small multiples. Inspecting one chart puts the cursor at the same moment in
 * all of them, and it stays there as Tab moves between charts. It clears when
 * focus and the pointer have both left the group.
 *
 * With `fill`, the group measures what it was given and chooses a composition:
 * a row while every plot keeps a useful width, a stack when not, and compact
 * one-line headers when full headers would push a plot below its minimum.
 */
export function ChartGroup({ layout = 'stack', fill = false, timeContext, className, children }: ChartGroupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [gutter, setGutter] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null);
  const items = Children.toArray(children);
  const count = items.length;
  const measuring = fill || layout === 'auto';

  useLayoutEffect(() => {
    const element = ref.current;
    if (!measuring || !element) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const box = element.getBoundingClientRect();
      setSpace({ width: box.width / rem, height: box.height / rem });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measuring]);

  const arranged: GroupLayout = layout !== 'auto' ? layout : space && space.width < count * CHART_COLUMN_MIN + 2 ? 'stack' : 'row';
  const rows = arranged === 'stack' ? count : 1;
  const compact = fill && space !== null && space.height > 0
    && space.height < (timeContext ? CONTEXT_LINE : 0) + rows * (HEADER_FULL + PLOT_MIN);

  const reportGutter = useCallback((id: string, width: number) => {
    widths.current.set(id, width);
    setGutter(Math.max(...widths.current.values()));
  }, []);
  const contains = useCallback((element: Element | null) => Boolean(element && ref.current?.contains(element)), []);
  const value = useMemo(
    () => ({ cursor, setCursor, gutter, reportGutter, contains, reportInspection: setInspected, layout: arranged, fill, compact }),
    [cursor, gutter, reportGutter, contains, arranged, fill, compact],
  );

  return (
    <ChartGroupContext.Provider value={value}>
      <div ref={ref} className={cx('datum-chart-group', className)} data-fill={fill ? '' : undefined}>
        {timeContext ? (
          <TimeContext state={inspected === null ? 'latest' : 'inspected'}
            label={inspected === null ? timeContext.latestLabel : timeContext.inspectedLabel}
            time={timeContext.formatTime(inspected ?? timeContext.time)} />
        ) : null}
        <div className={arranged === 'row' ? 'datum-chart-row' : 'datum-chart-stack'}
          style={layout === 'auto' ? { '--datum-chart-columns': count } as CSSProperties : undefined}>
          {items.map((child, i) => (
            <ChartLastContext.Provider key={i} value={i === count - 1}>{child}</ChartLastContext.Provider>
          ))}
        </div>
      </div>
    </ChartGroupContext.Provider>
  );
}

/* --- Time-series chart ------------------------------------------------------ */

export interface TimeSeriesChartProps {
  /** Visible title and the plot's accessible name, e.g. "Velocity". */
  title: string;
  unit?: string;
  /** One to three series. The first is the chart's main reading. */
  series: ReadonlyArray<{ label: string }>;
  /** The latest sample. A new `t` appends it; a smaller `t` restarts the plot. */
  sample?: Sample;
  /** History to show on mount, and again whenever `revision` changes. */
  initialSamples?: readonly Sample[];
  /**
   * Change this when the history itself changed: after a seek, or when the run was
   * recalculated. The plot replaces its samples instead of appending to them.
   */
  revision?: string | number;
  /** Seconds visible. Default 20. */
  window?: number;
  domain?: readonly [number, number];
  includeZero?: boolean;
  references?: readonly Reference[];
  /** Time tick labels. Default: every chart, and only the last one of a stack. */
  timeAxis?: boolean;
  /** Plot height, any CSS length. Default 6rem. Inside a `fill` group the group decides. */
  height?: string;
  formatValue?: (value: number) => string;
  formatTime?: (t: number) => string;
  /** Shown before the first sample. Copy is a prop: pass the translation. */
  emptyLabel?: string;
  /** Spoken before the latest values when nothing is being inspected. */
  latestLabel?: string;
  /** Announced for a series with no value at that moment. */
  missingLabel?: string;
  /** Spoken before values at a moment that is not the latest. Defaults to "Inspecting". */
  inspectingLabel?: string;
  /**
   * Control the cursor yourself. Overrides a ChartGroup. Honour `onCursorChange`,
   * or the keyboard does nothing.
   */
  cursor?: Cursor | null;
  onCursorChange?: (cursor: Cursor | null) => void;
  className?: string;
}

const defaultValue = (v: number) => formatNumber(v, 1);
const defaultTime = (t: number) => formatClock(t, true);

/**
 * A live, scrolling time-series plot. The canvas comes from @assurance-forge/datum-charts;
 * the title, unit, legend and values are HTML in the `.datum-chart` frame. Every
 * chart has the same two lines: quantity, unit and reading, then the series and
 * references. They show the latest values, or the values under the cursor while
 * someone inspects — with the mouse, or with the arrow keys once the plot has
 * focus. The cursor's time is labelled on the plot's time axis.
 */
export function TimeSeriesChart({
  title,
  unit,
  series,
  sample,
  initialSamples,
  revision,
  window: windowSeconds = 20,
  domain,
  includeZero,
  references,
  timeAxis: timeAxisProp,
  height = '6rem',
  formatValue = defaultValue,
  formatTime = defaultTime,
  emptyLabel = 'Waiting for data',
  latestLabel = 'Latest',
  missingLabel = 'No value',
  inspectingLabel = 'Inspecting',
  cursor: controlledCursor,
  onCursorChange,
  className,
}: TimeSeriesChartProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartApi | null>(null);
  const group = useContext(ChartGroupContext);
  const last = useContext(ChartLastContext);
  const id = useId();
  const [localCursor, setLocalCursor] = useState<Cursor | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [hasData, setHasData] = useState(Boolean(initialSamples?.length || sample));
  const timeAxis = timeAxisProp ?? (group?.layout === 'stack' ? last : true);

  const cursor = controlledCursor !== undefined ? controlledCursor : group ? group.cursor : localCursor;

  // The chart is created once; callbacks read the latest props through a ref,
  // so new function identities on each render never rebuild or redraw it.
  const latest = useRef({ formatValue, formatTime, onCursorChange, group, controlledCursor });
  latest.current = { formatValue, formatTime, onCursorChange, group, controlledCursor };

  useEffect(() => {
    const plot = plotRef.current;
    if (!plot) return;
    const chart = createTimeSeriesChart(plot, {
      label: title,
      series,
      unit,
      window: windowSeconds,
      domain,
      includeZero,
      references,
      timeAxis,
      formatValue: (v) => latest.current.formatValue(v),
      formatTime: (t) => latest.current.formatTime(t),
      emptyLabel,
      latestLabel,
      missingLabel,
      inspectingLabel,
      onInspect: (next) => {
        setInspection(next);
        // A cursor resting on the newest sample is still the latest value.
        latest.current.group?.reportInspection(next && next.fraction < 1 ? next.t : null);
      },
      onCursor: (next) => {
        const { onCursorChange: onChange, group: g, controlledCursor: controlled } = latest.current;
        if (controlled !== undefined) onChange?.(next);
        else if (g) g.setCursor(next);
        else setLocalCursor(next);
      },
      onGutter: (width) => latest.current.group?.reportGutter(id, width),
      shouldClear: (reason, next) => {
        const g = latest.current.group;
        if (reason === 'blur') return !g?.contains(next);
        return g ? !g.contains(document.activeElement) : document.activeElement !== plot;
      },
    });
    if (initialSamples?.length) chart.setSamples(initialSamples);
    chartRef.current = chart;
    return () => {
      chart.destroy();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- created once per mount; later prop changes go through update() below
  }, []);

  const structure = JSON.stringify({ title, unit, s: series.map((s) => s.label), windowSeconds, domain, includeZero, references, timeAxis });
  useEffect(() => {
    chartRef.current?.update({ label: title, series, unit, window: windowSeconds, domain, includeZero, references, timeAxis });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `structure` captures every value used here
  }, [structure]);

  useEffect(() => {
    chartRef.current?.setCursor(cursor);
  }, [cursor]);

  const gutter = group?.gutter ?? 0;
  useEffect(() => {
    chartRef.current?.update({ minGutter: gutter });
  }, [gutter]);

  // Before the sample effect: a new history comes first, then the sample that ends it.
  const appliedRevision = useRef(revision);
  useEffect(() => {
    if (appliedRevision.current === revision) return;
    appliedRevision.current = revision;
    chartRef.current?.setSamples(initialSamples ?? []);
    setHasData(Boolean(initialSamples?.length || sample));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the revision is what says the samples changed
  }, [revision]);

  useEffect(() => {
    if (!sample) return;
    chartRef.current?.push(sample.t, sample.values);
    setHasData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a sample is identified by its time
  }, [sample?.t, revision]);

  const shown = inspection?.values ?? sample?.values ?? initialSamples?.[initialSamples.length - 1]?.values ?? [];
  const inspecting = inspection !== null && inspection.fraction < 1;
  const reading = (i: number) => {
    const v = shown[i];
    if (v !== undefined && Number.isFinite(v)) return formatValue(v);
    return (
      <>
        <span aria-hidden="true">—</span>
        <span className="datum-visually-hidden">{missingLabel}</span>
      </>
    );
  };
  const fill = group?.fill ?? false;

  return (
    <figure className={cx('datum-chart', className)} data-fill={fill ? '' : undefined}
      data-compact={group?.compact ? '' : undefined} data-inspecting={inspecting ? '' : undefined}>
      <figcaption className="datum-chart-header">
        <span className="datum-chart-title">{title}</span>
        {unit ? <span className="datum-chart-unit">{unit}</span> : null}
        {/* The first series is what the chart is about: its value leads, with its key. */}
        <span className="datum-chart-reading" data-series={1}>
          <span className="datum-chart-key" aria-hidden="true" />
          <span className="datum-chart-value">
            <span className="datum-visually-hidden">{series[0]?.label} </span>
            {reading(0)}
          </span>
        </span>
        <span className="datum-chart-legend">
          {series.map((s, i) => (
            <span key={i} className="datum-chart-item" data-series={i + 1}>
              <span className="datum-chart-key" aria-hidden="true" />
              <span className="datum-chart-name">{s.label}</span>
              {i > 0 ? <span className="datum-chart-value">{reading(i)}</span> : null}
            </span>
          ))}
          {references?.map((ref, i) => (
            <span key={`ref-${i}`} className="datum-chart-item" data-reference={ref.kind ?? 'reference'}>
              <span className="datum-chart-key" aria-hidden="true" />
              <span className="datum-chart-name">{ref.label}</span>
              <span className="datum-chart-value">{ref.displayValue ?? formatValue(ref.value)}</span>
            </span>
          ))}
        </span>
      </figcaption>
      <div ref={plotRef} className="datum-chart-plot" style={fill ? undefined : { '--datum-chart-height': cssValue(height) } as CSSProperties}>
        {hasData ? null : <span className="datum-chart-empty">{emptyLabel}</span>}
      </div>
    </figure>
  );
}
