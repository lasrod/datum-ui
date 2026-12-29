import { useId, useMemo, useState, type ReactNode } from 'react';
import { Table, TableList, TableListItem, type TableColumn } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { Block, Example } from '../../lib/specimen';

// Claims and the evidence each rests on: plain demonstration data. A piece marked `counter` is counter-evidence, and
// one marked `defeated` carries GSN's defeated cross as well (#322).
type Piece = { ref: string; text: string; meta?: string; counter?: boolean; defeated?: boolean; lang?: string };
type Claim = { id: string; ident: string; claim: string; pieces: Piece[] };
const CLAIMS: Claim[] = [
  { id: 'g1', ident: 'G1', claim: 'The vehicle stops within the required distance', pieces: [
    { ref: 'Sn1', text: 'Brake test report', meta: 'Test result' },
    { ref: 'Sn2', text: 'Brake model checked against the track measurements of March, run by run', meta: 'Analysis' },
    { ref: 'Sn3', text: 'Field incident record', meta: 'Observation', counter: true },
  ] },
  { id: 'g2', ident: 'G2', claim: 'Hazards are identified', pieces: [{ ref: 'Sn4', text: 'Hazard log', meta: 'Analysis' }] },
  { id: 'g3', ident: 'G3', claim: 'The controller software is reviewed', pieces: [
    { ref: 'Sn5', text: 'Code review record', meta: 'Review' },
    { ref: 'Sn12', text: 'Unit test results', meta: 'Test result' },
  ] },
  { id: 'g4', ident: 'G4', claim: 'Sensor faults are detected', pieces: [] },
];
const CLAIMS_JA: Claim[] = [
  { id: 'j1', ident: 'G1', claim: '車両は所定の距離内で停止する', pieces: [
    { ref: 'Sn1', text: 'ブレーキ試験報告書', meta: '試験結果' },
    { ref: 'Sn2', text: 'Brake model validation', meta: '分析', lang: 'en' },
    { ref: 'Sn3', text: '現場の事故記録', meta: '観察', counter: true },
  ] },
  { id: 'j2', ident: 'G2', claim: 'ハザードが特定されている', pieces: [{ ref: 'Sn4', text: 'ハザードログ', meta: '分析' }] },
];
const CLAIMS_MARKS: Claim[] = [
  { id: 'k1', ident: 'G1', claim: 'The vehicle stops within the required distance', pieces: [
    { ref: 'Sn1', text: 'Brake test report', meta: 'Test result' },
    { ref: 'CE2', text: 'Rig not representative', meta: 'Counter-evidence', counter: true, defeated: true },
    { ref: 'Sn3', text: 'Field incident record', meta: 'Observation', counter: true },
  ] },
];
// A narrow Argument column, as Assurance Forge's register has (#330): one identifier too long to sit beside its text.
const CLAIMS_NARROW: Claim[] = [
  { id: 'n1', ident: 'G1', claim: '', pieces: [
    { ref: 'Sn1', text: 'Brake test report' },
    { ref: 'ACP2[FmeaConfidence]', text: 'on Sn1' },
    { ref: 'Sn3', text: 'Field incident record', counter: true },
  ] },
  { id: 'n2', ident: 'G2', claim: '', pieces: [{ ref: 'Sn4', text: 'Hazard log' }, { ref: 'Sn12', text: 'Unit test results' }] },
];
const CLAIMS_NARROW_JA: Claim[] = [
  { id: 'n1', ident: 'G1', claim: '', pieces: [
    { ref: 'Sn1', text: 'ブレーキ試験報告書' },
    { ref: 'ACP2[FmeaConfidence]', text: 'Sn1 について' },
    { ref: 'Sn3', text: '現場の事故記録', counter: true },
  ] },
  { id: 'n2', ident: 'G2', claim: '', pieces: [{ ref: 'Sn4', text: 'ハザードログ' }, { ref: 'Sn12', text: '単体試験結果' }] },
];

/** The mark for counter-evidence: Lucide's circle-minus, under the ISC licence quoted in toggletip.css. */
const COUNTER_MARK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><path d="M8 12h8" />
  </svg>
);

/** GSN's defeated cross: Lucide's x, under the ISC licence quoted in toggletip.css. */
const DEFEATED_MARK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 6 6 18" /><path d="m6 6 12 12" />
  </svg>
);

type Words = { id: string; claim: string; evidence: string; none: string; counter: string; defeated: string };
const EN: Words = { id: 'ID', claim: 'Claim', evidence: 'Evidence', none: 'None yet', counter: 'Counter-evidence', defeated: 'Defeated' };
const JA: Words = { id: 'ID', claim: 'クレーム', evidence: 'エビデンス', none: 'まだありません', counter: '反証', defeated: '無効化済み' };

