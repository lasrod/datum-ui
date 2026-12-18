import { Fragment, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { CircleStop, Pause, Play, RotateCcw } from 'lucide-react';
import {
  Button,
  CommitBar,
  ListBox,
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
  TimeContext,
  Toggletip,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  type QuantityDef,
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
import { FieldSpecimen } from '../components/field/FieldSpecimen';
import { CheckboxSpecimen } from '../components/checkbox/CheckboxSpecimen';
import { QuantitySpecimen, WIDTH, SPEED } from '../components/quantity/QuantitySpecimen';
import { UnavailableWithAReasonSpecimen } from '../components/unavailable-with-a-reason/UnavailableWithAReasonSpecimen';
import { SegmentedControlSpecimen } from '../components/segmented-control/SegmentedControlSpecimen';
import { TabsSpecimen } from '../components/tabs/TabsSpecimen';
import { MenuSpecimen } from '../components/menu/MenuSpecimen';
import { MenuBarSpecimen } from '../components/menu-bar/MenuBarSpecimen';
import { ContextMenuSpecimen } from '../components/context-menu/ContextMenuSpecimen';
import { TooltipSpecimen } from '../components/tooltip/TooltipSpecimen';
import { PopoverSpecimen } from '../components/popover/PopoverSpecimen';
import { DialogSpecimen } from '../components/dialog/DialogSpecimen';

const HEADING: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };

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

export function ComponentsPage({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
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

      <FieldSpecimen />

      <QuantitySpecimen />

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

      <CheckboxSpecimen />

      <UnavailableWithAReasonSpecimen />

      <SegmentedControlSpecimen />

      <ChoiceFieldSpecimen />

      <TabsSpecimen />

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

      <MenuSpecimen />

      <MenuBarSpecimen />

      <ContextMenuSpecimen />

      <TooltipSpecimen />

      <PopoverSpecimen />

      <DialogSpecimen />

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
