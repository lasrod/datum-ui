import { useRef, useState, type ReactNode } from 'react';
import { Button, ConsequencePopover, Panel } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block } from '../../lib/specimen';

/** Each kind of consequence, open in place. */
function ConsequenceStates() {
  const c = useCopy().help;
  const undo = [{ label: c.undo, ghost: true }];
  return (
    <div className="wb-surface wb-matrix wb-consequence-states" style={{ ['--cols' as string]: 3 }} data-testid="consequence-states">
      <span className="wb-matrix-head" lang="en">informing</span>
      <span className="wb-matrix-head" lang="en">informing, Undo focused (F6)</span>
      <span className="wb-matrix-head" lang="en">informing, wrapping</span>
      <StaticConsequence message={c.hiddenDropped} actions={undo} />
      <StaticConsequence message={c.hiddenDropped} actions={undo} focus={c.undo} />
      <StaticConsequence message={c.hiddenLong} actions={undo} />
      <span className="wb-matrix-head" lang="en">confirming</span>
      <span className="wb-matrix-head" lang="en">confirming, risky (starts on Cancel)</span>
      <span className="wb-matrix-head" lang="en">informing, no undo</span>
      <StaticConsequence mode="confirm" message={c.detachAsk} actions={[{ label: c.cancel }, { label: c.detachVerb, primary: true }]} focus={c.detachVerb} />
      <StaticConsequence mode="confirm" message={c.checksAsk} actions={[{ label: c.cancel }, { label: c.turnOff }]} focus={c.cancel} />
      <StaticConsequence message={c.archived} actions={[]} />
    </div>
  );
}

/**
 * A confirming consequence bounded by its anchor's region (decisions/0036, D15 and D16): regions on a
 * frame, 8px apart, as a workspace's are, each with Cancel review in one of them. Drawn open in place,
 * where the rule puts it, until the button opens the real one, which lands on the same spot. Nothing is
 * behind the answer.
 */
function ConsequenceRegions() {
  return (
    <div className="wb-surface wb-consequence-regions" data-testid="consequence-regions">
      <span className="wb-matrix-head" lang="en">confirming, its control at its region's end edge: moved back inside the region</span>
      <ConsequenceRegion at="end" />
      <span className="wb-matrix-head" lang="en">confirming, its control in a 14rem region: narrowed to the region, the message and buttons wrapped</span>
      <ConsequenceRegion at="narrow" />
      <span className="wb-matrix-head" lang="en">confirming, its control in a bar at its region's foot, above a bottom dock: above the control, inside the region, though the window has room below</span>
      <ConsequenceRegion at="foot" />
      <span className="wb-matrix-head" lang="en">confirming, its control in a region too short for it on either side: the window decides, below, across the region's foot</span>
      <ConsequenceRegion at="short" />
    </div>
  );
}

type RegionCase = 'end' | 'narrow' | 'foot' | 'short';

function ConsequenceRegion({ at }: { at: RegionCase }) {
  const c = useCopy().help;
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const said = <span role="status">{c.last(last ?? c.none)}</span>;
  const action = (
    <>
      <Button ref={button} onClick={() => setOpen(true)}>{c.cancelReview}</Button>
      {open ? null : (
        <div className="datum-consequence wb-static-consequence wb-region-consequence" data-open="" data-mode="confirm" role="dialog" aria-label="Example">
          <p className="datum-consequence-message">{c.cancelReviewAsk}</p>
          <div className="datum-consequence-actions">
            <Button tabIndex={-1}>{c.keepReviewing}</Button>
            <Button tabIndex={-1} variant="primary" data-force="focus">{c.cancelReview}</Button>
          </div>
        </div>
      )}
    </>
  );
  const body = <p className="datum-meta wb-region-body">{c.regionBody}</p>;
  const region = (title: string, withAction: boolean) => (
    <Panel title={title} level={3} actions={withAction ? action : undefined} className={withAction ? 'wb-region-anchored' : undefined}>
      <p className="datum-meta wb-region-body">{withAction ? said : c.regionBody}</p>
    </Panel>
  );
  const regions = at === 'foot' ? (
    <>
      {/* The action in a bar at the region's foot, as a centre's bar above a bottom dock. */}
      <Panel title={c.regionDiagram} level={3} className="wb-region-anchored" footer={<>{action}<span className="datum-meta">{said}</span></>}>{body}</Panel>
      <Panel title={c.regionProblems} level={3}>{body}</Panel>
    </>
  ) : at === 'short' ? (
    <>
      {/* A strip no taller than its header: the question fits on neither side of the control inside it. */}
      <Panel title={c.regionReview} level={3} className="wb-region-anchored" actions={<><span className="datum-meta">{said}</span>{action}</>} />
      <Panel title={c.regionProblems} level={3}>{body}</Panel>
    </>
  ) : (
    <>
      {region(c.regionDiagram, at === 'end')}
      {region(c.regionDetails, at === 'narrow')}
    </>
  );
  return (
    <div className="wb-region-frame" data-at={at} data-region-demo={at}>
      {regions}
      <ConsequencePopover mode="confirm" open={open} anchor={button} message={c.cancelReviewAsk}
        confirmLabel={c.cancelReview} cancelLabel={c.keepReviewing}
        onConfirm={() => setLast(c.reviewCancelled)} onCancel={() => setLast(c.reviewKept)} onClose={() => setOpen(false)} />
    </div>
  );
}

/** A consequence popover in place, open, for the state matrix. */
function StaticConsequence({ mode = 'inform', message, actions, focus }: {
  mode?: 'inform' | 'confirm'; message: ReactNode; actions: Array<{ label: string; primary?: boolean; ghost?: boolean }>; focus?: string;
}) {
  return (
    <div className="datum-consequence wb-static-consequence" data-open="" data-mode={mode} role={mode === 'confirm' ? 'dialog' : 'group'} aria-label="Example">
      <p className="datum-consequence-message">{message}</p>
      <div className="datum-consequence-actions">
        {actions.map((a) => (
          <Button key={a.label} variant={a.primary ? 'primary' : a.ghost ? 'ghost' : undefined} tabIndex={-1} data-force={focus === a.label ? 'focus' : undefined}>{a.label}</Button>
        ))}
      </div>
    </div>
  );
}

/** The Consequence popover block on the Components page. */
export function ConsequencePopoverSpecimen() {
  return (
    <Block title="Consequence popover" id="consequence-popover" group="Menus and overlays" note="One line at the moment of action, anchored to the control just used: below it, start-aligned, 4px clear, flipping above. Informing says what was done, with Undo: it takes no focus, its message is a polite live region, F6 moves to Undo and back, as do Tab and Shift+Tab from Undo, which also close it, and the next press, key, wheel or scroll closes it; it does not time out. Confirming asks first, with the action's own verb: a non-modal dialog that starts on the action, or on Cancel for a risky one, keeps Tab between the two, answers Escape, a press or a click outside and focus moving out with Cancel, follows its anchor through a scroll, and returns focus to the control. After a menu command it anchors to the menu's trigger, or the context menu's point. It stays inside the region that holds its control, the nearest dock, centre or panel, 8px in: where start-aligned would cross the region's end it moves back inside, and in a region narrower than itself it narrows and wraps, never crossing into the neighbouring one (decisions/0036, D15). Down, it goes below the control inside the region, else above it inside the region; only in a region too short for it on either side does the window decide, and it may then cross the region's edge (D16). Try the checkbox, the Wall 3 menu and the context menu above, and Cancel review below.">
      <ConsequenceStates />
      <ConsequenceRegions />
    </Block>
  );
}
