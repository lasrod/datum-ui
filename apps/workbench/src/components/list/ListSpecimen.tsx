import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FileText } from 'lucide-react';
import { Button, ListBox, MarkedText, MenuItem, MenuSeparator, type ListGroup } from '@assurance-forge/datum-react';
import { Block, Example, Matrix, type State } from '../../lib/specimen';
import { useCopy } from '../../lib/copy';
import { useRowMenu } from '../../lib/rowMenu';
import { ReorderDemo } from './ReorderDemo';

/**
 * One option of a list in one state, as plain markup: the CSS contract, forced per cell. `target` marks it as the row
 * a context menu is open for (decisions/0065).
 */
function StaticOption({ action, selected, disabled, target = false }: { action: boolean; selected: boolean; disabled: boolean; target?: boolean }): ReactNode {
  return (
    <ul className="datum-list" role="listbox" aria-label={action ? 'Recent files' : 'Entities'} data-action={action ? '' : undefined}>
      <li className="datum-list-item" role="option" aria-selected={selected} aria-disabled={disabled || undefined} tabIndex={-1}
        data-context-target={target ? '' : undefined}>
        <span className="datum-list-item-label">{action ? 'Braking system' : 'Target 1'}</span>
        <span className="datum-list-item-meta">{action ? 'AEB-2' : 'vehicle'}</span>
      </li>
    </ul>
  );
}

/** One option with a second line (decisions/0048), in a group under its heading, as plain markup. */
function StaticTwoLine({ action, selected, disabled }: { action: boolean; selected: boolean; disabled: boolean }): ReactNode {
  const id = useId();
  return (
    // As narrow as a dock, so the label meets its two-line limit in every cell.
    <div className="datum-list" role="listbox" aria-label="Findings" data-action={action ? '' : undefined} style={{ maxInlineSize: '12rem' }}>
      <ul className="datum-list-group" role="group" aria-labelledby={`${id}-heading`}>
        <li className="datum-list-heading" role="presentation" id={`${id}-heading`}>G2 Hazard H1 is mitigated</li>
        <li className="datum-list-item" role="option" aria-selected={selected} aria-disabled={disabled || undefined} tabIndex={-1}
          aria-labelledby={`${id}-label`} aria-describedby={`${id}-description`}>
          <span className="datum-list-item-text">
            <span className="datum-list-item-label" id={`${id}-label`}>The fault tree is dated before the last design change, so it may not cover the current controller.</span>
            <span className="datum-list-item-description" id={`${id}-description`}>F-3 · Sn1 · SCCG 5.2 · Doubt · Stale</span>
          </span>
        </li>
      </ul>
    </div>
  );
}

/** One result of a search in a list that waits for a press: a count, an excerpt on two lines, and a detail (decisions/0093, 0094). */
function StaticResult({ selected, disabled }: { selected: boolean; disabled: boolean }): ReactNode {
  const id = useId();
  return (
    <div className="datum-list" role="listbox" aria-label="Results" data-activation="manual" data-description-lines="2" style={{ maxInlineSize: '12rem' }}>
      <ul className="datum-list-group" role="group" aria-labelledby={`${id}-heading`}>
        <li className="datum-list-heading" role="presentation" id={`${id}-heading`}><span className="datum-list-heading-text">Some of the words</span>{' '}<span className="datum-list-heading-count">21</span></li>
        <li className="datum-list-item" role="option" aria-selected={selected} aria-disabled={disabled || undefined} tabIndex={-1}
          aria-labelledby={`${id}-label`} aria-describedby={`${id}-description ${id}-detail`}>
          <span className="datum-list-item-text">
            <span className="datum-list-item-label" id={`${id}-label`}>C3 Braking function</span>
            <span className="datum-list-item-description" id={`${id}-description`}>
              <MarkedText pieces={[{ text: 'Pedal ' }, { text: 'sensor', found: true }, { text: 's, brake control unit, electric actuators and the hydraulic backup' }]} /></span>
            <span className="datum-list-item-detail" id={`${id}-detail`}>Lacks: failure · Under G1 · Braking function</span>
          </span>
        </li>
      </ul>
    </div>
  );
}

/** The option at the end of a group that has more items than it shows. */
function StaticMore(): ReactNode {
  return (
    <ul className="datum-list" role="listbox" aria-label="Results" data-activation="manual">
      <li className="datum-list-item" role="option" aria-selected={false} tabIndex={-1} data-more=""><span className="datum-list-item-label">Show 50 more</span></li>
    </ul>
  );
}

