// A product may show text it did not write: a case's statement, a file's name (docs/threat-model.md, "Content from
// outside"). Each component gets markup that would run if it were read as HTML, in every place that takes text, and must
// show it as the text it is. ESLint refuses the known ways to make HTML from a string; this looks at what is drawn.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { isValidElement, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as datum from './index';

const {
  AnchoredTooltip, ArrivalMark, Button, ChangedText, ChartGroup, Checkbox, ChoiceField, CodeBlock, CommitBar, ConsequencePopover, ContextMenu,
  DatumRoot, Dialog, Disclosure, DisclosureList, DocumentBlock, DownloadLink, ExternalLink, Field, FieldAction, FieldCommand,
  FieldLabel, FieldMenu, LanguageLabel, ListBox, MarkedText, Menu, MenuBar, MenuBarMenu, MenuItem, MenuSection, Notice, Panel,
  Popover, ProgressBar, PropertyGrid, PropertyRow, QuantityField, QuantityRow, Radio, RadioGroup, RadioList, Rail, ReadOnlyField,
  ReferenceLink, ReorderableList, ReviewMark, SearchField, Section, SegmentedControl, SegmentedRow, Select, Splitter, Status,
  StatusBar, StatusBarButton, StatusBarMessage, Steps, Subject, Submenu, Table, TableList, TableListItem, Tabs, TimeContext,
  TimeSeriesChart, Toggletip, Toolbar, ToolbarGroup, Tooltip, Tree, Workspace, WorkspaceSizes,
} = datum;

/** Ends an attribute and an element, then brings its own. Without spaces at its ends, so text is compared as given. */
const X = '\'"></title></textarea><img data-hostile src="x" onerror="globalThis.ran=1"><script data-hostile>globalThis.ran=1</script>';
const no = () => {};
const rect = { x: 0, y: 0, width: 10, height: 10 };
const option = { value: 'a', label: X, accessibleName: X, unavailable: X };
const item = { value: 'a', label: X, meta: X, description: X, detail: X };
const def = { displayDecimals: 1, step: 1, unit: X };
const layout = { open: { start: true, end: false, bottom: false }, size: {} };
const dock = { name: X, nameInText: X, min: 10, icons: { hide: X, show: X }, views: [{ id: 'v', label: X, title: X, nameInText: X, regionLabel: X, content: X, footer: X, actions: X }] };
const help = <Toggletip label={X} link={{ label: X, href: X }}>{X}</Toggletip>;
const openMenu = (within: ReactElement) => ({ show: within, press: 'trigger' });

