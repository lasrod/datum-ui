import { useState, type ReactNode } from 'react';
import { Crosshair, Play } from 'lucide-react';
import { Button, type ButtonVariant } from '@assurance-forge/datum-react';
import { Block, Matrix, type State } from '../../lib/specimen';

/** The Button block on the Components page. */
export function ButtonSpecimen() {
  const [toggle, setToggle] = useState(true);
  const variants: ButtonVariant[] = ['secondary', 'primary', 'ghost', 'danger'];
  return (
    <Block title="Button" note="At most one primary action in a task group, and none where no action leads. Danger is outlined: status colours are not validated as fills. Toggles use the selected treatment, not the action fill.">
      <Matrix
        rows={[
          ...variants.map((v): [string, (s: State) => ReactNode] => [
            v,
            (s) => (
              <Button variant={v} disabled={s === 'disabled'} icon={v === 'primary' ? <Play /> : undefined}>
                {v === 'danger' ? 'Delete road' : v === 'primary' ? 'Run' : 'Apply'}
              </Button>
            ),
          ]),
          ['toggle on', (s) => <Button pressed disabled={s === 'disabled'}>Snap</Button>],
          ['icon only', (s) => <Button variant="ghost" iconOnly icon={<Crosshair />} aria-label="Recenter" disabled={s === 'disabled'} />],
        ]}
      />
      <div className="wb-surface wb-row">
        <Button loading>Saving</Button>
        <Button unavailable reason="Connect a runtime first">Run on device</Button>
        <Button pressed={toggle} onClick={() => setToggle(!toggle)}>Toggle: {toggle ? 'on' : 'off'}</Button>
        <span className="datum-meta">Loading · unavailable, with its reason on hover, focus and a press · live toggle</span>
      </div>
    </Block>
  );
}