/** The pieces of a claim, one per line; the one the product has selected, while its row stays chosen, says so. */
function pieces(claim: Claim, words: Words, current: string | null, open: (claim: Claim, piece: Piece) => void): ReactNode {
  if (claim.pieces.length === 0) return <span className="datum-meta">{words.none}</span>;
  return (
    <TableList marks>
      {claim.pieces.map((piece) => (
        <TableListItem key={piece.ref} reference={piece.ref} mono onOpen={() => open(claim, piece)} meta={piece.meta}
          mark={piece.counter ? COUNTER_MARK : undefined} markLabel={piece.counter ? words.counter : undefined}
          marks={piece.defeated ? [{ mark: DEFEATED_MARK, label: words.defeated }] : undefined}
          selected={current === piece.ref}>
          {piece.lang ? <span lang={piece.lang}>{piece.text}</span> : piece.text}
        </TableListItem>
      ))}
    </TableList>
  );
}

function claimColumns(words: Words, current: string | null, open: (claim: Claim, piece: Piece) => void, truncate = false, narrow?: string): TableColumn<Claim>[] {
  // A narrow table: the identifier and the evidence in a column of a fixed width (#330).
  if (narrow) return [
    { id: 'ident', header: words.id, cell: (r) => r.ident, width: '3rem', className: 'datum-mono', rowHeader: true },
    { id: 'evidence', header: words.evidence, cell: (r) => pieces(r, words, current, open), width: narrow, links: true, truncate },
  ];
  return [
    { id: 'ident', header: words.id, cell: (r) => r.ident, width: '3rem', className: 'datum-mono' },
    { id: 'claim', header: words.claim, cell: (r) => r.claim, share: 2, minWidth: '6rem', rowHeader: true },
    { id: 'evidence', header: words.evidence, cell: (r) => pieces(r, words, current, open), share: 3, minWidth: '8rem', links: true, truncate },
  ];
}

/** Many claims, for the windowed table: one to four pieces each, so rows differ in height (decisions/0043). */
function manyClaims(): Claim[] {
  return Array.from({ length: 1000 }, (_, i) => {
    const base = CLAIMS[i % 3]!;
    const count = 1 + (i % 4);
    return {
      id: `m${i}`, ident: `G${i + 1}`, claim: base.claim,
      pieces: Array.from({ length: count }, (_, k) => {
        const piece = CLAIMS[0]!.pieces[k % 3]!;
        return { ...piece, ref: `Sn${i * 4 + k + 1}` };
      }),
    };
  });
}

/**
 * A register of claims with the product's selection: a row, and the piece of it the product shows. A reference
 * selects its piece and its row; another row clears the piece, as choosing a claim selects only its goal.
 */