/** `press` names the control that opens what the component keeps shut. */
const CASES: Record<string, ReactElement | { show: ReactElement; press: string }> = {
  AnchoredTooltip: <AnchoredTooltip open anchorRect={rect} text={X} lead={X} />,
  ArrivalMark: <ArrivalMark value={X}>{X}</ArrivalMark>,
  Button: <><Button reason={X} unavailable title={X}>{X}</Button><Button icon={X} iconOnly aria-label={X} /></>,
  ChangedText: <ChangedText change="added" spokenLabel={X}>{X}</ChangedText>,
  ChartGroup: <ChartGroup timeContext={{ latestLabel: X, inspectedLabel: X, time: 0, formatTime: () => X }}>{X}</ChartGroup>,
  Checkbox: <Checkbox label={X} toggletip={help} unavailable reason={X} />,
  ChoiceField: <ChoiceField label={X} choiceLegend={X} options={[option]} value={{ text: X, choice: 'a' }} onCommit={no} hint={X} error={X} errorLabel={X} toggletip={help} status={X} />,
  CodeBlock: <CodeBlock label={X}>{X}</CodeBlock>,
  CommitBar: <CommitBar note={X} applyLabel={X} revertLabel={X} canApply canRevert onApply={no} onRevert={no} />,
  ConsequencePopover: <ConsequencePopover open anchor={rect} message={X} onClose={no} mode="confirm" confirmLabel={X} cancelLabel={X} onConfirm={no} />,
  ContextMenu: <ContextMenu label={X} open position={{ x: 0, y: 0 }} onOpenChange={no}><MenuItem id="a" note={X} count={X} shortcut={X}>{X}</MenuItem></ContextMenu>,
  DatumRoot: <DatumRoot title={X}>{X}</DatumRoot>,
  Dialog: <Dialog open title={X} description={X} toggletip={help} onOpenChange={no} actions={() => X}>{X}</Dialog>,
  Disclosure: <Disclosure label={X} meta={X} defaultOpen>{X}</Disclosure>,
  DisclosureList: <DisclosureList label={X}><Disclosure label={X}>{X}</Disclosure></DisclosureList>,
  DocumentBlock: <DocumentBlock label={X} language={X}>{X}</DocumentBlock>,
  DownloadLink: <><DownloadLink href="/a" fileName={X}>{X}</DownloadLink><DownloadLink href={X} fileName={X} unavailable reason={X}>{X}</DownloadLink></>,
  ExternalLink: <><ExternalLink href={X} /><ExternalLink href={`https://example.org/${X}`} opensLabel={X}>{X}</ExternalLink></>,
  Field: <><Field label={X} defaultValue={X} placeholder={X} unit={X} hint={X} error={X} errorLabel={X} language={X} toggletip={help} status={X} /><Field label={X} multiline defaultValue={X} /><Field label={X} suggestions={[X]} /></>,
  FieldAction: <FieldAction unavailable reason={X}>{X}</FieldAction>,
  FieldCommand: <FieldCommand label={X} icon={X} unavailable reason={X} />,
  FieldLabel: <FieldLabel htmlFor={X} language={X} languageName={X} status={X}>{X}</FieldLabel>,
  FieldMenu: <Field label={X} action={<FieldMenu label={X} actionLabel={() => X}><MenuItem id="a">{X}</MenuItem></FieldMenu>} />,
  LanguageLabel: <LanguageLabel language={X} languageName={X} languageLabel={() => X}>{X}</LanguageLabel>,
  ListBox: <><ListBox label={X} items={[item]} value="a" onChange={no} /><ListBox label={X} groups={[{ id: 'g', heading: X, count: X, items: [item], more: { label: X, onMore: no } }]} value="a" onChange={no} /></>,
  MarkedText: <MarkedText pieces={[{ text: X, found: true }, { text: X }]} />,
  Menu: openMenu(<Menu label={X} trigger={<button type="button">trigger</button>}><MenuItem id="a" note={X} help={X} shortcut={X} unavailable reason={X}>{X}</MenuItem></Menu>),
  MenuBar: <MenuBar label={X} end={X}><MenuBarMenu id="m" label={X}><MenuItem id="a">{X}</MenuItem></MenuBarMenu></MenuBar>,
  MenuBarMenu: { show: <MenuBar label={X}><MenuBarMenu id="m" label="trigger"><MenuItem id="a">{X}</MenuItem></MenuBarMenu></MenuBar>, press: 'trigger' },
  MenuItem: openMenu(<Menu label="menu" trigger={<button type="button">trigger</button>}><MenuItem id="a" icon={X} mnemonic="i" danger>{X}</MenuItem></Menu>),
  MenuSection: openMenu(<Menu label="menu" trigger={<button type="button">trigger</button>}><MenuSection title={X}><MenuItem id="a">b</MenuItem></MenuSection></Menu>),
  Notice: <Notice open label={X} actions={[{ label: X, onClick: no }]} onDismiss={no}>{X}</Notice>,
  Panel: <Panel title={X} actions={X} footer={X}>{X}</Panel>,
  Popover: openMenu(<Popover label={X} description={X} trigger={<button type="button">trigger</button>}>{X}</Popover>),
  ProgressBar: <><ProgressBar label={X} detail={X} value={1} valueLabel={X} longestValueLabel={X} /><ProgressBar label={X} indeterminate indeterminateLabel={X} /></>,
  PropertyGrid: <PropertyGrid title={X}><PropertyRow label={X} value={X} /></PropertyGrid>,
  PropertyRow: <dl><PropertyRow label={X} value={X} unit={X} /><PropertyRow label={X} missingLabel={X} /></dl>,
  QuantityField: <><QuantityField label={X} def={def} value={{ state: 'text', text: X }} hint={X} error={X} errorLabel={X} toggletip={help} /><QuantityField label={X} def={def} value={{ state: 'unavailable', reason: X }} unavailableLabel={X} /><QuantityField label={X} def={def} value={1} draft={X} /></>,
  QuantityRow: <dl><QuantityRow label={X} def={def} value={{ state: 'text', text: X }} /><QuantityRow label={X} def={def} value={{ state: 'unavailable', reason: X }} unavailableLabel={X} /></dl>,
  Radio: <Radio name="r" label={X} description={X} unavailable reason={X} toggletip={help} />,
  RadioGroup: <RadioGroup legend={X} choices={[option]} value={null} onChange={no} hint={X} error={X} errorLabel={X} invalid />,
  RadioList: <RadioList label={X} groups={[{ legend: X, choices: [option] }, { legend: X, choices: [] }]} value={null} onChange={no} emptyLabel={X} hint={X} error={X} invalid />,
  Rail: <Rail label={X}>{X}</Rail>,
  ReadOnlyField: <ReadOnlyField label={X} status={X} after={X} language={X}>{X}</ReadOnlyField>,
  ReferenceLink: <ReferenceLink title={X}>{X}</ReferenceLink>,
  ReorderableList: <ReorderableList label={X} items={[item, { ...item, value: 'b' }]} value="a" onChange={no} onMove={no} moveUpLabel={X} moveDownLabel={X} positionLabel={() => X} />,
  ReviewMark: <ReviewMark explanation={X}>{X}</ReviewMark>,
  SearchField: <SearchField label={X} value={X} onChange={no} clearLabel={X} error={X} errorLabel={X} placeholder={X} />,
  Section: <Section title={X} toggletip={help} defaultOpen>{X}</Section>,
  SegmentedControl: <SegmentedControl legend={X} options={[option]} value={null} onChange={no} hint={X} error={X} invalid />,
  SegmentedRow: <SegmentedRow legend={X} options={[option]} value={null} onChange={no} />,
  Select: { show: <Select label="trigger" options={[{ title: X, options: [{ ...option, detail: X, textValue: X }] }]} value="a" onChange={no} placeholder={X} hint={X} error={X} errorLabel={X} />, press: 'trigger' },
  Splitter: <Splitter label={X} orientation="vertical" value={1} min={0} max={2} onChange={no} hint={X} valueText={() => X} controls={X} />,
  Status: <Status tone="error">{X}</Status>,
  StatusBar: <StatusBar title={X}>{X}</StatusBar>,
  StatusBarButton: <StatusBarButton progress={{ value: 1, valueLabel: X, longestValueLabel: X }} unavailable reason={X}>{X}</StatusBarButton>,
  StatusBarMessage: <StatusBarMessage tone="error" action={{ label: X }}>{X}</StatusBarMessage>,
  Steps: <Steps aria-label={X} steps={[{ label: X, state: 'failed' }]} stateLabels={{ done: X, current: X, waiting: X, failed: X, skipped: X }} />,
  Subject: <Subject name={X} kind={X} />,
  Submenu: openMenu(<Menu label="menu" trigger={<button type="button">trigger</button>}><Submenu id="s" label={X} icon={X}><MenuItem id="a">{X}</MenuItem></Submenu></Menu>),
  Table: <><Table label={X} columns={[{ id: 'c', header: X, cell: () => X, icon: () => X, sortable: true }]} rows={['r']} getRowId={() => X} selected={X} onSelect={no} unavailable={() => X} actionHint={X} sortedLabel={() => X} sort={{ column: 'c', direction: 'ascending' }} onSortChange={no} /><Table label={X} columns={[{ id: 'c', header: X, cell: () => X }]} rows={[]} getRowId={() => 'r'} selected={null} onSelect={no} emptyLabel={X} /></>,
  TableList: <TableList title={X}><TableListItem reference={X} onOpen={no}>{X}</TableListItem></TableList>,
  TableListItem: <TableList><TableListItem reference={X} referenceLabel={X} onOpen={no} meta={X} mark={X} markLabel={X}>{X}</TableListItem></TableList>,
  Tabs: <Tabs label={X} items={[{ value: 'a', label: X, accessibleName: X, panel: X }]} actions={X} />,
  TimeContext: <TimeContext state="inspected" label={X} time={X} />,
  TimeSeriesChart: <TimeSeriesChart title={X} unit={X} series={[{ label: X }]} references={[{ label: X, value: 1, displayValue: X }]} emptyLabel={X} latestLabel={X} missingLabel={X} formatTime={() => X} formatValue={() => X} initialSamples={[{ t: 0, values: [1] }]} />,
  Toggletip: { show: <Toggletip label="trigger" variant="warning" warningLabel="trigger" warningLead={X} link={{ label: X, href: `/${X}` }}>{X}</Toggletip>, press: 'trigger' },
  Toolbar: <Toolbar label={X}>{X}</Toolbar>,
  ToolbarGroup: <ToolbarGroup title={X}>{X}</ToolbarGroup>,
  Tooltip: <Tooltip text={X}><button type="button">{X}</button></Tooltip>,
  Tree: <Tree label={X} nodes={[{ value: X, label: X, textValue: X, meta: X, part: { label: X }, children: [{ value: 'b', label: X }] }]} selected={X} onSelect={no} expanded={new Set([X])} onExpandedChange={no} />,
  Workspace: <Workspace centreLabel={X} centreHeader={X} centreFooter={X} start={dock} layout={layout} onLayoutChange={no} copy={{ splitterHint: X, splitterValue: () => X, hide: () => X, resize: () => X, show: () => X }}>{X}</Workspace>,
  WorkspaceSizes: <WorkspaceSizes layout={layout} onLayoutChange={no} icons={{ smaller: X, larger: X }} copy={{ fitsContent: X, larger: () => X, smaller: () => X, size: () => X }} measure={{ tier: 'wide', centre: { inline: 50, block: 50 }, docks: [{ id: 'start', name: X, open: true, size: 20, min: 10, max: 30, views: [{ id: 'v', shown: true }] }] }} />,
};
/** Draw no text of their own. */
const WITHOUT_TEXT = ['MenuSeparator', 'StatusBarSpacer', 'ToolbarSpacer'];

