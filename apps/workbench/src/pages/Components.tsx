import { Fragment, useId, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { CircleStop, Copy, Crosshair, EyeOff, PanelBottom, Pause, Play, RotateCcw, RotateCw, Trash2, Video } from 'lucide-react';
import {
  Button,
  Checkbox,
  CommitBar,
  Dialog,
  Field,
  FieldAction,
  FieldLabel,
  FieldMenu,
  ReadOnlyField,
  ListBox,
  Menu,
  MenuBar,
  MenuBarMenu,
  MenuItem,
  MenuSection,
  MenuSeparator,
  Panel,
  Popover,
  PropertyGrid,
  PropertyRow,
  QuantityField,
  QuantityRow,
  ReferenceLink,
  Section,
  SegmentedControl,
  Status,
  StatusBar,
  StatusBarButton,
  StatusBarMessage,
  StatusBarSpacer,
  Subject,
  Submenu,
  Tabs,
  TimeContext,
  Toggletip,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  Tooltip,
  languageName,
  type QuantityDef,
  Table,
  type TableColumn,
} from '@assurance-forge/datum-react';

import { DiagramLive, DiagramMatrix, DiagramZooms } from '../lib/diagramDemo';
import { useCopy } from '../lib/copy';
import { Block, Example, Matrix } from '../lib/specimen';
import { TableHelpSpecimen, TableLinksSpecimen, TableSpecimen, tableCell } from '../components/table/TableSpecimen';
import { TableListSpecimen } from '../components/table/TableListSpecimen';
import { TreeSpecimen, treeCell } from '../components/tree/TreeSpecimen';
import { SelectSpecimen } from '../components/select/SelectSpecimen';
import { ChoiceFieldSpecimen } from '../components/choice-field/ChoiceFieldSpecimen';
import { NoticeSpecimen } from '../components/notice/NoticeSpecimen';
import { ConsequencePopoverSpecimen } from '../components/consequence-popover/ConsequencePopoverSpecimen';
import { ToggletipSpecimen, StaticMark } from '../components/toggletip/ToggletipSpecimen';
import { StepsSpecimen } from '../components/steps/StepsSpecimen';
import { ListSpecimen } from '../components/list/ListSpecimen';
import { SplitterAndRailSpecimen } from '../components/splitter-and-rail/SplitterAndRailSpecimen';
import { ProgressBarSpecimen } from '../components/progress-bar/ProgressBarSpecimen';
import { TimeSeriesChartSpecimen } from '../components/time-series-chart/TimeSeriesChartSpecimen';
import { WorkspaceSpecimen } from '../components/workspace/WorkspaceSpecimen';
import { ButtonSpecimen } from '../components/button/ButtonSpecimen';
import { CodeBlockSpecimen } from '../components/code-block/CodeBlockSpecimen';
import { ExternalLinkSpecimen } from '../components/external-link/ExternalLinkSpecimen';
import { FieldActionList } from '../components/field/FieldActionListSpecimen';

// The lines of a file a product could not import, for a table in a dialog.
type RefusedLine = { id: string; line: string; element: string; reason: string };
const REFUSED: RefusedLine[] = [
  { id: 'r1', line: '12', element: 'ControlGoal', reason: 'It has no supertype' },
  { id: 'r2', line: '48', element: 'ReviewNote', reason: 'The name is used twice' },
];
const REFUSED_COLUMNS: TableColumn<RefusedLine>[] = [
  { id: 'line', header: 'Line', cell: (r) => r.line, width: '3rem', align: 'end' },
  { id: 'element', header: 'Element', cell: (r) => r.element, minWidth: '9rem', rowHeader: true },
  { id: 'reason', header: 'Reason', cell: (r) => r.reason, minWidth: '12rem' },
];

const WIDTH: QuantityDef = { unit: 'm', displayDecimals: 2, min: 2, max: 5, step: 0.1 };
const OFFSET: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
const HEADING: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };
const SPEED: QuantityDef = { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 };
const COUNT: QuantityDef = { unit: '', displayDecimals: 0, min: 1, max: 500, step: 1, integer: true, required: true };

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

/** Plain demonstration data: a 160-character web address, as a Solution's location may be. */
const EVIDENCE_LONG = 'https://wiki.example.org/display/SAF/Brake+system+hardware-in-the-loop+test+campaign+2026/HIL-run-0412?view=attachments&version=12#results-summary';

/** A menu as plain HTML, shown in place: the CSS contract, one forced state per cell. */
function StaticMenu({ force, children }: { force?: string; children: ReactNode }) {
  return <div className="datum-menu" role="menu" aria-label="Example" data-force={force}>{children}</div>;
}

