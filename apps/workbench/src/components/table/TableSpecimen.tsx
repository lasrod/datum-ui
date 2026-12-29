import { Fragment, useEffect, useId, useMemo, useState } from 'react';
import { Button, ExternalLink, Table, Toggletip, type TableColumn, type TableSort } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { fmt } from '../../lib/parts';
import { Block, Example } from '../../lib/specimen';

// Records for the table: plain demonstration data, sorted here as a product would.
type EvidenceRecord = { id: string; ident: string; name: string; kind: string; size: number; path: string };
const RECORDS: EvidenceRecord[] = [
  { id: 'e1', ident: 'E1', name: 'Brake test report', kind: 'Test result', size: 412, path: 'reports/2026/brake/run-0412.pdf' },
  { id: 'e2', ident: 'E2', name: 'Hazard log', kind: 'Analysis', size: 96, path: 'safety/hazards/hazard-log.xlsx' },
  { id: 'e3', ident: 'E3', name: 'Fault tree analysis of the electronic stability control under a sensor fault', kind: 'Analysis', size: 1280, path: 'https://wiki.example.org/display/SAF/ESC/fault-tree-sensor-fault' },
  { id: 'e4', ident: 'E4', name: 'Code review record', kind: 'Review', size: 18, path: 'reviews/2026-11/esc-controller.md' },
  { id: 'e5', ident: 'E5', name: 'Unit test results', kind: 'Test result', size: 2048, path: 'https://ci.example.org/runs/8812/junit.xml' },
  { id: 'e6', ident: 'E6', name: 'Requirements trace', kind: 'Trace', size: 340, path: 'requirements/trace/esc.csv' },
  { id: 'e7', ident: 'E7', name: 'Field data summary', kind: 'Observation', size: 75, path: 'field/2026/q3/summary.pdf' },
  { id: 'e8', ident: 'E8', name: 'Independent assessment', kind: 'Review', size: 220, path: 'assessments/independent/esc-v2.pdf' },
];
const RECORDS_JA: EvidenceRecord[] = [
  { id: 'j1', ident: 'E1', name: 'ブレーキ試験報告書', kind: '試験結果', size: 412, path: 'reports/2026/brake/run-0412.pdf' },
  { id: 'j2', ident: 'E2', name: 'ハザードログ', kind: '分析', size: 96, path: 'safety/hazards/hazard-log.xlsx' },
  { id: 'j3', ident: 'E3', name: 'センサー故障時の横滑り防止装置のフォールトツリー解析', kind: '分析', size: 1280, path: 'safety/fta/esc-sensor-fault.fta' },
];
/**
 * Where a record is kept: a web address is a link, which F2 reaches from its row (#122); a path is text. Opening is
 * the demonstration's: the live table's note says which address, and nothing leaves the workbench. The columns are
 * module constants, as a table wants them stable, so the note is reached through this.
 */
let openLink: (href: string) => void = () => {};
const location = (r: EvidenceRecord) => <ExternalLink href={r.path} onOpen={(href) => openLink(href)} />;
const recordColumns = (heads: { ident: string; name: string; kind: string; size: string; path: string }): TableColumn<EvidenceRecord>[] => [
  { id: 'ident', header: heads.ident, cell: (r) => r.ident, width: '3.5rem', sortable: true, className: 'datum-mono' },
  { id: 'name', header: heads.name, cell: (r) => r.name, share: 2, minWidth: '10rem', sortable: true, rowHeader: true },
  { id: 'kind', header: heads.kind, cell: (r) => r.kind, minWidth: '6rem', sortable: true },
  { id: 'size', header: heads.size, cell: (r) => fmt(r.size, 0), width: '5rem', align: 'end', sortable: true },
  { id: 'path', header: heads.path, cell: location, minWidth: '8rem', truncate: true, links: true },
];
const EN_COLUMNS = recordColumns({ ident: 'ID', name: 'Name', kind: 'Kind', size: 'Size (KB)', path: 'Location' });
// A narrow dock: the name and the location give way to their minimums, and the location truncates.
const NARROW_COLUMNS = EN_COLUMNS.filter((column) => column.id !== 'size' && column.id !== 'kind')
  .map((column) => (column.id === 'name' ? { ...column, minWidth: '8rem' } : column.id === 'path' ? { ...column, minWidth: '6rem' } : column));
