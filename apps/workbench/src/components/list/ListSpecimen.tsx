import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FileText } from 'lucide-react';
import { Button, ListBox, type ListGroup } from '@assurance-forge/datum-react';
import { Block, Example, Matrix, type State } from '../../lib/specimen';
import { useRowMenu } from '../../lib/rowMenu';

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
function StaticTwoLine({ action, selected, disabled, id }: { action: boolean; selected: boolean; disabled: boolean; id: string }): ReactNode {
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

/** The List block on the Components page. */
export function ListSpecimen() {
  const [entity, setEntity] = useState<string | null>('ego');
  const [kept, setKept] = useState<string | null>('aeb');
  const [opened, setOpened] = useState<{ value: string; count: number } | null>(null);
  const rows = useRowMenu();
  const named = (value: string) => RECENT.find((r) => r.value === value)?.label
    ?? FINDINGS.flatMap((group) => group.items).find((item) => item.value === value)?.description ?? value;
  return (
    <Block title="List" note="Selection marks the inline-start edge (the list family's edge), with the full selected surface: a list selection names the object being worked on. A list whose items open something has an action instead (decisions/0047): the arrows move the focus only, nothing is ever selected, and Enter, Space or a click opens the focused item. An item may have a second line, read as its description, not its name; and a list may stand in groups under headings, with one Tab stop and the arrows crossing the groups (decisions/0048). When the items change under the focus, it stays on its item, also in another group, or goes to the item now in its place (decisions/0050). Enter or Space chooses the focused item, and typing a name goes to it (decisions/0052). The row a context menu is open for, when it is not the selected one, has a 1px outline in the control line while the menu is open (decisions/0065).">
      <Matrix
        rows={[
          ['selection', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} />],
          ['selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} />],
          ['action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} />],
          ['context target', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} target />],
          ['context target, selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} target />],
          ['context target, action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} target />],
          ['second line', (state: State) => <StaticTwoLine id={`two-${state}`} action={false} selected={false} disabled={state === 'disabled'} />],
          ['second line, selected', (state: State) => <StaticTwoLine id={`two-sel-${state}`} action={false} selected disabled={state === 'disabled'} />],
          ['second line, action', (state: State) => <StaticTwoLine id={`two-act-${state}`} action selected={false} disabled={state === 'disabled'} />],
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
      <p className="wb-note" data-list-opened={opened?.count ?? 0}>{opened
        ? `Opened ${named(opened.value)} (nothing behind it here; ${opened.count} opened so far).`
        : 'In the action list the arrows only move; the note says what Enter, Space or a click opened.'}</p>
    </Block>
  );
}
