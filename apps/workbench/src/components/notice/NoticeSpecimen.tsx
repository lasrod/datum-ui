import { useState, type ReactNode } from 'react';
import { Button, Field, Notice } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/**
 * A notice arrives on its own, two seconds after the button, so there is time to be typing in the
 * field: it takes no focus. F6 moves to it and back. What it reports is demonstration only. The page's
 * own line says what to expect as the button is pressed, not as the notice arrives, so the notice's
 * announcement is the only one then.
 */
function NoticeDemo() {
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [said, setSaid] = useState('Nothing has arrived yet.');
  const arrive = () => {
    setWaiting(true);
    setSaid('A notice arrives in 2 seconds. F6 moves to it, and back.');
    window.setTimeout(() => { setWaiting(false); setOpen(true); }, 2000);
  };
  const close = (what: string) => { setOpen(false); setSaid(what); };
  return (
    <div className="wb-notice-host" data-notice-demo="live">
      <div className="wb-notice-host-work">
        <Field label="Name" defaultValue="Target 2" hint="Type here while the notice arrives: it takes no focus." />
        <div className="wb-notice-host-row">
          <Button onClick={arrive} unavailable={waiting || open} reason={waiting ? 'On its way' : 'Already showing'}>Arrive in 2 seconds</Button>
          <span className="datum-meta" role="status">{said}</span>
        </div>
      </div>
      <Notice open={open} contained onDismiss={() => close('Dismissed with Escape.')} actions={[
        { label: 'Not now', onClick: () => close('Not now.') },
        { label: 'View', primary: true, onClick: () => close('View: there is nothing behind it here.') },
      ]}>
        Route checker proposed P1 for you to review. View it now?
      </Notice>
    </div>
  );
}

/** A notice in place, open, for the state matrix. */
function StaticNotice({ children, actions, focus }: { children: ReactNode; actions: Array<{ label: string; primary?: boolean }>; focus?: string }) {
  return (
    <div className="datum-notice wb-static-notice" data-open="" role="group" aria-label="Notice">
      <div className="datum-notice-message">{children}</div>
      <div className="datum-notice-actions">
        {actions.map((a) => <Button key={a.label} variant={a.primary ? 'primary' : undefined} data-force={focus === a.label ? 'focus' : undefined}>{a.label}</Button>)}
      </div>
    </div>
  );
}

/**
 * A notice in its corner, 8px in, over a row of controls 16px in from the host's end and foot, so the one
 * at the end lies wholly under it at rest, with keyboard focus forced on one (#54). Lifted, it stands where
 * `Notice` puts it: its foot 8px above the focused control's top, so the lift is a control's height and 16px.
 */
function StaticNoticeOver({ lifted }: { lifted?: boolean }) {
  return (
    <div className="wb-notice-over">
      <div className="wb-notice-over-row">
        <Button data-force={lifted ? undefined : 'focus'}>Hide Problems</Button>
        <Button data-force={lifted ? 'focus' : undefined}>Propose a change…</Button>
      </div>
      <div className="datum-notice" data-open="" data-contained="" data-lift={lifted ? '' : undefined} role="group" aria-label="Notice"
        style={lifted ? { ['--datum-notice-lift' as string]: 'calc(var(--datum-control-height) + var(--datum-space-16))' } : undefined}>
        <div className="datum-notice-message">Route checker proposed P1 for you to review. View it now?</div>
        <div className="datum-notice-actions">
          <Button>Not now</Button>
          <Button variant="primary">View</Button>
        </div>
      </div>
    </div>
  );
}

/** The Notice block on the Components page. */
export function NoticeSpecimen() {
  return (
    <Block title="Notice" id="notice" group="Status and data" note="Something happened that the person did not do, and one or two things to do about it: non-modal, at the end corner above the status bar. It takes no focus when it arrives; its message is a polite live region that was already in the page, so it is announced. F6 moves to its first action and back, Escape inside dismisses it, and focus returns to where it came from. Only one at a time, and it does not time out. When keyboard focus lands on a control it covers, it rises until its foot is 8px above that control, and rests when focus moves to something it does not cover; pointer focus never moves it up. The full rules are in decisions/0033. Try it in the Diagram workspace on the Compositions page: Tab to the Problems dock's Hide button.">
      <div className="wb-surface"><NoticeDemo /></div>
      <div className="wb-surface wb-matrix wb-notice-states" style={{ ['--cols' as string]: 4 }} data-testid="notice-states">
        <span className="wb-matrix-head" lang="en">two actions</span>
        <span className="wb-matrix-head" lang="en">one action</span>
        <span className="wb-matrix-head" lang="en">a long message</span>
        <span className="wb-matrix-head" lang="en">focus on an action</span>
        <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]}>Route checker proposed P1 for you to review. View it now?</StaticNotice>
        <StaticNotice actions={[{ label: 'Close' }]}>The connection to the solver came back.</StaticNotice>
        <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]}>Route checker filed three findings and two proposals on Sensor fusion and object tracking for you to review. View them now?</StaticNotice>
        <StaticNotice actions={[{ label: 'Not now' }, { label: 'View', primary: true }]} focus="View">Route checker proposed P1 for you to review. View it now?</StaticNotice>
      </div>
      <div className="wb-surface wb-notice-rise" data-testid="notice-rise-states">
        <div><span className="wb-matrix-head" lang="en">at rest: keyboard focus on Hide Problems; Propose a change… is under it</span><StaticNoticeOver /></div>
        <div><span className="wb-matrix-head" lang="en">risen: keyboard focus on Propose a change…, which it covered at rest</span><StaticNoticeOver lifted /></div>
      </div>
    </Block>
  );
}
