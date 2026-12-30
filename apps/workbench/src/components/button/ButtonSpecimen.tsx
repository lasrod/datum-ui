import { useState, type ReactNode } from 'react';
import { Crosshair, Download, Ellipsis, ListFilter, PanelsTopLeft, Play, Plus } from 'lucide-react';
import { Button, type ButtonVariant } from '@assurance-forge/datum-react';
import { Block, Matrix, type State } from '../../lib/specimen';
import { useCopy } from '../../lib/copy';

/** Loading keeps the width (decisions/0062): after 300 ms the spinner is in the label's place, and Cancel stays where it was. */
function LoadingDemo() {
  const [busy, setBusy] = useState(0);
  const run = (ms: number) => { setBusy(ms); setTimeout(() => setBusy(0), ms); };
  return (
    <div className="wb-surface wb-row" data-loading-demo="">
      <Button>Cancel</Button>
      <Button variant="primary" loading={busy === 20} onClick={() => run(20)}>Create in 20 ms</Button>
      <Button loading={busy === 2000} onClick={() => run(2000)}>Create in 2 s</Button>
      <span className="datum-meta">Press one: a quick answer shows no spinner. Demonstration: nothing is made.</span>
    </div>
  );
}

const LONG = {
  en: { name: 'Module: Braking function of the second axle, with its hydraulic backup', word: 'BrakingFunctionSecondAxleHydraulicBackup_2026-12-30', short: 'Undeveloped (1)' },
  ja: { name: 'モジュール: 第二車軸のブレーキ機能と油圧バックアップの安全性論証', word: 'BrakingFunctionSecondAxleHydraulicBackup_2026-12-30', short: '未展開 (1)' },
};

/** Text the product does not write, in a dock of 14rem: it wraps, and one line is as high as any button. */
function WrapDemo() {
  const w = LONG[useCopy().lang.locale === 'ja' ? 'ja' : 'en'];
  return (
    <div className="wb-surface" style={{ inlineSize: '14rem', maxInlineSize: '100%', display: 'flex', flexWrap: 'wrap', gap: 'var(--datum-space-8)', padding: 'var(--datum-space-8)' }} data-button-wrap="">
      <Button wrap pressed icon={<ListFilter />}>{w.name}</Button>
      <Button wrap>{w.word}</Button>
      <Button wrap aria-haspopup="true" aria-expanded={false}>{w.name}</Button>
      <Button wrap>{w.short}</Button>
      <Button>{w.short}</Button>
    </div>
  );
}

/** The Button block on the Components page. */
export function ButtonSpecimen() {
  const [toggle, setToggle] = useState(true);
  const variants: ButtonVariant[] = ['secondary', 'primary', 'ghost', 'danger'];
  return (
    <Block title="Button" id="button" group="Actions and links" note="At most one primary action in a task group, and none where no action leads. Danger is outlined: status colours are not validated as fills. Toggles use the selected treatment, not the action fill.">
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
          // A menu button (decisions/0070): Select's chevron at its end, after the label and the icon. The
          // attributes are the ones React Aria's MenuTrigger sets; the live menus are in the Menu block.
          ['menu button', (s) => <Button aria-haspopup="true" aria-expanded={false} disabled={s === 'disabled'}>Arrange</Button>],
          ['menu, open', (s) => <Button aria-haspopup="true" aria-expanded disabled={s === 'disabled'}>Arrange</Button>],
          ['menu, icon', (s) => <Button variant="ghost" icon={<PanelsTopLeft />} aria-haspopup="true" aria-expanded={false} disabled={s === 'disabled'}>Layout</Button>],
          ['menu, icon only', (s) => <Button variant="ghost" iconOnly icon={<Ellipsis />} aria-label="More actions" aria-haspopup="true" aria-expanded={false} disabled={s === 'disabled'} />],
        ]}
      />
      <div className="wb-surface wb-row" data-menu-button-states="">
        <Button aria-haspopup="true" aria-expanded={false} unavailable reason="The case is still being checked">Arrange</Button>
        <Button aria-haspopup="true" aria-expanded={false} loading>Publish</Button>
        <Button variant="primary" icon={<Plus />} aria-haspopup="true" aria-expanded={false}>Insert</Button>
        <Button variant="primary" icon={<Plus />} aria-haspopup="true" aria-expanded>Insert</Button>
        <Button variant="ghost" aria-haspopup="true" aria-expanded>Hidden kinds</Button>
        <Button aria-haspopup="dialog" aria-expanded={false}>Open popover</Button>
        <span className="datum-meta">Menu button: unavailable, loading, primary, primary open, ghost open; a popover's trigger draws none</span>
      </div>
      <div className="wb-surface wb-row" dir="rtl" data-menu-button-rtl="">
        <Button icon={<PanelsTopLeft />} aria-haspopup="true" aria-expanded={false}>Layout</Button>
        <Button aria-haspopup="true" aria-expanded>Arrange</Button>
        <Button variant="ghost" iconOnly icon={<Ellipsis />} aria-label="More actions" aria-haspopup="true" aria-expanded={false} />
        <span className="datum-meta">Right to left, the order a right-to-left language gets: the chevron at the end, the left, still pointing down</span>
      </div>
      <div className="wb-surface wb-row">
        <Button variant="primary" loading>Create</Button>
        <Button loading>Export the case</Button>
        <Button loading icon={<Download />}>Download</Button>
        <Button variant="ghost" loading>Apply</Button>
        <Button variant="danger" loading>Delete road</Button>
        <Button variant="ghost" iconOnly loading icon={<Crosshair />} aria-label="Recenter the view" />
        <span className="datum-meta">Loading, in every variant: the spinner is in the label's place</span>
      </div>
      <LoadingDemo />
      <WrapDemo />
      <div className="wb-surface wb-row">
        <Button unavailable reason="Connect a runtime first">Run on device</Button>
        <Button pressed={toggle} onClick={() => setToggle(!toggle)}>Wireframe</Button>
        <span className="datum-meta">Unavailable, with its reason on hover, focus and a press · live toggle: its name stays, its pressed state changes</span>
      </div>
    </Block>
  );
}
