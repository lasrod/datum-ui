import { ArrivalDemo } from '../components/arrival-mark/ArrivalDemo';
import { FindDemo } from '../components/search-field/FindDemo';
import { CaretDemo } from '../components/field/CaretDemo';
import { useState } from 'react';
import { ChangedText, PropertyGrid, ReviewMark, QuantityField, QuantityRow, type QuantityDef, type QuantityValue } from '@assurance-forge/datum-react';
import { Block } from '../lib/specimen';
import { useCopy } from '../lib/copy';
import { ReorderDemo } from '../components/list/ReorderDemo';
import { WorkUnitsDemo } from '../components/table/TableGroupsSpecimen';
import { AwayGoalSpecimen } from '../lib/awayGoal';
import { GuidelinePickerSpecimen } from '../lib/guidelinePicker';
import { UsePatternSpecimen } from '../lib/usePattern';
import { DiagramWorkspace } from '../lib/diagramDemo';
import { CameraControls, PlaybackStrip, SimProvider, StartupPanel, Telemetry, TelemetryCharts } from '../lib/parts';
import { Inspector, StudioProvider } from '../lib/studio';
import { CentreHeaderExample, LongDialogExample } from '../shared/SharedExamples';
import { PlacementSpecimen } from '../components/toolbar/PlacementSpecimen';

const METRES: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
const STATION: QuantityDef = { unit: 'm', displayDecimals: 3, step: 1 };
const DEGREES: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };
const SPEED: QuantityDef = { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 };

/** Metres, degrees and km/h on one set of tracks, in every state that could move them. */
function QuantityGroup() {
  const c = useCopy();
  const [drafts, setDrafts] = useState<Record<string, string | undefined>>({ pending: '45', invalid: '140' });
  const field = (key: string, label: string, def: QuantityDef, value: number | null | QuantityValue) => (
    <div className="datum-property-row" key={key}>
      <dt>{label}</dt>
      <dd>
        <QuantityField label={label} hideLabel def={def} value={value} draft={drafts[key]} errorLabel={c.error} pendingLabel={c.notApplied} describeProblem={c.problems}
          onDraftChange={(text) => setDrafts((current) => ({ ...current, [key]: text }))} />
      </dd>
    </div>
  );
  return (
    <PropertyGrid data-quantity-group="">
      {field('s', c.sAlong, STATION, 1204.375)}
      <QuantityRow label={c.sAlong} def={STATION} value={1588.93} />
      {field('t', c.tLateral, METRES, -1.25)}
      <QuantityRow label={c.tLateral} def={METRES} value={-1.179} />
      <QuantityRow label={c.tLateral} def={METRES} value={0} />
      <QuantityRow label={c.alt} def={METRES} value={null} missingLabel={c.noValue} />
      {field('heading', c.heading, DEGREES, 87.5)}
      <QuantityRow label={c.heading} def={DEGREES} value={267.5} />
      {field('speed', c.setSpeed, SPEED, 50)}
      {field('pending', c.setSpeed, SPEED, 50)}
      {field('invalid', c.setSpeed, SPEED, 50)}
      {field('mixed', c.setSpeed, SPEED, { state: 'mixed' })}
      <QuantityRow label={c.observedSpeed} def={{ unit: 'km/h', displayDecimals: 1 }} value={35.9} />
      <QuantityRow label={c.acceleration} def={{ unit: 'm/s²', displayDecimals: 2 }} value={-1.34} />
    </PropertyGrid>
  );
}

/** A dock at a size: the charts take what is left after tabs, headers and the time line. */
function TelemetryDock({ width, height }: { width: string; height: string }) {
  return (
    <div className="wb-surface" style={{ inlineSize: width, maxInlineSize: '100%', blockSize: height, padding: 'var(--datum-space-8) var(--datum-space-12)', overflow: 'auto' }}>
      <TelemetryCharts layout="auto" fill />
    </div>
  );
}

