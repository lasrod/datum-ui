import { useState } from 'react';
import { ListBox } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** The List block on the Components page. */
export function ListSpecimen() {
  const [entity, setEntity] = useState<string | null>('ego');
  return (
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
  );
}