const NARROW_RECORDS = RECORDS.slice(0, 3);
const JA_COLUMNS = recordColumns({ ident: 'ID', name: '名前', kind: '種類', size: 'サイズ (KB)', path: '場所' });
const collator = new Intl.Collator(undefined, { numeric: true });
function sortRecords(rows: ReadonlyArray<EvidenceRecord>, sort: TableSort | null): EvidenceRecord[] {
  if (!sort) return [...rows];
  const key = sort.column as keyof EvidenceRecord;
  const sign = sort.direction === 'ascending' ? 1 : -1;
  return [...rows].sort((a, b) => sign * (typeof a[key] === 'number' ? (a[key] as number) - (b[key] as number) : collator.compare(String(a[key]), String(b[key]))));
}
function stressRecords(): EvidenceRecord[] {
  return Array.from({ length: 3000 }, (_, i) => {
    const base = RECORDS[i % RECORDS.length]!;
    return { ...base, id: `s${i}`, ident: `E${i + 1}`, name: `${base.name} ${Math.floor(i / RECORDS.length) + 1}` };
  });
}

/** A table with its own sort and selection, so every control in it does what it says. */
function ExampleTable({ label, columns, records, start, initialSort, emptyLabel }: {
  label: string; columns: TableColumn<EvidenceRecord>[]; records: EvidenceRecord[]; start: string | null; initialSort: TableSort; emptyLabel?: string;
}) {
  const [sort, setSort] = useState<TableSort | null>(initialSort);
  const [selected, setSelected] = useState<string | null>(start);
  const rows = useMemo(() => sortRecords(records, sort), [records, sort]);
  return <Table label={label} columns={columns} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
    sort={sort} onSortChange={setSort} emptyLabel={emptyLabel} />;
}

const NO_RECORDS: EvidenceRecord[] = [];

/** Several addresses in one cut cell: F2, then → and ←, shows each from its start (#135). */
type LinkedRecord = { id: string; ident: string; links: string[] };
const LINKED: LinkedRecord[] = [
  { id: 'l1', ident: 'E1', links: ['https://ci.example.org/runs/8812', 'https://wiki.example.org/display/SAF/ESC/fault-tree-sensor-fault', 'https://example.org/r/0412'] },
  { id: 'l2', ident: 'E2', links: ['https://example.org/r/0413'] },
];
const LINKED_COLUMNS: TableColumn<LinkedRecord>[] = [
  { id: 'ident', header: 'ID', cell: (r) => r.ident, width: '3.5rem', rowHeader: true, className: 'datum-mono' },
  { id: 'links', header: 'Location', truncate: true, links: true, cell: (r) => r.links.map((href, i) => (
    <span key={href}>{i > 0 ? '; ' : null}<ExternalLink href={href} onOpen={(address) => openLink(address)} /></span>
  )) },
];
function LinkedTable({ label }: { label: string }) {
  const [selected, setSelected] = useState<string | null>('l1');
  return (
    <div className="wb-surface" data-table-linked="" style={{ inlineSize: '18rem', maxInlineSize: '100%', padding: 0, overflow: 'auto' }}>
      <Table label={label} columns={LINKED_COLUMNS} rows={LINKED} getRowId={(r) => r.id} selected={selected} onSelect={setSelected} />
    </div>
  );
}

function TableDemo({ long }: { long: boolean }) {
  const source = useMemo(() => (long ? stressRecords() : RECORDS), [long]);
  const [sort, setSort] = useState<TableSort | null>({ column: 'ident', direction: 'ascending' });
  const rows = useMemo(() => sortRecords(source, sort), [source, sort]);
  const [selected, setSelected] = useState<string | null>(long ? 's4' : 'e3');
  const [opened, setOpened] = useState(0);
  // One line for what was last done, a row's action or a link opened: the later replaces the earlier.
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    openLink = (href) => setSaid(`Opened ${href} (demonstration: nothing leaves the workbench).`);
    return () => { openLink = () => {}; };
  }, []);
  return (
    <>
      {long ? (
        <div className="wb-row" data-table-stress="">
          <Button onClick={() => setOpened((n) => n + 1)}>Open again</Button>
          <span className="datum-meta">Demonstration: shows the same 3,000 rows again, as opening a register does.</span>
        </div>
      ) : null}
      <div key={opened} className="wb-surface" data-table-demo="live" style={{ maxInlineSize: '44rem', blockSize: long ? '28rem' : '12rem', overflow: 'auto', padding: 0 }}>
        <Table label="Evidence" columns={EN_COLUMNS} rows={rows} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
          sort={sort} onSortChange={setSort} onAction={(id) => setSaid(`Row action on ${rows.find((r) => r.id === id)?.ident ?? id} (nothing behind it here).`)} actionHint="Enter shows the evidence on the diagram" />
      </div>
      <p className="wb-note" data-table-said="">{said ?? 'Enter or a double click is the row’s action. A web address in Location is a link: F2 reaches it from its row, Escape returns.'}</p>
      <div className="wb-examples">
        <Example caption="Empty">
          <div className="wb-surface" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="Empty" columns={EN_COLUMNS} records={NO_RECORDS} start={null}
              initialSort={{ column: 'ident', direction: 'ascending' }} emptyLabel="No evidence yet" />
          </div>
        </Example>
        <Example caption="Narrow: the location truncates, the name wraps">
          <div className="wb-surface" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="Narrow" columns={NARROW_COLUMNS} records={NARROW_RECORDS} start="e3" initialSort={{ column: 'ident', direction: 'ascending' }} />
          </div>
        </Example>
        <Example caption="日本語">
          <div className="wb-surface" lang="ja" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <ExampleTable label="エビデンス" columns={JA_COLUMNS} records={RECORDS_JA} start="j3"
              initialSort={{ column: 'name', direction: 'descending' }} emptyLabel="エビデンスはまだありません" />
          </div>
        </Example>
      </div>
    </>
  );
}

