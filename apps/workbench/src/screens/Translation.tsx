/* eslint-disable jsx-a11y/no-interactive-element-to-noninteractive-role -- the table is laid out by grid, which drops its rows' and cells' roles, so they are stated */
import { useId, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Check, FileText } from 'lucide-react';
import { Button, ListBox, Panel, PropertyGrid, PropertyRow, Status, StatusBar, StatusBarSpacer, Tabs, Toolbar, ToolbarGroup, ToolbarSpacer, type Tone } from '@assurance-forge/datum-react';
import { useCopy } from '../lib/copy';
import { useTier } from '../lib/layout';

type SegmentState = 'translated' | 'review' | 'empty';

interface Segment {
  id: string;
  source: string;
  target: string;
  /** Flagged for a person to check; an edit keeps the flag until it is cleared. */
  flagged: boolean;
  terms: readonly string[];
}

const SEGMENTS: readonly Segment[] = [
  { id: '1', source: '車両は第2車線を走行し、交差点の手前で減速する。', target: 'The vehicle travels in lane 2 and decelerates before the intersection.', flagged: false, terms: ['車線', '交差点'] },
  { id: '2', source: '歩行者は信号が青に変わった後に横断を開始する。', target: 'Pedestrians start crossing after the light turns green.', flagged: true, terms: ['歩行者', '信号'] },
  { id: '3', source: '自車両の目標速度は時速50キロメートルとする。', target: '', flagged: false, terms: ['自車両'] },
  { id: '4', source: '対向車線の車両は右折待ちで停止している。', target: 'Oncoming vehicles are stopped, waiting to turn right.', flagged: false, terms: ['車線', '右折待ち'] },
];

const LONG_SEGMENT: Segment = {
  id: '5',
  source: '自車両は第2車線を走行し続け、対向車線の車両が右折待ちで停止している間に、交差点の手前で信号の変化を確認してから、歩行者の横断が完了するまで減速を維持する。',
  target: 'The ego vehicle stays in lane 2 and, while oncoming vehicles wait to turn right, checks the signal before the intersection and keeps decelerating until pedestrians have finished crossing.',
  flagged: true,
  terms: ['自車両', '車線', '交差点', '右折待ち'],
};

const GLOSSARY: Readonly<Record<string, string>> = {
  自車両: 'ego vehicle', 車線: 'lane', 交差点: 'intersection', 右折待ち: 'waiting to turn right',
  歩行者: 'pedestrian', 信号: 'traffic signal',
};

const stateOf = (segment: Segment): SegmentState => (segment.target.trim() === '' ? 'empty' : segment.flagged ? 'review' : 'translated');

/** Room for files, document and glossary, with two usable text columns. */
const WIDE_REM = 66;
/** Below this the glossary and files move under the document. */
const MEDIUM_REM = 46;

/**
 * Document-style tool: the same parts as the studio, but prose density and a
 * reading layout. Related products should feel related without sharing an
 * inappropriate layout (DESIGN-SPEC §6). It uses the studio's rules, on its own
 * task: the document is the work surface, supporting panels give way before it
 * does, one selection drives the glossary, and Approve follows the segments.
 */
export function TranslationScreen({ fixture = 'reference' }: { fixture?: 'reference' | 'stress' }) {
  return <TranslationFrame key={fixture} fixture={fixture} />;
}

