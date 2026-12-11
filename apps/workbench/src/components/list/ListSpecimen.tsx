import { useState, type ReactNode } from 'react';
import { ListBox } from '@assurance-forge/datum-react';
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
  return (
    <Block title="List" note="Selection marks the inline-start edge (the list family's edge), with the full selected surface: a list selection names the object being worked on. A list whose items open something has an action instead (decisions/0047): the arrows move the focus only, nothing is ever selected, and Enter, Space or a click opens the focused item.">
      <Matrix
        rows={[
          ['selection', (state: State) => <StaticOption action={false} selected={false} disabled={state === 'disabled'} />],
          ['selected', (state: State) => <StaticOption action={false} selected disabled={state === 'disabled'} />],
          ['action', (state: State) => <StaticOption action selected={false} disabled={state === 'disabled'} />],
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
      <p className="wb-note" data-list-opened={opened?.count ?? 0}>{opened
        ? `Opened ${RECENT.find((r) => r.value === opened.value)?.label ?? opened.value} (nothing behind it here; ${opened.count} opened so far).`
        : 'In the action list the arrows only move; the note says what Enter, Space or a click opened.'}</p>
    </Block>
  );
}
