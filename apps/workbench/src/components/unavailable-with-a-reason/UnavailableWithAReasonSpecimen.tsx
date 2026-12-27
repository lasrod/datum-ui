import { Fragment, useId, useState, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Checkbox, Status, StatusBar, StatusBarButton, StatusBarSpacer, Toggletip, Tooltip } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** An unavailable control in place with its reason open: the tooltip surface, centred under it, 4px clear. */
function ReasonSpecimen({ reason, force, children }: { reason?: string; force?: string; children: ReactNode }) {
  return (
    <div className="wb-reason-specimen" data-force={force}>
      {children}
      {reason ? <span className="datum-tooltip" aria-hidden="true">{reason}</span> : null}
    </div>
  );
}

const REASON_STATES: Array<{ name: string; force?: string; open?: boolean; disabled?: boolean }> = [
  { name: 'rest' },
  { name: 'hover, after 300 ms', force: 'hover', open: true },
  { name: 'keyboard focus', force: 'focus', open: true },
  { name: 'pinned by a press', open: true },
  // Beside it, for comparison: disabled is out of reach and says nothing.
  { name: 'disabled', disabled: true },
];

/** Unavailable buttons in every state the reason has. Static: the live row below it behaves. */
function ReasonButtonStates() {
  // In a matrix the reason is the specimen's standing tooltip; the description keeps each button explained.
  const rows: Array<[string, string, (off: { unavailable?: boolean; disabled?: boolean; 'aria-describedby'?: string }) => ReactNode]> = [
    ['button', 'Connect a runtime first', (off) => <Button tabIndex={-1} {...off}>Run on device</Button>],
    ['primary', 'Choose a goal to cite', (off) => <Button variant="primary" tabIndex={-1} {...off}>Add</Button>],
    ['icon only', 'Nothing to undo', (off) => <Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" tabIndex={-1} {...off} />],
    ['status-bar button', 'No review is running', (off) => <span className="datum-statusbar" style={{ paddingInline: 0 }}><StatusBarButton tabIndex={-1} {...off}>Review R2</StatusBarButton></span>],
  ];
  const whyId = useId();
  return (
    <div className="wb-surface wb-matrix wb-reason-states" style={{ ['--cols' as string]: REASON_STATES.length }}>
      <span />
      {REASON_STATES.map((state) => <span key={state.name} className="wb-matrix-head" lang="en">{state.name}</span>)}
      {rows.map(([name, reason, render], row) => (
        <Fragment key={name}>
          <span className="wb-matrix-head">{name}<span id={`${whyId}-${row}`} className="datum-visually-hidden"> {reason}</span></span>
          {REASON_STATES.map((state) => (
            <ReasonSpecimen key={state.name} force={state.force} reason={state.open ? reason : undefined}>
              {render(state.disabled ? { disabled: true } : { unavailable: true, 'aria-describedby': `${whyId}-${row}` })}
            </ReasonSpecimen>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/** An unavailable checkbox beside an available and a disabled one: it looks as disabled does, and keeps its mark. */
function ReasonCheckboxStates() {
  const why = 'Snapping needs a validated map';
  const rows: Array<[string, { defaultChecked?: boolean; indeterminate?: boolean }]> = [['unchecked', {}], ['checked', { defaultChecked: true }], ['mixed', { indeterminate: true }]];
  const whyId = useId();
  return (
    <div className="wb-surface wb-matrix wb-reason-states" style={{ ['--cols' as string]: 5 }}>
      <span />
      {['available', 'unavailable', 'unavailable, hover', 'unavailable, focus', 'disabled'].map((name) => <span key={name} className="wb-matrix-head" lang="en">{name}</span>)}
      <span id={whyId} className="datum-visually-hidden">{why}</span>
      {rows.map(([name, props]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          <ReasonSpecimen><Checkbox label="Snap to grid" tabIndex={-1} {...props} /></ReasonSpecimen>
          <ReasonSpecimen><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen force="hover" reason={why}><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen force="focus" reason={why}><Checkbox label="Snap to grid" tabIndex={-1} unavailable aria-describedby={whyId} {...props} /></ReasonSpecimen>
          <ReasonSpecimen><Checkbox label="Snap to grid" disabled {...props} /></ReasonSpecimen>
        </Fragment>
      ))}
    </div>
  );
}

/** Live: each says why on hover, on keyboard focus and on a press, and one is open at a time. */
function ReasonLive() {
  const [past, setPast] = useState(0);
  return (
    <>
      <div className="wb-surface wb-row" data-reason-demo="">
        <Checkbox label="Snap to grid" defaultChecked unavailable reason="Snapping needs a validated map" />
        <Checkbox label="All layers" indeterminate unavailable reason="The layers are still loading" />
        <Button unavailable reason="Connect a runtime first">Run on device</Button>
        <Tooltip text="Undo"><Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" unavailable={past === 0} reason="Nothing to undo" onClick={() => setPast(0)} /></Tooltip>
        <Button onClick={() => setPast(past + 1)}>Edit something</Button>
        <span className="datum-meta">Snap<Toggletip label="More information: Snap">Points snap to the nearest 0.5 m.</Toggletip></span>
        <span className="datum-meta" role="status">{past ? `${past} to undo` : 'Nothing to undo: the icon button says so, and names itself again once there is.'}</span>
      </div>
      <div className="wb-frame" data-reason-demo="statusbar">
        <StatusBar>
          <Status tone="neutral">Idle</Status>
          <StatusBarButton unavailable reason="No review is running">Review R2</StatusBarButton>
          <StatusBarSpacer />
          <span>Demonstration: nothing is behind these.</span>
        </StatusBar>
      </div>
    </>
  );
}

/** The Unavailable, with a reason block on the Components page. */
export function UnavailableWithAReasonSpecimen() {
  return (
    <Block title="Unavailable, with a reason" id="unavailable-with-a-reason" group="Actions and links" note="A control that will become available stays in the Tab order and says why it cannot be used: on the tooltip surface, centred under it and 4px clear (8px while it shows its focus ring), after the pointer rests 300 ms, on keyboard focus, and on a click, Enter, Space or a tap, which pins it and does nothing else. Escape closes it and goes no further. The reason is the control's description, so arriving reads it, and a press says it again in a polite region. An unavailable button and checkbox keep a border that can be seen, where a disabled one's is the divider's; otherwise they look alike, and the checkbox keeps its mark; its row is the target and the reason sits under the row. Disabled, in the last column, is out of reach and says nothing. An unavailable menu item is under Menu and Context menu. One tip is open at a time, toggletips included.">
      <ReasonButtonStates />
      <ReasonCheckboxStates />
      <ReasonLive />
    </Block>
  );
}