/** One row of a table in one state, the state forced on the row itself: forcing it on a wrapper would force the heading row too. */
function StaticTable({ label, selected = false, force, reason }: { label: string; selected?: boolean; force?: string; reason?: string }) {
  const why = useId();
  return (
    <>
    <table className="datum-table" role="grid" aria-label={label} style={{ ['--datum-table-columns' as string]: '3.5rem minmax(8rem, 1fr)' }}>
      <thead className="datum-table-head" role="rowgroup">
        <tr className="datum-table-row" role="row">
          <th className="datum-table-heading" role="columnheader">ID</th>
          <th className="datum-table-heading" role="columnheader">Name</th>
        </tr>
      </thead>
      <tbody className="datum-table-body" role="rowgroup">
        <tr className="datum-table-row" role="row" aria-selected={selected} tabIndex={-1} data-force={force}
          aria-disabled={reason ? true : undefined} aria-describedby={reason ? why : undefined}>
          <td className="datum-table-cell datum-mono" role="gridcell"><span className="datum-table-cell-text">E2</span></td>
          <th className="datum-table-cell" role="rowheader" scope="row"><span className="datum-table-cell-text">Hazard log</span></th>
        </tr>
      </tbody>
    </table>
    {reason ? <span id={why} hidden>{reason}</span> : null}
    </>
  );
}
export const tableCell = (label: string, selected: boolean, force?: string, reason?: string) => <StaticTable label={label} selected={selected} force={force} reason={reason} />;

/** Records to cite, two cited already (#298): plain demonstration data. */
const CITABLE = RECORDS.slice(0, 5);
const CITABLE_JA = RECORDS_JA;
const CITED = new Set(['e2', 'e4', 'j2']);
const CITABLE_COLUMNS = EN_COLUMNS.filter((column) => column.id !== 'size');
const CITABLE_COLUMNS_JA = JA_COLUMNS.filter((column) => column.id !== 'size');

/** A table whose rows the product can act on, but not all of them now (#298). */
export function TableUnavailableSpecimen() {
  const ja = useCopy() === COPY.ja;
  const rows = ja ? CITABLE_JA : CITABLE;
  const reason = ja ? 'Sn1 で引用済み' : 'Already cited by Sn1';
  const [selected, setSelected] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const states: Array<[string, boolean, string | undefined]> = [
    ['Default', false, undefined], ['Hover', false, 'hover'], ['Selected', true, undefined], ['Focused', false, 'focus'], ['Selected and focused', true, 'focus'],
  ];
  return (
    <Block title="Table, a row that is unavailable" id="table-unavailable" group="Lists and tables" note="A row the product cannot act on now, with a reason, such as a record cited already. It is drawn as an unavailable list item is, in the disabled text colour, and stays selectable and in the arrows' order, so its reason is read: the row's description. The reason shows under the row's name after the pointer rests 300 ms and on keyboard focus; Enter, or a double click, shows it at once and says it, and runs nothing. Selected, it keeps the selected surface and edge with its own text, so selected, unavailable and both are three looks.">
      <div className="wb-surface wb-matrix wb-states" data-table-unavailable-matrix="" style={{ ['--cols' as string]: 2, maxInlineSize: '44rem' }}>
        <span />
        <span className="wb-matrix-head" lang="en">available</span>
        <span className="wb-matrix-head" lang="en">unavailable</span>
        {states.map(([name, chosen, force]) => (
          <Fragment key={name}>
            <span className="wb-matrix-head" lang="en">{name.toLowerCase()}</span>
            {tableCell(name, chosen, force)}
            {tableCell(`${name}, unavailable`, chosen, force, reason)}
          </Fragment>
        ))}
      </div>
      <div className="wb-surface" data-table-unavailable="live" lang={ja ? 'ja' : undefined}
        style={{ inlineSize: '34rem', maxInlineSize: '100%', padding: 0, overflow: 'auto' }}>
        <Table label={ja ? 'エビデンス' : 'Citable evidence'} columns={ja ? CITABLE_COLUMNS_JA : CITABLE_COLUMNS} rows={rows} getRowId={(r) => r.id}
          selected={selected} onSelect={setSelected} unavailable={(r) => (CITED.has(r.id) ? reason : null)}
          onAction={(id) => setSaid(`Cited ${rows.find((r) => r.id === id)?.ident ?? id} (nothing behind it here).`)}
          actionHint={ja ? 'Enterで引用' : 'Enter cites it'} />
      </div>
      <p className="wb-note" data-table-unavailable-said="">{said ?? 'Enter or a double click cites a row. E2 and E4 are cited already: they say why instead.'}</p>
    </Block>
  );
}