function TranslationFrame({ fixture }: { fixture: 'reference' | 'stress' }) {
  const c = useCopy();
  const names = useId();
  const [ref, tier] = useTier<HTMLDivElement>(WIDE_REM, MEDIUM_REM);
  const [file, setFile] = useState<string>('scenario');
  const [segments, setSegments] = useState<readonly Segment[]>(fixture === 'stress' ? [...SEGMENTS, LONG_SEGMENT] : SEGMENTS);
  const [selected, setSelected] = useState('2');
  const table = useRef<HTMLTableElement>(null);
  const [dirty, setDirty] = useState(false);
  const [approved, setApproved] = useState(false);

  const tone: Record<SegmentState, { tone: Tone; label: string }> = {
    translated: { tone: 'success', label: c.translated },
    review: { tone: 'warning', label: c.needsReview },
    empty: { tone: 'neutral', label: c.untranslated },
  };
  const update = (id: string, change: Partial<Segment>) => {
    setSegments(segments.map((segment) => (segment.id === id ? { ...segment, ...change } : segment)));
    setDirty(true);
    setApproved(false);
  };

  const done = segments.filter((segment) => stateOf(segment) === 'translated').length;
  const open = segments.length - done;
  // Everything document-scoped follows the open file; only one is in this specimen.
  const isOpenFile = file === 'scenario';
  const current = isOpenFile ? segments.find((segment) => segment.id === selected) : undefined;

  // From the segment in work, past the last to the first; the one in work is last, so it is found when it alone is open
  // (#385). Only the focus moves: a target keeps its text and its caret, and the approval follows the segments as before.
  const goToOpen = () => {
    const at = segments.findIndex((segment) => segment.id === selected) + 1;
    const next = [...segments.slice(at), ...segments.slice(0, at)].find((segment) => stateOf(segment) !== 'translated');
    const row = next && table.current?.tBodies[0]?.rows[segments.indexOf(next)];
    row?.querySelector('textarea')?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  // A file is where you are, the segment is what you work on: only the segment
  // takes the full selection treatment (scr-tl-files scopes the tokens).
  const files = (
    <ListBox label={c.files} value={file} onChange={setFile} className="scr-tl-filelist"
      items={[
        { value: 'scenario', label: 'scenario_brief.md', icon: <FileText />, meta: `${done}/${segments.length}` },
        { value: 'safety', label: 'safety_case.md', icon: <FileText />, meta: '12/40' },
        { value: 'glossary', label: 'glossary.csv', icon: <FileText />, meta: '—' },
      ]} />
  );
  const terms = current?.terms ?? [];
  const glossary: ReactNode = terms.length ? (
    <div className="scr-tl-terms">
      <PropertyGrid data-values="text">
        {terms.map((term) => <PropertyRow key={term} label={<span lang="ja">{term}</span>} value={<span lang="en">{GLOSSARY[term]}</span>} />)}
      </PropertyGrid>
    </div>
  ) : <p className="datum-meta scr-note">{current ? c.noTerms : c.notLoaded}</p>;
  const glossaryTitle = current ? c.termsIn(current.id) : c.glossary;
  const openFileName = { scenario: 'scenario_brief.md', safety: 'safety_case.md', glossary: 'glossary.csv' }[file];

  return (
    <div ref={ref} className="scr-tl" data-tier={tier}>
      <Toolbar label={c.document} className="scr-tl-bar" data-frame="">
        <ToolbarGroup>
          <span className="datum-toolbar-label" lang="en">Structured Translation Lab</span>
          <span className="scr-project-name">{openFileName}</span>
          <span className="datum-toolbar-label">{c.sourceToTarget}</span>
          {isOpenFile ? <span role="status" className="datum-toolbar-label">{dirty ? c.unsaved : c.saved}</span> : null}
        </ToolbarGroup>
        <ToolbarSpacer />
        <ToolbarGroup>
          <span role="status" className="datum-toolbar-label">
            {!isOpenFile ? c.noFileOpen : approved ? c.approved : open ? c.approveBlocked(open) : c.readyToApprove}
          </span>
          <Button variant="ghost" icon={<ArrowDown />} unavailable={!isOpenFile || open === 0}
            reason={!isOpenFile ? c.noFileOpen : approved ? c.approved : c.readyToApprove} onClick={goToOpen}>{c.nextOpen}</Button>
          <Button unavailable={!dirty || !isOpenFile} reason={isOpenFile ? c.nothingToSave : c.noFileOpen} onClick={() => setDirty(false)}>{c.save}</Button>
          <Button variant="primary" icon={<Check />} unavailable={!isOpenFile || open > 0 || approved}
            reason={!isOpenFile ? c.noFileOpen : approved ? c.approved : c.approveBlocked(open)} onClick={() => setApproved(true)}>{c.approve}</Button>
        </ToolbarGroup>
      </Toolbar>

      {tier === 'wide' ? <Panel title={c.files} className="scr-tl-files">{files}</Panel> : null}

      <section className="scr-tl-doc" aria-label={c.segments}>
        {isOpenFile ? (
          <table ref={table} className="scr-tl-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">#</th>
                <th role="columnheader" scope="col">{c.source}</th>
                <th role="columnheader" scope="col" id={`${names}-target`}>{c.target}</th>
                <th role="columnheader" scope="col">{c.status}</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {segments.map((segment) => {
                const state = stateOf(segment);
                return (
                  <tr key={segment.id} role="row" aria-current={segment.id === selected ? 'true' : undefined}
                    onClick={() => setSelected(segment.id)} onFocusCapture={() => setSelected(segment.id)}>
                    <td role="cell" id={`${names}-${segment.id}`} className="datum-meta datum-num">{segment.id}</td>
                    <td role="cell" lang="ja">{segment.source}</td>
                    <td role="cell">
                      <textarea className="datum-input scr-tl-target" lang="en" aria-labelledby={`${names}-target ${names}-${segment.id}`} value={segment.target} rows={2}
                        data-tier-focus={segment.id === selected ? '' : undefined}
                        onChange={(event) => update(segment.id, { target: event.target.value })} />
                    </td>
                    <td role="cell">
                      <span className="scr-tl-state">
                        <Status tone={tone[state].tone}>{tone[state].label}</Status>
                        {state === 'review' ? (
                          <Button onClick={(event) => {
                            // This button is about to go: keep focus on the same segment.
                            event.currentTarget.closest('tr')?.querySelector('textarea')?.focus();
                            update(segment.id, { flagged: false });
                          }}>{c.markReviewed}</Button>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : <p className="datum-meta">{c.notLoaded}</p>}
      </section>

      {tier === 'wide' ? <Panel title={glossaryTitle} className="scr-tl-glossary" tabIndex={-1}>{glossary}</Panel> : (
        <div className="scr-tl-side">
          <Tabs label={c.glossary} className="scr-tabs-fill"
            items={[
              { value: 'glossary', label: glossaryTitle, panel: glossary },
              { value: 'files', label: c.files, panel: files },
            ]} />
        </div>
      )}

      <StatusBar className="scr-tl-status">
        <span>{isOpenFile ? c.allTranslated(done, segments.length) : c.noFileOpen}</span>
        <StatusBarSpacer />
        <span>{c.model}: <span lang="en">claude-opus-5-5</span></span>
      </StatusBar>
    </div>
  );
}