const ran = () => (globalThis as { ran?: number }).ran;
/** How many elements show or speak the string: their own text, an attribute, or what a field holds. */
const shown = () => [...document.body.querySelectorAll('*')].filter((element) =>
  [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.includes(X))
  || [...element.attributes].some(({ value }) => value.includes(X)) || (element as HTMLInputElement).value === X).length;
const expectNoneRan = () => {
  expect(document.querySelectorAll('[data-hostile], script, iframe, [onerror]')).toHaveLength(0);
  expect(ran()).toBeUndefined();
};

describe('markup in a product\'s text', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(no); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('the payload does become elements where it is read as HTML', () => {
    const probe = document.createElement('div');
    probe.innerHTML = X;
    expect(probe.querySelectorAll('[data-hostile]')).toHaveLength(2);
  });

  it.each(Object.entries(CASES))('%s shows it as text', (_, given) => {
    const { show, press } = isValidElement(given) ? { show: given, press: null } : given as { show: ReactElement; press: string };
    render(show);
    if (press) {
      const shut = shown();
      fireEvent.click(['button', 'menuitem', 'combobox'].flatMap((role) => screen.queryAllByRole(role, { name: new RegExp(press) }))[0]!);
      expect(shown()).toBeGreaterThan(shut);
    }
    expect(shown()).toBeGreaterThan(0);
    expectNoneRan();
  });

  it('a Tooltip shows it as text once it opens', async () => {
    render(CASES.Tooltip as ReactElement);
    await userEvent.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(X);
    expectNoneRan();
  });

  it('a Field shows a suggestion as text once its list opens', async () => {
    render(<Field label="Status" suggestions={[X]} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option')).toHaveTextContent(X);
    expectNoneRan();
  });

  it('every component the package exports has a case', () => {
    const components = Object.entries(datum).filter(([name, value]) => /^[A-Z][a-z]/.test(name) && typeof value !== 'string').map(([name]) => name);
    expect([...Object.keys(CASES), ...WITHOUT_TEXT].sort()).toEqual(components.sort());
  });
});
