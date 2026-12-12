import { useState, type ReactNode } from 'react';
import { ListBox, type ListGroup } from '@assurance-forge/datum-react';
import { Block, Example, Matrix, type State } from '../../lib/specimen';

/** One option of a list in one state, as plain markup: the CSS contract, forced per cell. */
function StaticOption({ action, selected, disabled }: { action: boolean; selected: boolean; disabled: boolean }): ReactNode {
  return (
    <ul className="datum-list" role="listbox" aria-label={action ? 'Recent files' : 'Entities'} data-action={action ? '' : undefined}>
      <li className="datum-list-item" role="option" aria-selected={selected} aria-disabled={disabled || undefined} tabIndex={-1}>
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

/** Plain demonstration data: recent files, as a welcome page lists them. */
const RECENT = [
  { value: 'aeb', label: 'Braking system', meta: 'AEB-2' },
  { value: 'lka', label: 'Steering assistance', meta: 'LKA-1' },
  { value: 'per', label: 'Perception', meta: 'PER-4' },
  { value: 'old', label: 'Archived case (moved)', meta: 'ARC-1', disabled: true },
];

/** The List block on the Components page. */
export function ListSpecimen() {
  const [entity, setEntity] = useState<string | null>('ego');
  const [opened, setOpened] = useState<{ value: string; count: number } | null>(null);
  const [finding, setFinding] = useState<string | null>('f3');
  const named = (value: string) => RECENT.find((r) => r.value === value)?.label
    ?? FINDINGS.flatMap((group) => group.items).find((item) => item.value === value)?.description ?? value;
  return (
    <Block title="List" note="Selection marks the inline-start edge (the list family's edge), with the full selected surface: a list selection names the object being worked on. A list whose items open something has an action instead (decisions/0047): the arrows move the focus only, nothing is ever selected, and Enter, Space or a click opens the focused item. An item may have a second line, read as its description, not its name; and a list may stand in groups under headings, with one Tab stop and the arrows crossing the groups (decisions/0048).">
      <Matrix
        rows={[
          ['selection', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} />],
          ['selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} />],
          ['action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} />],
          ['second line', (state: State) => <StaticTwoLine id={`two-${state}`} action={false} selected={false} disabled={state === 'disabled'} />],
          ['second line, selected', (state: State) => <StaticTwoLine id={`two-sel-${state}`} action={false} selected disabled={state === 'disabled'} />],
          ['second line, action', (state: State) => <StaticTwoLine id={`two-act-${state}`} action selected={false} disabled={state === 'disabled'} />],
        ]}
      />
      <div className="wb-examples">
        <Example caption="Selection: the arrows choose">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }}>
            <ListBox label="Entities" value={entity} onChange={setEntity}
              items={[
                { value: 'ego', label: 'Ego', meta: 'vehicle' },
                { value: 't1', label: 'Target 1', meta: 'vehicle' },
                { value: 't1-route', label: 'Route', meta: 'trajectory', level: 2 },
                { value: 'ped', label: 'Pedestrian 3', meta: 'person' },
                { value: 'locked', label: 'Signal group (locked)', meta: 'signal', disabled: true },
              ]} />
          </div>
        </Example>
        <Example caption="Action: Enter, Space or a click opens">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '20rem' }} data-list-action-demo="">
            <ListBox label="Recent files" items={RECENT} onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
          </div>
        </Example>
      </div>
      <div className="wb-examples">
        <Example caption="Groups and a second line: selection">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '22rem' }} data-list-groups-demo="">
            <ListBox label="Findings" value={finding} onChange={setFinding} groups={FINDINGS} />
          </div>
        </Example>
        <Example caption="Groups and a second line: action">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '22rem' }} data-list-groups-action-demo="">
            <ListBox label="Findings to open" groups={FINDINGS} onAction={(value) => setOpened((before) => ({ value, count: (before?.count ?? 0) + 1 }))} />
          </div>
        </Example>
      </div>
      <p className="wb-note" data-list-opened={opened?.count ?? 0}>{opened
        ? `Opened ${named(opened.value)} (nothing behind it here; ${opened.count} opened so far).`
        : 'In the action list the arrows only move; the note says what Enter, Space or a click opened.'}</p>
    </Block>
  );
}