export function CompositionsPage() {
  const c = useCopy();
  return (
    <div className="wb-page">
      <header lang="en">
        <h1 className="datum-heading">Compositions</h1>
        <p>
          Components working together. These are where alignment, shared edges and keyboard flow are actually tested —
          a component that looks right alone can still break here.
        </p>
      </header>

      <Block title="Playback strip" id="playback-strip" group="Playback and telemetry" note="State, simulation time, speed and the actions on them in one strip. Press Play: the clock runs, its width does not change. Tab reaches the buttons once (arrow keys inside), then the speed selector.">
        <div className="wb-surface"><PlaybackStrip /></div>
      </Block>

      <Block title="Camera modes + Recenter" id="camera-modes" group="Playback and telemetry" note="Chase / Cockpit / Free are exclusive modes; Recenter is an action that sits alongside them, not inside the group. The second copy shows the controls with no camera behind them: they stay, and say why.">
        <div className="wb-surface wb-row"><CameraControls /><CameraControls unavailable={c.cameraUnavailable} /></div>
      </Block>

      <Block title="Review a measurement" id="review-a-measurement" group="Editing and review" note="A value in the report needs checking against the test log. Press the dotted word to see why.">
        <div className="wb-surface wb-row">
          {c.lang.locale === 'ja'
            ? <span>報告書によると、車は<ReviewMark explanation="記録にこの距離がありません。">18 m</ReviewMark>で停止しました。</span>
            : <span>The report says the car stopped in <ReviewMark explanation="This distance is missing from the test log.">18 m</ReviewMark>.</span>}
        </div>
      </Block>

      <Block title="Reference a measurement point" id="reference-a-measurement-point" group="Editing and review" note="Choose a point by name to insert its code in the notes.">
        <CaretDemo />
      </Block>

      <Block title="Find and its results" id="find-and-its-results" group="Editing and review" note="A search field over a list whose selection waits for a press: Enter in the field opens the first result, ↓ goes to the results and ↑ on the first comes back. The arrows move the focus only; Enter, Space or a click opens, and the opened row stays marked. As narrow as a side dock, and wider.">
        <div className="wb-examples">
          <FindDemo width="280px" />
          <FindDemo width="420px" />
        </div>
      </Block>

      <Block title="Work units in groups" id="work-units-in-groups" group="Editing and review" note="A register whose records stand in groups, in a dock's body, with the selected work unit beside it. One table and one Tab stop: the arrows go through every group, and a group's row is read on the way and selects nothing. The button selects a work unit in another group and brings it into view, below the column headings and its group's row; the focus stays on the button.">
        <WorkUnitsDemo />
      </Block>

      <Block title="Waypoint order" id="waypoint-order" group="Editing and review" note="Keep the start fixed. Drag a grip, use Alt+↑ or Alt+↓, or select a stop and press Move up or Move down.">
        <ReorderDemo />
      </Block>

      <Block title="Proposed correction" id="proposed-correction" group="Editing and review" note="Compare the report with the test log before accepting a new distance.">
        <div className="wb-surface wb-row">
          {c.lang.locale === 'ja'
            ? <span>車は<ChangedText change="removed" spokenLabel="削除：">18 m</ChangedText> <ChangedText change="added" spokenLabel="追加：">21 m</ChangedText>で停止しました。</span>
            : <span>The car stopped in <ChangedText change="removed" spokenLabel="Removed:">18 m</ChangedText> <ChangedText change="added" spokenLabel="Added:">21 m</ChangedText>.</span>}
        </div>
      </Block>

      <Block title="Findings that arrive" id="findings-that-arrive" group="Editing and review" note="A count in a list marks that it has just changed. The selected row keeps its surface, and nothing in the row moves. The buttons stand in for what would file a finding.">
        <ArrivalDemo />
      </Block>

      <Block title="Quantity group" id="quantity-group" group="Editing and review" note="Metres, degrees and km/h in one group: positive, negative, zero and missing, read-only and editable, pending and invalid. Labels share a start, values an end, and units a column sized for the group. The second copy is a narrow panel, where the label stacks over the value and those relationships hold. Edit any field: nothing around it moves.">
        <div className="wb-grid-2">
          <div className="wb-surface" data-quantity-panel="wide" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start', containerType: 'inline-size' }}><QuantityGroup /></div>
          <div className="wb-surface" data-quantity-panel="narrow" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start', inlineSize: '17rem', containerType: 'inline-size' }}><QuantityGroup /></div>
        </div>
      </Block>

      <Block title="Telemetry at dock sizes" id="telemetry-at-dock-sizes" group="Playback and telemetry" note="The same three charts in regions of different sizes, on one clock. Enlarging the region enlarges the plots. Headers, the time line and the axis take what they need first, and the plots take the rest, down to a minimum of 3.5rem: two value ticks and the time labels. Below the room for full headers they fold to one line, and below the width for a row they stack.">
        <SimProvider>
          <TelemetryDock width="56rem" height="9rem" />
          <TelemetryDock width="56rem" height="13rem" />
          <TelemetryDock width="56rem" height="22rem" />
          <TelemetryDock width="24rem" height="22rem" />
          <TelemetryDock width="24rem" height="16rem" />
        </SimProvider>
      </Block>

      <Block title="Live telemetry" id="live-telemetry" group="Playback and telemetry" note="One simulation clock drives the strip, the charts and the values. Press Play to stream; pause to study. Hover or arrow-key any chart and the cursor marks the same moment in all three, with the values at that moment in each header. Stacked charts share the bottom time axis; there is never a second y-axis.">
        <SimProvider>
          <div className="wb-surface"><PlaybackStrip /></div>
          <div className="wb-grid-2">
            <div className="wb-surface" style={{ padding: 'var(--datum-space-12)' }}><TelemetryCharts /></div>
            <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start' }}><Telemetry /></div>
          </div>
        </SimProvider>
      </Block>

      <Block title="Startup" id="startup" group="Whole windows" note="Simulation Studio starting: overall progress with its step in text, each step's state as shape plus word, and a polite announcement when the step changes. A failure stops the bar in the error colour and says what failed and what to do.">
        <div className="wb-grid-2">
          <div className="wb-surface"><StartupPanel /></div>
          <div className="wb-surface"><StartupPanel failed /></div>
        </div>
      </Block>

      <Block title="Diagram workspace" id="diagram-workspace" group="Whole windows" note="Assurance Forge's arrangement with plain fixture data: a menu bar on the frame, and a Workspace whose start dock stacks the cases above the outline, with the diagram, the selected node's details and its problems. Drag the seam between the two stacked views, hide either from its own header, and bring it back from the rail it leaves. The View menu's Panels ask the workspace which views show and tell it to show or hide one, so they stay right when the window narrows and the views become tabs; the other commands have nothing behind them, and the status bar says so. The outline and the canvas share one selection, so the outline is the canvas's parallel structure. Scroll pans, Ctrl or ⌘ with the wheel zooms, arrows move between nodes, Shift+1 fits.">
        <DiagramWorkspace />
      </Block>

      <Block title="Choosing from a long list" id="choosing-from-a-long-list" group="Dialogs and choices" note="Assurance Forge's Add an away goal dialog, as it opens, with plain fixture data: a hint, which alone is the dialog's description so the table is not read out as it opens, then a module from a list of twelve, a filter beside it, and the goals that match in a table. All modules is set apart from the modules by a rule. A module with nothing to cite stays in the list, and says why on a line under its name that a keyboard reaches; choosing it does nothing. A goal cited here already stays in the table, drawn unavailable, and says why on hover, on keyboard focus and on Enter; chosen, Add says it too (#298). A module name too long for the field ends in an ellipsis, and shows whole in a tooltip on hover and keyboard focus. The same dialog opens from the Diagram workspace's Edit menu, where Add has nothing behind it.">
        <div className="wb-surface wb-row"><AwayGoalSpecimen /></div>
      </Block>

      <Block title="One choice from a long list" id="one-choice-from-a-long-list" group="Dialogs and choices" note="Assurance Forge's finding dialog, with plain fixture data: a finding cites one guideline, and this one cited several before that rule, so none is chosen for the person. The guidelines are one radio list across the passes of a review, each pass a group under its heading, filtered by typing; one Tab stop, and the arrows cross the passes. A pass with no match is left out; the chosen guideline stays while it does not match, so a choice is never hidden. A retired guideline stays in the list, drawn unavailable, and says why. The list's radios start where the filter field does, and their focus rings stay whole at the scroll area's edges. The second copy is filtered to nothing, and says so in one sentence. Save has nothing behind it.">
        <div className="wb-surface wb-row" style={{ alignItems: 'flex-start' }}>
          <GuidelinePickerSpecimen />
          <GuidelinePickerSpecimen filter="brake" />
        </div>
      </Block>

      <Block title="Questions with no answer yet" id="questions-with-no-answer-yet" group="Dialogs and choices" note="Assurance Forge's Use pattern dialog, with plain fixture data: each optional element of a pattern asks whether to include it, and neither answer is chosen for the person. Each question is a segmented control with no value, required, and described by the statement it is about. Unanswered stays neutral: the control's box, as every segmented control has. Apply marks the questions still open as invalid, with the error boundary and a prefixed message, moves focus to the first, and says how many are open; an answer clears its own error. The second copy is after an Apply with two questions open. Apply has nothing behind it.">
        <div className="wb-surface wb-row">
          <UsePatternSpecimen />
          <UsePatternSpecimen answered={{ G4: 'include' }} applied />
        </div>
      </Block>

      <Block title="Inspector" id="inspector" group="Editing and review" note="The selected object, its sections and its commit actions. The left one is a working state: edit a value and Revert and Apply become available. The right one is a deliberate error fixture: the lane width entry is outside the fixture's range, so Apply is unavailable and the field says what to enter. Values and units align across sections because every grid shares the same column template.">
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ blockSize: '30rem', display: 'grid' }}><SimProvider><StudioProvider><Inspector /></StudioProvider></SimProvider></div>
          <div className="wb-surface" style={{ blockSize: '30rem', display: 'grid' }}><SimProvider><StudioProvider fixture="validation"><Inspector /></StudioProvider></SimProvider></div>
        </div>
      </Block>

      <Block title="Live values" id="live-values" group="Playback and telemetry" note="Updates every frame; the columns stay still.">
        <div className="wb-grid-2">
          <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', alignSelf: 'start' }}>
            <Telemetry />
          </div>
        </div>
      </Block>

      <PlacementSpecimen />
      <CentreHeaderExample />
      <LongDialogExample />
    </div>
  );
}
