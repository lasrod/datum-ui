import { useId } from 'react';
import { CircleStop, Pause, Play, RotateCcw } from 'lucide-react';
import {
  Button,
  ListBox,
  SegmentedControl,
  Status,
  StatusBar,
  StatusBarSpacer,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
} from '@assurance-forge/datum-react';

import { DiagramLive, DiagramMatrix, DiagramZooms } from '../lib/diagramDemo';
import { Block } from '../lib/specimen';
import { TableHelpSpecimen, TableLinksSpecimen, TableSpecimen, TableUnavailableSpecimen, tableCell } from '../components/table/TableSpecimen';
import { TableListSpecimen } from '../components/table/TableListSpecimen';
import { TableGroupsSpecimen } from '../components/table/TableGroupsSpecimen';
import { TableFitSpecimen } from '../components/table/TableFitSpecimen';
import { TreeSpecimen, treeCell } from '../components/tree/TreeSpecimen';
import { SelectSpecimen } from '../components/select/SelectSpecimen';
import { ChoiceFieldSpecimen } from '../components/choice-field/ChoiceFieldSpecimen';
import { NoticeSpecimen } from '../components/notice/NoticeSpecimen';
import { ConsequencePopoverSpecimen } from '../components/consequence-popover/ConsequencePopoverSpecimen';
import { ToggletipSpecimen } from '../components/toggletip/ToggletipSpecimen';
import { StepsSpecimen } from '../components/steps/StepsSpecimen';
import { ListSpecimen } from '../components/list/ListSpecimen';
import { SplitterAndRailSpecimen } from '../components/splitter-and-rail/SplitterAndRailSpecimen';
import { ProgressBarSpecimen } from '../components/progress-bar/ProgressBarSpecimen';
import { TimeSeriesChartSpecimen } from '../components/time-series-chart/TimeSeriesChartSpecimen';
import { WorkspaceSpecimen } from '../components/workspace/WorkspaceSpecimen';
import { ButtonSpecimen } from '../components/button/ButtonSpecimen';
import { CodeBlockSpecimen } from '../components/code-block/CodeBlockSpecimen';
import { DisclosureListSpecimen } from '../components/disclosure-list/DisclosureListSpecimen';
import { ArrivalMarkSpecimen } from '../components/arrival-mark/ArrivalMarkSpecimen';
import { ChangedTextSpecimen } from '../components/changed-text/ChangedTextSpecimen';
import { DocumentBlockSpecimen } from '../components/document-block/DocumentBlockSpecimen';
import { DownloadLinkSpecimen } from '../components/download-link/DownloadLinkSpecimen';
import { ExternalLinkSpecimen } from '../components/external-link/ExternalLinkSpecimen';
import { SearchFieldSpecimen } from '../components/search-field/SearchFieldSpecimen';
import { MarkedTextSpecimen } from '../components/marked-text/MarkedTextSpecimen';
import { FieldSpecimen } from '../components/field/FieldSpecimen';
import { CheckboxSpecimen } from '../components/checkbox/CheckboxSpecimen';
import { RadioSpecimen } from '../components/radio/RadioSpecimen';
import { QuantitySpecimen } from '../components/quantity/QuantitySpecimen';
import { UnavailableWithAReasonSpecimen } from '../components/unavailable-with-a-reason/UnavailableWithAReasonSpecimen';
import { SegmentedControlSpecimen } from '../components/segmented-control/SegmentedControlSpecimen';
import { TabsSpecimen } from '../components/tabs/TabsSpecimen';
import { MenuSpecimen } from '../components/menu/MenuSpecimen';
import { MenuBarSpecimen } from '../components/menu-bar/MenuBarSpecimen';
import { ContextMenuSpecimen } from '../components/context-menu/ContextMenuSpecimen';
import { TooltipSpecimen } from '../components/tooltip/TooltipSpecimen';
import { PopoverSpecimen } from '../components/popover/PopoverSpecimen';
import { DialogSpecimen } from '../components/dialog/DialogSpecimen';
import { SubjectCommitAndReferenceSpecimen } from '../components/subject-commit-and-reference/SubjectCommitAndReferenceSpecimen';
import { StatusSpecimen } from '../components/status/StatusSpecimen';
import { PropertyGridSpecimen } from '../components/property-grid/PropertyGridSpecimen';
import { StatusBarButtonSpecimen } from '../components/status-bar-button/StatusBarButtonSpecimen';
import { StatusBarMessageSpecimen } from '../components/status-bar-message/StatusBarMessageSpecimen';
import { PanelAndSectionSpecimen } from '../components/panel-and-section/PanelAndSectionSpecimen';

