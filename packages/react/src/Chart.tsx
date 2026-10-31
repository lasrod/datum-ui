import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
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
} from '@datum-ui/charts';
import { cx } from './internal';

/* --- Group: one cursor across charts that share a time axis ---------------- */

interface GroupState {
  cursor: Cursor | null;
  setCursor: (cursor: Cursor | null) => void;
  /** The widest value labels in the group: every plot starts there, so time lines up. */
  gutter: number;
  reportGutter: (id: string, width: number) => void;
  contains: (element: Element | null) => boolean;
}

const ChartGroupContext = createContext<GroupState | null>(null);

export interface ChartGroupProps {
  /** stack: one above the other, sharing the time axis. row: side by side, e.g. in a wide dock. */
  layout?: 'stack' | 'row';
  className?: string;
  children: ReactNode;
}

/**
 * Small multiples. Inspecting one chart puts the cursor at the same moment in
 * all of them, and it stays there as Tab moves between charts. It clears when
 * focus and the pointer have both left the group.
 */
export function ChartGroup({ layout = 'stack', className, children }: ChartGroupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [gutter, setGutter] = useState(0);
  const reportGutter = useCallback((id: string, width: number) => {
    widths.current.set(id, width);
    setGutter(Math.max(...widths.current.values()));
  }, []);
  const contains = useCallback((element: Element | null) => Boolean(element && ref.current?.contains(element)), []);
  const value = useMemo(() => ({ cursor, setCursor, gutter, reportGutter, contains }), [cursor, gutter, reportGutter, contains]);
  return (
    <ChartGroupContext.Provider value={value}>
      <div ref={ref} className={cx(layout === 'row' ? 'datum-chart-row' : 'datum-chart-stack', className)}>{children}</div>
    </ChartGroupContext.Provider>
  );
}

/* --- Time-series chart ------------------------------------------------------ */

export interface TimeSeriesChartProps {
  /** Visible title and the plot's accessible name, e.g. "Velocity". */
  title: string;
  unit?: string;
  /** One to three series. One series shows no legend: the title names it. */
  series: ReadonlyArray<{ label: string }>;
  /** The latest sample. A new `t` appends it; a smaller `t` restarts the plot. */
  sample?: Sample;
  /** History to show on mount. */
  initialSamples?: readonly Sample[];
  /** Seconds visible. Default 20. */
  window?: number;
  domain?: readonly [number, number];
  includeZero?: boolean;
  references?: readonly Reference[];
  /** Time tick labels. In a stack, show them on the last chart only. Default true. */
  timeAxis?: boolean;
  /** Plot height, any CSS length. Default 6rem. */
  height?: string;
  formatValue?: (value: number) => string;
  formatTime?: (t: number) => string;
  /** Shown before the first sample. Copy is a prop: pass the translation. */
  emptyLabel?: string;
  /** Spoken before the latest values when nothing is being inspected. */
  latestLabel?: string;
  /** Announced for a series with no value at that moment. */
  missingLabel?: string;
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
 * A live, scrolling time-series plot. The canvas comes from @datum-ui/charts;
 * the title, unit, legend and values are HTML in the `.datum-chart` frame. The
 * header shows the latest values, or the values under the cursor while someone
 * inspects — with the mouse, or with the arrow keys once the plot has focus.
 * The cursor's time is labelled on the plot's time axis.
 */
export function TimeSeriesChart({
  title,
  unit,
  series,
  sample,
  initialSamples,
  window: windowSeconds = 20,
  domain,
  includeZero,
  references,
  timeAxis = true,
  height = '6rem',
  formatValue = defaultValue,
  formatTime = defaultTime,
  emptyLabel = 'Waiting for data',
  latestLabel = 'Latest',
  missingLabel = 'No value',
  cursor: controlledCursor,
  onCursorChange,
  className,
}: TimeSeriesChartProps) {
  const plotRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartApi | null>(null);
  const group = useContext(ChartGroupContext);
  const id = useId();
  const [localCursor, setLocalCursor] = useState<Cursor | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [hasData, setHasData] = useState(Boolean(initialSamples?.length || sample));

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
      onInspect: setInspection,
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
    // Created once per mount; later prop changes go through update() below.
  }, []);

  const structure = JSON.stringify({ title, unit, s: series.map((s) => s.label), windowSeconds, domain, includeZero, references, timeAxis });
  useEffect(() => {
    chartRef.current?.update({ label: title, series, unit, window: windowSeconds, domain, includeZero, references, timeAxis });
    // `structure` captures every value used here.
  }, [structure]);

  useEffect(() => {
    chartRef.current?.setCursor(cursor);
  }, [cursor]);

  const gutter = group?.gutter ?? 0;
  useEffect(() => {
    chartRef.current?.update({ minGutter: gutter });
  }, [gutter]);

  useEffect(() => {
    if (!sample) return;
    chartRef.current?.push(sample.t, sample.values);
    setHasData(true);
    // A sample is identified by its time.
  }, [sample?.t]);

  const shown = inspection?.values ?? sample?.values ?? initialSamples?.[initialSamples.length - 1]?.values ?? [];
  const multi = series.length > 1;

  return (
    <figure className={cx('datum-chart', className)}>
      <figcaption className="datum-chart-header">
        <span className="datum-chart-title">{title}</span>
        {unit ? <span className="datum-chart-unit">{unit}</span> : null}
        <span className="datum-chart-readout">
          {series.map((s, i) => {
            const v = shown[i];
            return (
              <span key={i} className="datum-chart-item" data-series={i + 1}>
                {multi ? (
                  <>
                    <span className="datum-chart-key" aria-hidden="true" />
                    <span className="datum-chart-name">{s.label}</span>
                  </>
                ) : null}
                <span className="datum-chart-value">
                  {v !== undefined && Number.isFinite(v) ? formatValue(v) : (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="datum-visually-hidden">{missingLabel}</span>
                    </>
                  )}
                </span>
              </span>
            );
          })}
        </span>
        {references?.length ? (
          <span className="datum-chart-references">
            {references.map((ref, i) => (
              <span key={`ref-${i}`} className="datum-chart-item" data-reference="">
                <span className="datum-chart-key" aria-hidden="true" />
                <span className="datum-chart-name">{ref.label}</span>
              </span>
            ))}
          </span>
        ) : null}
      </figcaption>
      <div ref={plotRef} className="datum-chart-plot" style={{ '--datum-chart-height': height } as CSSProperties}>
        {hasData ? null : <span className="datum-chart-empty">{emptyLabel}</span>}
      </div>
    </figure>
  );
}