/**
 * A thousand results of three lines and more, in a short dock: what a long search's list costs with no row left out.
 * Drawn when asked for: its 8,000 elements would be in the times measured of the long tree and table on this page.
 */
const THOUSAND: ReadonlyArray<ListGroup<string>> = [{ id: 'all', heading: 'All the words', count: '1,000', items: Array.from({ length: 1000 }, (_, i) => ({
  value: `r${i + 1}`,
  label: `R${i + 1} The braking function meets its requirement`,
  description: <MarkedText pieces={[{ text: 'The pedal ' }, { text: 'sensor', found: true }, { text: ` of channel ${i % 7} reports a ` }, { text: 'failure', found: true }, { text: ' within 200 ms, and the hydraulic backup takes over' }]} />,
  detail: `Under G${(i % 40) + 1} · Braking function`,
})) }];

function LongListDemo() {
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  if (!shown) return <Button onClick={() => setShown(true)}>Draw a thousand rows</Button>;
  return (
    <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-thousand="">
      <ListBox label="A thousand results" value={open} onChange={setOpen} groups={THOUSAND} activation="manual" descriptionLines={2} className="wb-list-scroll" />
    </div>
  );
}

/** Plain demonstration data: review findings, grouped by the element they are on. */
const FINDINGS: ReadonlyArray<ListGroup<string>> = [
  { id: 'g1', heading: 'G1 The braking system is acceptably safe to operate', items: [
    { value: 'f1', label: 'The claim does not say in which operating domain it holds.', description: 'F-1 · SCCG 2.3 · Gap · New' },
  ] },
  { id: 'g2', heading: 'G2 Hazard H1, loss of braking, is mitigated', items: [
    { value: 'f2', label: 'No failure rate target is stated for the hazard.', description: 'F-2 · SCCG 4.1 · Gap' },
    { value: 'f3', label: 'The fault tree is dated before the last design change, so it may not cover the current brake controller or its software.', description: 'F-3 · Sn1 · SCCG 5.2 · Doubt · Stale' },
    { value: 'f4', label: 'Withdrawn by its author.', description: 'F-5 · SCCG 5.2 · Withdrawn', disabled: true },
  ] },
  { id: 'g3', heading: 'G3 Hazard H2, unintended braking, is mitigated', items: [
    { value: 'f5', label: 'No evidence is linked, so the claim stands unsupported.', description: 'F-4 · SCCG 5.1 · Gap', meta: 'gap' },
  ] },
];

/** The finding with `value` moved to the end of the next group, the last group's to the first. */
function moveOn(groups: ReadonlyArray<ListGroup<string>>, value: string): ReadonlyArray<ListGroup<string>> {
  const from = groups.findIndex((group) => group.items.some((item) => item.value === value));
  const item = groups[from]?.items.find((it) => it.value === value);
  if (!item) return groups;
  const to = (from + 1) % groups.length;
  return groups.map((group, g) => ({
    ...group,
    items: [...group.items.filter((it) => it.value !== value), ...(g === to ? [item] : [])],
  }));
}

/**
 * The grouped selection list, with changes that arrive two seconds after their button, as a product's data
 * changes while the user works in the list: Shift+Tab back to the list in time, and the focus stays on the
 * selected finding as it moves to the next element; withdrawn, the focus goes to the finding now in its
 * place (decisions/0050). What the changes mean is demonstration only.
 */
function GroupsDemo() {
  const [groups, setGroups] = useState(FINDINGS);
  const [finding, setFinding] = useState<string | null>('f3');
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState('Nothing has changed yet.');
  const present = groups.some((group) => group.items.some((item) => item.value === finding));
  // The change acts on the finding selected when it arrives: the arrows may choose another in the wait.
  const selected = useRef(finding);
  useEffect(() => { selected.current = finding; }, [finding]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const later = (change: (value: string) => void) => {
    setWaiting(true);
    timer.current = window.setTimeout(() => {
      setWaiting(false);
      if (selected.current) change(selected.current);
    }, 2000);
  };
  const why = waiting ? 'A change is on its way' : finding ? 'The selected finding was withdrawn' : 'Nothing selected';
  return (
    <>
      <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '22rem' }} data-list-groups-demo="">
        <ListBox label="Findings" value={finding} onChange={setFinding} groups={groups} />
      </div>
      <div className="wb-list-changes" data-list-changes="">
        <Button unavailable={waiting || !present} reason={why} onClick={() => later((value) => {
          setGroups((before) => moveOn(before, value));
          setSaid('The selected finding moved to the next element.');
        })}>Move it in 2 seconds</Button>
        <Button unavailable={waiting || !present} reason={why} onClick={() => later((value) => {
          setGroups((before) => before.map((group) => ({ ...group, items: group.items.filter((item) => item.value !== value) })));
          setSaid('The selected finding was withdrawn.');
        })}>Withdraw it in 2 seconds</Button>
        <Button unavailable={waiting || groups === FINDINGS} reason={waiting ? 'A change is on its way' : 'Nothing has changed'}
          onClick={() => { setGroups(FINDINGS); setSaid('The findings are as they were.'); }}>Restore</Button>
      </div>
      <span className="datum-meta" role="status" data-list-changed="">{said}</span>
    </>
  );
}

