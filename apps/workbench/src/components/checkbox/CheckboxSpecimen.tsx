import { Checkbox } from '@assurance-forge/datum-react';
import { Block, Matrix } from '../../lib/specimen';

/** The Checkbox block on the Components page. */
export function CheckboxSpecimen() {
  return (
    <Block title="Checkbox" id="checkbox" group="Fields and choices">
      <Matrix
        cols={['default', 'hover', 'focus', 'disabled']}
        rows={[
          ['unchecked', (s) => <Checkbox label="Show lanes" disabled={s === 'disabled'} />],
          ['checked', (s) => <Checkbox label="Show lanes" defaultChecked disabled={s === 'disabled'} />],
          ['mixed', (s) => <Checkbox label="All layers" indeterminate disabled={s === 'disabled'} />],
        ]}
      />
    </Block>
  );
}
