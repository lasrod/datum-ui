import { useMemo, useState, type ReactNode } from 'react';
import { ExternalLink, Select, Table, type TableColumn, type TableGroup, type TableSort } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { Block, Example } from '../../lib/specimen';

// Columns that do not fit (#426, decisions/0096). Plain demonstration data: six columns, of which four may leave.
type Item = { id: string; name: string; kind: string; size: string; status: string; date: string; path: string };
type Words = {
  label: string; heads: Record<keyof Item, string>; tones: Record<string, 'success' | 'error'>; records: Item[];
  by: string; orders: Record<string, string>;
  done: string; open: string; count: (n: number) => string; hint: string; opens: string;
};
const PATHS = ['https://ci.example.org/runs/0412', 'field/2026/q3/incidents.pdf', 'https://wiki.example.org/display/SAF/hazards'];
/** A size with its spaces kept, so a number and its unit are one word. */
const item = (id: string, name: string, kind: string, size: string, status: string, date: string): Item =>
  ({ id, name, kind, size: size.replaceAll(' ', '\u00a0'), status, date, path: PATHS[(Number(id.slice(1)) - 1) % PATHS.length]! });
const EN: Words = {
  label: 'Evidence', heads: { id: 'Identifier', name: 'Name', kind: 'Kind', size: 'Size', status: 'Status', date: 'Updated', path: 'Location' },
  tones: { Passed: 'success', Failed: 'error' },
  records: [
    item('E1', 'Brake test report', 'Test report', '1 204 kB', 'Passed', '2026-12-03'),
    item('E2', 'Field incident record', 'Record', '86 kB', 'In review', '2026-11-28'),
    item('E3', 'Hazard analysis', 'Analysis', '512 kB', 'Passed', '2026-11-20'),
    item('E4', 'Tool qualification', 'Certificate', '48 kB', 'Failed', '2026-06-30'),
    item('E5', 'Independent review of the perception system\'s safety requirements, second round', 'Review', '2 310 kB', 'In review', '2026-12-10'),
    item('E6', 'Coverage measurement', 'Measurement', '734 kB', 'Passed', '2026-12-01'),
    item('E7', 'Supplier declaration', 'Declaration', '12 kB', 'Not checked', '2026-10-14'),
    item('E8', 'Operating manual', 'Manual', '9 880 kB', 'Passed', '2026-09-02'),
  ],
  by: 'Sort by', orders: { 'name ascending': 'Name, A to Z', 'name descending': 'Name, Z to A', 'id ascending': 'Identifier, first to last', 'id descending': 'Identifier, last to first', 'date descending': 'Updated, newest first', 'date ascending': 'Updated, oldest first' },
  done: 'Received', open: 'Waiting for the supplier', count: (n) => `${n} records`, hint: 'F2 moves to the row\'s links, Escape back', opens: '(opens in a new tab)',
};
const JA: Words = {
  label: 'エビデンス', heads: { id: '識別子', name: '名称', kind: '種別', size: 'サイズ', status: '状態', date: '更新日', path: '場所' },
  tones: { 合格: 'success', 不合格: 'error' },
  records: [
    item('E1', 'ブレーキ試験報告書', '試験報告書', '1 204 kB', '合格', '2026-12-03'),
    item('E2', '現場インシデント記録', '記録', '86 kB', '審査中', '2026-11-28'),
    item('E3', 'ハザード分析', '分析', '512 kB', '合格', '2026-11-20'),
    item('E4', 'ツール認定', '証明書', '48 kB', '不合格', '2026-06-30'),
    item('E5', '認識システムの安全要求に関する独立レビュー、第2回', 'レビュー', '2 310 kB', '審査中', '2026-12-10'),
    item('E6', 'カバレッジ測定', '測定', '734 kB', '合格', '2026-12-01'),
    item('E7', 'サプライヤー宣言書', '宣言書', '12 kB', '未確認', '2026-10-14'),
    item('E8', '取扱説明書', '手引書', '9 880 kB', '合格', '2026-09-02'),
  ],
  by: '並べ替え', orders: { 'name ascending': '名称、昇順', 'name descending': '名称、降順', 'id ascending': '識別子、昇順', 'id descending': '識別子、降順', 'date descending': '更新日、新しい順', 'date ascending': '更新日、古い順' },
  done: '受領済み', open: 'サプライヤー待ち', count: (n) => `${n}件`, hint: 'F2で行のリンクに移動、Escapeで行に戻る', opens: '（新しいタブで開く）',
};