function ClaimTable({ label, claims, words, start, truncate = false, narrow, windowFrom, onSaid }: {
  label: string; claims: Claim[]; words: Words; start: { row: string; piece: string | null }; truncate?: boolean; narrow?: string; windowFrom?: number; onSaid?: (text: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(start.row);
  const [piece, setPiece] = useState<{ row: string; ref: string } | null>(start.piece ? { row: start.row, ref: start.piece } : null);
  const current = piece && piece.row === selected ? piece.ref : null;
  const columns = useMemo(() => claimColumns(words, current, (claim, p) => {
    setPiece({ row: claim.id, ref: p.ref });
    onSaid?.(`Selected ${p.ref} of ${claim.ident} on the diagram (demonstration: nothing behind it here).`);
  }, truncate, narrow), [words, current, truncate, narrow, onSaid]);
  return (
    <Table label={label} columns={columns} rows={claims} getRowId={(r) => r.id} selected={selected} windowFrom={windowFrom}
      onSelect={(id) => { setSelected(id); setPiece((held) => (held && held.row !== id ? null : held)); }}
      linksHint={words === JA ? 'F2で参照に移動、Escapeで行に戻る' : 'F2 moves to the row\'s references, Escape back'} />
  );
}

/** One row of a table whose list has one item in one state, written as plain HTML would be. */
function StaticListRow({ label, rowSelected, state }: { label: string; rowSelected: boolean; state: 'default' | 'hover' | 'pressed' | 'focus' | 'current' | 'current focus' }) {
  const id = useId();
  const current = state.startsWith('current');
  const force = state === 'hover' ? 'hover' : state === 'pressed' ? 'hover active' : state.endsWith('focus') ? 'focus' : undefined;
  return (
    <table className="datum-table" role="grid" aria-label={label} style={{ ['--datum-table-columns' as string]: '2.5rem minmax(12rem, 1fr)' }}>
      <tbody className="datum-table-body" role="rowgroup">
        <tr className="datum-table-row" role="row" aria-selected={rowSelected} tabIndex={-1}>
          <th className="datum-table-cell datum-mono" role="rowheader" scope="row"><span className="datum-table-cell-text">G1</span></th>
          <td className="datum-table-cell" role="gridcell"><span className="datum-table-cell-text">
            <span className="datum-table-list" role="list" data-marks="">
              <span className="datum-table-list-item" role="listitem">
                <button type="button" className="datum-button datum-reference datum-mono" data-variant="ghost" data-inline="" tabIndex={-1}
                  aria-describedby={`${id}-sn1-text`}>Sn1</button>
                <span id={`${id}-sn1-text`} className="datum-table-list-text">Brake test report <span className="datum-meta">Test result</span></span>
              </span>
              <span className="datum-table-list-item" role="listitem">
                <span className="datum-table-list-mark"><span aria-hidden="true">{COUNTER_MARK}</span><span id={`${id}-sn3-marks`} className="datum-visually-hidden">Counter-evidence</span></span>
                <button type="button" className="datum-button datum-reference datum-mono" data-variant="ghost" data-inline="" tabIndex={-1}
                  data-force={force} aria-current={current ? 'true' : undefined} aria-describedby={`${id}-sn3-marks ${id}-sn3-text`}>Sn3</button>
                <span id={`${id}-sn3-text`} className="datum-table-list-text">Field incident record <span className="datum-meta">Observation</span></span>
              </span>
            </span>
          </span></td>
        </tr>
      </tbody>
    </table>
  );
}

const STATES = [
  ['default', 'default'], ['hover', 'hover'], ['pressed', 'pressed'], ['focus', 'focused'],
  ['current', 'item selected'], ['current focus', 'item selected + focused'],
] as const;

/** The Table's list in a cell, on the Components page: a live register, its examples and its state matrix. */
export function TableListSpecimen({ fixture }: { fixture: string }) {
  const ja = useCopy() === COPY.ja;
  const [said, setSaid] = useState<string | null>(null);
  const many = useMemo(() => (fixture === 'stress' ? manyClaims() : null), [fixture]);
  return (
    <Block title="Table, a list in a cell" id="table-list" group="Lists and tables" note="A cell that lists several items, one per line, each with a reference that opens what it names: a mark in a slot of its own (here counter-evidence), the reference, its text and its meta. A wrapped line starts under the text; an item with several marks widens the slot for the whole list; an item whose reference is too long to sit beside its text puts its text under the reference, and a cut column cuts that reference instead. Each reference is described by its item's marks and text, so ← and → read each item whole. F2 on the row goes to its first reference, ← and → along every reference of the row in reading order, Escape back; a click on one selects its row as well. The item the product has selected keeps a 1px edge once the focus has gone (decisions/0069).">
      <div className="wb-surface" data-table-list="live" style={{ maxInlineSize: '44rem', blockSize: many ? '24rem' : undefined, overflow: 'auto', padding: 0 }}>
        <ClaimTable key={fixture} label={ja ? 'クレームとエビデンス' : 'Claims and evidence'} claims={many ?? (ja ? CLAIMS_JA : CLAIMS)} words={ja ? JA : EN}
          start={many ? { row: 'm2', piece: null } : { row: ja ? 'j1' : 'g1', piece: 'Sn3' }} onSaid={setSaid} />
      </div>
      <p className="wb-note" data-table-list-said="">{said ?? 'A reference selects its piece on the diagram, and the row stays chosen. Choosing another row clears it.'}</p>
      <div className="wb-examples">
        <Example caption="Narrow, the evidence cut: each item one line, the tooltip lists them all">
          <div className="wb-surface" data-table-list="cut" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ClaimTable label="Claims, cut" claims={CLAIMS.slice(0, 3)} words={EN} start={{ row: 'g1', piece: null }} truncate />
          </div>
        </Example>
        <Example caption="A narrow column: an identifier too long to sit beside its text puts its text under itself; the others keep their column (#330)">
          <div className="wb-surface" data-table-list="narrow" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ClaimTable label="Claims, narrow" claims={ja ? CLAIMS_NARROW_JA : CLAIMS_NARROW} words={ja ? JA : EN} start={{ row: 'n2', piece: null }} narrow="190px" />
          </div>
        </Example>
        <Example caption="The same, cut: one line each, the identifier at most half the column, the tooltip lists them all (#330)">
          <div className="wb-surface" data-table-list="narrow-cut" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ClaimTable label="Claims, narrow and cut" claims={ja ? CLAIMS_NARROW_JA : CLAIMS_NARROW} words={ja ? JA : EN} start={{ row: 'n2', piece: null }} narrow="190px" truncate />
          </div>
        </Example>
        <Example caption="Several marks on one item: the slot widens for the whole list, so the references still line up (#322)">
          <div className="wb-surface" data-table-list="marks" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ClaimTable label="Claims, several marks" claims={CLAIMS_MARKS} words={EN} start={{ row: 'k1', piece: null }} />
          </div>
        </Example>
        <Example caption="日本語, one text in English">
          <div className="wb-surface" lang="ja" data-table-list="ja" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ClaimTable label="クレーム" claims={CLAIMS_JA} words={JA} start={{ row: 'j1', piece: 'Sn2' }} />
          </div>
        </Example>
      </div>
      <div className="wb-surface wb-matrix wb-states" data-table-list="matrix" style={{ ['--cols' as string]: 2 }}>
        <span />
        <span className="wb-matrix-head" lang="en">row not chosen</span>
        <span className="wb-matrix-head" lang="en">row chosen</span>
        {STATES.map(([state, name]) => (
          <div key={state} style={{ display: 'contents' }}>
            <span className="wb-matrix-head" lang="en">{name}</span>
            <StaticListRow label={`${name}, row not chosen`} rowSelected={false} state={state} />
            <StaticListRow label={`${name}, row chosen`} rowSelected state={state} />
          </div>
        ))}
      </div>
    </Block>
  );
}