/** The Table's block on the Components page; the stress fixture shows 3,000 rows. */
export function TableSpecimen({ fixture }: { fixture: string }) {
  return (
    <Block title="Table" id="table" group="Lists and tables" note={fixture === 'stress'
      ? 'Stress: 3,000 rows, one in eight wrapping. Only the rows in view, 10 more at each end and the focused row are in the page, and the grid says it has 3,001 rows; the heading row stays at the top of the scroller (decisions/0043).'
      : 'Records in rows under named columns, read-only. One Tab stop: ↑/↓ move and select a row, Home/End, PageUp/PageDown; ↑ from the first row goes to the headings, where ←/→ move, Enter sorts and ↓ returns. Enter on a row is its action. A link in a cell is reached with F2, ← and → move along the row’s links, and Escape returns; a click on one selects its row and opens it. A heading sorts the rows, and the product does the sorting; a column is a fixed width or a share of the rest. Cells wrap between words; a column of paths truncates.'}>
      <TableDemo key={fixture} long={fixture === 'stress'} />
    </Block>
  );
}

type Problem = { id: string; text: string; node: string; about: string };
const PROBLEMS: Problem[] = [
  { id: 'p1', text: 'No hazard named', node: 'G4', about: 'A goal about safety names the hazard it answers.' },
  { id: 'p2', text: 'Plan given, not a result', node: 'Sn2', about: 'A plan says what will be done. Evidence shows what was found.' },
  { id: 'p3', text: 'Report has no date', node: 'Sn5', about: 'Without a date nobody can tell which design the report covers.' },
];
const PROBLEMS_JA: Problem[] = [
  { id: 'p1', text: 'ハザードの記載なし', node: 'G4', about: '安全に関するゴールには、対象のハザードを書きます。' },
  { id: 'p2', text: '結果ではなく計画', node: 'Sn2', about: '計画は予定を示します。証拠は結果を示します。' },
  { id: 'p3', text: 'レポートに日付なし', node: 'Sn5', about: '日付がないと、どの設計のレポートか分かりません。' },
];

/** Records that can each be asked about: a toggletip in a cell of its own (decisions/0056). */
export function TableHelpSpecimen() {
  const [selected, setSelected] = useState<string | null>('p2');
  const ja = useCopy() === COPY.ja;
  const columns: TableColumn<Problem>[] = [
    { id: 'text', header: ja ? '問題' : 'Problem', cell: (r) => r.text, rowHeader: true },
    { id: 'node', header: ja ? 'ノード' : 'Node', cell: (r) => r.node, width: '4rem', className: 'datum-mono' },
    { id: 'about', header: ja ? '説明' : 'About', width: '4rem',
      cell: (r) => <Toggletip label={ja ? `詳細情報：${r.text}` : `About this problem: ${r.text}`}>{r.about}</Toggletip> },
  ];
  return (
    <Block title="Table, a (?) on every row" id="table-help" group="Lists and tables" note="A list whose rows can each be asked about is a Table, not a ListBox: an option cannot hold a button. The (?) has a column of its own and is not a Tab stop. F2 on the row goes to it, Enter or Space opens it, Escape closes it, and Escape again returns to the row. A click on one opens it and selects its row.">
      <div className="wb-surface" data-table-help="" style={{ inlineSize: '24rem', maxInlineSize: '100%', padding: 0, overflow: 'auto' }}>
        <Table label={ja ? '問題' : 'Problems'} columns={columns} rows={ja ? PROBLEMS_JA : PROBLEMS} getRowId={(r) => r.id} selected={selected} onSelect={setSelected}
          linksHint={ja ? 'F2で説明に移動、Escapeで行に戻る' : 'F2 moves to the explanation, Escape back'} />
      </div>
    </Block>
  );
}

/** Several links in a cut cell, beside the Table's own block. */
export function TableLinksSpecimen() {
  return (
    <Block title="Table, several links in a cell" id="table-links" group="Lists and tables" note="A cut cell that holds several addresses. F2 on the row, then → and ←: the cell shows each link from its start, and the tooltip underlines it in the cell's whole text.">
      <LinkedTable label="Linked" />
    </Block>
  );
}