/** Plain demonstration data: recent files, as a welcome page lists them. */
const RECENT = [
  { value: 'aeb', label: 'Braking system', meta: 'AEB-2' },
  { value: 'lka', label: 'Steering assistance', meta: 'LKA-1' },
  { value: 'per', label: 'Perception', meta: 'PER-4' },
  { value: 'old', label: 'Archived case (moved)', meta: 'ARC-1', disabled: true },
];

/** The same files with their folder under the name, which wraps: a label of more than one line, with an icon. */
const PLACES = [
  { value: 'aeb', label: 'Braking system', where: 'D:/safety/projects/2026/vehicle-platform/braking', meta: 'AEB-2' },
  { value: 'per', label: 'Perception', where: 'D:/safety', meta: 'PER-4' },
].map(({ where, ...item }) => ({ ...item, icon: <FileText aria-hidden="true" />, label: <>{item.label}<br />{where}</> }));

/** A list whose items are all unavailable for now, as while a product starts. */
const STARTING = RECENT.map((item) => ({ ...item, disabled: true }));

/** Plain demonstration data: problems in a case, as a problems panel lists them. */
const PROBLEMS = [
  { value: 'g3', label: 'G3: No evidence linked', meta: 'Goal' },
  { value: 'sn1', label: 'Sn1: Evidence is stale', meta: 'Solution' },
  { value: 's2', label: 'S2: No context for the strategy', meta: 'Strategy' },
  { value: 'g7', label: 'G7: No hazard named', meta: 'Goal' },
  { value: 'c1', label: 'C1: Context not referenced', meta: 'Context' },
  { value: 'a2', label: 'A2: Assumption not justified', meta: 'Assumption' },
  { value: 'j1', label: 'J1: Justification has no source', meta: 'Justification' },
  { value: 'g9', label: 'G9: Claim is not measurable', meta: 'Goal' },
];

/** One state of a row action (decisions/0067): the selected row's, forced, and the one on the row under the pointer. */
type RowActionState = { selected?: string | null; force?: string; open?: boolean; rowFocus?: boolean; pointer?: string; pointerOpen?: boolean };

const ROW_ACTION_STATES: Array<[string, RowActionState]> = [
  ['nothing selected', { selected: null }],
  ['selected', {}],
  ['selected row focused', { rowFocus: true }],
  ['action hover', { force: 'hover' }],
  ['action pressed', { force: 'hover active' }],
  ['action focus', { force: 'focus' }],
  ['open', { open: true }],
  ['pointer on another row', { pointer: 'g7' }],
  ['open from that row', { pointer: 'g7', pointerOpen: true }],
];

/**
 * A row action as plain markup, the CSS contract, with a state forced on it: the list in its frame, the button after
 * it, placed on its row as a page places it. The rows are three problems, or two groups of them.
 */
