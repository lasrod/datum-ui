import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, CircleStop, Copy, Crosshair, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Pause, Play, RotateCcw, RotateCw, Trash2, Video } from 'lucide-react';
import {
  Button,
  ChartGroup,
  Checkbox,
  CommitBar,
  ConsequencePopover,
  ContextMenu,
  Dialog,
  Field,
  FieldLabel,
  ListBox,
  Menu,
  MenuBar,
  MenuBarMenu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Notice,
  Panel,
  Popover,
  ProgressBar,
  PropertyGrid,
  PropertyRow,
  QuantityField,
  QuantityRow,
  Rail,
  ReferenceLink,
  Section,
  SegmentedControl,
  Select,
  Splitter,
  Status,
  StatusBar,
  StatusBarButton,
  StatusBarMessage,
  StatusBarSpacer,
  Steps,
  Subject,
  Submenu,
  Table,
  Tabs,
  TimeContext,
  TimeSeriesChart,
  Toggletip,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  Tooltip,
  Tree,
  useContextMenu,
  Workspace,
  type ButtonVariant,
  type ChartCursor,
  type ConsequenceAnchor,
  type QuantityDef,
  type SelectItem,
  type TableColumn,
  type TableSort,
  type TreeNode,
  type WorkspaceLayout,
} from '@assurance-forge/datum-react';
import { fmt, formatClock } from '../lib/parts';
import { recording } from '../lib/recording';
import { DiagramLive, DiagramMatrix, DiagramZooms } from '../lib/diagramDemo';
import { useCopy } from '../lib/copy';

const WIDTH: QuantityDef = { unit: 'm', displayDecimals: 2, min: 2, max: 5, step: 0.1 };
const OFFSET: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
const HEADING: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };
const SPEED: QuantityDef = { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 };

const STATES = ['default', 'hover', 'pressed', 'focus', 'disabled'] as const;
type State = (typeof STATES)[number];

/** One matrix cell: forces a pseudo-state on its contents for display. */
function Cell({ state, children }: { state: State; children: ReactNode }) {
  const force = state === 'hover' ? 'hover' : state === 'pressed' ? 'hover active' : state === 'focus' ? 'focus' : undefined;
  return <div data-force={force}>{children}</div>;
}

function Matrix({ rows, cols = STATES }: { rows: Array<[string, (state: State) => ReactNode]>; cols?: readonly State[] }) {
  return (
    <div className="wb-surface wb-matrix" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map((c) => (
        <span key={c} className="wb-matrix-head">{c}</span>
      ))}
      {rows.map(([name, render]) => (
        <Row key={name} name={name} render={render} cols={cols} />
      ))}
    </div>
  );
}

function Row({ name, render, cols }: { name: string; render: (s: State) => ReactNode; cols: readonly State[] }) {
  return (
    <>
      <span className="wb-matrix-head">{name}</span>
      {cols.map((c) => (
        <Cell key={c} state={c}>{render(c)}</Cell>
      ))}
    </>
  );
}

type BarState = { name: string; force?: string; open?: boolean; disabled?: boolean };
// Two tables, so seven states fit the page: a progress button is wide.
const BAR_STATES: BarState[][] = [
  [{ name: 'default' }, { name: 'hover', force: 'hover' }, { name: 'pressed', force: 'hover active' }, { name: 'focus', force: 'focus' }],
  [{ name: 'open', open: true }, { name: 'open + hover', open: true, force: 'hover' }, { name: 'open + focus', open: true, force: 'focus' }, { name: 'unavailable', disabled: true }],
];

const REVIEW = (checked: number) => ({ value: checked, max: 5, valueLabel: `${checked} of 5 checked`, longestValueLabel: '5 of 5 checked' });

const BAR_ROWS: Array<[string, { tone?: 'warning' | 'error' | 'success'; progress?: ReturnType<typeof REVIEW>; label: string }]> = [
  ['neutral', { label: 'Layers' }],
  ['warning', { tone: 'warning', label: 'Review R3 stalled: agent quiet 4 min' }],
  ['error', { tone: 'error', label: '2 errors' }],
  ['success', { tone: 'success', label: 'Checks passed' }],
  ['progress, 0', { label: 'Review R2', progress: REVIEW(0) }],
  ['progress, partway', { label: 'Review R2', progress: REVIEW(3) }],
  ['progress, complete', { label: 'Review R2', progress: REVIEW(5) }],
];

/** Every tone and count in every state, on the frame, where a status bar sits. One button per cell. */
function StatusBarButtonMatrix() {
  return (
    <div className="wb-frame wb-states" data-statusbar-matrix="">
      {BAR_STATES.map((states, i) => <StatusBarButtonStates key={i} states={states} />)}
    </div>
  );
}

