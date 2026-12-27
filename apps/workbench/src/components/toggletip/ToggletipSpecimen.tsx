import { useRef, useState, type ReactNode } from 'react';
import { Button, Checkbox, ConsequencePopover, ContextMenu, Dialog, Field, Menu, MenuItem, PropertyGrid, PropertyRow, QuantityField, QuantityRow, ReviewMark, SegmentedControl, Select, Toggletip, useContextMenu, type ConsequenceAnchor, type QuantityDef } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block } from '../../lib/specimen';

/* --- Toggletip and consequence popover (decisions/0036) ----------------------- */
/** A toggletip's mark as plain HTML, in one forced state: the CSS contract, as `StaticItem` is a menu's. */
export function StaticMark({ warning, open, force, name }: { warning?: boolean; open?: boolean; force?: string; name: string }) {
  return (
    <>
      {'⁠'}
      <button type="button" className="datum-toggletip" data-variant={warning ? 'warning' : undefined} aria-label={name}
        aria-expanded={!!open} tabIndex={-1} data-force={force} />
    </>
  );
}

const FORMATS = [{ value: 'gsn', label: 'GSN' }, { value: 'csv', label: 'CSV' }] as const;
/** Demonstration data: a lane width in metres, as on the Quantity block. */
const WIDTH: QuantityDef = { unit: 'm', displayDecimals: 2, min: 2.5, max: 5, step: 0.05 };
/** Demonstration data: a grid's step, in metres. */
const STEP: QuantityDef = { unit: 'm', displayDecimals: 2, min: 0.05, max: 10, step: 0.05 };

const MARK_STATES: Array<[string, { open?: boolean; force?: string }]> = [
  ['default', {}], ['hover', { force: 'hover' }], ['pressed', { force: 'hover active' }], ['focus', { force: 'focus' }],
  ['open', { open: true }], ['open, focus', { open: true, force: 'focus' }],
];

/** Each host the mark sits in, in every state of the mark. */
function ToggletipMatrix() {
  const c = useCopy().help;
  const hosts: Array<[string, (mark: ReactNode) => ReactNode]> = [
    ['property label', (mark) => <PropertyGrid><PropertyRow label={<>{c.snap}{mark}</>} value="On" /></PropertyGrid>],
    ['checkbox', (mark) => <span className="datum-checkbox-group"><Checkbox label={c.showHidden} defaultChecked />{mark}</span>],
    ['field label', (mark) => <Field label={c.nodeName} defaultValue="G3" toggletip={mark} />],
    ['select label', (mark) => <Select label={c.format} options={FORMATS} value="gsn" onChange={() => {}} toggletip={mark} />],
    // Over the control as a field label's is (#242, #247): the hit area ends on its top edge.
    ['quantity field label', (mark) => <QuantityField label={c.laneWidth} def={WIDTH} value={3.5} toggletip={mark} />],
    // In a cell as narrow as a dock, a property row stacks its label over its value, and the mark hangs over the value.
    ['quantity row label, stacked', (mark) => <div className="wb-toggletip-dock"><PropertyGrid><QuantityRow label={c.laneWidth} def={WIDTH} value={3.5} toggletip={mark} /></PropertyGrid></div>],
    ['segmented legend', (mark) => <SegmentedControl legend={c.format} showLegend options={FORMATS} value="gsn" onChange={() => {}} toggletip={mark} />],
    ['dialog title', (mark) => <div className="datum-dialog-title-row"><div className="datum-dialog-title">{c.exportTitle}</div>{mark}</div>],
  ];
  return (
    <div className="wb-surface wb-matrix wb-toggletip-states" style={{ ['--cols' as string]: MARK_STATES.length }} data-testid="toggletip-states">
      <span />
      {MARK_STATES.map(([state]) => <span key={state} className="wb-matrix-head" lang="en">{state}</span>)}
      {hosts.map(([host, render]) => (['info', 'warning'] as const).map((variant) => (
        <div key={`${host} ${variant}`} style={{ display: 'contents' }}>
          <span className="wb-matrix-head" lang="en">{host}, {variant}</span>
          {MARK_STATES.map(([state, mark]) => (
            <div key={state}>{render(<StaticMark warning={variant === 'warning'} name={variant === 'warning' ? c.warning : c.more} {...mark} />)}</div>
          ))}
        </div>
      )))}
    </div>
  );
}

