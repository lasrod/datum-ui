import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, Field, SegmentedControl, Toolbar, ToolbarGroup, ToolbarSpacer, Workspace } from '@assurance-forge/datum-react';
import { useDrawn, useSettings } from '../lib/alone';
import { COPY, useCopy } from '../lib/copy';
import { Block } from '../lib/specimen';
import { HEADER_WORDS } from './centreHeader';
import { DIALOG_WORDS } from './longDialog';

const FORCED: Record<string, string> = { hover: 'hover', pressed: 'hover active', focus: 'focus' };

/** The header over a block that clips, as Assurance Forge's diagram has it (#378). */
export function CentreHeaderExample() {
  const lang = useCopy() === COPY.ja ? 'ja' : 'en';
  const { chosen, state, content } = useSettings('centre-header');
  const w = HEADER_WORDS[lang][content === 'long' ? 'long' : 'short'];
  const [view, setView] = useState(chosen!);
  useEffect(() => setView(chosen!), [chosen]);
  const header = useRef<HTMLDivElement>(null);
  // The state is forced on the segment that is chosen, one control and no more (forcedStates.ts).
  useEffect(() => {
    const segment = header.current?.querySelector<HTMLElement>('.datum-segmented label:has(:checked)');
    const forced = FORCED[state!];
    if (!segment || !forced) return undefined;
    segment.dataset.force = forced;
    return () => { delete segment.dataset.force; };
  }, [state, view]);
  return (
    <Block title="Header over a block" id="centre-header" group="Layout and frame" note="A workspace's header, on a round block that clips. Each control keeps its corners, its border and its focus ring, and the controls wrap where they do not fit. Open it alone to choose the window, the view chosen, its state and the labels.">
      <div ref={header} className="wb-shared-header">
        <Workspace centreLabel={w.block} layout={{ open: { start: true, end: true, bottom: true }, size: {} }} onLayoutChange={() => {}} centreMin={{ block: 3 }}
          centreHeader={(
            <Toolbar label={w.block}>
              <SegmentedControl legend={w.view} value={view} onChange={setView}
                options={[{ value: 'overview', label: w.overview }, { value: 'diagram', label: w.diagram }]} />
              <ToolbarGroup><Button>{w.zoomOut}</Button><Button>{w.zoomIn}</Button></ToolbarGroup>
              <ToolbarSpacer />
              <Button>{w.legend}</Button>
            </Toolbar>
          )}>
          {null}
        </Workspace>
      </div>
    </Block>
  );
}

/** A dialog with more text than a window has room for (#377). Alone, it opens with the page. */
export function LongDialogExample() {
  const w = DIALOG_WORDS[useCopy() === COPY.ja ? 'ja' : 'en'];
  const { content, state } = useSettings('long-dialog');
  const { alone } = useDrawn('long-dialog');
  const [open, setOpen] = useState(alone);
  return (
    <Block title="Dialog longer than its window" id="long-dialog" group="Dialogs and choices" note="The title and the actions stay in view, and the text between them scrolls. In a window under 30rem tall the whole dialog scrolls. Open it alone to choose the window, the text and whether the name is refused.">
      <div className="wb-surface wb-row">
        <Button onClick={() => setOpen(true)}>{w.open}</Button>
        <Dialog title={w.title} open={open} onOpenChange={setOpen}
          actions={(close) => <><Button onClick={close}>{w.cancel}</Button><Button variant="primary" onClick={close}>{w.save}</Button></>}>
          <Field label={w.name} defaultValue={w.value} errorLabel={w.errorLabel} error={state === 'refused' ? w.error : undefined} />
          {Array.from({ length: content === 'long' ? 24 : 1 }, (_, i) => <p key={i}>{w.line(i + 1)}</p>)}
        </Dialog>
      </div>
    </Block>
  );
}
