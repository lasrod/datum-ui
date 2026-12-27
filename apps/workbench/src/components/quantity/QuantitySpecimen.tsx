import { useState } from 'react';
import { Button, Dialog, QuantityField, type QuantityDef } from '@assurance-forge/datum-react';
import { Block, Matrix } from '../../lib/specimen';

export const WIDTH: QuantityDef = { unit: 'm', displayDecimals: 2, min: 2, max: 5, step: 0.1 };
const OFFSET: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
export const SPEED: QuantityDef = { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 };
const COUNT: QuantityDef = { unit: '', displayDecimals: 0, min: 1, max: 500, step: 1, integer: true, required: true };

/** A count in a dialog: an Escape the field uses does not also close the dialog (#171). */
function CountInDialog() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(20);
  return (
    <div className="wb-surface wb-row" data-count-demo="">
      <Button onClick={() => setOpen(true)}>Review settings…</Button>
      <Dialog title="Review settings" open={open} onOpenChange={setOpen} actions={(close) => <Button variant="primary" onClick={close}>Done</Button>}>
        <QuantityField label="Findings before I am asked" hint="From 1 to 500" def={COUNT} value={count} onCommit={(next) => { if (next !== null) setCount(next); }} />
      </Dialog>
    </div>
  );
}

/** The Quantity's blocks on the Components page: "Quantity" and "Quantity, a count". */
export function QuantitySpecimen() {
  return (
    <>
      <Block title="Quantity" id="quantity" group="Fields and choices" note="A value and its unit, read-only or editable, on one geometry: the value's end and the unit's start are the same in every state, and neither focus, pending nor invalid moves a digit. At rest a field's text reads exactly like a read-only value. Arrow keys step, Shift ten times, Alt a tenth; Escape returns to the text at focus. A draft has a dashed boundary until it is applied.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['value', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} disabled={s === 'disabled'} />],
            ['negative', (s) => <QuantityField label="t lateral" def={OFFSET} value={-1.25} disabled={s === 'disabled'} />],
            ['pending', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="3.20" disabled={s === 'disabled'} />],
            ['invalid', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="1.20" disabled={s === 'disabled'} />],
            ['hint', (s) => <QuantityField label="Set speed" def={SPEED} value={50} hint="Road limit 60 km/h" disabled={s === 'disabled'} />],
            ['missing', (s) => <QuantityField label="Elevation" def={{ ...WIDTH, min: undefined, max: undefined, required: false }} value={null} disabled={s === 'disabled'} />],
            ['mixed', (s) => <QuantityField label="Set speed" def={SPEED} value={{ state: 'mixed' }} disabled={s === 'disabled'} />],
            ['text value', (s) => <QuantityField label="Set speed" def={SPEED} value={{ state: 'text', text: '$Top' }} acceptText={(text) => text.startsWith('$')} disabled={s === 'disabled'} />],
            ['refused by owner', (s) => <QuantityField label="Lane width" def={WIDTH} value={3.5} draft="3.20" error="Overlaps the next lane." disabled={s === 'disabled'} />],
            ['unavailable', () => <QuantityField label="Set speed" def={SPEED} value={{ state: 'unavailable', reason: 'The controller is external.' }} />],
          ]}
        />
      </Block>

      <Block title="Quantity, a count" id="quantity-count" group="Fields and choices" note="A count is whole: a fraction is refused as it is typed, and with no unit there is no unit column. In a dialog the first Escape puts the text back and only the next closes the dialog.">
        <Matrix
          cols={['default', 'hover', 'focus', 'disabled']}
          rows={[
            ['count', (s) => <QuantityField label="Findings" def={COUNT} value={20} disabled={s === 'disabled'} />],
            ['invalid', (s) => <QuantityField label="Findings" def={COUNT} value={20} draft="12.5" disabled={s === 'disabled'} />],
          ]}
        />
        <CountInDialog />
      </Block>
    </>
  );
}