/**
 * The first of `leaves` to go is the highest: the date, the kind, the size, the status. The date sorts from its heading
 * only where that never leaves, or where the same sort is offered outside the table too (`outside`).
 */
const columnsOf = (words: Words, leave: boolean, outside = false): TableColumn<Item>[] => {
  const goes = (order: number) => (leave ? order : undefined);
  return [
    { id: 'id', header: words.heads.id, cell: (r) => r.id, width: '4.5rem', className: 'datum-mono', sortable: true },
    { id: 'name', header: words.heads.name, cell: (r) => r.name, share: 2, minWidth: '12rem', rowHeader: true, sortable: true },
    { id: 'kind', header: words.heads.kind, cell: (r) => r.kind, minWidth: '6rem', leaves: goes(3) },
    { id: 'size', header: words.heads.size, cell: (r) => r.size, width: '5rem', align: 'end', leaves: goes(2) },
    { id: 'status', header: words.heads.status, cell: (r) => <span className="datum-status" data-tone={words.tones[r.status]}>{r.status}</span>, minWidth: '7rem', leaves: goes(1) },
    { id: 'date', header: words.heads.date, cell: (r) => r.date, width: '6.5rem', leaves: goes(4), sortable: !leave || outside },
  ];
};
/** A cut address that leaves: whole in the second line, and a link in either place. */
const linkColumnsOf = (words: Words): TableColumn<Item>[] => [
  { id: 'name', header: words.heads.name, cell: (r) => r.name, share: 2, minWidth: '10rem', rowHeader: true, sortable: true },
  { id: 'path', header: words.heads.path, cell: (r) => <ExternalLink href={r.path} opensLabel={words.opens} onOpen={() => {}} />, minWidth: '9rem', truncate: true, links: true, leaves: 1 },
];
const EN_OUTSIDE = columnsOf(EN, true, true), JA_OUTSIDE = columnsOf(JA, true, true);
const EN_LEAVE = columnsOf(EN, true), EN_STAY = columnsOf(EN, false), EN_LINKS = linkColumnsOf(EN);
const JA_LEAVE = columnsOf(JA, true), JA_STAY = columnsOf(JA, false), JA_LINKS = linkColumnsOf(JA);
const collator = new Intl.Collator(undefined, { numeric: true });
const sorted = (rows: ReadonlyArray<Item>, sort: TableSort | null) => (sort
  ? [...rows].sort((a, b) => (sort.direction === 'ascending' ? 1 : -1) * collator.compare(a[sort.column as keyof Item], b[sort.column as keyof Item])) : [...rows]);

/** 3,000 records, one in eight with a name that wraps. */
const many = (): Item[] => Array.from({ length: 3000 }, (_, i) => {
  const base = EN.records[i % EN.records.length]!;
  return { ...base, id: `E${i + 1}`, name: `${base.name} ${Math.floor(i / EN.records.length) + 1}` };
});

function FitTable({ words, columns, rows = words.records, grouped = false, pane }: {
  words: Words; columns: TableColumn<Item>[]; rows?: ReadonlyArray<Item>; grouped?: boolean;
  /** The pane round the table, where the sort is offered above it too. */
  pane?: (table: ReactNode) => ReactNode;
}) {
  const [selected, setSelected] = useState<string | null>('E3');
  const [sort, setSort] = useState<TableSort | null>({ column: 'name', direction: 'ascending' });
  const shown = useMemo(() => sorted(rows, sort), [rows, sort]);
  const groups = useMemo<TableGroup<Item>[]>(() => {
    const waiting = shown.filter((r) => r.id === 'E7' || r.id === 'E8');
    const rest = shown.filter((r) => !waiting.includes(r));
    return [{ id: 'done', heading: words.done, count: words.count(rest.length), rows: rest }, { id: 'open', heading: words.open, count: words.count(waiting.length), rows: waiting }];
  }, [shown, words]);
  const common = { label: words.label, columns, getRowId: (r: Item) => r.id, selected, onSelect: setSelected, sort, onSortChange: setSort, linksHint: words.hint };
  const table = grouped ? <Table {...common} groups={groups} /> : <Table {...common} rows={shown} />;
  if (!pane) return table;
  return (
    <div style={{ display: 'grid', gap: 'var(--datum-space-8)', justifyItems: 'start' }}>
      <Select label={words.by} options={Object.entries(words.orders).map(([value, label]) => ({ value, label }))} value={sort ? `${sort.column} ${sort.direction}` : null}
        onChange={(value) => { const [column, direction] = value.split(' '); setSort({ column: column!, direction: direction as TableSort['direction'] }); }} />
      {pane(table)}
    </div>
  );
}