/** The open text, in place: below its mark (caret on top) and above it (caret below), with and without a link. */
function StaticToggletipText({ warning, side = 'bottom', link, force, children }: { warning?: boolean; side?: 'bottom' | 'top'; link?: string; force?: string; children: ReactNode }) {
  const c = useCopy().help;
  return (
    <div className="datum-toggletip-content wb-static-toggletip" data-open="" data-placement={side} data-variant={warning ? 'warning' : undefined}>
      <div className="datum-toggletip-caret" aria-hidden="true" />
      <p className="datum-toggletip-text">{warning ? <><strong className="datum-help-lead">{c.warningLead}</strong>{/\p{ASCII}$/u.test(c.warningLead) ? '\u00a0' : '\u2060'}</> : null}{children}</p>
      {link ? <a className="datum-toggletip-link" href="#guideline" tabIndex={-1} data-force={force} onClick={(event) => event.preventDefault()}>{link}</a> : null}
    </div>
  );
}

function ToggletipTexts() {
  const c = useCopy().help;
  return (
    <div className="wb-surface wb-row wb-toggletip-texts" data-testid="toggletip-texts">
      <StaticToggletipText link={c.snapLink}>{c.snapText}</StaticToggletipText>
      <StaticToggletipText link={c.snapLink} force="focus">{c.snapText}</StaticToggletipText>
      <StaticToggletipText warning side="top">{c.overrideText}</StaticToggletipText>
      <StaticToggletipText>{c.showHiddenText} {c.nodeNameText} {c.fileNameText}</StaticToggletipText>
    </div>
  );
}

/**
 * Live: a property panel, a checkbox, a field, a quantity field and a segmented choice with toggletips, and a
 * dialog with one on its title, a field and a select. Unticking the
 * checkbox informs, with Undo; a menu command asks first; a context menu's command informs at its point.
 * Nothing is behind the actions: they change the line under the panel.
 */