function StaticItem({ role = 'menuitem', checked, disabled, danger, children, shortcut, submenu, note, noteMono, reason, chosen, help, force, icon }: {
  role?: string; checked?: boolean; disabled?: boolean; danger?: boolean; children: ReactNode; shortcut?: string;
  /** An icon before the label, as `MenuItem`'s: decorative. */
  icon?: ReactNode;
  /** A help mark at the end (decisions/0036): its text is the item's description, and a tooltip beside the menu. */
  help?: { text: string; variant?: 'warning' };
  /** Opens a submenu: `open` while it shows. */
  submenu?: 'closed' | 'open';
  /** Standing text: a line under the name, and the item's description. */
  note?: string;
  /** The note is an address: mono, breaking anywhere (#123). */
  noteMono?: boolean;
  /** Why an unavailable item cannot be chosen: its description, hidden, and shown beside the menu when it is chosen. */
  reason?: string;
  /** The item whose reason shows: focused, and what the specimen's tooltip is level with. */
  chosen?: boolean;
  /** One item in a forced state, in a whole menu. */
  force?: string;
}) {
  const noteId = useId();
  const nameId = useId();
  const keyId = useId();
  const described = [note || help || reason ? noteId : null, shortcut ? keyId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="datum-menu-item" role={role} aria-labelledby={help || reason || shortcut || note ? nameId : undefined} aria-checked={checked} aria-disabled={disabled || undefined} data-tone={danger ? 'error' : undefined} tabIndex={-1}
      aria-haspopup={submenu ? 'menu' : undefined} aria-expanded={submenu ? submenu === 'open' : undefined}
      // The shortcut's ARIA form, as MenuItem gives it (#241); the specimen's are all Ctrl or Shift and a key.
      aria-keyshortcuts={shortcut?.replace(/^Ctrl\+/, 'Control+')}
      aria-describedby={described} data-force={chosen ? 'focus' : force} data-chosen={chosen ? '' : undefined}>
      {icon}
      <span className="datum-menu-item-label">
        <span id={nameId}>{children}</span>
        {note ? <span className={noteMono ? 'datum-menu-item-note datum-mono' : 'datum-menu-item-note'} data-break={noteMono ? 'anywhere' : undefined} id={noteId}>{note}</span> : null}
        {help && !note ? <span className="datum-visually-hidden" id={noteId}>{help.text}</span> : null}
        {reason && !note && !help ? <span className="datum-visually-hidden" id={noteId}>{reason}</span> : null}
      </span>
      {/* Drawn from data-keys, not text in the item, and said in its description by id (#241). */}
      {shortcut ? <kbd className="datum-menu-shortcut" data-keys={shortcut} aria-hidden="true" /> : null}
      {shortcut ? <span className="datum-visually-hidden" id={keyId}>{shortcut}</span> : null}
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
      {/* A trigger that cannot act now opens nothing, and says why or that it is busy (#225). */}
      <Menu label="Repairs" trigger={<Button unavailable reason="The case is still being checked">Repair</Button>}><MenuItem id="goal">Add a goal</MenuItem></Menu>
      <Menu label="Exports" trigger={<Button loading>Export</Button>}><MenuItem id="csv">As CSV</MenuItem></Menu>
      <span className="datum-meta">Last action: {last}</span>
    </div>
  );
}

/**
 * What a button did, beside it in a dialog (decisions/0060): the code is really copied, and the result says
 * whether it was. A new key each time, so the same result twice is said twice.
 */
function CopyDemo() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ copied: boolean; key: number } | null>(null);
  const copy = async () => {
    const copied = await navigator.clipboard.writeText('482 915').then(() => true, () => false);
    setResult((last) => ({ copied, key: (last?.key ?? 0) + 1 }));
  };
  return (
    <>
      <Button onClick={() => { setResult(null); setOpen(true); }}>Open dialog with a code</Button>
      <Dialog title="Connect an agent" open={open} onOpenChange={setOpen} actions={(close) => <Button onClick={close}>Close</Button>}>
        <p>Give this code to the agent when it asks for one.</p>
        <div className="datum-mono" style={{ fontSize: 'var(--datum-type-heading-size)', lineHeight: 'var(--datum-type-heading-line-height)' }}>482 915</div>
        <div className="datum-action-row">
          <Button onClick={() => void copy()}>Copy code</Button>
          <span className="datum-action-result" role="status">
            {result ? (
              <Status key={result.key} tone={result.copied ? 'success' : 'error'}>
                {result.copied ? 'Code copied.' : 'Could not copy. Select the code and copy it yourself.'}
              </Status>
            ) : null}
          </span>
        </div>
        <p>Demonstration: no agent is behind it.</p>
      </Dialog>
    </>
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
        actions={(close) => <><Button onClick={close}>Cancel</Button><Button variant="danger" onClick={close}>Delete</Button></>}>
        <p>It is removed from the scene and the viewport. You can undo this.</p>
      </Dialog>
      <CopyDemo />
    </div>
  );
}

const VIEWS = ['Overview', 'Side', 'Cockpit'];

/**
 * Where a dialog's focus starts and returns (decisions/0055). Renaming starts on the field, and each view has
 * a dialog of its own, so one opens as another goes, and names what opened the first. Removing takes away the
 * button that opened it, and names the group it was in.
 */