/** A pane of one width that scrolls, as a dock's body does. `zoom` draws it larger in the same room, as the browser's zoom does. */
function Pane({ name, width, height, zoom, ja, children }: { name: string; width: string; height?: string; zoom?: number; ja: boolean; children: ReactNode }) {
  return (
    <div className="wb-surface" data-table-fit={name} lang={ja ? 'ja' : undefined}
      style={{ inlineSize: width, maxInlineSize: '100%', blockSize: height, zoom, padding: 0, overflow: 'auto' }}>
      {children}
    </div>
  );
}

/** One table where its columns fit and where they do not, on the Components page; the stress fixture has 3,000 records. */
export function TableFitSpecimen({ fixture }: { fixture: string }) {
  const ja = useCopy() === COPY.ja;
  const long = fixture === 'stress';
  const words = ja && !long ? JA : EN;
  const leave = words === JA ? JA_LEAVE : EN_LEAVE;
  const stay = words === JA ? JA_STAY : EN_STAY;
  const rows = useMemo(() => (long ? many() : words.records), [long, words]);
  const pane = { ja: words === JA };
  const height = long ? '20rem' : undefined;
  return (
    <Block title="Table, columns that do not fit" id="table-fit" group="Lists and tables" note="One table in panes of three widths and at 200 % zoom. When its columns do not fit at their minimums, the least important leave first and their values go to a second line under the row's name, each with its heading for a screen reader: here the date, then the kind, the size and the status. A column says whether it leaves, and in which order (leaves). Where what remains still does not fit, the table scrolls sideways: the name stays, a rule marks its end once scrolled, and a chevron in the heading row says that more columns lie that way.">
      <Example caption="860px: every column fits">
        <Pane name="wide" width="860px" height={height} {...pane}><FitTable words={words} columns={leave} rows={rows} /></Pane>
      </Example>
      <Example caption="560px: the date and the kind have left">
        <Pane name="medium" width="560px" height={height} {...pane}><FitTable words={words} columns={leave} rows={rows} /></Pane>
      </Example>
      <Example caption="360px: the size and the status too">
        <Pane name="narrow" width="360px" height={height} {...pane}><FitTable words={words} columns={leave} rows={rows} /></Pane>
      </Example>
      {long ? null : (
        <>
          <Example caption="The 860px pane at 200 % zoom: it has room for 430px, and is the narrow table">
            <Pane name="zoom" width="430px" zoom={2} {...pane}><FitTable words={words} columns={leave} rows={rows.slice(0, 4)} /></Pane>
          </Example>
          <Example caption="560px: the date has left and still sorts, from the field above, which shows the order at any width">
            <FitTable words={words} columns={words === JA ? JA_OUTSIDE : EN_OUTSIDE} rows={rows.slice(0, 4)}
              pane={(table) => <Pane name="sorted" width="560px" {...pane}>{table}</Pane>} />
          </Example>
          <Example caption="560px, and no column may leave: the table scrolls sideways and the name stays">
            <Pane name="scroll" width="560px" {...pane}><FitTable words={words} columns={stay} /></Pane>
          </Example>
          <Example caption="400px, in groups, and no column may leave: each group's heading and count stay in the pane as the rest scrolls">
            <Pane name="groups" width="400px" height="12rem" {...pane}><FitTable words={words} columns={stay} grouped /></Pane>
          </Example>
          <Example caption="300px: a location that was cut is whole in the second line, and F2 still reaches it">
            <Pane name="links" width="300px" {...pane}><FitTable words={words} columns={words === JA ? JA_LINKS : EN_LINKS} rows={rows.slice(0, 3)} /></Pane>
          </Example>
        </>
      )}
    </Block>
  );
}