function StatusBarButtonStates({ states }: { states: BarState[] }) {
  return (
    <div className="wb-matrix" style={{ ['--cols' as string]: states.length }}>
      <span />
      {states.map((state) => <span key={state.name} className="wb-matrix-head">{state.name}</span>)}
      {BAR_ROWS.map(([name, row]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {states.map((state) => (
            <div key={state.name} className="datum-statusbar" style={{ paddingInline: 0 }} data-force={state.force}>
              <StatusBarButton tone={row.tone} progress={row.progress} tabIndex={-1}
                aria-expanded={state.open ? true : undefined} unavailable={state.disabled} reason="Nothing to open yet">{row.label}</StatusBarButton>
            </div>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * A working bar, with plain demonstration state: checking one more moves the count, says so in the
 * message slot and offers Undo; the buttons open a popover that says what a product would open.
 */
function StatusBarLive() {
  const total = 12;
  const [checked, setChecked] = useState(8);
  // Each message has its own key, so "Undone" a second time is a new element and is announced again.
  const [message, setMessage] = useState<{ key: number; text: string; undo: boolean } | null>(null);
  const said = useRef(0);
  const check = () => {
    if (checked >= total) return;
    setChecked(checked + 1);
    setMessage({ key: ++said.current, text: `Checked item ${checked + 1}`, undo: true });
  };
  const undo = () => {
    setChecked((n) => Math.max(0, n - 1));
    setMessage({ key: ++said.current, text: 'Undone', undo: false });
  };
  return (
    <div className="wb-frame" data-statusbar-live="" style={{ marginBlockStart: 'var(--datum-space-16)' }}>
      <div className="wb-row">
        <Button onClick={check} unavailable={checked >= total} reason="Every item is checked">Check one more</Button>
        <Button onClick={() => { setChecked(0); setMessage(null); }}>Start again</Button>
        <span className="datum-meta">Demonstration: the count is this page's own.</span>
      </div>
      <StatusBar>
        <Status tone="success">Saved</Status>
        <Popover label="Review R2" placement="top start"
          trigger={<StatusBarButton progress={{ value: checked, max: total, valueLabel: `${checked} of ${total} checked`, longestValueLabel: `${total} of ${total} checked` }}>Review R2</StatusBarButton>}>
          <p className="datum-meta" style={{ margin: 0 }}>Demonstration: a product opens its review panel here.</p>
        </Popover>
        <Popover label="Review R3" placement="top start" trigger={<StatusBarButton tone="warning">Review R3 stalled: agent quiet 4 min</StatusBarButton>}>
          <p className="datum-meta" style={{ margin: 0 }}>Demonstration: a product opens the quiet review here.</p>
        </Popover>
        <StatusBarMessage messageKey={message?.key} action={message?.undo ? { label: 'Undo', onClick: undo } : undefined}>{message?.text}</StatusBarMessage>
        <span>Brake controller case</span>
        <span>SACM 2.3</span>
      </StatusBar>
    </div>
  );
}

function Block({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="wb-block">
      <h2>{title}</h2>
      {note ? <p>{note}</p> : null}
      {children}
    </section>
  );
}

function Example({ caption, children, force }: { caption: string; children: ReactNode; force?: string }) {
  return (
    <div className="wb-example" data-force={force}>
      <span className="wb-matrix-head">{caption}</span>
      {children}
    </div>
  );
}

// A scenario's structure, seven levels deep: plain demonstration data.
const leaf = (value: string, label: string, meta: string): TreeNode<string> => ({ value, label, meta });
const STORYBOARD: TreeNode<string>[] = [
  { value: 'init', label: 'Init', meta: 'init', children: [leaf('init-ego', 'Teleport Ego', 'action'), leaf('init-t1', 'Teleport Target 1', 'action')] },
  { value: 'story', label: 'Cut-in', meta: 'story', children: [
    { value: 'act', label: 'Approach and cut in', meta: 'act', children: [
      { value: 'group', label: 'Target 1 group', meta: 'maneuver group', children: [
        { value: 'maneuver', label: 'Lane change', meta: 'maneuver', children: [
          { value: 'event', label: 'Start the cut-in when Target 1 is 20 m ahead of Ego in the adjacent lane', meta: 'event', children: [
            leaf('change', 'Change lane to −1', 'action'),
            leaf('speed', 'Slow to 46 km/h', 'action'),
            leaf('ref', 'road_0412_lane_section_3_left_boundary', 'reference'),
          ] },
        ] },
      ] },
    ] },
  ] },
  leaf('stop', 'Stop after 40 s', 'trigger'),
];

/** 5,010 rows when every branch is open: the size of Assurance Forge's largest case (#40). */
function longStoryboard(): TreeNode<string>[] {
  return Array.from({ length: 10 }, (_, a) => ({
    value: `a${a}`, label: `Act ${a + 1}`, meta: 'act',
    children: Array.from({ length: 10 }, (_, m) => ({
      value: `a${a}m${m}`, label: `Maneuver ${a + 1}.${m + 1}`, meta: 'maneuver',
      children: Array.from({ length: 49 }, (_, e) => leaf(`a${a}m${m}e${e}`, `Event ${a + 1}.${m + 1}.${e + 1}`, 'event')),
    })),
  }));
}

/** A copy of the nodes with one node changed: only the arrays on its path are new, as in a product's edit. */
function editTree(list: ReadonlyArray<TreeNode<string>>, value: string, change: (node: TreeNode<string>) => TreeNode<string>[]): ReadonlyArray<TreeNode<string>> {
  let changed = false;
  const next = list.flatMap((node) => {
    if (node.value === value) { changed = true; return change(node); }
    if (!node.children) return [node];
    const children = editTree(node.children, value, change);
    if (children === node.children) return [node];
    changed = true;
    return [{ ...node, children }];
  });
  return changed ? next : list;
}

const openBranches = (nodes: ReadonlyArray<TreeNode<string>>) => new Set(nodes.flatMap((act) => [act.value, ...(act.children ?? []).map((m) => m.value)]));

function TreeDemo({ long }: { long: boolean }) {
  if (long) return <LongTreeDemo />;
  return <ShortTreeDemo />;
}

function ShortTreeDemo() {
  const [selected, setSelected] = useState<string | null>('change');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(['story', 'act', 'group', 'maneuver', 'event']));
  return (
    <div className="wb-surface" style={{ maxInlineSize: '24rem' }}>
      <Tree label="Storyboard" nodes={STORYBOARD} selected={selected} onSelect={setSelected} expanded={expanded} onExpandedChange={setExpanded} />
    </div>
  );
}

/** The stress view: 5,010 rows, and the edits a product makes, so their cost can be measured. */
function LongTreeDemo() {
  const [opened, setOpened] = useState(0);
  const [nodes, setNodes] = useState<ReadonlyArray<TreeNode<string>>>(longStoryboard);
  const [selected, setSelected] = useState<string | null>('a0m0e0');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => openBranches(nodes));
  const added = useRef(0);
  const rename = () => selected && setNodes((list) => editTree(list, selected, (node) => [{
    ...node, label: typeof node.label === 'string' && node.label.endsWith(' (renamed)') ? node.label.slice(0, -10) : `${String(node.label)} (renamed)`,
  }]));
  const add = () => {
    if (!selected) return;
    const value = `added${++added.current}`;
    setNodes((list) => editTree(list, selected, (node) => [node, leaf(value, `Added event ${added.current}`, 'event')]));
    setSelected(value);
  };
  const reopen = () => {
    const fresh = longStoryboard();
    setNodes(fresh);
    setExpanded(openBranches(fresh));
    setSelected('a0m0e0');
    setOpened((n) => n + 1);
  };
  return (
    <>
      <div className="wb-row" data-tree-stress="">
        <Button onClick={reopen}>Open again</Button>
        <Button onClick={rename} unavailable={selected === null} reason="Select a row first">Rename the selected row</Button>
        <Button onClick={add} unavailable={selected === null} reason="Select a row first">Add a row after it</Button>
        <span className="datum-meta">Demonstration: the edits are this page's own.</span>
      </div>
      <div className="wb-surface" style={{ maxInlineSize: '24rem', maxBlockSize: '28rem', overflow: 'auto' }}>
        <Tree key={opened} label="Storyboard" nodes={nodes} selected={selected} onSelect={setSelected} expanded={expanded} onExpandedChange={setExpanded} />
      </div>
    </>
  );
}

// Records for the table: plain demonstration data, sorted here as a product would.
type EvidenceRecord = { id: string; ident: string; name: string; kind: string; size: number; path: string };
const RECORDS: EvidenceRecord[] = [
  { id: 'e1', ident: 'E1', name: 'Brake test report', kind: 'Test result', size: 412, path: 'reports/2026/brake/run-0412.pdf' },
  { id: 'e2', ident: 'E2', name: 'Hazard log', kind: 'Analysis', size: 96, path: 'safety/hazards/hazard-log.xlsx' },
  { id: 'e3', ident: 'E3', name: 'Fault tree analysis of the electronic stability control under a sensor fault', kind: 'Analysis', size: 1280, path: 'safety/fta/esc-sensor-fault.fta' },
  { id: 'e4', ident: 'E4', name: 'Code review record', kind: 'Review', size: 18, path: 'reviews/2026-11/esc-controller.md' },
  { id: 'e5', ident: 'E5', name: 'Unit test results', kind: 'Test result', size: 2048, path: 'ci/runs/8812/junit.xml' },
  { id: 'e6', ident: 'E6', name: 'Requirements trace', kind: 'Trace', size: 340, path: 'requirements/trace/esc.csv' },
  { id: 'e7', ident: 'E7', name: 'Field data summary', kind: 'Observation', size: 75, path: 'field/2026/q3/summary.pdf' },
  { id: 'e8', ident: 'E8', name: 'Independent assessment', kind: 'Review', size: 220, path: 'assessments/independent/esc-v2.pdf' },
];
const RECORDS_JA: EvidenceRecord[] = [
  { id: 'j1', ident: 'E1', name: 'ブレーキ試験報告書', kind: '試験結果', size: 412, path: 'reports/2026/brake/run-0412.pdf' },
  { id: 'j2', ident: 'E2', name: 'ハザードログ', kind: '分析', size: 96, path: 'safety/hazards/hazard-log.xlsx' },
  { id: 'j3', ident: 'E3', name: 'センサー故障時の横滑り防止装置のフォールトツリー解析', kind: '分析', size: 1280, path: 'safety/fta/esc-sensor-fault.fta' },
];
const recordColumns = (heads: { ident: string; name: string; kind: string; size: string; path: string }): TableColumn<EvidenceRecord>[] => [
  { id: 'ident', header: heads.ident, cell: (r) => r.ident, width: '3.5rem', sortable: true, className: 'datum-mono' },
  { id: 'name', header: heads.name, cell: (r) => r.name, share: 2, minWidth: '10rem', sortable: true, rowHeader: true },
  { id: 'kind', header: heads.kind, cell: (r) => r.kind, minWidth: '6rem', sortable: true },
  { id: 'size', header: heads.size, cell: (r) => fmt(r.size, 0), width: '5rem', align: 'end', sortable: true },
  { id: 'path', header: heads.path, cell: (r) => r.path, minWidth: '8rem', truncate: true },
];
const EN_COLUMNS = recordColumns({ ident: 'ID', name: 'Name', kind: 'Kind', size: 'Size (KB)', path: 'Location' });
// A narrow dock: the name and the location give way to their minimums, and the location truncates.
const NARROW_COLUMNS = EN_COLUMNS.filter((column) => column.id !== 'size' && column.id !== 'kind')
  .map((column) => (column.id === 'name' ? { ...column, minWidth: '8rem' } : column.id === 'path' ? { ...column, minWidth: '6rem' } : column));
const NARROW_RECORDS = RECORDS.slice(0, 3);
const JA_COLUMNS = recordColumns({ ident: 'ID', name: '名前', kind: '種類', size: 'サイズ (KB)', path: '場所' });
const collator = new Intl.Collator(undefined, { numeric: true });
function sortRecords(rows: ReadonlyArray<EvidenceRecord>, sort: TableSort | null): EvidenceRecord[] {
  if (!sort) return [...rows];
  const key = sort.column as keyof EvidenceRecord;
  const sign = sort.direction === 'ascending' ? 1 : -1;
  return [...rows].sort((a, b) => sign * (typeof a[key] === 'number' ? (a[key] as number) - (b[key] as number) : collator.compare(String(a[key]), String(b[key]))));
}
function stressRecords(): EvidenceRecord[] {
  return Array.from({ length: 3000 }, (_, i) => {
    const base = RECORDS[i % RECORDS.length]!;
    return { ...base, id: `s${i}`, ident: `E${i + 1}`, name: `${base.name} ${Math.floor(i / RECORDS.length) + 1}` };
  });
}

/** A table with its own sort and selection, so every control in it does what it says. */
function ExampleTable({ label, columns, records, start, initialSort, emptyLabel }: {
  label: string; columns: TableColumn<EvidenceRecord>[]; records: EvidenceRecord[]; start: string | null; initialSort: TableSort; emptyLabel?: string;
}) {
  const [sort, setSort] = useState<TableSort | null>(initialSort);
  const [selected, setSelected] = useState<string | null>(start);
  const rows = useMemo(() => sortRecords(records, sort), [records, sort]);
  return <Table label={label} columns={columns} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
    sort={sort} onSortChange={setSort} emptyLabel={emptyLabel} />;
}

const NO_RECORDS: EvidenceRecord[] = [];

function TableDemo({ long }: { long: boolean }) {
  const source = useMemo(() => (long ? stressRecords() : RECORDS), [long]);
  const [sort, setSort] = useState<TableSort | null>({ column: 'ident', direction: 'ascending' });
  const rows = useMemo(() => sortRecords(source, sort), [source, sort]);
  const [selected, setSelected] = useState<string | null>(long ? 's4' : 'e3');
  const [acted, setActed] = useState<string | null>(null);
  const [opened, setOpened] = useState(0);
  return (
    <>
      {long ? (
        <div className="wb-row" data-table-stress="">
          <Button onClick={() => setOpened((n) => n + 1)}>Open again</Button>
          <span className="datum-meta">Demonstration: shows the same 3,000 rows again, as opening a register does.</span>
        </div>
      ) : null}
      <div key={opened} className="wb-surface" data-table-demo="live" style={{ maxInlineSize: '44rem', blockSize: long ? '28rem' : '12rem', overflow: 'auto', padding: 0 }}>
        <Table label="Evidence" columns={EN_COLUMNS} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
          sort={sort} onSortChange={setSort} onAction={setActed} actionHint="Enter shows the evidence on the diagram" />
      </div>
      <p className="wb-note">{acted ? `Row action on ${rows.find((r) => r.id === acted)?.ident ?? acted} (nothing behind it here).` : 'Enter or a double click is the row’s action.'}</p>
      <div className="wb-examples">
        <Example caption="Empty">
          <div className="wb-surface" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="Empty" columns={EN_COLUMNS} records={NO_RECORDS} start={null}
              initialSort={{ column: 'ident', direction: 'ascending' }} emptyLabel="No evidence yet" />
          </div>
        </Example>
        <Example caption="Narrow: the location truncates, the name wraps">
          <div className="wb-surface" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="Narrow" columns={NARROW_COLUMNS} records={NARROW_RECORDS} start="e3" initialSort={{ column: 'ident', direction: 'ascending' }} />
          </div>
        </Example>
        <Example caption="日本語">
          <div className="wb-surface" lang="ja" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="エビデンス" columns={JA_COLUMNS} records={RECORDS_JA} start="j3"
              initialSort={{ column: 'name', direction: 'descending' }} emptyLabel="エビデンスはまだありません" />
          </div>
        </Example>
      </div>
    </>
  );
}

/** One row of a table in one state, the state forced on the row itself: forcing it on a wrapper would force the heading row too. */
function StaticTable({ label, selected = false, force }: { label: string; selected?: boolean; force?: string }) {
  return (
    <table className="datum-table" role="grid" aria-label={label} style={{ ['--datum-table-columns' as string]: '3.5rem minmax(8rem, 1fr)' }}>
      <thead className="datum-table-head" role="rowgroup">
        <tr className="datum-table-row" role="row">
          <th className="datum-table-heading" role="columnheader">ID</th>
          <th className="datum-table-heading" role="columnheader">Name</th>
        </tr>
      </thead>
      <tbody className="datum-table-body" role="rowgroup">
        <tr className="datum-table-row" role="row" aria-selected={selected} tabIndex={-1} data-force={force}>
          <td className="datum-table-cell datum-mono" role="gridcell"><span className="datum-table-cell-text">E2</span></td>
          <th className="datum-table-cell" role="rowheader" scope="row"><span className="datum-table-cell-text">Hazard log</span></th>
        </tr>
      </tbody>
    </table>
  );
}
const tableCell = (label: string, selected: boolean, force?: string) => <StaticTable label={label} selected={selected} force={force} />;

const ONE_BRANCH: TreeNode<string>[] = [{ value: 'a', label: 'road_0412', meta: 'Road', children: [leaf('b', 'Lane −1', 'Lane')] }];
const NONE: ReadonlySet<string> = new Set();
const treeCell = (label: string, selected: string | null) => (
  <Tree label={label} nodes={ONE_BRANCH} selected={selected} onSelect={() => {}} expanded={NONE} onExpandedChange={() => {}} />
);

// A recorded, paused 20 s window, so the chart states are still enough to compare.
const recorded = Array.from({ length: 601 }, (_, i) => {
  const t = 4 + i / 30;
  return { t, values: [recording.egoSpeed(t), recording.target1Speed(t)] };
});
const recordedAcceleration = recorded.map(({ t }) => ({ t, values: [recording.acceleration(t)] }));
const speedSeries = [{ label: 'Ego' }, { label: 'Target 1' }];
const chart = { window: 20, height: '5rem', formatTime: (t: number) => formatClock(t) };
const PINNED: ChartCursor = { at: 'window', fraction: 0.62 };

/** Shows the cursor at rest, and still answers the keyboard and pointer. */
function InspectingChart({ children }: { children: (cursor: ChartCursor, onChange: (c: ChartCursor | null) => void) => ReactNode }) {
  const [cursor, setCursor] = useState<ChartCursor>(PINNED);
  return <>{children(cursor, (next) => setCursor(next ?? PINNED))}</>;
}

/** Modules to cite a goal from, with All modules set apart: plain demonstration data. */
const SELECT_MODULES: SelectItem<string>[] = [
  { value: 'all', label: 'All modules', detail: '37 goals' },
  { label: 'Modules', options: [
    { value: 'braking', label: 'Braking', detail: '4 goals' },
    { value: 'cameras', label: 'Front cameras', unavailable: 'No goals' },
    { value: 'fusion', label: 'Sensor fusion and object tracking', detail: '7 goals' },
    { value: 'legacy', label: 'Legacy hazard log', disabled: true },
    { value: 'steering', label: 'Steering assistance', detail: '6 goals' },
  ] },
];
const SELECT_UNITS: SelectItem<'metric' | 'imperial' | 'nautical'>[] = [
  { value: 'metric', label: 'Metric' },
  { value: 'imperial', label: 'Imperial' },
  { value: 'nautical', label: 'Nautical', unavailable: 'The scenario stores metres' },
];

function SelectDemo() {
  const [module, setModule] = useState<string>('all');
  const [narrow, setNarrow] = useState<string>('fusion');
  const [units, setUnits] = useState<'metric' | 'imperial' | 'nautical'>('metric');
  const [none, setNone] = useState<string | null>(null);
  const name = (value: string | null) => SELECT_MODULES.flatMap((item) => ('options' in item ? item.options : [item])).find((o) => o.value === value)?.label ?? 'none';
  return (
    <>
      <div className="wb-select-fields" data-select-demo="live">
        <Select label="Module" options={SELECT_MODULES} value={module} onChange={setModule} hint="All modules lists every goal." />
        <Select label="Units" options={SELECT_UNITS} value={units} onChange={setUnits} />
        <div style={{ inlineSize: '11rem' }} data-select-demo="narrow">
          <Select label="Module, narrow" options={SELECT_MODULES} value={narrow} onChange={setNarrow} />
        </div>
        <Select label="Module, none yet" options={SELECT_MODULES} value={none} onChange={setNone} placeholder="Choose a module" />
        <Select label="Module, refused" options={SELECT_MODULES} value="braking" onChange={() => {}} error="Braking is cited already." />
        <Select label="Module, disabled" options={SELECT_MODULES} value="all" onChange={() => {}} disabled />
      </div>
      <p className="datum-meta" role="status" style={{ margin: 0, padding: '0 var(--datum-space-16) var(--datum-space-16)' }}>Module: {name(module)}. Narrow: {name(narrow)}. Units: {units}. None yet: {name(none)}.</p>
    </>
  );
}

/** The field as plain HTML: the CSS contract, one forced state per cell. */
function StaticSelect({ value, invalid, disabled, open, force, cut }: {
  value?: string; invalid?: boolean; disabled?: boolean; open?: boolean; force?: string; cut?: boolean;
}) {
  const id = useId();
  return (
    <div className="datum-field" data-force={force} style={cut ? { inlineSize: '9rem' } : undefined}>
      <span className="datum-field-label" id={`${id}-label`}>Module</span>
      <button type="button" className="datum-select" tabIndex={-1} aria-haspopup="listbox" aria-expanded={!!open}
        aria-labelledby={`${id}-value ${id}-label`} disabled={disabled} data-invalid={invalid ? '' : undefined}>
        <span className="datum-select-value" id={`${id}-value`} data-placeholder={value ? undefined : ''}>
          <span className="datum-select-value-text">{value ?? 'Choose a module'}</span>
        </span>
      </button>
      {invalid ? <p className="datum-field-message" data-tone="error"><strong>Error: </strong>Braking is cited already.</p> : null}
    </div>
  );
}

/** A whole list shown in place, as it opens: one option in a forced state. */
function StaticSelectList({ focus }: { focus: string }) {
  const option = (value: string, label: string, { detail, note, disabled, chosen }: { detail?: string; note?: string; disabled?: boolean; chosen?: boolean } = {}) => (
    <div className="datum-select-option" role="option" aria-selected={!!chosen} aria-disabled={note || disabled ? true : undefined}
      aria-describedby={note ? `${focus}-${value}-note` : undefined} tabIndex={-1} data-force={focus === value ? 'hover focus' : undefined}>
      <span className="datum-select-option-label">
        <span>{label}</span>
        {note ? <span className="datum-select-option-note" id={`${focus}-${value}-note`}>{note}</span> : null}
      </span>
      {detail ? <span className="datum-select-option-detail">{detail}</span> : null}
    </div>
  );
  return (
    <div className="datum-popover wb-static-overlay wb-select-specimen" data-kind="listbox">
      <div className="datum-select-list" role="listbox" aria-label={`Module, focus on ${focus}`}>
        <div className="datum-select-section" role="group">
          {option('all', 'All modules', { detail: '37 goals', chosen: true })}
        </div>
        <div className="datum-select-section" role="group" aria-labelledby={`${focus}-heading`}>
          <div className="datum-select-heading" id={`${focus}-heading`}>Modules</div>
          {option('braking', 'Braking', { detail: '4 goals' })}
          {option('cameras', 'Front cameras', { note: 'No goals' })}
          {option('fusion', 'Sensor fusion and object tracking', { detail: '7 goals' })}
          {option('legacy', 'Legacy hazard log', { disabled: true })}
        </div>
      </div>
    </div>
  );
}

/** A menu as plain HTML, shown in place: the CSS contract, one forced state per cell. */
function StaticMenu({ force, children }: { force?: string; children: ReactNode }) {
  return <div className="datum-menu" role="menu" aria-label="Example" data-force={force}>{children}</div>;
}

function StaticItem({ role = 'menuitem', checked, disabled, danger, children, shortcut, submenu, note, reason, chosen, help, force }: {
  role?: string; checked?: boolean; disabled?: boolean; danger?: boolean; children: ReactNode; shortcut?: string;
  /** A help mark at the end (decisions/0036): its text is the item's description, and a tooltip beside the menu. */
  help?: { text: string; variant?: 'warning' };
  /** Opens a submenu: `open` while it shows. */
  submenu?: 'closed' | 'open';
  /** Standing text: a line under the name, and the item's description. */
  note?: string;
  /** Why an unavailable item cannot be chosen: its description, hidden, and shown beside the menu when it is chosen. */
  reason?: string;
  /** The item whose reason shows: focused, and what the specimen's tooltip is level with. */
  chosen?: boolean;
  /** One item in a forced state, in a whole menu. */
  force?: string;
}) {
  const noteId = useId();
  const nameId = useId();
  return (
    <div className="datum-menu-item" role={role} aria-labelledby={help || reason ? nameId : undefined} aria-checked={checked} aria-disabled={disabled || undefined} data-tone={danger ? 'error' : undefined} tabIndex={-1}
      aria-haspopup={submenu ? 'menu' : undefined} aria-expanded={submenu ? submenu === 'open' : undefined}
      aria-describedby={note || help || reason ? noteId : undefined} data-force={chosen ? 'focus' : force} data-chosen={chosen ? '' : undefined}>
      <span className="datum-menu-item-label">
        <span id={nameId}>{children}</span>
        {note ? <span className="datum-menu-item-note" id={noteId}>{note}</span> : null}
        {help && !note ? <span className="datum-visually-hidden" id={noteId}>{help.text}</span> : null}
        {reason && !note && !help ? <span className="datum-visually-hidden" id={noteId}>{reason}</span> : null}
      </span>
      {shortcut ? <kbd className="datum-menu-shortcut">{shortcut}</kbd> : null}
      {help ? <span className="datum-menu-item-help" data-variant={help.variant} aria-hidden="true" /> : null}
    </div>
  );
}

/**
 * A whole context menu shown in place, as it opens on a node: what can be added there. What cannot be
 * is unavailable, with no line under it: the reason of the one chosen shows beside the menu.
 */
function StaticContextMenu({ label, refused, chosen }: { label: string; refused: Partial<Record<string, string>>; chosen?: string }) {
  const adds = ['Goal', 'Strategy', 'Solution', 'Context', 'Assumption', 'Justification'];
  return (
    <BesideChosen reason={chosen ? refused[chosen] : undefined}>
      <div className="datum-popover wb-static-overlay wb-context-specimen" data-kind="menu">
        <div className="datum-menu" role="menu" aria-label={label}>
          <div role="group" aria-label="Add">
            <div className="datum-menu-heading" role="presentation">Add</div>
            {adds.map((kind) => (
              <StaticItem key={kind} disabled={!!refused[kind]} reason={refused[kind]} chosen={chosen === kind}>Add {kind}</StaticItem>
            ))}
          </div>
          <hr className="datum-menu-separator" />
          <StaticItem shortcut="Shift+1">Fit all</StaticItem>
        </div>
      </div>
    </BesideChosen>
  );
}

/**
 * Menus in place with one unavailable item chosen, and its reason where the component puts it: on the
 * tooltip surface beside the last menu, 4px clear, level with the item. Workbench only: the live menus
 * are placed by React Aria.
 */
function BesideChosen({ reason, children }: { reason?: string; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const measure = () => {
      const item = element.querySelector('[data-chosen]');
      if (item) setTop(Math.round(item.getBoundingClientRect().top - element.getBoundingClientRect().top));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={host} className="wb-beside-chosen">
      {children}
      {reason ? <span className="datum-tooltip" aria-hidden="true" style={{ marginBlockStart: top }}>{reason}</span> : null}
    </div>
  );
}

/** An unavailable control in place with its reason open: the tooltip surface, centred under it, 4px clear. */
function ReasonSpecimen({ reason, force, children }: { reason?: string; force?: string; children: ReactNode }) {
  return (
    <div className="wb-reason-specimen" data-force={force}>
      {children}
      {reason ? <span className="datum-tooltip" aria-hidden="true">{reason}</span> : null}
    </div>
  );
}

const REASON_STATES: Array<{ name: string; force?: string; open?: boolean; disabled?: boolean }> = [
  { name: 'rest' },
  { name: 'hover, after 300 ms', force: 'hover', open: true },
  { name: 'keyboard focus', force: 'focus', open: true },
  { name: 'pinned by a press', open: true },
  // Beside it, for comparison: disabled is out of reach and says nothing.
  { name: 'disabled', disabled: true },
];

/** Unavailable buttons in every state the reason has. Static: the live row below it behaves. */
function ReasonButtonStates() {
  // In a matrix the reason is the specimen's standing tooltip; the description keeps each button explained.
  const rows: Array<[string, string, (off: { unavailable?: boolean; disabled?: boolean; 'aria-describedby'?: string }) => ReactNode]> = [
    ['button', 'Connect a runtime first', (off) => <Button tabIndex={-1} {...off}>Run on device</Button>],
    ['primary', 'Choose a goal to cite', (off) => <Button variant="primary" tabIndex={-1} {...off}>Add</Button>],
    ['icon only', 'Nothing to undo', (off) => <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" tabIndex={-1} {...off} />],
    ['status-bar button', 'No review is running', (off) => <span className="datum-statusbar" style={{ paddingInline: 0 }}><StatusBarButton tabIndex={-1} {...off}>Review R2</StatusBarButton></span>],
  ];
  const whyId = useId();
  return (
    <div className="wb-surface wb-matrix wb-reason-states" style={{ ['--cols' as string]: REASON_STATES.length }}>
      <span />
      {REASON_STATES.map((state) => <span key={state.name} className="wb-matrix-head">{state.name}</span>)}
      {rows.map(([name, reason, render], row) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}<span id={`${whyId}-${row}`} className="datum-visually-hidden"> {reason}</span></span>
          {REASON_STATES.map((state) => (
            <ReasonSpecimen key={state.name} force={state.force} reason={state.open ? reason : undefined}>
              {render(state.disabled ? { disabled: true } : { unavailable: true, 'aria-describedby': `${whyId}-${row}` })}
            </ReasonSpecimen>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** An unavailable checkbox beside an available and a disabled one: it looks as disabled does, and keeps its mark. */
function ReasonCheckboxStates() {
  const why = 'Snapping needs a validated map';
  const rows: Array<[string, { defaultChecked?: boolean; indeterminate?: boolean }]> = [['unchecked', {}], ['checked', { defaultChecked: true }], ['mixed', { indeterminate: true }]];
  const whyId = useId();
  return (
    <div className="wb-surface wb-matrix wb-reason-states" style={{ ['--cols' as string]: 5 }}>
      <span />
      {['available', 'unavailable', 'unavailable, hover', 'unavailable, focus', 'disabled'].map((name) => <span key={name} className="wb-matrix-head">{name}</span>)}
      <span id={whyId} className="datum-visually-hidden">{why}</span>
      {rows.map(([name, props]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          <ReasonSpecimen><Checkbox label="Snap to grid" tabIndex={-1} {...props} /></ReasonSpecimen>
          <ReasonSpecimen><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen force="hover" reason={why}><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen force="focus" reason={why}><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen><Checkbox label="Snap to grid" disabled {...props} /></ReasonSpecimen>
        </Fragment>
      ))}
    </div>
  );
}

const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;
type Answer = (typeof ANSWERS)[number]['value'];

/**
 * One segmented control with a state forced on one segment: hover on the second, focus on the first,
 * so a cell never shows two segments in a state only one can have. With a value, focus is on the
 * selected segment: selected and focused.
 */
function SegmentSpecimen({ force, value, ...props }: { force?: 'hover' | 'focus'; value: Answer | null; required?: boolean; error?: string; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const labels = ref.current?.querySelectorAll('.datum-segmented > label');
    labels?.forEach((label) => label.removeAttribute('data-force'));
    if (force) labels?.[force === 'hover' ? 1 : 0]?.setAttribute('data-force', force);
  }, [force]);
  return (
    <div ref={ref}>
      <SegmentedControl legend="Include G4 in this instance?" value={value} onChange={() => {}} options={ANSWERS} {...props} />
    </div>
  );
}

/** Answered, not yet answered, required and invalid, in each state the group and its segments have. */
function SegmentedStates() {
  const cols: Array<[string, { force?: 'hover' | 'focus'; disabled?: boolean }]> = [
    ['default', {}], ['hover', { force: 'hover' }], ['focus', { force: 'focus' }], ['disabled', { disabled: true }],
  ];
  const rows: Array<[string, { value: Answer | null; required?: boolean; error?: string }]> = [
    ['value', { value: 'include' }],
    ['no value', { value: null }],
    ['required, no value', { value: null, required: true }],
    ['invalid', { value: null, required: true, error: 'Choose Include or Leave out.' }],
  ];
  return (
    <div className="wb-surface wb-matrix wb-states" data-segmented-states="" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map(([name]) => <span key={name} className="wb-matrix-head">{name}</span>)}
      {rows.map(([name, row]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {cols.map(([col, state]) => <SegmentSpecimen key={col} {...row} {...state} />)}
        </Fragment>
      ))}
    </div>
  );
}

/** Live: each says why on hover, on keyboard focus and on a press, and one is open at a time. */
function ReasonLive() {
  const [past, setPast] = useState(0);
  return (
    <>
      <div className="wb-surface wb-row" data-reason-demo="">
        <Checkbox label="Snap to grid" defaultChecked unavailable reason="Snapping needs a validated map" />
        <Checkbox label="All layers" indeterminate unavailable reason="The layers are still loading" />
        <Button unavailable reason="Connect a runtime first">Run on device</Button>
        <Tooltip text="Undo"><Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" unavailable={past === 0} reason="Nothing to undo" onClick={() => setPast(0)} /></Tooltip>
        <Button onClick={() => setPast(past + 1)}>Edit something</Button>
        <span className="datum-meta">Snap<Toggletip label="More information: Snap">Points snap to the nearest 0.5 m.</Toggletip></span>
        <span className="datum-meta" role="status">{past ? `${past} to undo` : 'Nothing to undo: the icon button says so, and names itself again once there is.'}</span>
      </div>
      <div className="wb-frame" data-reason-demo="statusbar">
        <StatusBar>
          <Status tone="neutral">Idle</Status>
          <StatusBarButton unavailable reason="No review is running">Review R2</StatusBarButton>
          <StatusBarSpacer />
          <span>Demonstration: nothing is behind these.</span>
        </StatusBar>
      </div>
    </>
  );
}

/** A menu and a submenu in place, each with an unavailable item chosen: its reason beside that menu level. */
function ReasonMenus() {
  return (
    <div className="wb-surface wb-row wb-context-specimens" data-reason-menus="">
      <Example caption="an unavailable item chosen: its reason beside the menu, level with it">
        <BesideChosen reason="The clipboard is empty">
          <div className="datum-popover wb-static-overlay wb-reason-menu" data-kind="menu">
            <StaticMenu>
              <StaticItem shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem shortcut="Ctrl+V" disabled reason="The clipboard is empty" chosen>Paste</StaticItem>
              <StaticItem submenu="closed">Move to</StaticItem>
              <hr className="datum-menu-separator" />
              <StaticItem danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
        </BesideChosen>
      </Example>
      <Example caption="in a submenu: beside the submenu">
        <BesideChosen reason="Nothing is grouped yet">
          <div className="datum-popover wb-static-overlay wb-reason-menu" data-kind="menu">
            <StaticMenu>
              <StaticItem shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem submenu="open">Move to</StaticItem>
              <StaticItem danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
          <div className="datum-popover wb-static-overlay wb-reason-menu wb-reason-submenu" data-kind="menu">
            <StaticMenu>
              <StaticItem>Front</StaticItem>
              <StaticItem>Back</StaticItem>
              <StaticItem disabled reason="Nothing is grouped yet" chosen>A group</StaticItem>
            </StaticMenu>
          </div>
        </BesideChosen>
      </Example>
    </div>
  );
}

/** A menu bar as plain HTML: the CSS contract, one forced state per cell. */
function StaticBar({ force, open }: { force?: string; open?: boolean }) {
  return (
    <div className="datum-menubar" role="menubar" aria-label="Example" data-force={force}>
      <button type="button" className="datum-menubar-item" role="menuitem" aria-haspopup="menu" aria-expanded={!!open} tabIndex={-1}>File</button>
    </div>
  );
}

/** A File, Edit, View bar: plain demonstration commands, with the last one named beside it. */
function MenuBarDemo() {
  const [panels, setPanels] = useState(['cases', 'outline']);
  const [theme, setTheme] = useState(['dark']);
  const [language, setLanguage] = useState(['en']);
  const [last, setLast] = useState('none yet');
  return (
    <div className="wb-menubar-demo">
      <MenuBar label="Application">
        <MenuBarMenu id="file" label="File" onAction={setLast}>
          <MenuItem id="new" shortcut="Ctrl+N">New case…</MenuItem>
          <MenuItem id="open" shortcut="Ctrl+O">Open…</MenuItem>
          <MenuItem id="save" shortcut="Ctrl+S" unavailable reason="Nothing has changed">Save</MenuItem>
          <MenuSeparator />
          <Submenu id="export" label="Export">
            <MenuItem id="export-pdf">PDF…</MenuItem>
            <MenuItem id="export-svg">SVG…</MenuItem>
            <MenuItem id="export-gsn">GSN exchange file…</MenuItem>
          </Submenu>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label="Edit" onAction={setLast}>
          <MenuItem id="undo" shortcut="Ctrl+Z" unavailable reason="Nothing to undo">Undo</MenuItem>
          <MenuItem id="redo" shortcut="Ctrl+Y" unavailable reason="Nothing to redo">Redo</MenuItem>
          <MenuSeparator />
          <MenuItem id="delete" icon={<Trash2 />} danger>Delete…</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label="View" onAction={setLast}>
          <MenuSection title="Panels" selection="multiple" selected={panels} onSelectionChange={setPanels}>
            <MenuItem id="cases">Cases</MenuItem>
            <MenuItem id="outline">Outline</MenuItem>
            <MenuItem id="details">Details</MenuItem>
          </MenuSection>
          <MenuSeparator />
          <Submenu id="appearance" label="Appearance">
            <Submenu id="theme" label="Theme">
              <MenuSection label="Theme" selection="single" selected={theme} onSelectionChange={(next) => { if (next[0]) setTheme(next); }}>
                <MenuItem id="dark">Dark</MenuItem>
                <MenuItem id="light">Light</MenuItem>
              </MenuSection>
            </Submenu>
            <Submenu id="language" label="Language">
              <MenuSection label="Language" selection="single" selected={language} onSelectionChange={(next) => { if (next[0]) setLanguage(next); }}>
                <MenuItem id="en">English</MenuItem>
                <MenuItem id="ja">日本語</MenuItem>
              </MenuSection>
            </Submenu>
          </Submenu>
        </MenuBarMenu>
      </MenuBar>
      <span className="datum-meta">Last command: {last}. Panels: {panels.join(', ') || 'none'}. Theme: {theme[0]}. Language: {language[0]}.</span>
    </div>
  );
}

function MenuDemo() {
  const [panels, setPanels] = useState(['outliner', 'dock']);
  const [layout, setLayout] = useState(['default']);
  const [last, setLast] = useState('none yet');
  return (
    <div className="wb-row">
      <Menu label="Example" onAction={setLast} trigger={<Button>Actions</Button>}>
        <MenuItem id="duplicate" icon={<Copy />} shortcut="Ctrl+D">Duplicate</MenuItem>
        <MenuItem id="locked" disabled>Disabled: skipped</MenuItem>
        <MenuItem id="paste" shortcut="Ctrl+V" unavailable reason="The clipboard is empty">Paste</MenuItem>
        <Submenu id="move" label="Move to">
          <MenuItem id="move-front">Front</MenuItem>
          <MenuItem id="move-back">Back</MenuItem>
          <MenuItem id="move-group" unavailable reason="Nothing is grouped yet">A group</MenuItem>
        </Submenu>
        <MenuSeparator />
        <MenuItem id="delete" icon={<Trash2 />} danger>Delete…</MenuItem>
      </Menu>
      <Menu label="View" trigger={<Button>View</Button>}>
        <MenuSection title="Panels" selection="multiple" selected={panels} onSelectionChange={setPanels}>
          <MenuItem id="outliner">Outliner</MenuItem>
          <MenuItem id="inspector">Inspector</MenuItem>
          <MenuItem id="dock">Bottom dock</MenuItem>
        </MenuSection>
        <MenuSeparator />
        <MenuSection title="Layout" selection="single" selected={layout} onSelectionChange={setLayout}>
          <MenuItem id="default">Default sizes</MenuItem>
          <MenuItem id="wide">Largest viewport</MenuItem>
        </MenuSection>
      </Menu>
      <span className="datum-meta">Last action: {last}</span>
    </div>
  );
}

function DialogDemo() {
  const [plain, setPlain] = useState(false);
  const [alert, setAlert] = useState(false);
  return (
    <div className="wb-row">
      <Button onClick={() => setPlain(true)}>Open dialog</Button>
      <Dialog title="Export scenario" open={plain} onOpenChange={setPlain}
        actions={(close) => <><Button onClick={close}>Cancel</Button><Button variant="primary" onClick={close}>Export</Button></>}>
        <Field label="File name" defaultValue="shibuya_crossing.xosc" />
      </Dialog>
      <Button variant="danger" onClick={() => setAlert(true)}>Open alert dialog</Button>
      <Dialog role="alertdialog" title="Delete Target 2?" open={alert} onOpenChange={setAlert}
        actions={(close) => <><Button autoFocus onClick={close}>Cancel</Button><Button variant="danger" onClick={close}>Delete</Button></>}>
        <p>It is removed from the scene and the viewport. You can undo this.</p>
      </Dialog>
    </div>
  );
}

/**
 * A notice arrives on its own, two seconds after the button, so there is time to be typing in the
 * field: it takes no focus. F6 moves to it and back. What it reports is demonstration only.
 */
function NoticeDemo() {
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState('Nothing has arrived yet.');
  const arrive = () => {
    setWaiting(true);
    window.setTimeout(() => { setWaiting(false); setOpen(true); setSaid('A notice arrived. F6 moves to it, and back.'); }, 2000);
  };
  const close = (what: string) => { setOpen(false); setSaid(what); };
  return (
    <div className="wb-notice-host" data-notice-demo="live">
      <div className="wb-notice-host-work">
        <Field label="Name" defaultValue="Target 2" hint="Type here while the notice arrives: it takes no focus." />
        <div className="wb-notice-host-row">
          <Button onClick={arrive} unavailable={waiting || open} reason={waiting ? 'On its way' : 'Already showing'}>Arrive in 2 seconds</Button>
          <span className="datum-meta" role="status">{said}</span>
        </div>
      </div>
      <Notice open={open} contained onDismiss={() => close('Dismissed with Escape.')} actions={[
        { label: 'Not now', onClick: () => close('Not now.') },
        { label: 'View', primary: true, onClick: () => close('View: there is nothing behind it here.') },
      ]}>
        Route checker proposed P1 for you to review. View it now?
      </Notice>
    </div>
  );
}

/** A notice in place, open, for the state matrix. */
function StaticNotice({ children, actions, focus }: { children: ReactNode; actions: Array<{ label: string; primary?: boolean }>; focus?: string }) {
  return (
    <div className="datum-notice wb-static-notice" data-open="" role="group" aria-label="Notice">
      <div className="datum-notice-message">{children}</div>
      <div className="datum-notice-actions">
        {actions.map((a) => <Button key={a.label} variant={a.primary ? 'primary' : undefined} data-force={focus === a.label ? 'focus' : undefined}>{a.label}</Button>)}
      </div>
    </div>
  );
}

/**
 * A notice in its corner, 8px in, over a row of controls 16px in from the host's end and foot, so the one
 * at the end lies wholly under it at rest, with keyboard focus forced on one (#54). Lifted, it stands where
 * `Notice` puts it: its foot 8px above the focused control's top, so the lift is a control's height and 16px.
 */
function StaticNoticeOver({ lifted }: { lifted?: boolean }) {
  return (
    <div className="wb-notice-over">
      <div className="wb-notice-over-row">
        <Button data-force={lifted ? undefined : 'focus'}>Hide Problems</Button>
        <Button data-force={lifted ? 'focus' : undefined}>Propose a change…</Button>
      </div>
      <div className="datum-notice" data-open="" data-contained="" data-lift={lifted ? '' : undefined} role="group" aria-label="Notice"
        style={lifted ? { ['--datum-notice-lift' as string]: 'calc(var(--datum-control-height) + var(--datum-space-16))' } : undefined}>
        <div className="datum-notice-message">Route checker proposed P1 for you to review. View it now?</div>
        <div className="datum-notice-actions">
          <Button>Not now</Button>
          <Button variant="primary">View</Button>
        </div>
      </div>
    </div>
  );
}

/* --- Toggletip and consequence popover (decisions/0036) ----------------------- */

/** A toggletip's mark as plain HTML, in one forced state: the CSS contract, as `StaticItem` is a menu's. */
function StaticMark({ warning, open, force, name }: { warning?: boolean; open?: boolean; force?: string; name: string }) {
  return (
    <>
      {'⁠'}
      <button type="button" className="datum-toggletip" data-variant={warning ? 'warning' : undefined} aria-label={name}
        aria-expanded={!!open} tabIndex={-1} data-force={force} />
    </>
  );
}

const MARK_STATES: Array<[string, { open?: boolean; force?: string }]> = [
  ['default', {}], ['hover', { force: 'hover' }], ['pressed', { force: 'hover active' }], ['focus', { force: 'focus' }],
  ['open', { open: true }], ['open, focus', { open: true, force: 'focus' }],
];

/** Each host the mark sits in, in every state of the mark. */
function ToggletipMatrix() {
  const c = useCopy().help;
  const hosts: Array<[string, (mark: ReactNode) => ReactNode]> = [
    ['property label', (mark) => <PropertyGrid><PropertyRow label={<>{c.snap}{mark}</>} value="On" /></PropertyGrid>],
    ['checkbox', (mark) => <span className="datum-checkbox-group"><Checkbox label={c.showHidden} defaultChecked />{mark}</span>],
    ['field label', (mark) => <Field label={c.nodeName} defaultValue="G3" toggletip={mark} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-toggletip-states" style={{ ['--cols' as string]: MARK_STATES.length }} data-testid="toggletip-states">
      <span />
      {MARK_STATES.map(([state]) => <span key={state} className="wb-matrix-head">{state}</span>)}
      {hosts.map(([host, render]) => (['info', 'warning'] as const).map((variant) => (
        <div key={`${host} ${variant}`} style={{ display: 'contents' }}>
          <span className="wb-matrix-head">{host}, {variant}</span>
          {MARK_STATES.map(([state, mark]) => (
            <div key={state}>{render(<StaticMark warning={variant === 'warning'} name={variant === 'warning' ? c.warning : c.more} {...mark} />)}</div>
          ))}
        </div>
      )))}
    </div>
  );
}

/** The open text, in place: below its mark (caret on top) and above it (caret below), with and without a link. */
function StaticToggletipText({ warning, side = 'bottom', link, force, children }: { warning?: boolean; side?: 'bottom' | 'top'; link?: string; force?: string; children: ReactNode }) {
  const c = useCopy().help;
  return (
    <div className="datum-toggletip-content wb-static-toggletip" data-open="" data-placement={side} data-variant={warning ? 'warning' : undefined}>
      <div className="datum-toggletip-caret" aria-hidden="true" />
      <p className="datum-toggletip-text">{warning ? <><strong className="datum-help-lead">{c.warningLead}</strong>{/[\x00-\x7f]$/.test(c.warningLead) ? '\u00a0' : '\u2060'}</> : null}{children}</p>
      {link ? <a className="datum-toggletip-link" href="#guideline" tabIndex={-1} data-force={force} onClick={(event) => event.preventDefault()}>{link}</a> : null}
    </div>
  );
}

function ToggletipTexts() {
  const c = useCopy().help;
  return (
    <div className="wb-surface wb-row wb-toggletip-texts" data-testid="toggletip-texts">
      <StaticToggletipText link={c.snapLink}>{c.snapText}</StaticToggletipText>
      <StaticToggletipText link={c.snapLink} force="focus">{c.snapText}</StaticToggletipText>
      <StaticToggletipText warning side="top">{c.overrideText}</StaticToggletipText>
      <StaticToggletipText>{c.showHiddenText} {c.nodeNameText} {c.fileNameText}</StaticToggletipText>
    </div>
  );
}

/**
 * Live: a property panel, a checkbox and a field with toggletips, and one in a dialog. Unticking the
 * checkbox informs, with Undo; a menu command asks first; a context menu's command informs at its point.
 * Nothing is behind the actions: they change the line under the panel.
 */
function HelpDemo() {
  const c = useCopy().help;
  const [shown, setShown] = useState(true);
  const [last, setLast] = useState<string | null>(null);
  const [inform, setInform] = useState<{ message: string; anchor: ConsequenceAnchor | null; undo: () => void } | null>(null);
  const [ask, setAsk] = useState<ConsequenceAnchor | null>(null);
  const [dialog, setDialog] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const menu = useContextMenu();
  return (
    <div className="wb-help-demo" data-help-demo="live">
      <div className="wb-help-demo-panel">
        <PropertyGrid>
          <PropertyRow label={<>{c.snap}<Toggletip label={c.moreAbout(c.snap)} link={{ label: c.snapLink, href: '#snapping' }}>{c.snapText}</Toggletip></>} value="On" />
          <PropertyRow label={<>{c.laneWidth}<Toggletip variant="warning" label={c.warningAbout(c.laneWidth)} warningLead={c.warningLead}>{c.overrideText}</Toggletip></>} value="3.50" unit="m" />
        </PropertyGrid>
        <div ref={row} className="wb-help-demo-row">
          <Checkbox label={c.showHidden} checked={shown}
            toggletip={<Toggletip label={c.moreAbout(c.showHidden)}>{c.showHiddenText}</Toggletip>}
            onChange={(event) => {
              setShown(event.target.checked);
              setInform(event.target.checked ? null : { message: c.hiddenDropped, anchor: row, undo: () => { setShown(true); setLast(c.undone); } });
            }} />
        </div>
        <Field label={c.nodeName} defaultValue="G3" hint={c.nodeNameHint} toggletip={<Toggletip label={c.moreAbout(c.nodeName)}>{c.nodeNameText}</Toggletip>} />
        <div className="wb-help-demo-row">
          <Menu label={c.wallActions} trigger={<Button>{c.wall}</Button>} onAction={(id, anchor) => { if (id === 'detach') setAsk(anchor); else setLast(id); }}>
            <MenuItem id="rename" shortcut="F2">{c.rename}</MenuItem>
            <MenuItem id="detach" help={c.detachHelp} helpVariant="warning" warningLead={c.warningLead}>{c.detach}</MenuItem>
          </Menu>
          <Button onClick={() => setDialog(true)}>{c.exportSettings}</Button>
        </div>
        <div className="wb-help-demo-board" tabIndex={0} role="group" aria-label={c.boardLabel} {...menu.triggerProps}>{c.board}</div>
        <p className="datum-meta">{c.nothingBehind} <span role="status">{c.last(last ?? c.none)}</span></p>
      </div>
      <ContextMenu label={c.boardLabel} {...menu.menuProps} onAction={(id, anchor) => {
        if (id === 'hide') setInform({ message: c.nodeHidden, anchor, undo: () => setLast(c.undone) });
      }}>
        <MenuItem id="hide">{c.hideNode}</MenuItem>
      </ContextMenu>
      <ConsequencePopover open={inform !== null} anchor={inform?.anchor ?? null} message={inform?.message}
        undo={inform ? { label: c.undo, shortcut: c.undoKey, onUndo: inform.undo } : undefined} onClose={() => setInform(null)} />
      <ConsequencePopover mode="confirm" open={ask !== null} anchor={ask} message={<>{c.detachAsk} {c.detachHelp}</>}
        confirmLabel={c.detachVerb} cancelLabel={c.cancel} onConfirm={() => setLast(c.detached)} onCancel={() => setLast(c.cancelled)} onClose={() => setAsk(null)} />
      <Dialog title={c.exportTitle} open={dialog} onOpenChange={setDialog} actions={(close) => <Button variant="primary" onClick={close}>{c.close}</Button>}>
        <Field label={c.fileName} defaultValue="case-g3.gsn" toggletip={<Toggletip label={c.moreAbout(c.fileName)}>{c.fileNameText}</Toggletip>} />
      </Dialog>
    </div>
  );
}

/* --- Multi-line field (decisions/0042) ------------------------------------------ */

const PROSE_STATES: Array<[string, { force?: string; disabled?: boolean }]> = [
  ['default', {}], ['hover', { force: 'hover' }], ['focus', { force: 'focus' }], ['disabled', { disabled: true }],
];

/** Each state forced on the text area alone, so a mark beside its label keeps its own. */
function MultilineMatrix() {
  const c = useCopy();
  const p = c.prose;
  const rows: Array<[string, (state: { force?: string; disabled?: boolean }) => ReactNode]> = [
    ['short', ({ force, disabled }) => <Field multiline label={p.label} defaultValue={p.short} disabled={disabled} data-force={force} />],
    ['long, past 10 lines', ({ force, disabled }) => <Field multiline label={p.label} defaultValue={p.long} disabled={disabled} data-force={force} />],
    ['toggletip and hint', ({ force, disabled }) => (
      <Field multiline label={p.label} defaultValue={p.short} hint={p.hint} disabled={disabled} data-force={force}
        toggletip={<Toggletip label={p.more}>{p.help}</Toggletip>} />
    )],
    ['invalid', ({ force, disabled }) => <Field multiline label={p.label} defaultValue="" hint={p.hint} error={p.error} errorLabel={c.levels.error} disabled={disabled} data-force={force} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: PROSE_STATES.length }} data-testid="multiline-states">
      <span />
      {PROSE_STATES.map(([state]) => <span key={state} className="wb-matrix-head">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {PROSE_STATES.map(([state, s]) => <div key={state}>{render(s)}</div>)}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * A product's own label | field grid, with `FieldLabel` as the label cell: each label's line on its
 * field's first line, the mark's hit area in the label column. The grid is the product's layout CSS.
 */
function FieldLabelGrid() {
  const p = useCopy().prose;
  const id = useId();
  return (
    <div className="wb-surface wb-label-grid" data-testid="field-label-grid">
      <FieldLabel htmlFor={`${id}-name`}>{p.name}</FieldLabel>
      <div className="datum-field"><div className="datum-input-group"><input id={`${id}-name`} className="datum-input" defaultValue="G3" /></div></div>
      <FieldLabel htmlFor={`${id}-text`} toggletip={<Toggletip label={p.more}>{p.help}</Toggletip>}>{p.label}</FieldLabel>
      <div className="datum-field">
        <textarea id={`${id}-text`} className="datum-input" rows={3} defaultValue={p.long} aria-describedby={`${id}-hint`} />
        <p id={`${id}-hint`} className="datum-field-message">{p.hint}</p>
      </div>
      <FieldLabel htmlFor={`${id}-owner`}>{p.owner}</FieldLabel>
      <div className="datum-field"><div className="datum-input-group"><input id={`${id}-owner`} className="datum-input" defaultValue={p.ownerValue} /></div></div>
    </div>
  );
}

/* --- Section with a help mark (decisions/0041) ---------------------------------- */

/** The real `Section`, with one pseudo-state forced on its header button alone, so the mark beside it keeps its own. */
function ForcedSection({ header, ...props }: ComponentProps<typeof Section> & { header?: string }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = own.current?.querySelector('.datum-section-header');
    if (header) button?.setAttribute('data-force', header);
    else button?.removeAttribute('data-force');
  }, [header]);
  return <Section ref={own} {...props} />;
}

const SECTION_HELP_STATES: Array<[string, { open?: boolean; header?: string; mark?: { open?: boolean; force?: string }; long?: boolean }]> = [
  ['open', {}],
  ['closed', { open: false }],
  ['header hover', { header: 'hover' }],
  ['header focus', { header: 'focus' }],
  ['header focus, closed', { open: false, header: 'focus' }],
  ['mark hover', { mark: { force: 'hover' } }],
  ['mark focus', { mark: { force: 'focus' } }],
  ['mark open', { mark: { open: true } }],
  ['long title wraps: the mark after its last word', { long: true }],
  ['long title wraps, mark focus', { long: true, mark: { force: 'focus' } }],
];

/**
 * A section whose title has a toggletip, in every state of its header and of its mark, each with a closed
 * section after it for the rule between two. The mark is the plain-HTML one, so a state can be forced on it.
 */
function SectionHelpStates() {
  const c = useCopy();
  return (
    <div className="wb-surface wb-examples" data-testid="section-help-states">
      {SECTION_HELP_STATES.map(([caption, state]) => {
        const title = state.long ? c.help.sectionLong : c.behaviour;
        return (
          <Example key={caption} caption={caption}>
            <div style={state.long ? { inlineSize: '13rem' } : undefined}>
              <ForcedSection title={title} defaultOpen={state.open ?? true} header={state.header}
                toggletip={<StaticMark name={c.help.moreAbout(title)} {...state.mark} />}>
                <p className="datum-meta" style={{ margin: 0 }}>{c.help.sectionBody}</p>
              </ForcedSection>
              <Section title={c.observed} defaultOpen={false}><p>{c.help.sectionBody}</p></Section>
            </div>
          </Example>
        );
      })}
    </div>
  );
}

/** Each kind of consequence, open in place. */
function ConsequenceStates() {
  const c = useCopy().help;
  const undo = [{ label: c.undo, ghost: true }];
  return (
    <div className="wb-surface wb-matrix wb-consequence-states" style={{ ['--cols' as string]: 3 }} data-testid="consequence-states">
      <span className="wb-matrix-head">informing</span>
      <span className="wb-matrix-head">informing, Undo focused (F6)</span>
      <span className="wb-matrix-head">informing, wrapping</span>
      <StaticConsequence message={c.hiddenDropped} actions={undo} />
      <StaticConsequence message={c.hiddenDropped} actions={undo} focus={c.undo} />
      <StaticConsequence message={c.hiddenLong} actions={undo} />
      <span className="wb-matrix-head">confirming</span>
      <span className="wb-matrix-head">confirming, risky (starts on Cancel)</span>
      <span className="wb-matrix-head">informing, no undo</span>
      <StaticConsequence mode="confirm" message={c.detachAsk} actions={[{ label: c.cancel }, { label: c.detachVerb, primary: true }]} focus={c.detachVerb} />
      <StaticConsequence mode="confirm" message={c.checksAsk} actions={[{ label: c.cancel }, { label: c.turnOff }]} focus={c.cancel} />
      <StaticConsequence message={c.archived} actions={[]} />
    </div>
  );
}

/**
 * A confirming consequence bounded by its anchor's region (decisions/0036, D15 and D16): regions on a
 * frame, 8px apart, as a workspace's are, each with Cancel review in one of them. Drawn open in place,
 * where the rule puts it, until the button opens the real one, which lands on the same spot. Nothing is
 * behind the answer.
 */
function ConsequenceRegions() {
  return (
    <div className="wb-surface wb-consequence-regions" data-testid="consequence-regions">
      <span className="wb-matrix-head">confirming, its control at its region's end edge: moved back inside the region</span>
      <ConsequenceRegion at="end" />
      <span className="wb-matrix-head">confirming, its control in a 14rem region: narrowed to the region, the message and buttons wrapped</span>
      <ConsequenceRegion at="narrow" />
      <span className="wb-matrix-head">confirming, its control in a bar at its region's foot, above a bottom dock: above the control, inside the region, though the window has room below</span>
      <ConsequenceRegion at="foot" />
      <span className="wb-matrix-head">confirming, its control in a region too short for it on either side: the window decides, below, across the region's foot</span>
      <ConsequenceRegion at="short" />
    </div>
  );
}

type RegionCase = 'end' | 'narrow' | 'foot' | 'short';

function ConsequenceRegion({ at }: { at: RegionCase }) {
  const c = useCopy().help;
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const said = <span role="status">{c.last(last ?? c.none)}</span>;
  const action = (
    <>
      <Button ref={button} onClick={() => setOpen(true)}>{c.cancelReview}</Button>
      {open ? null : (
        <div className="datum-consequence wb-static-consequence wb-region-consequence" data-open="" data-mode="confirm" role="dialog" aria-label="Example">
          <p className="datum-consequence-message">{c.cancelReviewAsk}</p>
          <div className="datum-consequence-actions">
            <Button tabIndex={-1}>{c.keepReviewing}</Button>
            <Button tabIndex={-1} variant="primary" data-force="focus">{c.cancelReview}</Button>
          </div>
        </div>
      )}
    </>
  );
  const body = <p className="datum-meta wb-region-body">{c.regionBody}</p>;
  const region = (title: string, withAction: boolean) => (
    <Panel title={title} level={3} actions={withAction ? action : undefined} className={withAction ? 'wb-region-anchored' : undefined}>
      <p className="datum-meta wb-region-body">{withAction ? said : c.regionBody}</p>
    </Panel>
  );
  const regions = at === 'foot' ? (
    <>
      {/* The action in a bar at the region's foot, as a centre's bar above a bottom dock. */}
      <Panel title={c.regionDiagram} level={3} className="wb-region-anchored" footer={<>{action}<span className="datum-meta">{said}</span></>}>{body}</Panel>
      <Panel title={c.regionProblems} level={3}>{body}</Panel>
    </>
  ) : at === 'short' ? (
    <>
      {/* A strip no taller than its header: the question fits on neither side of the control inside it. */}
      <Panel title={c.regionReview} level={3} className="wb-region-anchored" actions={<><span className="datum-meta">{said}</span>{action}</>} />
      <Panel title={c.regionProblems} level={3}>{body}</Panel>
    </>
  ) : (
    <>
      {region(c.regionDiagram, at === 'end')}
      {region(c.regionDetails, at === 'narrow')}
    </>
  );
  return (
    <div className="wb-region-frame" data-at={at} data-region-demo={at}>
      {regions}
      <ConsequencePopover mode="confirm" open={open} anchor={button} message={c.cancelReviewAsk}
        confirmLabel={c.cancelReview} cancelLabel={c.keepReviewing}
        onConfirm={() => setLast(c.reviewCancelled)} onCancel={() => setLast(c.reviewKept)} onClose={() => setOpen(false)} />
    </div>
  );
}

/** A consequence popover in place, open, for the state matrix. */
function StaticConsequence({ mode = 'inform', message, actions, focus }: {
  mode?: 'inform' | 'confirm'; message: ReactNode; actions: Array<{ label: string; primary?: boolean; ghost?: boolean }>; focus?: string;
}) {
  return (
    <div className="datum-consequence wb-static-consequence" data-open="" data-mode={mode} role={mode === 'confirm' ? 'dialog' : 'group'} aria-label="Example">
      <p className="datum-consequence-message">{message}</p>
      <div className="datum-consequence-actions">
        {actions.map((a) => (
          <Button key={a.label} variant={a.primary ? 'primary' : a.ghost ? 'ghost' : undefined} tabIndex={-1} data-force={focus === a.label ? 'focus' : undefined}>{a.label}</Button>
        ))}
      </div>
    </div>
  );
}

function SplitterDemo() {
  const [size, setSize] = useState(12);
  const [open, setOpen] = useState(true);
  return (
    <div className="wb-split-demo">
      {open ? (
        <>
          <div className="wb-split-pane" style={{ inlineSize: `${size}rem` }}>
            <span className="datum-meta">Panel: {Math.round(size)} rem</span>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </div>
          <Splitter label="Resize panel" orientation="vertical" value={size} min={8} max={24} onChange={setSize} onCollapse={() => setOpen(false)} onReset={() => setSize(12)} />
        </>
      ) : (
        <Rail label="Panels"><Button variant="ghost" icon={<PanelLeftOpen />} aria-expanded={false} onClick={() => setOpen(true)}>Panel</Button></Rail>
      )}
      <div className="wb-split-rest"><span className="datum-meta">Drag the grip, or focus it and use the arrow keys. Shift for bigger steps, Enter to close, double-click to reset. Drag well past the minimum and the panel closes.</span></div>
    </div>
  );
}


/** Demonstration content only: plain text in each view, so the arrangement is what shows. */
const note = (text: string) => <p className="datum-meta wb-workspace-note">{text}</p>;

function WorkspaceDemo({ open = { start: true, end: true, bottom: true }, span = 'centre', width, height = 20, long = false, stacked, hidden, three }: {
  open?: WorkspaceLayout['open'];
  span?: 'centre' | 'full';
  /** rem. The tier follows it: these examples set small tier widths, so each fits the page. */
  width: number;
  height?: number;
  long?: boolean;
  /** The dock that shows its views stacked, with a second view in the start dock to stack. */
  stacked?: 'start' | 'bottom';
  hidden?: string[];
  /** A third view in the stacked start dock. */
  three?: boolean;
}) {
  const [layout, setLayout] = useState<WorkspaceLayout>({ open, size: {}, hidden });
  const [surface, setSurface] = useState('');
  const problems = long ? 'Problems in the selected argument (12)' : 'Problems (2)';
  return (
    <div className="wb-workspace-cell" style={{ inlineSize: `${width}rem`, blockSize: `${height}rem` }}>
      <Workspace centreLabel="Canvas" layout={layout} onLayoutChange={setLayout} bottomSpan={span}
        tiers={{ wide: 36, medium: 24 }} centreMin={{ inline: 10, inlineMedium: 8, block: 5 }} stackedMin={8}
        onCentreSize={(size) => setSurface(`${Math.round(size.inline)} × ${Math.round(size.block)} px`)}
        start={{ name: long ? 'Argument navigator for the whole case' : 'Navigator', min: 11, arrangement: stacked === 'start' ? 'stacked' : 'tabs',
          views: stacked === 'start'
            ? [{ id: 'cases', label: long ? 'Cases in this project' : 'Cases', nameInText: 'cases', min: 5, content: note('First view') },
              { id: 'nav', label: 'Navigator', nameInText: 'navigator', min: 5, content: note('Second view') },
              ...(three ? [{ id: 'evidence', label: 'Evidence', nameInText: 'evidence', min: 5, content: note('Third view') }] : [])]
            : [{ id: 'nav', label: 'Navigator', content: note('Start dock') }],
          icons: { hide: <PanelLeftClose />, show: <PanelLeftOpen /> } }}
        end={{ name: 'Properties', views: [{ id: 'props', label: 'Properties', content: note('End dock') }], min: 10,
          icons: { hide: <PanelRightClose />, show: <PanelRightOpen /> } }}
        bottom={{ name: 'Output', nameInText: 'output', min: 7, icons: { hide: <ChevronDown />, show: <ChevronUp /> }, arrangement: stacked === 'bottom' ? 'stacked' : 'tabs',
          views: [{ id: 'log', label: 'Log', nameInText: 'log', content: note('Bottom dock') }, { id: 'problems', label: problems, nameInText: 'problems', content: note('None to show') }] }}>
        <p className="datum-meta wb-workspace-note">Centre surface: {surface}</p>
      </Workspace>
    </div>
  );
}

export function ComponentsPage({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
  const [camera, setCamera] = useState<'chase' | 'cockpit' | 'free'>('chase');
  const [entity, setEntity] = useState<string | null>('ego');
  const [toggle, setToggle] = useState(true);

  const variants: ButtonVariant[] = ['secondary', 'primary', 'ghost', 'danger'];
  return (
    <div className="wb-page">
      <header>
        <h1 className="datum-heading">Components</h1>
        <p>Every component in every documented state. Switch theme, density and copy language in the top bar.</p>
      </header>

      <p className="datum-meta wb-note">
        Hover, pressed and focus columns on this page are forced for display. Use the real controls with mouse and keyboard too.
      </p>

      <Block title="Button" note="At most one primary action in a task group, and none where no action leads. Danger is outlined: status colours are not validated as fills. Toggles use the selected treatment, not the action fill.">
        <Matrix
          rows={[
            ...variants.map((v): [string, (s: State) => ReactNode] => [
              v,
              (s) => (
                <Button variant={v} disabled={s === 'disabled'} icon={v === 'primary' ? <Play /> : undefined}>
                  {v === 'danger' ? 'Delete road' : v === 'primary' ? 'Run' : 'Apply'}
                </Button>
              ),
            ]),
            ['toggle on', (s) => <Button pressed disabled={s === 'disabled'}>Snap</Button>],
            ['icon only', (s) => <Button variant="ghost" iconOnly icon={<Crosshair />} aria-label="Recenter" disabled={s === 'disabled'} />],
          ]}
        />
        <div className="wb-surface wb-row">
          <Button loading>Saving</Button>
          <Button unavailable reason="Connect a runtime first">Run on device</Button>
          <Button pressed={toggle} onClick={() => setToggle(!toggle)}>Toggle: {toggle ? 'on' : 'off'}</Button>
          <span className="datum-meta">Loading · unavailable, with its reason on hover, focus and a press · live toggle</span>
        </div>
      </Block>

      <Block title="Field" note="Text entry. Errors carry a text prefix, never colour alone. A value with a unit is a quantity, below.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['text', (s) => <Field label="Name" defaultValue="Ego" disabled={s === 'disabled'} />],
            ['invalid', (s) => <Field label="Name" defaultValue="" error="Enter a name." disabled={s === 'disabled'} />],
            ['hint', (s) => <Field label="Name" defaultValue="Ego" hint="Shown in the outliner" disabled={s === 'disabled'} />],
          ]}
        />
      </Block>

      <Block title="Multi-line field" note="Prose: Field with multiline. It keeps its box, and grows with its text from 3 lines to 10, then scrolls inside the box, so a long text never pushes the hint and the next field out of reach. No resize grip: a box widened by hand would leave its dock. Its first line sits where a single-line field's text sits, so one line is one control tall. Where the browser cannot size a field to its content it keeps 3 lines and scrolls. Below it, FieldLabel as the label cell of a product's own label | field grid: each label's line is on its field's first line, and the mark's hit area stays in the label column.">
        <MultilineMatrix />
        <FieldLabelGrid />
      </Block>

      <Block title="Quantity" note="A value and its unit, read-only or editable, on one geometry: the value's end and the unit's start are the same in every state, and neither focus, pending nor invalid moves a digit. At rest a field's text reads exactly like a read-only value. Arrow keys step, Shift ten times, Alt a tenth; Escape returns to the text at focus. A draft has a dashed boundary until it is applied.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['value', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} disabled={s === 'disabled'} />],
            ['negative', (s) => <QuantityField label="t lateral" def={OFFSET} value={-1.25} disabled={s === 'disabled'} />],
            ['pending', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="3.20" disabled={s === 'disabled'} />],
            ['invalid', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="1.20" disabled={s === 'disabled'} />],
            ['hint', (s) => <QuantityField label="Set speed" def={SPEED} value={50} hint="Road limit 60 km/h" disabled={s === 'disabled'} />],
            ['missing', (s) => <QuantityField label="Elevation" def={{ ...WIDTH, min: undefined, max: undefined, required: false }} value={null} disabled={s === 'disabled'} />],
            ['mixed', (s) => <QuantityField label="Set speed" def={SPEED} value={{ state: 'mixed' }} disabled={s === 'disabled'} />],
            ['text value', (s) => <QuantityField label="Set speed" def={SPEED} value={{ state: 'text', text: '$Top' }} acceptText={(text) => text.startsWith('$')} disabled={s === 'disabled'} />],
            ['refused by owner', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="3.20" error="Overlaps the next lane." disabled={s === 'disabled'} />],
            ['unavailable', () => <QuantityField label="Set speed" def={SPEED} value={{ state: 'unavailable', reason: 'The controller is external.' }} />],
          ]}
        />
      </Block>

      <Block title="Subject, commit and reference" note="What a panel is about: one active subject, or a selection set named as such. Commit actions say what is pending and stay focusable when unavailable. A reference opens the object that owns the data, in text colour, with an underline, because the accent means selected here.">
        <div className="wb-surface wb-examples">
          <Example caption="one object">
            <Panel title={<Subject name="Ego vehicle" kind="Vehicle" />} level={3} footer={<CommitBar note="1 change to apply" applyLabel="Apply" revertLabel="Revert" canApply canRevert onApply={() => {}} onRevert={() => {}} />}>
              <div style={{ padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
                <PropertyGrid>
                  <PropertyRow label="Road" value={<ReferenceLink mono onClick={() => {}}>road_0412</ReferenceLink>} />
                  <QuantityRow label="Speed" def={{ unit: 'km/h', displayDecimals: 1 }} value={42.3} />
                </PropertyGrid>
              </div>
            </Panel>
          </Example>
          <Example caption="a selection set">
            <Panel title={<Subject name="3 vehicles" />} level={3} footer={<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={() => {}} onRevert={() => {}} />}>
              <div style={{ padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
                <PropertyGrid>
                  <QuantityRow label="Set speed" def={SPEED} value={{ state: 'mixed' }} />
                  <QuantityRow label="Heading" def={HEADING} value={87.5} />
                </PropertyGrid>
              </div>
            </Panel>
          </Example>
          <Example caption="time context">
            <TimeContext state="latest" label="Simulation time" time="00:32.40" />
            <TimeContext state="inspected" label="Inspecting" time="00:24.40" />
          </Example>
        </div>
      </Block>

      <Block title="Checkbox">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['unchecked', (s) => <Checkbox label="Show lanes" disabled={s === 'disabled'} />],
            ['checked', (s) => <Checkbox label="Show lanes" defaultChecked disabled={s === 'disabled'} />],
            ['mixed', (s) => <Checkbox label="All layers" indeterminate disabled={s === 'disabled'} />],
          ]}
        />
      </Block>

      <Block title="Unavailable, with a reason" note="A control that will become available stays in the Tab order and says why it cannot be used: on the tooltip surface, centred under it and 4px clear (8px while it shows its focus ring), after the pointer rests 300 ms, on keyboard focus, and on a click, Enter, Space or a tap, which pins it and does nothing else. Escape closes it and goes no further. The reason is the control's description, so arriving reads it, and a press says it again in a polite region. An unavailable button and checkbox keep a border that can be seen, where a disabled one's is the divider's; otherwise they look alike, and the checkbox keeps its mark; its row is the target and the reason sits under the row. Disabled, in the last column, is out of reach and says nothing. An unavailable menu item is under Menu and Context menu. One tip is open at a time, toggletips included.">
        <ReasonButtonStates />
        <ReasonCheckboxStates />
        <ReasonLive />
      </Block>

      <Block title="Segmented selector" note="Mutually exclusive modes, or a question with a few answers. Native radios in a radio group: arrow keys move the selection. A 1px control boundary round the group in every state, with dividers inside; the selected segment keeps its edge inside it. With no value no radio is checked, and with nothing chosen the box still says it is one control. Required is said to assistive technology and changes nothing visible: not yet answered stays neutral until the product sets an error, after Apply, which draws the box in the error colour with a prefixed message under it. Disabled takes the divider's boundary. Recenter is an action, so it is a button beside the group, not a segment.">
        <SegmentedStates />
        <div className="wb-surface wb-row">
          <SegmentedControl legend="Camera" value={camera} onChange={setCamera}
            options={[
              { value: 'chase', label: 'Chase', icon: <Video /> },
              { value: 'cockpit', label: 'Cockpit' },
              { value: 'free', label: 'Free' },
            ]} />
          <Button variant="ghost" icon={<Crosshair />}>Recenter</Button>
          <SegmentedControl legend="Units" value="metric" onChange={() => {}}
            options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial', disabled: true }]} />
        </div>
      </Block>

      <Block title="Tabs" note="Arrow keys move and select; one Tab stop. Selected tab shares the segmented control's block-end indicator edge.">
        <div className="wb-surface">
          <Tabs label="Bottom dock"
            items={[
              { value: 'diag', label: 'Diagnostics', panel: <p style={{ padding: 16, margin: 0 }}>Diagnostics panel</p> },
              { value: 'events', label: 'Events', panel: <p style={{ padding: 16, margin: 0 }}>Events panel</p> },
              { value: 'timeline', label: 'Timeline', panel: <p style={{ padding: 16, margin: 0 }}>Timeline panel</p> },
              { value: 'perf', label: 'Profiler', disabled: true, panel: null },
            ]} />
        </div>
      </Block>

      <Block title="Select" note="One value from a list: a field-like button that opens a listbox. Enter, Space, ↓ or ↑ open it on the chosen option; ↑/↓, Home/End, PageUp/PageDown and typing a name move; Enter, Space or a click chooses; Escape closes; focus returns to the field. The chosen option has a mark, as a menu's checked item: a value is a setting, so it takes no list edge. A group is set apart by a rule. An option that cannot be chosen now stays in reach and says why on a line under its name, which is its description; choosing it does nothing. A disabled option is skipped. The field takes its container's width; a value too long ends in an ellipsis, and shows whole in a tooltip on hover and keyboard focus. Options wrap.">
        <div className="wb-surface"><SelectDemo /></div>
        <div className="wb-surface wb-matrix wb-select-states" style={{ ['--cols' as string]: 5 }}>
          <span />
          <span className="wb-matrix-head">default</span>
          <span className="wb-matrix-head">hover</span>
          <span className="wb-matrix-head">open</span>
          <span className="wb-matrix-head">focus</span>
          <span className="wb-matrix-head">disabled</span>
          <span className="wb-matrix-head">value</span>
          <StaticSelect value="All modules" />
          <StaticSelect value="All modules" force="hover" />
          <StaticSelect value="All modules" open />
          <StaticSelect value="All modules" force="focus" />
          <StaticSelect value="All modules" disabled />
          <span className="wb-matrix-head">placeholder</span>
          <StaticSelect />
          <StaticSelect force="hover" />
          <StaticSelect open />
          <StaticSelect force="focus" />
          <StaticSelect disabled />
          <span className="wb-matrix-head">cut value</span>
          <StaticSelect value="Sensor fusion and object tracking" cut />
          <StaticSelect value="Sensor fusion and object tracking" cut force="hover" />
          <StaticSelect value="Sensor fusion and object tracking" cut open />
          <StaticSelect value="Sensor fusion and object tracking" cut force="focus" />
          <StaticSelect value="Sensor fusion and object tracking" cut disabled />
          <span className="wb-matrix-head">invalid</span>
          <StaticSelect value="Braking" invalid />
          <StaticSelect value="Braking" invalid force="hover" />
          <StaticSelect value="Braking" invalid open />
          <StaticSelect value="Braking" invalid force="focus" />
          <StaticSelect value="Braking" invalid disabled />
        </div>
        <div className="wb-surface wb-row wb-context-specimens">
          <StaticSelectList focus="braking" />
          <StaticSelectList focus="cameras" />
          <StaticSelectList focus="all" />
        </div>
      </Block>

      <Block title="List" note="Selection marks the inline-start edge (the list family's edge), with the full selected surface: a list selection names the object being worked on.">
        <div className="wb-surface" style={{ maxInlineSize: '20rem' }}>
          <ListBox label="Entities" value={entity} onChange={setEntity}
            items={[
              { value: 'ego', label: 'Ego', meta: 'vehicle' },
              { value: 't1', label: 'Target 1', meta: 'vehicle' },
              { value: 't1-route', label: 'Route', meta: 'trajectory', level: 2 },
              { value: 'ped', label: 'Pedestrian 3', meta: 'person' },
              { value: 'locked', label: 'Signal group (locked)', meta: 'signal', disabled: true },
            ]} />
        </div>
      </Block>

      <Block title="Tree" note={fixture === 'stress'
        ? 'Stress: 5,010 rows, every act and maneuver open, and the edits a product makes. Only the rows in view, 10 more at each end and the focused row are in the page; spacers stand for the rest, so the scrollbar is the whole list’s (decisions/0043).'
        : 'An outliner: the same rows, edge and indent as a list, with a mark for each branch and aligned space for a leaf. Indentation has no depth limit. ↑/↓ move and select, → opens or goes to the first child, ← closes or goes to the parent, Home/End, * opens the siblings, and typing a name moves to it. The mark toggles without selecting.'}>
        <TreeDemo key={fixture} long={fixture === 'stress'} />
      </Block>

      <Block title="Table" note={fixture === 'stress'
        ? 'Stress: 3,000 rows, one in eight wrapping. Only the rows in view, 10 more at each end and the focused row are in the page, and the grid says it has 3,001 rows; the heading row stays at the top of the scroller (decisions/0043).'
        : 'Records in rows under named columns, read-only. One Tab stop: ↑/↓ move and select a row, Home/End, PageUp/PageDown; ↑ from the first row goes to the headings, where ←/→ move, Enter sorts and ↓ returns. Enter on a row is its action. A heading sorts the rows, and the product does the sorting; a column is a fixed width or a share of the rest. Cells wrap between words; a column of paths truncates.'}>
        <TableDemo key={fixture} long={fixture === 'stress'} />
      </Block>

      <Block title="Selection and focus" note="Only one thing has focus at a time, so each cell here shows one control in one state. The ring stays on the outline and the active edge shows just inside it, so a focused selection is one clean rectangle that still reads as selected. Compare the cells at real size.">
        <div className="wb-surface wb-matrix wb-states" style={{ ['--cols' as string]: 4 }}>
          <span />
          <span className="wb-matrix-head">hover</span>
          <span className="wb-matrix-head">selected</span>
          <span className="wb-matrix-head">focused</span>
          <span className="wb-matrix-head">selected + focused</span>
          <span className="wb-matrix-head">list</span>
          <div data-force="hover"><ListBox label="Hover" value={null} onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <ListBox label="Selected" value="a" onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} />
          <div data-force="focus"><ListBox label="Focused" value={null} onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <div data-force="focus"><ListBox label="Selected and focused" value="a" onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <span className="wb-matrix-head">tree</span>
          <div data-force="hover">{treeCell('Hover', null)}</div>
          {treeCell('Selected', 'a')}
          <div data-force="focus">{treeCell('Focused', null)}</div>
          <div data-force="focus">{treeCell('Selected and focused', 'a')}</div>
          <span className="wb-matrix-head">table row</span>
          {tableCell('Hover', false, 'hover')}
          {tableCell('Selected', true)}
          {tableCell('Focused', false, 'focus')}
          {tableCell('Selected and focused', true, 'focus')}
          <span className="wb-matrix-head">tab</span>
          <div className="datum-tabs" role="tablist" aria-label="Hover" data-force="hover"><button type="button" role="tab" className="datum-tab" aria-selected="false">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Selected"><button type="button" role="tab" className="datum-tab" aria-selected="true">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Focused" data-force="focus"><button type="button" role="tab" className="datum-tab" aria-selected="false">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Selected and focused" data-force="focus"><button type="button" role="tab" className="datum-tab" aria-selected="true">Telemetry</button></div>
          <span className="wb-matrix-head">segment</span>
          <div data-force="hover"><SegmentedControl legend="Hover" value="b" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div><SegmentedControl legend="Selected" value="a" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div data-force="focus"><SegmentedControl legend="Focused" value="b" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div data-force="focus"><SegmentedControl legend="Selected and focused" value="a" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
        </div>
      </Block>

      <Block title="Diagram canvas" note="A node-and-connector diagram draws its own text, because the text belongs to its node and moves with it. Ground surface.canvas, outlines and connectors line.control, text text.primary; selected, focused, hovered and status stay four separate things. Strokes keep 1px on screen at every zoom; shapes, text and arrowheads scale. Scroll pans on both axes, Ctrl or ⌘ with the wheel and a pinch zoom about the pointer, drag pans, arrows move between nodes as in a tree, Shift+1 fits, Shift+2 fits the selection, Shift+0 is 100%. A term of the glossary has a quiet 1px line in text.secondary, 2px in text.primary under the pointer, and its definition opens after 300 ms at the term; in the Diagram workspace composition, the node's details list the same definitions. A demonstration renderer over plain fixture geometry.">
        <DiagramMatrix />
        <DiagramZooms stress={fixture === 'stress'} />
        <DiagramLive stress={fixture === 'stress'} />
      </Block>

      <Block title="Status" note="Shape plus text, so status survives greyscale and forced colours. The brand accent is never used to mean healthy.">
        <div className="wb-surface wb-row">
          <Status>Idle</Status>
          <Status tone="success">Map validated</Status>
          <Status tone="warning">2 warnings</Status>
          <Status tone="error">Runtime disconnected</Status>
          <Status tone="info">Tiles loading</Status>
        </div>
      </Block>

      <Block title="Progress bar" note="The value is always text as well as a fill, so the track can stay quiet. Indeterminate travels (it stops with reduced motion) and still says what it is doing. Failed keeps the bar where it stopped, in the error colour, with a text-prefixed reason.">
        <div className="wb-surface wb-examples">
          <Example caption="started"><ProgressBar label="Loading road network" value={0} detail="Step 1 of 5 · road_0412.xodr" /></Example>
          <Example caption="partway"><ProgressBar label="Loading road network" value={45} detail="Step 3 of 5 · road_0412.xodr" /></Example>
          <Example caption="complete"><ProgressBar label="Loading road network" value={100} detail="Done" /></Example>
          <Example caption="steps as value"><ProgressBar label="Importing scenario" value={2} maxValue={5} valueLabel="2 of 5" /></Example>
          <Example caption="indeterminate"><ProgressBar label="Connecting to runtime" indeterminate detail="Waiting for port 7400" /></Example>
          <Example caption="failed"><ProgressBar label="Connecting to runtime" value={28} tone="error" detail="Error: Runtime did not answer within 10 s." /></Example>
          <Example caption="inline, on a panel"><ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" /></Example>
          <Example caption="inline indeterminate"><ProgressBar inline label="Tiles" indeterminate /></Example>
        </div>
      </Block>

      <Block title="Inline progress on the frame" note="In a status bar the track is a 1px rail in the control-boundary colour and the fill is the 4px bar on it, because the block bar's track cannot be seen on the frame. A value that changes length reserves its longest text, so nothing beside it moves: the last two differ by a digit and end at the same place.">
        <div className="wb-frame wb-examples" data-inline-progress="">
          <Example caption="started"><ProgressBar inline label="Tiles" value={0} maxValue={240} valueLabel="0 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="partway"><ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="complete"><ProgressBar inline label="Tiles" value={240} maxValue={240} valueLabel="240 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="failed"><ProgressBar inline label="Tiles" value={28} tone="error" valueLabel="Error: 28%" /></Example>
          <Example caption="indeterminate"><ProgressBar inline label="Tiles" indeterminate /></Example>
          <Example caption="percentage"><ProgressBar inline label="Tiles" value={45} /></Example>
          <Example caption="reserved, 9 of 12"><ProgressBar inline label="Review R2" value={9} maxValue={12} valueLabel="9 of 12 checked" longestValueLabel="12 of 12 checked" /></Example>
          <Example caption="reserved, 10 of 12"><ProgressBar inline label="Review R2" value={10} maxValue={12} valueLabel="10 of 12 checked" longestValueLabel="12 of 12 checked" /></Example>
        </div>
      </Block>

      <Block title="Steps" note="Stages of a long operation, each with its state as shape plus word. The current or failed step carries aria-current. Step names may wrap; state words do not.">
        <div className="wb-surface wb-examples">
          <Example caption="running">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'current' },
              { label: 'Write map', state: 'waiting' },
            ]} />
          </Example>
          <Example caption="failed">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'failed' },
              { label: 'Write map', state: 'skipped' },
            ]} />
          </Example>
          <Example caption="complete">
            <Steps aria-label="Import" steps={[
              { label: 'Read file', state: 'done' },
              { label: 'Validate geometry against OpenDRIVE 1.8', state: 'done' },
              { label: 'Write map', state: 'done' },
            ]} />
          </Example>
        </div>
      </Block>

      <Block title="Time-series chart" note="Live telemetry plots: thin lines, hairline grid, an end mark on the latest value. Values sit in the header in text colours; the series colour is only on the key. At most three series per plot. The plot is a slider over time: focus it and use the arrow keys, Home and End to inspect; Escape leaves.">
        <div className="wb-surface wb-examples">
          <Example caption="two series + reference">
            <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target', displayValue: '50' }]} />
          </Example>
          <Example caption="inspecting (cursor)">
            <InspectingChart>
              {(cursor, onChange) => (
                <TimeSeriesChart {...chart} title="Velocity" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target', displayValue: '50' }]} cursor={cursor} onCursorChange={onChange} />
              )}
            </InspectingChart>
          </Example>
          <Example caption="compact header">
            <ChartGroup fill>
              <TimeSeriesChart {...chart} title="Speed" unit="km/h" series={speedSeries} initialSamples={recorded} references={[{ value: 60, label: 'Speed limit', kind: 'limit', displayValue: '60' }]} />
            </ChartGroup>
          </Example>
          <Example caption="one series, zero line" force="focus">
            <TimeSeriesChart {...chart} title="Acceleration" unit="m/s²" series={[{ label: 'Ego' }]} initialSamples={recordedAcceleration} includeZero formatValue={(v) => fmt(v, 2)} />
          </Example>
          <Example caption="empty">
            <TimeSeriesChart {...chart} title="Lateral offset" unit="m" series={[{ label: 'Ego' }]} />
          </Example>
        </div>
      </Block>

      <Block title="Property grid" note="Shared label | value | unit columns, with one fixed label width so separate grids line up. Read-only and editable quantities sit on the same tracks, so their digits and units share coordinates. Minus is U+2212; a missing value is an explicit dash. Words instead of quantities use data-values=&quot;text&quot; and start-align.">
        <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', maxInlineSize: '24rem' }}>
          <PropertyGrid>
            <PropertyRow label="Road" value="road_0412" mono />
            <PropertyRow label="s" value="1 204.375" unit="m" />
            <PropertyRow label="t offset" value="−1.250" unit="m" />
            <PropertyRow label="Heading" value="87.5" unit="°" />
            <PropertyRow label="Elevation" unit="m" />
            <PropertyRow label="Lane width">
              <QuantityField label="Lane width" hideLabel def={WIDTH} value={3.5} />
            </PropertyRow>
          </PropertyGrid>
        </div>
      </Block>

      <Block title="Menu" note="Commands and options in a popup. One surface for every overlay: the panel surface, with a control boundary and the overlay radius. Checked items carry a mark in a reserved column, so labels still align. Arrow keys and typeahead move; Escape closes and returns focus to the trigger. An unavailable item has no line under it: chosen, or rested on, its reason shows beside the menu, level with it, and the menu stays open; the first Escape closes the reason.">
        <div className="wb-surface"><MenuDemo /></div>
        <div className="wb-surface wb-matrix wb-menu-states" style={{ ['--cols' as string]: 5 }}>
          <span />
          <span className="wb-matrix-head">default</span>
          <span className="wb-matrix-head">hover</span>
          <span className="wb-matrix-head">pressed</span>
          <span className="wb-matrix-head">focus</span>
          <span className="wb-matrix-head">disabled</span>
          <span className="wb-matrix-head">item</span>
          <StaticMenu><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
          <StaticMenu><StaticItem shortcut="Ctrl+D" disabled>Duplicate</StaticItem></StaticMenu>
          <span className="wb-matrix-head">checked</span>
          <StaticMenu><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
          <StaticMenu><StaticItem role="menuitemcheckbox" checked disabled>Outliner</StaticItem></StaticMenu>
          <span className="wb-matrix-head">radio</span>
          <StaticMenu><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
          <StaticMenu><StaticItem role="menuitemradio" checked disabled>Default sizes</StaticItem></StaticMenu>
          <span className="wb-matrix-head">danger</span>
          <StaticMenu><StaticItem danger>Delete…</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem danger>Delete…</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem danger>Delete…</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem danger>Delete…</StaticItem></StaticMenu>
          <StaticMenu><StaticItem danger disabled>Delete…</StaticItem></StaticMenu>
          <span className="wb-matrix-head">submenu</span>
          <StaticMenu><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
          <StaticMenu><StaticItem submenu="closed" disabled>Export</StaticItem></StaticMenu>
          <span className="wb-matrix-head">help mark</span>
          <StaticMenu><StaticItem shortcut="Ctrl+D" help={{ text: 'Warning: Later changes to the template will not reach it.', variant: 'warning' }}>Detach from template</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem shortcut="Ctrl+D" help={{ text: 'Warning: Later changes to the template will not reach it.', variant: 'warning' }}>Detach from template</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
          <StaticMenu><StaticItem disabled help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
          <span className="wb-matrix-head">submenu open; standing note</span>
          <StaticMenu><StaticItem submenu="open">Export</StaticItem></StaticMenu>
          <span />
          <span />
          <StaticMenu force="focus"><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
          <StaticMenu><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
        </div>
        <ReasonMenus />
      </Block>

      <Block title="Menu bar" note="The application's commands under titles that stay in view, drawn in the page so it is the same in a browser and a desktop shell. One Tab stop: ← and → move between titles, Enter, Space or ↓ opens a menu on its first item, and Escape returns to the title. In an open menu ← and → open the neighbouring menu, → on an item with a mark opens its submenu, and pointing at another title opens that one. An unavailable item keeps its place and says why; a shortcut is text only. An open title takes the pressed surface: it is not a selection, so it has no edge.">
        <div className="wb-surface"><MenuBarDemo /></div>
        <div className="wb-surface wb-matrix wb-menu-states" style={{ ['--cols' as string]: 5 }}>
          <span />
          <span className="wb-matrix-head">default</span>
          <span className="wb-matrix-head">hover</span>
          <span className="wb-matrix-head">pressed</span>
          <span className="wb-matrix-head">focus</span>
          <span className="wb-matrix-head">open</span>
          <span className="wb-matrix-head">title</span>
          <StaticBar />
          <StaticBar force="hover" />
          <StaticBar force="hover active" />
          <StaticBar force="focus" />
          <StaticBar open />
        </div>
      </Block>

      <Block title="Context menu" note="A menu opened at a point rather than from a button: a right click opens it at the pointer, and the menu key or Shift+F10 at a point the product gives, such as the selected node on a canvas. Its items, keys and look are a menu's, and a click or scroll outside, a wheel or a window blur closes it. An item that cannot be chosen here stays in reach and says why: the reason is its description, read when focus arrives, and shows beside the menu when the item is chosen or rested on, so a menu of six refusals is no taller or wider than one of none. Near an edge it opens back from the point. Try it on the live diagram above, and in the Diagram workspace composition.">
        <div className="wb-surface wb-row wb-context-specimens">
          <StaticContextMenu label="Strategy S1" chosen="Solution" refused={{ Solution: 'A Strategy is supported by goals: add a Goal first.' }} />
          <StaticContextMenu label="Solution Sn1" chosen="Goal" refused={Object.fromEntries(['Goal', 'Strategy', 'Solution', 'Context', 'Assumption', 'Justification'].map((kind) => [kind, 'A Solution is a leaf: nothing goes under it.']))} />
        </div>
      </Block>

      <Block title="Tooltip" note="Names or explains a control, on hover and on keyboard focus. Plain text only, and never the only route to something essential. Escape dismisses it. A target with no element, such as a term drawn on a canvas, has an AnchoredTooltip at a rectangle instead, timed by useAnchoredTooltip from what the product's hit test reports: see the defined terms in the diagram canvas above.">
        <div className="wb-surface wb-row">
          <Tooltip text="Undo"><Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" /></Tooltip>
          <Tooltip text="Redo"><Button variant="ghost" iconOnly icon={<RotateCw />} aria-label="Redo" unavailable reason="Nothing to redo" /></Tooltip>
          <span className="datum-tooltip wb-static-overlay">Static tooltip, with a longer explanation that wraps</span>
        </div>
      </Block>

      <Block title="Popover" note="Anchored and non-modal, and it can hold controls. Focus moves in and returns to the trigger; Escape or a click outside closes it.">
        <div className="wb-surface wb-row">
          <Popover label="Example" trigger={<Button>Open popover</Button>}>
            {(close) => (
              <>
                <h3 className="datum-dialog-title">Findings on this scene</h3>
                <Status tone="warning">1 warning</Status>
                <div><Button onClick={close}>Close</Button></div>
              </>
            )}
          </Popover>
        </div>
      </Block>

      <Block title="Dialog" note="Modal: focus is held inside, and returns to what opened it. An alert dialog is for a consequence that needs a decision: it starts on the safe choice, and clicking away does not dismiss it. Prefer a popover, or undo, where work need not stop.">
        <div className="wb-surface"><DialogDemo /></div>
        <div className="wb-surface wb-row">
          <div className="datum-dialog wb-static-overlay">
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">Delete a long object name that has to wrap inside the dialog title?</h3>
              <div className="datum-dialog-body"><p>It is removed from the scene and the viewport. You can undo this.</p></div>
              <div className="datum-dialog-actions"><Button>Cancel</Button><Button variant="danger">Delete</Button></div>
            </div>
          </div>
          <div className="datum-dialog wb-static-overlay" data-testid="dialog-paragraphs">
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">Let “Route checker” read this scenario?</h3>
              <div className="datum-dialog-body">
                <p>It can read the scenario's entities, routes and notes, and sends what it reads to its model.</p>
                <p>Text in a scenario can be written to mislead an agent. Check what it proposes before you accept it.</p>
                <p>“Route checker” is the name the client gives itself.</p>
                <Checkbox label="Ask again next time" defaultChecked />
              </div>
              <div className="datum-dialog-actions"><Button>Cancel</Button><Button variant="primary">Allow</Button></div>
            </div>
          </div>
        </div>
      </Block>

      <Block title="Notice" note="Something happened that the person did not do, and one or two things to do about it: non-modal, at the end corner above the status bar. It takes no focus when it arrives; its message is a polite live region that was already in the page, so it is announced. F6 moves to its first action and back, Escape inside dismisses it, and focus returns to where it came from. Only one at a time, and it does not time out. When keyboard focus lands on a control it covers, it rises until its foot is 8px above that control, and rests when focus moves to something it does not cover; pointer focus never moves it up. The full rules are in decisions/0033. Try it in the Diagram workspace on the Compositions page: Tab to the Problems dock's Hide button.">
        <div className="wb-surface"><NoticeDemo /></div>
        <div className="wb-surface wb-matrix wb-notice-states" style={{ ['--cols' as string]: 4 }} data-testid="notice-states">
          <span className="wb-matrix-head">two actions</span>
          <span className="wb-matrix-head">one action</span>
          <span className="wb-matrix-head">a long message</span>
          <span className="wb-matrix-head">focus on an action</span>
          <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]}>Route checker proposed P1 for you to review. View it now?</StaticNotice>
          <StaticNotice actions={[{ label: 'Close' }]}>The connection to the solver came back.</StaticNotice>
          <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]}>Route checker filed three findings and two proposals on Sensor fusion and object tracking for you to review. View them now?</StaticNotice>
          <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]} focus="View">Route checker proposed P1 for you to review. View it now?</StaticNotice>
        </div>
        <div className="wb-surface wb-notice-rise" data-testid="notice-rise-states">
          <div><span className="wb-matrix-head">at rest: keyboard focus on Hide Problems; Propose a change… is under it</span><StaticNoticeOver /></div>
          <div><span className="wb-matrix-head">risen: keyboard focus on Propose a change…, which it covered at rest</span><StaticNoticeOver lifted /></div>
        </div>
      </Block>

      <Block title="Toggletip" note="A (?) or warning mark beside a label, and a sentence or two behind it, read when someone wants it: background on a setting, or a standing condition worth knowing before acting. Click, Enter or Space opens and pins it; the pointer resting on the mark for 300 ms opens it until the pointer leaves the mark and the text, and a click then pins it. Keyboard focus alone does not open it, so Tab through a panel stays quiet. Focus stays on the mark; the text is a polite live region; Escape, a press outside, a scroll and focus leaving close it, and Tab from an open one reaches its link. A warning has its own glyph, in the warning colour, and its text starts with Warning. The hit area is a list row, centred on the 16px glyph and outside the layout, so a label's line never grows. Not for an instruction needed to fill a field: that is the field's hint. Not for an icon-only control's name: that is a tooltip.">
        <div className="wb-surface"><HelpDemo /></div>
        <ToggletipMatrix />
        <ToggletipTexts />
      </Block>

      <Block title="Consequence popover" note="One line at the moment of action, anchored to the control just used: below it, start-aligned, 4px clear, flipping above. Informing says what was done, with Undo: it takes no focus, its message is a polite live region, F6 moves to Undo and back, as do Tab and Shift+Tab from Undo, which also close it, and the next press, key, wheel or scroll closes it; it does not time out. Confirming asks first, with the action's own verb: a non-modal dialog that starts on the action, or on Cancel for a risky one, keeps Tab between the two, answers Escape, a press or a click outside and focus moving out with Cancel, follows its anchor through a scroll, and returns focus to the control. After a menu command it anchors to the menu's trigger, or the context menu's point. It stays inside the region that holds its control, the nearest dock, centre or panel, 8px in: where start-aligned would cross the region's end it moves back inside, and in a region narrower than itself it narrows and wraps, never crossing into the neighbouring one (decisions/0036, D15). Down, it goes below the control inside the region, else above it inside the region; only in a region too short for it on either side does the window decide, and it may then cross the region's edge (D16). Try the checkbox, the Wall 3 menu and the context menu above, and Cancel review below.">
        <ConsequenceStates />
        <ConsequenceRegions />
      </Block>

      <Block title="Splitter and rail" note="A panel's seam is the 8px gap between two blocks on the frame. The splitter adds a hit area centred on it and an always-visible grip, so resizing is not found by hovering. A closed panel leaves a rail at the same edge, and all of it opens the panel again.">
        <div className="wb-surface"><SplitterDemo /></div>
        <div className="wb-surface wb-matrix wb-split-states" style={{ ['--cols' as string]: 5 }}>
          <span className="wb-matrix-head">default</span>
          <span className="wb-matrix-head">hover</span>
          <span className="wb-matrix-head">focus</span>
          <span className="wb-matrix-head">dragging</span>
          <span className="wb-matrix-head">letting go closes</span>
          <div className="wb-split-cell"><Splitter label="Default" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell" data-force="hover"><Splitter label="Hover" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell" data-force="focus"><Splitter label="Focus" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell"><div className="datum-splitter" data-orientation="vertical" data-dragging="" /></div>
          <div className="wb-split-cell"><div className="datum-splitter" data-orientation="vertical" data-dragging="" data-closing="" /></div>
          <div className="wb-split-cell"><Splitter label="Default horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell" data-force="hover"><Splitter label="Hover horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell" data-force="focus"><Splitter label="Focus horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
          <div className="wb-split-cell"><div className="datum-splitter" data-orientation="horizontal" data-dragging="" /></div>
          <div className="wb-split-cell"><div className="datum-splitter" data-orientation="horizontal" data-dragging="" data-closing="" /></div>
        </div>
        <div className="wb-surface wb-row wb-rails">
          <Rail label="Vertical rail"><Button variant="ghost" icon={<PanelLeftOpen />} aria-expanded={false}>Outliner</Button></Rail>
          <Rail label="Horizontal rail" orientation="horizontal" style={{ flex: 1 }}>
            <Button variant="ghost" aria-expanded={false}>Telemetry</Button>
            <Button variant="ghost" aria-expanded={false}>Diagnostics (2)</Button>
            <ToolbarSpacer />
            <Button variant="ghost" iconOnly icon={<ChevronUp />} aria-label="Show dock" aria-expanded={false} />
          </Rail>
        </div>
      </Block>

      <Block title="Workspace" note="A centre surface with docks at its start, end and bottom. Each dock resizes on its seam, closes from its own header and leaves a rail at the same edge that keeps its name and a button per view. Which docks are open and their sizes belong to the application. The bottom dock runs between the side docks, or under them with bottomSpan full. A dock with several views shows them as tabs, or stacked: each a block of its own along the dock, with a splitter on the seam between two, its own Hide, and a rail in its place when hidden. As the workspace narrows, the side docks become one dock of tabs, then every view moves to the dock below, and stacked views are tabs again: nothing is removed. These examples set small tier widths so each fits here; the Studio screen shows the real ones.">
        <div className="wb-workspace-grid">
          <Example caption="open, bottom between the side docks"><WorkspaceDemo width={40} long={fixture === 'stress'} /></Example>
          <Example caption="open, bottom under the side docks (full)"><WorkspaceDemo width={40} span="full" long={fixture === 'stress'} /></Example>
          <Example caption="start and bottom closed: rails"><WorkspaceDemo width={40} open={{ start: false, end: true, bottom: false }} long={fixture === 'stress'} /></Example>
          <Example caption="all closed, full"><WorkspaceDemo width={40} span="full" open={{ start: false, end: false, bottom: false }} long={fixture === 'stress'} /></Example>
          <Example caption="medium: side docks as tabs"><WorkspaceDemo width={30} long={fixture === 'stress'} /></Example>
          <Example caption="narrow: every view below"><WorkspaceDemo width={20} height={24} long={fixture === 'stress'} /></Example>
          <Example caption="start dock stacked: two views, a seam between"><WorkspaceDemo width={40} height={24} stacked="start" long={fixture === 'stress'} /></Example>
          <Example caption="stacked, one view hidden: a rail in its place"><WorkspaceDemo width={40} height={24} stacked="start" hidden={['nav']} long={fixture === 'stress'} /></Example>
          <Example caption="three stacked views: a seam moves only the end of its view"><WorkspaceDemo width={40} height={32} stacked="start" three open={{ start: true, end: true, bottom: false }} long={fixture === 'stress'} /></Example>
          <Example caption="bottom dock stacked: side by side"><WorkspaceDemo width={52} height={24} stacked="bottom" long={fixture === 'stress'} /></Example>
          <Example caption="stacked at the medium tier: tabs again"><WorkspaceDemo width={30} height={24} stacked="start" long={fixture === 'stress'} /></Example>
        </div>
      </Block>

      <Block title="Toolbar and status bar" note="Groups are separated by space, and neither bar owns a rule: a toolbar heads a block, or sits on the frame with data-frame, and the status bar is the frame's bottom edge. The toolbar's buttons are one Tab stop from the first Tab, on the first available button, with arrow keys inside. When the groups do not fit, whole groups wrap: drag the window narrower. Neither hides anything behind a scroll.">
        <div className="wb-surface">
          <Toolbar label="Example">
            <ToolbarGroup>
              <span className="datum-toolbar-label">Group label</span>
              <Button variant="ghost" iconOnly icon={<Play />} aria-label="Play" />
              <Button variant="ghost" iconOnly icon={<Pause />} aria-label="Pause" unavailable reason="Nothing is playing" />
            </ToolbarGroup>
            <ToolbarGroup>
              <Button>Secondary</Button>
            </ToolbarGroup>
            <ToolbarSpacer />
            <ToolbarGroup>
              <Button pressed>Toggle on</Button>
              <Button variant="primary">Primary</Button>
            </ToolbarGroup>
          </Toolbar>
          <StatusBar>
            <Status tone="success">Connected</Status>
            <Status tone="warning">1 warning</Status>
            <StatusBarSpacer />
            <span>Attribution</span>
          </StatusBar>
        </div>
      </Block>

      <Block title="Status-bar button" note="A standing state that opens the panel holding it. At rest a 1px line in the control-boundary colour runs under the label only; the tone is the glyph and the words, inside the target. Hover and pressed turn the line to the text's colour, since their surfaces barely differ from the frame. Open takes the selection family's edge on the hover surface in place of the line, and focused it shows just inside the ring. The label says the condition in words; the tone only repeats it. With progress the track and the count are the button's state, and the count is in its name. 24px at every density.">
        <StatusBarButtonMatrix />
        <StatusBarLive />
      </Block>

      <Block title="Status-bar message" note="What just happened, in the bar's flexible middle, with at most one action. The message is a polite live region that is in the page from the start; the action is outside it. The next message replaces the last and nothing times out. A long message is never cut: it takes a row of its own and wraps there, a 24px row per line, and its action stays whole.">
        <div className="wb-frame wb-examples">
          <Example caption="empty: the slot is the spacer">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage /><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="message">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage>Undone</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="message and action">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1 }}>Moved G3 under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="action focused">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1, ...{ 'data-force': 'focus' } }}>Moved G3 under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="a long message takes a row and wraps there; the action is whole">
            <StatusBar data-statusbar-long=""><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo', tabIndex: -1 }}>Moved G3 “Hazard H2 is mitigated by the redundant brake circuit” under S1</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
        </div>
        <div className="wb-frame" lang="ja" data-statusbar-narrow="" style={{ inlineSize: 'min(100%, 32.5rem)', marginBlockStart: 'var(--datum-space-16)' }}>
          <p className="wb-matrix-head" lang="en" style={{ margin: 0, padding: 'var(--datum-space-8) var(--datum-space-12)' }}>520px wide, Japanese: whole items wrap, and every row is 24px</p>
          <StatusBar>
            <Status tone="success">保存済み</Status>
            <StatusBarButton tabIndex={-1} progress={{ value: 3, max: 5, valueLabel: '5 件中 3 件を確認済み', longestValueLabel: '5 件中 5 件を確認済み' }}>レビュー R2</StatusBarButton>
            <StatusBarButton tabIndex={-1} tone="warning">レビュー R3 が停止：エージェントが 4 分間応答なし</StatusBarButton>
            <StatusBarMessage action={{ label: '元に戻す', tabIndex: -1 }}>G3「ハザード H2 は冗長ブレーキ回路で緩和される」を S1 の下に移動しました</StatusBarMessage>
            <span>ブレーキ制御ケース</span>
            <span>SACM 2.3</span>
          </StatusBar>
        </div>
      </Block>

      <Block title="Panel and section" note="The title names the region, or the object it shows, as a subject with its kind: one semibold anchor per region, the subject at heading size and a region's name at prose size. The body scrolls; the footer stays. No rule under the header: the title and spacing separate it. Section headings sit between the title and the labels, a size and a weight above the labels they head, and a later section owns the rule between two. A section is a heading holding a disclosure button; a toggletip after its title is beside the heading, never toggles it, and stays after the last word when the title wraps (decisions/0041).">
        <Matrix
          cols={['default', 'hover', 'focus']}
          rows={[['section', () => <Section title="Position" defaultOpen={false}><p>Section body</p></Section>]]}
        />
        <SectionHelpStates />
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ blockSize: '18rem', display: 'grid' }}>
            <Panel title="Region name" footer={<span className="datum-meta">Footer: stays below the scrolling body</span>}>
              <Section title="Open section"><p className="datum-meta" style={{ margin: 0 }}>Section body</p></Section>
              <Section title="Closed section" defaultOpen={false}><p>Section body</p></Section>
              <Section title="With a help mark" toggletip={<Toggletip label="More information: With a help mark">The mark comes after the title's last word. It opens this, and never the section.</Toggletip>}>
                <p className="datum-meta" style={{ margin: 0 }}>Section body</p>
              </Section>
            </Panel>
          </div>
          <div className="wb-surface" style={{ blockSize: '18rem', display: 'grid' }}>
            <Panel title={<><span className="datum-panel-subject">Subject: a long object name wraps and is never truncated</span><span className="datum-panel-meta">Kind</span></>}
              footer={<><span className="datum-meta" style={{ flex: 1 }}>Status</span><Button unavailable reason="No changes">Revert</Button><Button variant="primary" unavailable reason="No changes">Apply</Button></>}>
              <Section title="Section"><PropertyGrid><PropertyRow label="Label" value="1.50" unit="m" /></PropertyGrid></Section>
            </Panel>
          </div>
        </div>
      </Block>

      <Block title="Icons in context" note="Placeholder set (Lucide, 1.5px stroke at 16px) until an icon construction is decided — see docs/decisions.">
        <div className="wb-surface wb-row">
          <Button variant="ghost" iconOnly icon={<Play />} aria-label="Play" />
          <Button variant="ghost" iconOnly icon={<Pause />} aria-label="Pause" />
          <Button variant="ghost" iconOnly icon={<CircleStop />} aria-label="Stop" />
          <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Restart" />
        </div>
      </Block>
    </div>
  );
}