function DialogFocusDemo() {
  const [views, setViews] = useState(VIEWS);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const rename = useRef<HTMLButtonElement>(null);
  return (
    <div ref={list} className="wb-surface wb-row" data-views-demo="">
      {views.map((view) => <Button key={view} onClick={() => setRemoving(view)}>Remove {view}…</Button>)}
      {views.length > 0
        ? <Button ref={rename} onClick={() => setRenaming(0)}>Rename views…</Button>
        : <Button onClick={() => setViews(VIEWS)}>Restore views</Button>}
      {renaming !== null && (
        <Dialog key={renaming} title={`Rename ${views[renaming]}`} open onOpenChange={() => setRenaming(null)} initialFocus="view-name" returnFocus={() => rename.current}
          actions={(close) => <>
            <Button onClick={close}>Close</Button>
            {renaming < views.length - 1 && <Button variant="primary" onClick={() => setRenaming(renaming + 1)}>Next view</Button>}
          </>}>
          <Field id="view-name" label="Name" defaultValue={views[renaming]} />
        </Dialog>
      )}
      <Dialog role="alertdialog" title={`Remove ${removing}?`} open={removing !== null} onOpenChange={() => setRemoving(null)} returnFocus={() => list.current}
        actions={(close) => <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="danger" onClick={() => { setViews(views.filter((view) => view !== removing)); setRemoving(null); }}>Remove</Button>
        </>}>
        <p>Its camera position goes. The scene stays as it is.</p>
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
/**
 * A single-line input with no input group, as plain HTML may draw one: refused, it takes the error boundary and
 * its ring moves outside, as a group's does (#254).
 */
function StandaloneInput({ error, disabled }: { error?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="datum-field">
      <label className="datum-field-label" htmlFor={id}>Name</label>
      <input id={id} className="datum-input" defaultValue={error ? '' : 'Ego'} disabled={disabled}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-message` : undefined} />
      {error ? <p id={`${id}-message`} className="datum-field-message" data-tone="error"><strong>Error: </strong>{error}</p> : null}
    </div>
  );
}

/** A field the product checks as it is typed, as a language tag is: a space is refused at once. */
function TypedCheckField() {
  const [tag, setTag] = useState('en');
  return (
    <div data-testid="typed-check-field">
      <Field mono label="Language tag" value={tag} onChange={(event) => setTag(event.target.value)}
        error={tag.includes(' ') ? 'A tag has no spaces, such as en-GB.' : undefined} errorLabel="Error" />
    </div>
  );
}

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

/* --- A field in a language, and a status in its label row (decisions/0051) ------- */

/** Texts in their languages: plain demonstration data. */
const LANG_TEXT = {
  en: 'The braking system stops the vehicle within the stated distance.',
  ja: 'ブレーキシステムは、規定の距離以内で車両を停止させる。',
  de: 'Die Bremsanlage hält das Fahrzeug innerhalb der angegebenen Strecke an.',
  none: 'Stops within the stated distance.',
};

/** Each state forced on the control alone, so the status and mark beside its label keep their own. */
function LanguageFieldMatrix() {
  const c = useCopy();
  const l = c.lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const shown = <Status>{l.shown}</Status>;
  const rows: Array<[string, (state: { force?: string; disabled?: boolean }) => ReactNode]> = [
    ['English', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en} disabled={disabled} data-force={force} />],
    ['Japanese, shown', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language="ja" {...tag} status={shown} defaultValue={LANG_TEXT.ja} disabled={disabled} data-force={force} />],
    ['empty, shown, mark', ({ force, disabled }) => (
      <Field multiline rows={2} label={l.description} language="ja" {...tag} status={shown} disabled={disabled} data-force={force}
        toggletip={<Toggletip label={c.prose.more}>{c.prose.help}</Toggletip>} />
    )],
    ['full tag en-GB', ({ force, disabled }) => <Field label={l.description} language="en-GB" {...tag} defaultValue={LANG_TEXT.en} disabled={disabled} data-force={force} />],
    ['no language', ({ force, disabled }) => <Field multiline rows={2} label={l.description} language={null} {...tag} defaultValue={LANG_TEXT.none} disabled={disabled} data-force={force} />],
    ['read-only, shown', () => <ReadOnlyField label={l.description} language="de" {...tag} status={shown}>{LANG_TEXT.de}</ReadOnlyField>],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: PROSE_STATES.length }} data-testid="language-field-states">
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

/** The label cell of a product's own grid, with a language and a status, in a narrow column where the status drops. */
function LanguageLabelGrid() {
  const c = useCopy();
  const l = c.lang;
  const id = useId();
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  return (
    <div className="wb-surface wb-label-grid" data-testid="language-label-grid">
      <FieldLabel htmlFor={`${id}-en`} language="en" {...tag}>{l.description}</FieldLabel>
      <div className="datum-field"><textarea id={`${id}-en`} className="datum-input" lang="en" defaultValue={LANG_TEXT.en} /></div>
      <FieldLabel htmlFor={`${id}-ja`} language="ja" {...tag} status={<Status>{l.shown}</Status>} statusId={`${id}-ja-status`}>{l.description}</FieldLabel>
      <div className="datum-field"><textarea id={`${id}-ja`} className="datum-input" lang="ja" aria-describedby={`${id}-ja-status`} defaultValue={LANG_TEXT.ja} /></div>
    </div>
  );
}

/* --- An action on a field: at its label row's end, or under it (decisions/0066) ----- */

const FIELD_ACTION_STATES: Array<[string, string | undefined]> = [
  ['rest', undefined], ['hover', 'hover'], ['focus', 'focus'], ['open', 'open'],
];

/**
 * A field with its state forced on the action alone, so the mark, the status and the control keep their own. Open
 * is aria-expanded with no menu, so the cells stay readable; the real menu opens from any cell.
 */
function ForcedFieldAction({ force, part = '.datum-field-label-action', children }: { force?: string; part?: string; children: ReactNode }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const action = own.current?.querySelector(part);
    if (!action) return;
    if (force === 'open') action.setAttribute('aria-expanded', 'true');
    else if (force) action.setAttribute('data-force', force);
  }, [force, part]);
  return <div ref={own}>{children}</div>;
}

/** The menu a language field's action opens: its own commands, then the whole text's, under a heading for it. */
function LanguageFieldMenu({ language }: { language: string }) {
  const l = useCopy().lang;
  const other = language === 'en' ? 'ja' : 'en';
  return (
    <FieldMenu actionLabel={l.actionsFor}>
      <MenuItem id="move">{l.moveTo(languageName(other, l.locale))}</MenuItem>
      <MenuItem id="swap">{l.swapWith(languageName(other, l.locale))}</MenuItem>
      <MenuItem id="remove">{l.removeText(languageName(language, l.locale))}</MenuItem>
      <MenuSeparator />
      <MenuSection title={l.allLanguages}><MenuItem id="all">{l.removeAll}</MenuItem></MenuSection>
    </FieldMenu>
  );
}

function FieldActionMatrix() {
  const c = useCopy();
  const l = c.lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const rows: Array<[string, () => ReactNode]> = [
    ['language field', () => <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en} action={<LanguageFieldMenu language="en" />} />],
    ['mark and status', () => (
      <Field multiline rows={2} label={l.description} language="ja" {...tag} defaultValue={LANG_TEXT.ja} status={<Status>{l.shown}</Status>}
        toggletip={<Toggletip label={c.prose.more}>{c.prose.help}</Toggletip>} action={<LanguageFieldMenu language="ja" />} />
    )],
    ['read-only', () => <ReadOnlyField label={l.description} language="de" {...tag} action={<LanguageFieldMenu language="de" />}>{LANG_TEXT.de}</ReadOnlyField>],
    ['single line, no language', () => <Field label={l.name} defaultValue="Braking is acceptably safe" action={<LanguageFieldMenu language="en" />} />],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: FIELD_ACTION_STATES.length }} data-testid="field-action-states">
      <span />
      {FIELD_ACTION_STATES.map(([state]) => <span key={state} className="wb-matrix-head">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {FIELD_ACTION_STATES.map(([state, force]) => <ForcedFieldAction key={state} force={force}>{render()}</ForcedFieldAction>)}
        </Fragment>
      ))}
    </div>
  );
}

const TEXT_ACTION_STATES: Array<[string, string | undefined, boolean]> = [
  ['rest', undefined, false], ['hover', 'hover', false], ['focus', 'focus', false], ['unavailable', undefined, true], ['unavailable, focus', 'focus', true],
];

/** A product's labels at control size, from the one property the label row and the text action both read (#288). */
const RAISED_LABELS = {
  ['--datum-field-label-size' as string]: 'var(--datum-type-control-size)',
  ['--datum-field-label-line-height' as string]: 'var(--datum-type-control-line-height)',
};

function TextActionMatrix() {
  const l = useCopy().lang;
  const tag = { languageLabel: l.spoken, noLanguageLabel: l.noLanguage };
  const rows: Array<[string, (unavailable: boolean) => ReactNode]> = [
    ['under a field', (unavailable) => (
      <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en}
        action={<LanguageFieldMenu language="en" />} after={<FieldAction unavailable={unavailable} aria-describedby={unavailable ? 'wb-why-language' : undefined}>{l.addLanguage}</FieldAction>} />
    )],
    ['labels at control size', (unavailable) => (
      <div style={RAISED_LABELS}>
        <Field multiline rows={2} label={l.description} language="en" {...tag} defaultValue={LANG_TEXT.en}
          action={<LanguageFieldMenu language="en" />} after={<FieldAction unavailable={unavailable} aria-describedby={unavailable ? 'wb-why-language' : undefined}>{l.addLanguage}</FieldAction>} />
      </div>
    )],
  ];
  return (
    <div className="wb-surface wb-matrix wb-prose-states" style={{ ['--cols' as string]: TEXT_ACTION_STATES.length }} data-testid="text-action-states">
      <span className="datum-visually-hidden" id="wb-why-language">{l.noLanguageToAdd}</span>
      <span />
      {TEXT_ACTION_STATES.map(([state]) => <span key={state} className="wb-matrix-head">{state}</span>)}
      {rows.map(([name, render]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {TEXT_ACTION_STATES.map(([state, force, unavailable]) => (
            <ForcedFieldAction key={state} force={force} part=".datum-field-action">{render(unavailable)}</ForcedFieldAction>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** At the end of a list of groups of fields (#288): one that works, and one whose list cannot grow. */
function FieldActionListStates() {
  return (
    <div className="wb-surface wb-field-list-states">
      <Example caption="adds an item: focus moves into it; Escape while it is empty removes it">
        <FieldActionList testId="field-action-list" />
      </Example>
      <Example caption="the list cannot grow: unavailable, with its reason">
        <FieldActionList max={2} testId="field-action-list-full" />
      </Example>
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

/** A count in a dialog: an Escape the field uses does not also close the dialog (#171). */
function CountInDialog() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(20);
  return (
    <div className="wb-surface wb-row" data-count-demo="">
      <Button onClick={() => setOpen(true)}>Review settings…</Button>
      <Dialog title="Review settings" open={open} onOpenChange={setOpen} actions={(close) => <Button variant="primary" onClick={close}>Done</Button>}>
        <QuantityField label="Findings before I am asked" hint="From 1 to 500" def={COUNT} value={count} onCommit={(next) => { if (next !== null) setCount(next); }} />
      </Dialog>
    </div>
  );
}

export function ComponentsPage({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
  const [camera, setCamera] = useState<'chase' | 'cockpit' | 'free'>('chase');
  return (
    <div className="wb-page">
      <header>
        <h1 className="datum-heading">Components</h1>
        <p>Every component in every documented state. Switch theme, density and copy language in the top bar.</p>
      </header>

      <p className="datum-meta wb-note">
        Hover, pressed and focus columns on this page are forced for display. Use the real controls with mouse and keyboard too.
      </p>

      <ButtonSpecimen />

      <Block title="Field" note="Text entry. Errors carry a text prefix, never colour alone. A value with a unit is a quantity, below. The last two rows are plain HTML: an input with no input group has the same boundary, error colour and ring.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['text', (s) => <Field label="Name" defaultValue="Ego" disabled={s === 'disabled'} />],
            ['invalid', (s) => <Field label="Name" defaultValue="" error="Enter a name." disabled={s === 'disabled'} />],
            ['hint', (s) => <Field label="Name" defaultValue="Ego" hint="Shown in the outliner" disabled={s === 'disabled'} />],
            ['code (mono)', (s) => <Field mono label="Language tag" defaultValue="zh-Hant-TW" disabled={s === 'disabled'} />],
            ['code, read-only', () => <ReadOnlyField mono label="Language tag">zh-Hant-TW</ReadOnlyField>],
            ['plain input, no group', (s) => <StandaloneInput disabled={s === 'disabled'} />],
            ['plain input, invalid', (s) => <StandaloneInput error="Enter a name." disabled={s === 'disabled'} />],
          ]}
        />
        <Example caption="checked as it is typed: an error that comes while the field has focus is said once (#251)">
          <TypedCheckField />
        </Example>
      </Block>

      <Block title="Multi-line field" note="Prose: Field with multiline. It keeps its box, and grows with its text from 3 lines to 10, then scrolls inside the box, so a long text never pushes the hint and the next field out of reach. No resize grip: a box widened by hand would leave its dock. Its first line sits where a single-line field's text sits, so one line is one control tall. Where the browser cannot size a field to its content it keeps 3 lines and scrolls. Below it, FieldLabel as the label cell of a product's own label | field grid: each label's line is on its field's first line, and the mark's hit area stays in the label column.">
        <MultilineMatrix />
        <FieldLabelGrid />
      </Block>

      <Block title="Field in a language" note="A value in a language (decisions/0051): the label shows the primary subtag in capitals after a middle dot, and its name has the code, then the language in the interface's language, from Intl.DisplayNames ('Description EN, English'; 「説明 EN（英語）」). The control has lang. A full tag (en-GB) is in the description only. A value with no language says so and has lang=&quot;&quot;. A Status in the label row, outside the label, at the row's end, is the control's description ('Shown'), not part of its name and not a Tab stop; where the label leaves no room it takes a line of its own. Read-only is text in a group named by its label, not a Tab stop. Below, the label cell of a product's grid with both.">
        <LanguageFieldMatrix />
        <LanguageLabelGrid />
      </Block>

      <Block title="Field action" note="Commands on one field (decisions/0066). At the label row's end, a menu trigger drawn as the mark beside a label is over a control: text.secondary at rest, text.primary on hover, focus and open, a chip 2px round the glyph, the focus ring on the chip's inner edge, and a 24px hit area that ends on the control's top edge. It comes after the mark and the status, in the row and in the Tab order, and is named from the label as it is read ('Actions for Description EN, English'; 「説明 EN（英語）の操作」). Its menu opens below with its end on the trigger's end, above where it does not fit: the field's own commands, then under a separator the whole text's, headed for it. Under a field, a quiet text action for a command that opens something, such as Add a language…: its first letter on the field's edge, the link colour, underlined on hover, its focus ring 1px round the words, its box a list row tall. It is set at the labels' size: with labels raised to control size by --datum-field-label-size it is raised with them. Unavailable, it keeps its Tab stop and says why. Last, a text action at the end of a list of groups of fields, adding an item there (#288): one group gap after the last group, and more space after it than before. Open each menu here; nothing is behind the commands.">
        <FieldActionMatrix />
        <TextActionMatrix />
        <FieldActionListStates />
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

      <Block title="Quantity, a count" note="A count is whole: a fraction is refused as it is typed, and with no unit there is no unit column. In a dialog the first Escape puts the text back and only the next closes the dialog.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['count', (s) => <QuantityField label="Findings" def={COUNT} value={20} disabled={s === 'disabled'} />],
            ['invalid', (s) => <QuantityField label="Findings" def={COUNT} value={20} draft="12.5" disabled={s === 'disabled'} />],
          ]}
        />
        <CountInDialog />
      </Block>

      <Block title="Subject, commit and reference" note="What a panel is about: one active subject, or a selection set named as such. Commit actions say what is pending and stay focusable when unavailable. A reference opens the object that owns the data, in text colour, with an underline, because the accent means selected here. In a heading or a sentence it is inline: the text's own size, weight and line (decisions/0059).">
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
          <Example caption="a reference in a heading and in running text">
            <div data-testid="reference-inline">
              <h4 className="datum-subheading">Details of <ReferenceLink inline onClick={() => {}}>Ego vehicle</ReferenceLink></h4>
              <p style={{ margin: 0 }}>Follows <ReferenceLink inline onClick={() => {}}>Target 2</ReferenceLink> on <ReferenceLink inline mono onClick={() => {}}>road_0412</ReferenceLink>, and
                gives way at <ReferenceLink inline onClick={() => {}}>the crossing in front of the station&apos;s north entrance</ReferenceLink>.</p>
            </div>
          </Example>
        </div>
        <Matrix
          rows={[
            ['reference', (s) => <ReferenceLink disabled={s === 'disabled'}>Target 2</ReferenceLink>],
            ['inline', (s) => <span>Follows <ReferenceLink inline disabled={s === 'disabled'}>Target 2</ReferenceLink></span>],
          ]}
        />
      </Block>

      <ExternalLinkSpecimen />

      <CodeBlockSpecimen />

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

      <ChoiceFieldSpecimen />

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

      <SelectSpecimen />

      <ListSpecimen />

      <TreeSpecimen fixture={fixture} />

      <TableSpecimen fixture={fixture} />
      <TableLinksSpecimen />
      <TableHelpSpecimen />
      <TableListSpecimen fixture={fixture} />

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

      <Block title="Diagram canvas" note="A node-and-connector diagram draws its own text, because the text belongs to its node and moves with it. Ground surface.canvas, outlines and connectors line.control, text text.primary; selected (a double outline, so it never rests on colour alone), focused, hovered and status stay four separate things. Strokes keep 1px on screen at every zoom; shapes, text and arrowheads scale. Scroll pans on both axes, Ctrl or ⌘ with the wheel and a pinch zoom about the pointer, drag pans, arrows move between nodes as in a tree, Shift+1 fits, Shift+2 fits the selection, Shift+0 is 100%. A term of the glossary has a quiet 1px line in text.secondary, 2px in text.primary under the pointer, and its definition opens after 300 ms at the term; in the Diagram workspace composition, the node's details list the same definitions. A demonstration renderer over plain fixture geometry.">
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
        <div className="wb-examples">
          {([['en', ['Could not copy the setup for Claude Code.', 'The setup for Claude Code was copied.']], ['ja', ['Claude Code の設定をコピーできませんでした。', 'その他の MCP クライアントの設定をコピーしました。']]] as const).map(([lang, [bad, good]]) => (
            <Example key={lang} caption={lang === 'en' ? 'wrapped: the glyph stays on the first line' : '日本語'}>
              <div className="wb-surface wb-row" lang={lang} data-status-wrapped={lang}>
                {(['neutral', 'success', 'warning', 'error', 'info'] as const).map((tone) => (
                  <div key={tone} style={{ inlineSize: '10rem' }}><Status tone={tone}>{tone === 'error' ? bad : good}</Status></div>
                ))}
              </div>
            </Example>
          ))}
        </div>
      </Block>

      <ProgressBarSpecimen />

      <StepsSpecimen />

      <TimeSeriesChartSpecimen />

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

      <Block title="Menu" note="Commands and options in a popup. One surface for every overlay: the panel surface, with a control boundary and the overlay radius. Checked items carry a mark in a reserved column, and once any item has an icon every label leaves its room, so labels still share one start. Arrow keys and typeahead move; Escape closes and returns focus to the trigger. An unavailable item has no line under it: chosen, or rested on, its reason shows beside the menu, level with it, and the menu stays open; the first Escape closes the reason.">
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
          <span className="wb-matrix-head">note and icon</span>
          <StaticMenu><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
          <StaticMenu force="hover"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
          <StaticMenu force="hover active"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
          <StaticMenu force="focus"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
          <StaticMenu><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems" disabled>Hide this kind</StaticItem></StaticMenu>
          <span className="wb-matrix-head">submenu open; standing note</span>
          <StaticMenu><StaticItem submenu="open">Export</StaticItem></StaticMenu>
          <span />
          <span />
          <StaticMenu force="focus"><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
          <StaticMenu><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
        </div>
        <div className="wb-examples">
          <Example caption="Some items with an icon: every label leaves its room, so labels share one start">
            <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-icons="some">
              <StaticMenu>
                <StaticItem icon={<Copy aria-hidden="true" />} shortcut="Ctrl+D">Duplicate</StaticItem>
                <StaticItem shortcut="Ctrl+V" disabled>Paste</StaticItem>
                <StaticItem submenu="closed">Move to</StaticItem>
                <hr className="datum-menu-separator" />
                <StaticItem icon={<Trash2 aria-hidden="true" />} danger>Delete…</StaticItem>
              </StaticMenu>
            </div>
          </Example>
          <Example caption="Check marks and an icon: the check column first, then the icon's">
            <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-icons="checks">
              <StaticMenu>
                <div className="datum-menu-heading">Panels</div>
                <StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem>
                <StaticItem role="menuitemcheckbox" checked={false}>Inspector</StaticItem>
                <StaticItem role="menuitemcheckbox" checked icon={<PanelBottom aria-hidden="true" />}>Bottom dock</StaticItem>
              </StaticMenu>
            </div>
          </Example>
          <Example caption="Items with a note: two lines, at least a control tall, the icon, shortcut and marks on the first line">
            <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-notes="">
              <StaticMenu>
                <StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems" force="focus">Hide this kind</StaticItem>
                <StaticItem icon={<Copy aria-hidden="true" />} note="With its 4 children" shortcut="Ctrl+D">Duplicate</StaticItem>
                <StaticItem submenu="closed" note="SVG, PNG or PDF">Export</StaticItem>
                <hr className="datum-menu-separator" />
                <StaticItem icon={<Trash2 aria-hidden="true" />} danger>Delete…</StaticItem>
              </StaticMenu>
            </div>
          </Example>
          <Example caption="A note that is an address: mono, breaking anywhere, at the menu's widest (24rem)">
            {/* The menu's own surface, standing in the page, so its widest is the one a popup has. */}
            <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-address="">
              <StaticMenu>
                <StaticItem note={EVIDENCE_LONG} noteMono force="focus">Open evidence 1</StaticItem>
                <StaticItem note="https://example.org/r/0412" noteMono>Open evidence 2</StaticItem>
                <hr className="datum-menu-separator" />
                <StaticItem>Add Context</StaticItem>
              </StaticMenu>
            </div>
          </Example>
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

      <Block title="Popover" note="Anchored and non-modal, and it can hold controls. Focus moves in and returns to the trigger; Escape or a click outside closes it. Its description, a sentence or two drawn first, is read as focus moves in.">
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
          <Popover label="Read-only" trigger={<Button>Read-only</Button>}
            description="Another window has this case open, so changes here are not kept. Close it there to edit here.">
            {(close) => <div><Button onClick={close}>Close</Button></div>}
          </Popover>
          <div className="datum-popover wb-static-overlay" lang="ja" data-testid="popover-ja" style={{ inlineSize: '14rem' }}>
            <div className="datum-popover-content">
              <p>このケースは別のウィンドウで開いているため、ここでの変更は保存されません。</p>
              <div><Button>閉じる</Button></div>
            </div>
          </div>
        </div>
      </Block>

      <Block title="Dialog" note="Modal: focus is held inside, and returns to what opened it. An alert dialog is for a consequence that needs a decision: it starts on the safe choice, and clicking away does not dismiss it. A dialog can name what it starts on, and where focus goes when what opened it has gone. What a button in it did is said beside the button, and moves nothing (decisions/0060). Prefer a popover, or undo, where work need not stop.">
        <div className="wb-surface"><DialogDemo /></div>
        <DialogFocusDemo />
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
          <div className="datum-dialog wb-static-overlay" data-testid="dialog-results">
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">Review packet for G3</h3>
              <div className="datum-dialog-body">
                <p>In the body, beside the button; a long one wraps there.</p>
                <div className="datum-action-row">
                  <Button>Copy address</Button>
                  <span className="datum-action-result"><Status tone="error">Could not copy. Select the address and copy it yourself.</Status></span>
                </div>
                <p>In the actions, before the buttons.</p>
              </div>
              <div className="datum-dialog-actions">
                <span className="datum-action-result"><Status tone="success">Packet copied.</Status></span>
                <div className="datum-action-row"><Button>Save packet…</Button><Button>Copy packet</Button><Button variant="primary">Close</Button></div>
              </div>
            </div>
          </div>
          <div className="datum-dialog wb-static-overlay" data-testid="dialog-subheadings">
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">About this scenario</h3>
              <div className="datum-dialog-body">
                <h4 className="datum-subheading">Contents</h4>
                <p>Three vehicles and one pedestrian.</p>
                <h4 className="datum-subheading">Map</h4>
                <p>Shibuya station area.</p>
                <p>The scenario keeps its own copy.</p>
              </div>
              <div className="datum-dialog-actions"><Button variant="primary">Close</Button></div>
            </div>
          </div>
          <div className="datum-dialog wb-static-overlay" lang="ja" data-testid="dialog-ja">
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">「ブレーキ制御ケース」への変更の保存を許可しますか？</h3>
              <div className="datum-dialog-body"><p>保存していない変更は、このレビューを閉じると復元できません。内容を確認してから保存してください。</p>
                <Field label="名前" defaultValue="ブレーキ制御/前輪" errorLabel="エラー" error="この名前には、ファイル名に使用できない文字が含まれています。別の文字に置き換えてください。" /></div>
              <div className="datum-dialog-actions"><Button>キャンセル</Button><Button variant="primary">許可</Button></div>
            </div>
          </div>
          {/* A 320px window's dialog: the table scrolls in its own scroller, and the title and the actions keep the dialog's width. */}
          <div className="datum-dialog wb-static-overlay" data-testid="dialog-table" style={{ inlineSize: '17rem' }}>
            <div className="datum-dialog-content">
              <h3 className="datum-dialog-title">The file was not imported</h3>
              <div className="datum-dialog-body">
                <p>Nothing in the case has changed. Correct the lines below and import the file again.</p>
                <div style={{ overflow: 'auto' }}>
                  <Table label="Refused lines" columns={REFUSED_COLUMNS} rows={REFUSED} getRowId={(r) => r.id} selected={null} onSelect={() => {}} />
                </div>
              </div>
              <div className="datum-dialog-actions"><Button>Choose another file</Button><Button variant="primary">Close</Button></div>
            </div>
          </div>
        </div>
      </Block>

      <NoticeSpecimen />

      <ToggletipSpecimen />

      <ConsequencePopoverSpecimen />

      <SplitterAndRailSpecimen />

      <WorkspaceSpecimen fixture={fixture} />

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
          <Example caption="refused or failed: the shape and the words take the status colour">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage tone="error">Layout failed: G4 links to itself</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="done, with a loss: a warning that can be undone">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage tone="warning" action={{ label: 'Undo', tabIndex: -1 }}>Moved G3: 2 links were dropped</StatusBarMessage><span>SACM 2.3</span></StatusBar>
          </Example>
          <Example caption="news while an edit can still be undone: the action names the edit">
            <StatusBar><Status tone="success">Saved</Status><StatusBarMessage action={{ label: 'Undo statement change', tabIndex: -1 }}>Agent filed a finding on G3</StatusBarMessage><span>SACM 2.3</span></StatusBar>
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
        <div className="wb-frame" lang="ja" data-statusbar-tone="" style={{ inlineSize: 'min(100%, 20rem)', marginBlockStart: 'var(--datum-space-16)' }}>
          <p className="wb-matrix-head" lang="en" style={{ margin: 0, padding: 'var(--datum-space-8) var(--datum-space-12)' }}>320px wide, Japanese: a long failure wraps clear of its shape</p>
          <StatusBar>
            <Status tone="success">保存済み</Status>
            <StatusBarMessage tone="error" action={{ label: '記述の変更を元に戻す', tabIndex: -1 }}>レイアウトに失敗しました：G4 が自分自身にリンクしているため、配置を決められません</StatusBarMessage>
          </StatusBar>
        </div>
      </Block>

      <Block title="Panel and section" note="The title names the region, or the object it shows, as a subject with its kind: one semibold anchor per region, the subject at heading size and a region's name at prose size. The body scrolls; the footer stays. No rule under the header: the title and spacing separate it. Section headings sit between the title and the labels, a size and a weight above the labels they head, and a later section owns the rule between two. A section is a heading holding a disclosure button; a toggletip after its title is beside the heading, never toggles it, and stays after the last word when the title wraps (decisions/0041). Parts that do not collapse have a subheading: the same size and weight, with a rule above each one after the first (decisions/0059).">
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
          <div className="wb-surface" style={{ padding: 'var(--datum-space-16)' }} data-testid="subheadings">
            <h3 className="datum-subheading">First subheading</h3>
            <p style={{ margin: 0 }}>What the first part says.</p>
            <h3 className="datum-subheading">Second subheading: a long one wraps, and the rule above it stays whole</h3>
            <p style={{ margin: 0 }}>What the second part says.</p>
            <section>
              <h3 className="datum-subheading">Third, in a section element of its own</h3>
              <p style={{ margin: 0 }}>What the third part says.</p>
            </section>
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
