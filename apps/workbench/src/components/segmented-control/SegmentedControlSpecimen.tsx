import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { Crosshair, Video } from 'lucide-react';
import { Button, SegmentedControl } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;
type Answer = (typeof ANSWERS)[number]['value'];

/**
 * One segmented control with a state forced on one segment: hover on the second, focus on the first,
 * so a cell never shows two segments in a state only one can have. With a value, focus is on the
 * selected segment: selected and focused.
 */
function SegmentSpecimen({ force, value, ...props }: { force?: 'hover' | 'focus'; value: Answer | null; required?: boolean; error?: string; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const labels = ref.current?.querySelectorAll('.datum-segmented > label');
    labels?.forEach((label) => label.removeAttribute('data-force'));
    if (force) labels?.[force === 'hover' ? 1 : 0]?.setAttribute('data-force', force);
  }, [force]);
  return (
    <div ref={ref}>
      <SegmentedControl legend="Include G4 in this instance?" value={value} onChange={() => {}} options={ANSWERS} {...props} />
    </div>
  );
}

/** Answered, not yet answered, required and invalid, in each state the group and its segments have. */
function SegmentedStates() {
  const cols: Array<[string, { force?: 'hover' | 'focus'; disabled?: boolean }]> = [
    ['default', {}], ['hover', { force: 'hover' }], ['focus', { force: 'focus' }], ['disabled', { disabled: true }],
  ];
  const rows: Array<[string, { value: Answer | null; required?: boolean; error?: string }]> = [
    ['value', { value: 'include' }],
    ['no value', { value: null }],
    ['required, no value', { value: null, required: true }],
    ['invalid', { value: null, required: true, error: 'Choose Include or Leave out.' }],
  ];
  return (
    <div className="wb-surface wb-matrix wb-states" data-segmented-states="" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map(([name]) => <span key={name} className="wb-matrix-head">{name}</span>)}
      {rows.map(([name, row]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}</span>
          {cols.map(([col, state]) => <SegmentSpecimen key={col} {...row} {...state} />)}
        </Fragment>
      ))}
    </div>
  );
}

/** The Segmented selector block on the Components page. */
export function SegmentedControlSpecimen() {
  const [camera, setCamera] = useState<'chase' | 'cockpit' | 'free'>('chase');
  return (
    <Block title="Segmented selector" note="Mutually exclusive modes, or a question with a few answers. Native radios in a radio group: arrow keys move the selection. A 1px control boundary round the group in every state, with dividers inside; the selected segment keeps its edge inside it. With no value no radio is checked, and with nothing chosen the box still says it is one control. Required is said to assistive technology and changes nothing visible: not yet answered stays neutral until the product sets an error, after Apply, which draws the box in the error colour with a prefixed message under it. Disabled takes the divider's boundary. Recenter is an action, so it is a button beside the group, not a segment.">
      <SegmentedStates />
      <div className="wb-surface wb-row">
        <SegmentedControl legend="Camera" value={camera} onChange={setCamera}
          options={[
            { value: 'chase', label: 'Chase', icon: <Video /> },
            { value: 'cockpit', label: 'Cockpit' },
            { value: 'free', label: 'Free' },
          ]} />
        <Button variant="ghost" icon={<Crosshair />}>Recenter</Button>
        <SegmentedControl legend="Units" value="metric" onChange={() => {}}
          options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial', disabled: true }]} />
      </div>
    </Block>
  );
}