function StaticRowAction({ state, grouped }: { state: RowActionState; grouped: boolean }) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const selected = state.selected === undefined ? 'sn1' : state.selected;
  useLayoutEffect(() => {
    const box = frame.current;
    if (!box) return undefined;
    const place = () => {
      for (const button of box.querySelectorAll<HTMLElement>('.datum-list-row-action[data-for]')) {
        const row = box.querySelector<HTMLElement>(`[data-row="${button.dataset.for}"]`);
        if (!row) continue;
        button.style.insetBlockStart = `${row.offsetTop + (row.offsetHeight - button.offsetHeight) / 2}px`;
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  const rows = PROBLEMS.slice(0, 4);
  const option = (row: (typeof PROBLEMS)[number]) => (
    <li key={row.value} className="datum-list-item" role="option" aria-selected={row.value === selected} data-row={row.value}
      tabIndex={row.value === selected ? 0 : -1} data-force={state.rowFocus && row.value === selected ? 'focus' : undefined}
      data-hover={state.pointer === row.value && !state.pointerOpen ? '' : undefined}
      data-context-target={(state.open && row.value === selected) || (state.pointerOpen && row.value === state.pointer) ? '' : undefined}>
      <span className="datum-list-item-label">{row.label}</span>
      <span className="datum-list-item-meta">{row.meta}</span>
    </li>
  );
  const name = (value: string) => `Actions for ${PROBLEMS.find((row) => row.value === value)?.label}`;
  return (
    <div ref={frame} className="datum-list-frame" style={{ inlineSize: '17rem' }}>
      {grouped ? (
        <div className="datum-list" role="listbox" aria-label="Problems">
          <ul className="datum-list-group" role="group" aria-labelledby={`${id}-a`}>
            <li className="datum-list-heading" role="presentation" id={`${id}-a`}>Argument</li>
            {rows.slice(0, 2).map(option)}
          </ul>
          <ul className="datum-list-group" role="group" aria-labelledby={`${id}-b`}>
            <li className="datum-list-heading" role="presentation" id={`${id}-b`}>Hazards</li>
            {rows.slice(2).map(option)}
          </ul>
        </div>
      ) : (
        <ul className="datum-list" role="listbox" aria-label="Problems">{rows.map(option)}</ul>
      )}
      {selected ? (
        <button type="button" className="datum-list-row-action" data-for={selected} aria-haspopup="menu"
          aria-expanded={state.open ? 'true' : 'false'} data-force={state.force} aria-label={name(selected)} />
      ) : <button type="button" className="datum-list-row-action" hidden tabIndex={-1} />}
      {state.pointer ? (
        <button type="button" className="datum-list-row-action" data-hover="" tabIndex={-1} data-for={state.pointer} aria-haspopup="menu"
          aria-expanded={state.pointerOpen ? 'true' : 'false'} data-force={state.pointerOpen ? undefined : 'hover'} aria-label={name(state.pointer)} />
      ) : null}
    </div>
  );
}

/** The row action's states, one per row, in a flat list and a grouped one (decisions/0067). */
function RowActionMatrix() {
  return (
    <div className="wb-surface wb-matrix" style={{ ['--cols' as string]: 2 }} data-testid="list-row-action-states">
      <span />
      <span className="wb-matrix-head" lang="en">flat</span>
      <span className="wb-matrix-head" lang="en">grouped</span>
      {ROW_ACTION_STATES.map(([name, state]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          <StaticRowAction state={state} grouped={false} />
          <StaticRowAction state={state} grouped />
        </Fragment>
      ))}
    </div>
  );
}

/** The same problems in Japanese, where a long name must wrap before its kind does (#253). Plain demonstration data. */
const PROBLEMS_JA = [
  { value: 'g3', label: 'G3: 根拠が未接続', meta: 'ゴール' },
  { value: 'sn1', label: 'Sn1: 根拠が古い', meta: 'ソリューション' },
  { value: 's2', label: 'S2: 戦略にコンテキストがない', meta: '戦略' },
  { value: 'g7', label: 'G7: ハザードが明記されていない', meta: 'ゴール' },
  { value: 'c1', label: 'C1: コンテキストが参照されていない', meta: 'コンテキスト' },
  { value: 'a2', label: 'A2: 前提が正当化されていない', meta: '前提' },
  { value: 'j1', label: 'J1: 正当化に出典がない', meta: '正当化' },
  { value: 'g9', label: 'G9: 主張が測定できない', meta: 'ゴール' },
];

const ROW_ACTION_WORDS = {
  en: { list: 'Problems', actionsFor: (name: string) => `Actions for ${name}`, hide: 'Hide problems like this', show: 'Show it in the diagram', copy: 'Copy the message',
    idle: 'Tab from the list reaches the selected row\u2019s actions; with a mouse, any row\u2019s.',
    chose: (command: string, row: string) => `Chose ${command} for ${row}: nothing is behind it here.` },
  ja: { list: '問題', actionsFor: (name: string) => `${name}の操作`, hide: '同種の問題を隠す', show: 'ダイアグラムで表示', copy: 'メッセージをコピー',
    idle: 'リストから Tab で選択中の行の操作へ。マウスではどの行の操作にも届きます。',
    chose: (command: string, row: string) => `${row}に「${command}」を選択しました。ここでは何も起きません。` },
};

/**
 * Problems with a row action, in a list that scrolls in its own box: the selected row's "⋯", and the one on the row
 * under a pointer that can hover. The commands are demonstration only; the note says what was chosen.
 */
function RowActionDemo() {
  const locale = useCopy().lang.locale === 'ja' ? 'ja' : 'en';
  const w = ROW_ACTION_WORDS[locale];
  const rows = locale === 'ja' ? PROBLEMS_JA : PROBLEMS;
  const [problem, setProblem] = useState<string | null>('sn1');
  const [said, setSaid] = useState<string | null>(null);
  const named = (value: string) => rows.find((row) => row.value === value)?.label ?? value;
  const commands: Record<string, string> = { hide: w.hide, show: w.show, copy: w.copy };
  return (
    <>
      <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-row-action-demo="">
        <ListBox label={w.list} value={problem} onChange={setProblem} items={rows} className="wb-list-scroll"
          rowAction={{
            actionLabel: w.actionsFor,
            children: () => (
              <>
                <MenuItem id="hide">{w.hide}</MenuItem>
                <MenuItem id="show">{w.show}</MenuItem>
                <MenuSeparator />
                <MenuItem id="copy">{w.copy}</MenuItem>
              </>
            ),
            onAction: (id, value) => setSaid(w.chose(commands[id] ?? id, named(value))),
          }} />
      </div>
      <p className="wb-note" data-list-row-action-said="">{said ?? w.idle}</p>
    </>
  );
}

/** A group that shows more, in a list that selects as the arrows move: the row that comes stands where the option did. */
function MoreDemo() {
  const [value, setValue] = useState<string | null>('r1');
  const [shown, setShown] = useState(2);
  return (
    <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-more="">
      <ListBox label="Reviews" value={value} onChange={setValue} groups={[{
        id: 'all', heading: 'All reviews', count: 6, items: Array.from({ length: shown }, (_, i) => ({ value: `r${i + 1}`, label: `Review R${i + 1}` })),
        more: shown < 6 ? { label: 'Show 2 more', onMore: () => setShown((n) => n + 2) } : undefined,
      }]} />
    </div>
  );
}

/** Commands on some rows only: a context has none, so no "⋯" and no Tab stop, and its text still ends where the others do. */
function RowActionWhenDemo() {
  const locale = useCopy().lang.locale === 'ja' ? 'ja' : 'en';
  const w = ROW_ACTION_WORDS[locale];
  const [problem, setProblem] = useState<string | null>('c1');
  return (
    <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-row-action-when="">
      <ListBox label={w.list} value={problem} onChange={setProblem} items={(locale === 'ja' ? PROBLEMS_JA : PROBLEMS).slice(3, 6)}
        rowAction={{ when: (item) => item.value !== 'c1', actionLabel: w.actionsFor, children: () => <MenuItem id="show">{w.show}</MenuItem> }} />
    </div>
  );
}

/** The List block on the Components page. */
export function ListSpecimen({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
  const [entity, setEntity] = useState<string | null>('ego');
  const [kept, setKept] = useState<string | null>('aeb');
  const [opened, setOpened] = useState<{ value: string; count: number } | null>(null);
  const rows = useRowMenu();
  const named = (value: string) => RECENT.find((r) => r.value === value)?.label
    ?? FINDINGS.flatMap((group) => group.items).find((item) => item.value === value)?.description ?? value;
  return (
    <Block title="List" id="list" group="Lists and tables" note="Selection marks the inline-start edge (the list family's edge), with the full selected surface: a list selection names the object being worked on. A list whose items open something has an action instead (decisions/0047): the arrows move the focus only, nothing is ever selected, and Enter, Space or a click opens the focused item. An item may have a second line, read as its description, not its name; and a list may stand in groups under headings, with one Tab stop and the arrows crossing the groups (decisions/0048). When the items change under the focus, it stays on its item, also in another group, or goes to the item now in its place (decisions/0050). Enter or Space chooses the focused item, and typing a name goes to it (decisions/0052). The row a context menu is open for, when it is not the selected one, has a 1px outline in the control line while the menu is open (decisions/0065). A row action is a “⋯” the list owns, after it, on the selected row, and with a mouse on the row under the pointer too, which opens without selecting; every row keeps its room (decisions/0067). A list of results waits for a press: the arrows move the focus and the opened row stays marked (decisions/0093); a row may have an excerpt on two lines and a detail that is never cut, and a group its count and an option for more (decisions/0094). The Find and its results composition has them working.">
      <Matrix
        rows={[
          ['selection', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} />],
          ['selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} />],
          ['action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} />],
          ['context target', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} target />],
          ['context target, selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} target />],
          ['context target, action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} target />],
          ['second line', (state: State) => <StaticTwoLine action={false} selected={false} disabled={state === 'disabled'} />],
          ['second line, selected', (state: State) => <StaticTwoLine action={false} selected disabled={state === 'disabled'} />],
          ['result', (state: State) => <StaticResult selected={false} disabled={state === 'disabled'} />],
          ['result, selected', (state: State) => <StaticResult selected disabled={state === 'disabled'} />],
          ['more of a group', (state: State) => (state === 'disabled' ? <span className="datum-meta">not used</span> : <StaticMore />)],
          ['second line, action', (state: State) => <StaticTwoLine action selected={false} disabled={state === 'disabled'} />],
        ]}
      />
      <div className="wb-examples">
        <Example caption="Selection: the arrows choose; a row's context menu marks it">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-menu-demo="" {...rows.triggerProps}>
            <ListBox label="Entities" value={entity} onChange={setEntity}
              items={[
                { value: 'ego', label: 'Ego', meta: 'vehicle' },
                { value: 't1', label: 'Target 1', meta: 'vehicle' },
                { value: 't1-route', label: 'Route', meta: 'trajectory', level: 2 },
                { value: 'ped', label: 'Pedestrian 3', meta: 'person' },
                { value: 'locked', label: 'Signal group (locked)', meta: 'signal', disabled: true },
              ]} />
          </div>
          {rows.menu}
          {rows.note}
        </Example>
        <Example caption="Action: Enter, Space or a click opens">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-action-demo="">
            <ListBox label="Recent files" items={RECENT} onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
          </div>
        </Example>
      </div>
      <div className="wb-examples">
        <Example caption="Groups and a second line: selection">
          <GroupsDemo />
        </Example>
        <Example caption="Groups and a second line: action">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '22rem' }} data-list-groups-action-demo="">
            <ListBox label="Findings to open" groups={FINDINGS} onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
          </div>
        </Example>
      </div>
      <div className="wb-examples">
        <Example caption="A label of more than one line: the icon and the meta on its first">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '22rem' }} data-list-lines-demo="">
            <ListBox label="Recent files and their folders" items={PLACES} onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
          </div>
        </Example>
        <Example caption="Inset: the labels line up with the heading and the text">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem', padding: 'var(--datum-space-16)' }} data-list-inset-demo="">
            <h4 className="datum-subheading">Recent files</h4>
            <ListBox label="Recent files, in a page" items={RECENT} inset onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
            <h4 className="datum-subheading">Open in this window</h4>
            <ListBox label="Open in this window" items={RECENT.slice(0, 2)} inset value={kept} onChange={setKept} />
          </div>
        </Example>
        <Example caption="Nothing available: still one Tab stop">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-starting-demo="">
            <ListBox label="Recent files, not ready" value={null} onChange={() => {}} items={STARTING} />
          </div>
        </Example>
      </div>
      <h3 className="wb-matrix-head" lang="en">A row action (decisions/0067)</h3>
      <RowActionMatrix />
      <div className="wb-examples">
        <Example caption="A row action: the selected row's menu, after the list in the Tab order">
          <RowActionDemo />
        </Example>
        <Example caption="A row action on some rows: the context has none">
          <RowActionWhenDemo />
        </Example>
      </div>
      {fixture === 'stress' ? (
        <div className="wb-examples">
          <Example caption="A thousand rows, none left out">
            <LongListDemo />
          </Example>
          <Example caption="More of a group, in a list that selects by itself">
            <MoreDemo />
          </Example>
        </div>
      ) : null}
      <h3 className="wb-matrix-head" lang="en">Change the order with Alt+↑ or Alt+↓, the grips or the buttons</h3>
      <ReorderDemo />
      <p className="wb-note" data-list-opened={opened?.count ?? 0}>{opened
        ? `Opened ${named(opened.value)} (nothing behind it here; ${opened.count} opened so far).`
        : 'In the action list the arrows only move; the note says what Enter, Space or a click opened.'}</p>
    </Block>
  );
}
