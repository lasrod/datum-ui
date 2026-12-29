import { useState, type ReactNode } from 'react';
import { Crosshair, Redo2, Undo2 } from 'lucide-react';
import { Button, SegmentedControl, Toolbar, ToolbarGroup, ToolbarSpacer, Workspace } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

type Control = 'segmented' | 'button' | 'field';

function End({ kind, last = false }: { kind: Control; last?: boolean }) {
  // The segment at the bar's end is the one chosen, so its fill meets the corner.
  const [view, setView] = useState(last ? 'list' : 'diagram');
  if (kind === 'button') return <Button data-end="" iconOnly icon={<Crosshair />} aria-label="Recenter" />;
  if (kind === 'field') return <input data-end="" className="datum-input wb-placement-field" aria-label="Filter" defaultValue="Brake" />;
  return (
    <SegmentedControl legend="View" value={view} onChange={setView}
      options={[{ value: 'diagram', label: 'Diagram' }, { value: 'list', label: 'List' }]} />
  );
}

/** Controls beside each other in the bar's middle, 4px apart. */
const middle = (
  <ToolbarGroup>
    <Button variant="ghost" iconOnly icon={<Undo2 />} aria-label="Undo" />
    <Button variant="ghost" iconOnly icon={<Redo2 />} aria-label="Redo" />
  </ToolbarGroup>
);

/** A block with a DATUM toolbar at its top and a bar of the page's own at its foot, a control at each of its corners. */
function Placement({ name, top, foot, dir }: { name: string; top: [Control, Control]; foot: [Control, Control]; dir?: 'rtl' }) {
  const ends = ([start, end]: [Control, Control]): ReactNode => <><End kind={start} />{middle}<ToolbarSpacer /><End kind={end} last /></>;
  return (
    <div className="wb-placement" data-placement={name} dir={dir}>
      <Workspace centreLabel="Canvas" layout={{ open: { start: true, end: true, bottom: true }, size: {} }} onLayoutChange={() => {}} centreMin={{ block: 3 }}
        centreHeader={<Toolbar label="Canvas">{ends(top)}</Toolbar>}
        centreFooter={<div className="wb-placement-bar">{ends(foot)}</div>}>
        {null}
      </Workspace>
    </div>
  );
}

/** Controls at the corners of a rounded block (#395): toolbar.checks.mjs compares each with the same one where nothing clips it. */
export function PlacementSpecimen() {
  return (
    <Block title="Controls at a block's corners" id="controls-at-a-blocks-corners" group="Layout and frame" note="A workspace's centre is round and clips. Its header is a DATUM toolbar and its footer a bar of the page's own, with a segmented control, an icon button or a field at each end. Every control keeps its four corners, its border and its whole focus ring, because each bar is padded: the toolbar by DATUM, the other by the page.">
      <div className="wb-placements">
        <Example caption="segmented control and field; button and segmented control"><Placement name="one" top={['segmented', 'field']} foot={['button', 'segmented']} /></Example>
        <Example caption="field and button; segmented control and field"><Placement name="two" top={['field', 'button']} foot={['segmented', 'field']} /></Example>
        <Example caption="narrow: the rows wrap"><Placement name="wrapped" top={['segmented', 'field']} foot={['field', 'segmented']} /></Example>
        <Example caption="right to left"><Placement name="rtl" top={['segmented', 'button']} foot={['field', 'segmented']} dir="rtl" /></Example>
      </div>
    </Block>
  );
}