export function ComponentsPage({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
  const groupLabel = useId();
  return (
    <div className="wb-page">
      <header lang="en">
        <h1 className="datum-heading">Components</h1>
        <p>Every component in every documented state. Switch theme, density and copy language in the top bar.</p>
      </header>

      <p className="datum-meta wb-note" lang="en">
        Hover, pressed and focus columns on this page are forced for display. Use the real controls with mouse and keyboard too.
      </p>

      <ButtonSpecimen />

      <FieldSpecimen />

      <SearchFieldSpecimen />

      <QuantitySpecimen />

      <SubjectCommitAndReferenceSpecimen />

      <ExternalLinkSpecimen />

      <DownloadLinkSpecimen />

      <CodeBlockSpecimen />

      <ChangedTextSpecimen />
      <MarkedTextSpecimen />
      <ArrivalMarkSpecimen />
      <DocumentBlockSpecimen />

      <DisclosureListSpecimen />

      <CheckboxSpecimen />

      <RadioSpecimen />

      <UnavailableWithAReasonSpecimen />

      <SegmentedControlSpecimen />

      <ChoiceFieldSpecimen />

      <TabsSpecimen />

      <SelectSpecimen />

      <ListSpecimen fixture={fixture} />

      <TreeSpecimen fixture={fixture} />

      <TableSpecimen fixture={fixture} />
      <TableLinksSpecimen />
      <TableHelpSpecimen />
      <TableUnavailableSpecimen />
      <TableGroupsSpecimen fixture={fixture} />
      <TableFitSpecimen fixture={fixture} />
      <TableListSpecimen fixture={fixture} />

      <Block title="Selection and focus" id="selection-and-focus" group="Lists and tables" note="Only one thing has focus at a time, so each cell here shows one control in one state. The ring stays on the outline and the active edge shows just inside it, so a focused selection is one clean rectangle that still reads as selected. Compare the cells at real size.">
        <div className="wb-surface wb-matrix wb-states" style={{ ['--cols' as string]: 4 }}>
          <span />
          <span className="wb-matrix-head" lang="en">hover</span>
          <span className="wb-matrix-head" lang="en">selected</span>
          <span className="wb-matrix-head" lang="en">focused</span>
          <span className="wb-matrix-head" lang="en">selected + focused</span>
          <span className="wb-matrix-head" lang="en">list</span>
          <div data-force="hover"><ListBox label="Hover" value={null} onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <ListBox label="Selected" value="a" onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} />
          <div data-force="focus"><ListBox label="Focused" value={null} onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <div data-force="focus"><ListBox label="Selected and focused" value="a" onChange={() => {}} items={[{ value: 'a', label: 'Ego vehicle', meta: 'Vehicle' }]} /></div>
          <span className="wb-matrix-head" lang="en">tree</span>
          <div data-force="hover">{treeCell('Hover', null)}</div>
          {treeCell('Selected', 'a')}
          <div data-force="focus">{treeCell('Focused', null)}</div>
          <div data-force="focus">{treeCell('Selected and focused', 'a')}</div>
          <span className="wb-matrix-head" lang="en">table row</span>
          {tableCell('Hover', false, 'hover')}
          {tableCell('Selected', true)}
          {tableCell('Focused', false, 'focus')}
          {tableCell('Selected and focused', true, 'focus')}
          <span className="wb-matrix-head" lang="en">tab</span>
          <div className="datum-tabs" role="tablist" aria-label="Hover" data-force="hover"><button type="button" role="tab" className="datum-tab" aria-selected="false">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Selected"><button type="button" role="tab" className="datum-tab" aria-selected="true">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Focused" data-force="focus"><button type="button" role="tab" className="datum-tab" aria-selected="false">Telemetry</button></div>
          <div className="datum-tabs" role="tablist" aria-label="Selected and focused" data-force="focus"><button type="button" role="tab" className="datum-tab" aria-selected="true">Telemetry</button></div>
          <span className="wb-matrix-head" lang="en">segment</span>
          <div data-force="hover"><SegmentedControl legend="Hover" value="b" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div><SegmentedControl legend="Selected" value="a" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div data-force="focus"><SegmentedControl legend="Focused" value="b" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
          <div data-force="focus"><SegmentedControl legend="Selected and focused" value="a" onChange={() => {}} options={[{ value: 'a', label: 'Scenario' }]} /></div>
        </div>
      </Block>

      <Block title="Diagram canvas" id="diagram-canvas" group="Status and data" note="A node-and-connector diagram draws its own text, because the text belongs to its node and moves with it. Ground surface.canvas, outlines and connectors line.control, text text.primary; selected (a double outline, so it never rests on colour alone), focused, hovered and status stay four separate things. Strokes keep 1px on screen at every zoom; shapes, text and arrowheads scale. Scroll pans on both axes, Ctrl or ⌘ with the wheel and a pinch zoom about the pointer, drag pans, arrows move between nodes as in a tree, Shift+1 fits, Shift+2 fits the selection, Shift+0 is 100%. A term of the glossary has a quiet 1px line in text.secondary, 2px in text.primary under the pointer, and its definition opens after 300 ms at the term; in the Diagram workspace composition, the node's details list the same definitions. A demonstration renderer over plain fixture geometry.">
        <DiagramMatrix />
        <DiagramZooms stress={fixture === 'stress'} />
        <DiagramLive stress={fixture === 'stress'} />
      </Block>

      <StatusSpecimen />

      <ProgressBarSpecimen />

      <StepsSpecimen />

      <TimeSeriesChartSpecimen />

      <PropertyGridSpecimen />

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

      <Block title="Toolbar and status bar" id="toolbar-and-status-bar" group="Layout and frame" note="Groups are separated by space, and neither bar owns a rule: a toolbar heads a block, or sits on the frame with data-frame, and the status bar is the frame's bottom edge. The toolbar's buttons are one Tab stop from the first Tab, on the first available button, with arrow keys inside. When the groups do not fit, whole groups wrap: drag the window narrower. Neither hides anything behind a scroll.">
        <div className="wb-surface">
          <Toolbar label="Example">
            <ToolbarGroup aria-labelledby={groupLabel}>
              <span className="datum-toolbar-label" id={groupLabel}>Group label</span>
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

      <StatusBarButtonSpecimen />

      <StatusBarMessageSpecimen />

      <PanelAndSectionSpecimen />

      <Block title="Icons in context" id="icons-in-context" group="Layout and frame" note="Placeholder set (Lucide, 1.5px stroke at 16px) until an icon construction is decided — see docs/decisions.">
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
