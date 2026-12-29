import { Fragment, useRef, useState } from 'react';
import { Button, Popover, Status, StatusBar, StatusBarButton, StatusBarMessage } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

type BarState = { name: string; force?: string; open?: boolean; disabled?: boolean };
// Two tables, so seven states fit the page: a progress button is wide.
const BAR_STATES: BarState[][] = [
  [{ name: 'default' }, { name: 'hover', force: 'hover' }, { name: 'pressed', force: 'hover active' }, { name: 'focus', force: 'focus' }],
  [{ name: 'open', open: true }, { name: 'open + hover', open: true, force: 'hover' }, { name: 'open + focus', open: true, force: 'focus' }, { name: 'unavailable', disabled: true }],
];

const REVIEW = (checked: number) => ({ value: checked, max: 5, valueLabel: `${checked} of 5 checked`, longestValueLabel: '5 of 5 checked' });

const BAR_ROWS: Array<[string, { tone?: 'warning' | 'error' | 'success'; progress?: ReturnType<typeof REVIEW>; label: string }]> = [
  ['neutral', { label: 'Layers' }],
  ['warning', { tone: 'warning', label: 'Review R3 stalled: agent quiet 4 min' }],
  ['error', { tone: 'error', label: '2 errors' }],
  ['success', { tone: 'success', label: 'Checks passed' }],
  ['progress, 0', { label: 'Review R2', progress: REVIEW(0) }],
  ['progress, partway', { label: 'Review R2', progress: REVIEW(3) }],
  ['progress, complete', { label: 'Review R2', progress: REVIEW(5) }],
];

/** Every tone and count in every state, on the frame, where a status bar sits. One button per cell. */
function StatusBarButtonMatrix() {
  return (
    <div className="wb-frame wb-states" data-statusbar-matrix="">
      {BAR_STATES.map((states, i) => <StatusBarButtonStates key={i} states={states} />)}
    </div>
  );
}

function StatusBarButtonStates({ states }: { states: BarState[] }) {
  return (
    <div className="wb-matrix" style={{ ['--cols' as string]: states.length }}>
      <span />
      {states.map((state) => <span key={state.name} className="wb-matrix-head" lang="en">{state.name}</span>)}
      {BAR_ROWS.map(([name, row]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {states.map((state) => (
            <div key={state.name} className="datum-statusbar" style={{ paddingInline: 0 }} data-force={state.force}>
              <StatusBarButton tone={row.tone} progress={row.progress} tabIndex={-1}
                aria-expanded={state.open ? true : undefined} unavailable={state.disabled} reason="Nothing to open yet">{row.label}</StatusBarButton>
            </div>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

/**
 * A working bar, with plain demonstration state: checking one more moves the count, says so in the
 * message slot and offers Undo; the buttons open a popover that says what a product would open.
 */
function StatusBarLive() {
  const total = 12;
  const [checked, setChecked] = useState(8);
  // Each message has its own key, so "Undone" a second time is a new element and is announced again.
  const [message, setMessage] = useState<{ key: number; text: string; undo: boolean } | null>(null);
  const said = useRef(0);
  const check = () => {
    if (checked >= total) return;
    setChecked(checked + 1);
    setMessage({ key: ++said.current, text: `Checked item ${checked + 1}`, undo: true });
  };
  const undo = () => {
    setChecked((n) => Math.max(0, n - 1));
    setMessage({ key: ++said.current, text: 'Undone', undo: false });
  };
  return (
    <div className="wb-frame" data-statusbar-live="" style={{ marginBlockStart: 'var(--datum-space-16)' }}>
      <div className="wb-row">
        <Button onClick={check} unavailable={checked >= total} reason="Every item is checked">Check one more</Button>
        <Button onClick={() => { setChecked(0); setMessage(null); }}>Start again</Button>
        <span className="datum-meta">Demonstration: the count is this page's own.</span>
      </div>
      <StatusBar>
        <Status tone="success">Saved</Status>
        <Popover label="Review R2" placement="top start"
          trigger={<StatusBarButton progress={{ value: checked, max: total, valueLabel: `${checked} of ${total} checked`, longestValueLabel: `${total} of ${total} checked` }}>Review R2</StatusBarButton>}>
          <p className="datum-meta" style={{ margin: 0 }}>Demonstration: a product opens its review panel here.</p>
        </Popover>
        <Popover label="Review R3" placement="top start" trigger={<StatusBarButton tone="warning">Review R3 stalled: agent quiet 4 min</StatusBarButton>}>
          <p className="datum-meta" style={{ margin: 0 }}>Demonstration: a product opens the quiet review here.</p>
        </Popover>
        <StatusBarMessage messageKey={message?.key} action={message?.undo ? { label: 'Undo', onClick: undo } : undefined}>{message?.text}</StatusBarMessage>
        <span>Brake controller case</span>
        <span>SACM 2.3</span>
      </StatusBar>
    </div>
  );
}

/** The Status-bar button block on the Components page. */
export function StatusBarButtonSpecimen() {
  return (
    <Block title="Status-bar button" id="status-bar-button" group="Layout and frame" note="A standing state that opens the panel holding it. At rest a 1px line in the control-boundary colour runs under the label only; the tone is the glyph and the words, inside the target. Hover and pressed turn the line to the text's colour, since their surfaces barely differ from the frame. Open takes the selection family's edge on the hover surface in place of the line, and focused it shows just inside the ring. The label says the condition in words; the tone only repeats it. With progress the track and the count are the button's state, and the count is in its name. 24px at every density.">
      <StatusBarButtonMatrix />
      <StatusBarLive />
    </Block>
  );
}