function HelpDemo() {
  const c = useCopy().help;
  const [shown, setShown] = useState(true);
  const [last, setLast] = useState<string | null>(null);
  const [inform, setInform] = useState<{ message: string; anchor: ConsequenceAnchor | null; undo: () => void } | null>(null);
  const [ask, setAsk] = useState<ConsequenceAnchor | null>(null);
  const [dialog, setDialog] = useState(false);
  const [format, setFormat] = useState<'gsn' | 'csv'>('gsn');
  const [step, setStep] = useState(0.5);
  const row = useRef<HTMLDivElement>(null);
  const menu = useContextMenu();
  return (
    <div className="wb-help-demo" data-help-demo="live">
      <div className="wb-help-demo-panel">
        <PropertyGrid>
          <PropertyRow label={<>{c.snap}<Toggletip label={c.moreAbout(c.snap)} link={{ label: c.snapLink, href: '#snapping' }}>{c.snapText}</Toggletip></>} value="On" />
          <PropertyRow label={<>{c.laneWidth}<Toggletip variant="warning" label={c.warningAbout(c.laneWidth)} warningLead={c.warningLead}>{c.overrideText}</Toggletip></>} value="3.50" unit="m" />
        </PropertyGrid>
        <div ref={row} className="wb-help-demo-row">
          <Checkbox label={c.showHidden} checked={shown}
            toggletip={<Toggletip label={c.moreAbout(c.showHidden)}>{c.showHiddenText}</Toggletip>}
            onChange={(event) => {
              setShown(event.target.checked);
              setInform(event.target.checked ? null : { message: c.hiddenDropped, anchor: row, undo: () => { setShown(true); setLast(c.undone); } });
            }} />
        </div>
        <Field label={c.nodeName} defaultValue="G3" hint={c.nodeNameHint} toggletip={<Toggletip label={c.moreAbout(c.nodeName)}>{c.nodeNameText}</Toggletip>} />
        <QuantityField label={c.gridStep} def={STEP} value={step} onCommit={(next) => { if (next !== null) setStep(next); }}
          toggletip={<Toggletip label={c.moreAbout(c.gridStep)}>{c.gridStepText}</Toggletip>} />
        <div>
          <SegmentedControl legend={c.format} showLegend options={FORMATS} value={format} onChange={setFormat}
            toggletip={<Toggletip label={c.moreAbout(c.format)}>{c.formatText}</Toggletip>} />
        </div>
        <div className="wb-help-demo-row">
          <Menu label={c.wallActions} trigger={<Button>{c.wall}</Button>} onAction={(id, anchor) => { if (id === 'detach') setAsk(anchor); else setLast(id); }}>
            <MenuItem id="rename" shortcut="F2">{c.rename}</MenuItem>
            <MenuItem id="detach" help={c.detachHelp} helpVariant="warning" warningLead={c.warningLead}>{c.detach}</MenuItem>
          </Menu>
          <Button onClick={() => setDialog(true)}>{c.exportSettings}</Button>
        </div>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a stand-in for a canvas that takes the context-menu key */}
        <div className="wb-help-demo-board" tabIndex={0} role="group" aria-label={c.boardLabel} {...menu.triggerProps}>{c.board}</div>
        <p className="datum-meta">{c.nothingBehind} <span role="status">{c.last(last ?? c.none)}</span></p>
      </div>
      <ContextMenu label={c.boardLabel} {...menu.menuProps} onAction={(id, anchor) => {
        if (id === 'hide') setInform({ message: c.nodeHidden, anchor, undo: () => setLast(c.undone) });
      }}>
        <MenuItem id="hide">{c.hideNode}</MenuItem>
      </ContextMenu>
      <ConsequencePopover open={inform !== null} anchor={inform?.anchor ?? null} message={inform?.message}
        undo={inform ? { label: c.undo, shortcut: c.undoKey, onUndo: inform.undo } : undefined} onClose={() => setInform(null)} />
      <ConsequencePopover mode="confirm" open={ask !== null} anchor={ask} message={<>{c.detachAsk} {c.detachHelp}</>}
        confirmLabel={c.detachVerb} cancelLabel={c.cancel} onConfirm={() => setLast(c.detached)} onCancel={() => setLast(c.cancelled)} onClose={() => setAsk(null)} />
      <Dialog title={c.exportTitle} toggletip={<Toggletip label={c.moreAbout(c.exportTitle)}>{c.exportText}</Toggletip>} open={dialog} onOpenChange={setDialog} actions={(close) => <Button variant="primary" onClick={close}>{c.close}</Button>}>
        <Field label={c.fileName} defaultValue="case-g3.gsn" toggletip={<Toggletip label={c.moreAbout(c.fileName)}>{c.fileNameText}</Toggletip>} />
        <Select label={c.format} options={FORMATS} value={format} onChange={setFormat} toggletip={<Toggletip label={c.moreAbout(c.format)}>{c.formatText}</Toggletip>} />
      </Dialog>
    </div>
  );
}

/** The Toggletip block on the Components page. */
export function ToggletipSpecimen() {
  const ja = useCopy().lang.locale === 'ja';
  const why = ja ? '記録にこの速度がありません。' : 'This speed is missing from the test log.';
  return (
    <Block title="Toggletip" id="toggletip" group="Menus and overlays" note="A (?) or warning mark beside a label, and a sentence or two behind it, read when someone wants it: background on a setting, or a standing condition worth knowing before acting. Click, Enter or Space opens and pins it; the pointer resting on the mark for 300 ms opens it until the pointer leaves the mark and the text, and a click then pins it. Keyboard focus alone does not open it, so Tab through a panel stays quiet. Focus stays on the mark; the text is a polite live region; Escape, a press outside, a scroll and focus leaving close it, and Tab from an open one reaches its link. A warning has its own glyph, in the warning colour, and its text starts with Warning. The hit area is a list row, centred on the 16px glyph and outside the layout, so a label's line never grows. Not for an instruction needed to fill a field: that is the field's hint. Not for an icon-only control's name: that is a tooltip.">
      <div className="wb-surface"><HelpDemo /></div>
      <ToggletipMatrix />
      <ToggletipTexts />
      <div className="wb-surface wb-row" data-review-demo="">
        <span>{ja ? '確認する場所：' : 'Check the location: '}<ReviewMark>{ja ? '東口' : 'East gate'}</ReviewMark></span>
        <span>{ja ? '報告書の速度は' : 'The report lists '}<ReviewMark explanation={why}>42 km/h</ReviewMark>{ja ? 'です。' : ' for this test.'}</span>
      </div>
    </Block>
  );
}
