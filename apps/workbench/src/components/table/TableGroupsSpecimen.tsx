import { useMemo, useRef, useState } from 'react';
import { Button, PropertyGrid, Table, type TableColumn, type TableGroup, type TableHandle, type TableSort } from '@assurance-forge/datum-react';
import { COPY, useCopy } from '../../lib/copy';
import { Block, Example } from '../../lib/specimen';

// Rows in groups (#425, decisions/0095). Plain demonstration data: work units under the headings they belong to,
// one group with none, and one with a heading too long for a line.
type WorkUnit = { id: string; text: string; verdict: string };
type Words = {
  label: string; ident: string; unit: string; verdict: string; none: string; nothing: string;
  show: (id: string) => string; groups: TableGroup<WorkUnit>[];
};
const EN: Words = {
  label: 'Work units', ident: 'Identifier', unit: 'Work unit', verdict: 'Verdict', none: 'No work units', nothing: 'Nothing selected',
  show: (id) => `Show ${id}`,
  groups: [
    { id: 'cov', heading: 'ATE_COV.2 Analysis of coverage', count: '2 of 4 decided', rows: [
      { id: 'COV.2-1', text: 'The coverage analysis names every interface of the functional specification', verdict: 'Pass' },
      { id: 'COV.2-2', text: 'Each interface has at least one test', verdict: 'Pass' },
      { id: 'COV.2-3', text: 'The tests match the test documentation', verdict: 'Not decided' },
      { id: 'COV.2-4', text: 'The analysis is complete', verdict: 'Not decided' },
    ] },
    { id: 'ind', heading: 'ATE_IND.2 Independent testing, sample', count: '0 of 0 decided', rows: [] },
    { id: 'fun', heading: 'ATE_FUN.1 Functional testing, with the test plans, the expected results and the actual results the developer recorded for each security function', count: '1 of 3 decided', rows: [
      { id: 'FUN.1-1', text: 'The test documentation has plans, expected results and actual results', verdict: 'Pass' },
      { id: 'FUN.1-2', text: 'The test plans say how each test is run', verdict: 'Not decided' },
      { id: 'FUN.1-3', text: 'The actual results agree with the expected results', verdict: 'Not decided' },
    ] },
    { id: 'dpt', heading: 'ATE_DPT.1 Testing: basic design', count: '0 of 2 decided', rows: [
      { id: 'DPT.1-1', text: 'The tests show each subsystem behaving as the design says', verdict: 'Not decided' },
      { id: 'DPT.1-2', text: 'The analysis of depth is complete', verdict: 'Not decided' },
    ] },
  ],
};
const JA: Words = {
  label: 'ワークユニット', ident: '識別子', unit: 'ワークユニット', verdict: '判定', none: 'ワークユニットはありません', nothing: '選択なし',
  show: (id) => `${id} を表示`,
  groups: [
    { id: 'cov', heading: 'ATE_COV.2 カバレッジの分析', count: '4件中2件判定済み', rows: [
      { id: 'COV.2-1', text: 'カバレッジ分析は機能仕様のすべてのインタフェースを示している', verdict: '合格' },
      { id: 'COV.2-2', text: '各インタフェースに少なくとも一つのテストがある', verdict: '合格' },
      { id: 'COV.2-3', text: 'テストはテスト証拠資料と一致している', verdict: '未判定' },
      { id: 'COV.2-4', text: '分析は完全である', verdict: '未判定' },
    ] },
    { id: 'ind', heading: 'ATE_IND.2 独立テスト、サンプル', count: '0件中0件判定済み', rows: [] },
    { id: 'fun', heading: 'ATE_FUN.1 機能テスト、開発者がセキュリティ機能ごとに記録したテスト計画、期待されるテスト結果および実際のテスト結果を含む', count: '3件中1件判定済み', rows: [
      { id: 'FUN.1-1', text: 'テスト証拠資料にはテスト計画、期待される結果、実際の結果が含まれている', verdict: '合格' },
      { id: 'FUN.1-2', text: 'テスト計画は各テストの実行方法を示している', verdict: '未判定' },
      { id: 'FUN.1-3', text: '実際の結果は期待される結果と一致している', verdict: '未判定' },
    ] },
    { id: 'dpt', heading: 'ATE_DPT.1 テスト：基本設計', count: '2件中0件判定済み', rows: [
      { id: 'DPT.1-1', text: 'テストは各サブシステムが設計どおりに動作することを示している', verdict: '未判定' },
      { id: 'DPT.1-2', text: '深さの分析は完全である', verdict: '未判定' },
    ] },
  ],
};
const unitColumns = (words: Words, narrow = false): TableColumn<WorkUnit>[] => [
  { id: 'id', header: words.ident, cell: (r) => r.id, width: narrow ? '4.5rem' : '5.5rem', sortable: true, className: 'datum-mono' },
  { id: 'text', header: words.unit, cell: (r) => r.text, share: 2, minWidth: narrow ? '7rem' : '10rem', rowHeader: true },
  { id: 'verdict', header: words.verdict, cell: (r) => r.verdict, minWidth: narrow ? '4.5rem' : '6rem' },
];
const EN_COLUMNS = unitColumns(EN);
const JA_COLUMNS = unitColumns(JA);
const EN_NARROW = unitColumns(EN, true);
const JA_NARROW = unitColumns(JA, true);
const collator = new Intl.Collator(undefined, { numeric: true });
/** The product sorts, within each group: a group's place is its own. */
const sortGroups = (groups: ReadonlyArray<TableGroup<WorkUnit>>, sort: TableSort | null) => (sort
  ? groups.map((group) => ({ ...group, rows: [...group.rows].sort((a, b) => (sort.direction === 'ascending' ? 1 : -1) * collator.compare(a.id, b.id)) }))
  : groups);

/** 60 groups of 49 work units and their own rows: 3,000 rows, one group in ten with a heading that wraps. */
function manyGroups(): TableGroup<WorkUnit>[] {
  return Array.from({ length: 60 }, (_, g) => ({
    id: `g${g}`,
    heading: g % 10 === 3 ? `Group ${g + 1}, with a heading long enough to take a second line in a table as narrow as this one is here` : `Group ${g + 1}`,
    count: '0 of 49 decided',
    rows: Array.from({ length: 49 }, (_, r) => ({ id: `U${g + 1}.${r + 1}`, text: `Work unit ${g + 1}.${r + 1}`, verdict: 'Not decided' })),
  }));
}

/** A table in groups with its own sort and selection. */
function GroupedTable({ words, columns, groups = words.groups, start, onSelected, handle }: {
  words: Words; columns: TableColumn<WorkUnit>[]; groups?: ReadonlyArray<TableGroup<WorkUnit>>; start: string | null;
  onSelected?: (id: string) => void; handle?: React.Ref<TableHandle<string>>;
}) {
  const [sort, setSort] = useState<TableSort | null>({ column: 'id', direction: 'ascending' });
  const [selected, setSelected] = useState<string | null>(start);
  const sorted = useMemo(() => sortGroups(groups, sort), [groups, sort]);
  return <Table ref={handle} label={words.label} columns={columns} groups={sorted} getRowId={(r) => r.id} selected={selected}
    onSelect={(id) => { setSelected(id); onSelected?.(id); }} sort={sort} onSortChange={setSort} emptyLabel={words.none} />;
}

/** A group's row, or the first record under one, in one state, forced on the row itself. */
function StaticGroup({ label, force, record }: { label: string; force?: string; record?: 'selected' | 'selected focus' }) {
  return (
    <table className="datum-table" role="grid" aria-label={label} style={{ ['--datum-table-columns' as string]: '5.5rem minmax(8rem, 1fr)' }}>
      <thead className="datum-table-head" role="rowgroup">
        <tr className="datum-table-row" role="row">
          <th className="datum-table-heading" role="columnheader">Identifier</th>
          <th className="datum-table-heading" role="columnheader">Work unit</th>
        </tr>
      </thead>
      <tbody className="datum-table-body" role="rowgroup">
        <tr className="datum-table-row datum-table-group" role="row" tabIndex={-1} data-force={record ? undefined : force}>
          <th className="datum-table-group-heading" role="rowheader" scope="rowgroup" aria-colspan={2}>
            <span className="datum-table-group-text">ATE_COV.2 Analysis of coverage</span>{' '}
            <span className="datum-table-group-count">2 of 4 decided</span>
          </th>
        </tr>
        <tr className="datum-table-row" role="row" aria-selected={!!record} tabIndex={-1} data-force={record === 'selected focus' ? 'focus' : undefined}>
          <td className="datum-table-cell datum-mono" role="gridcell"><span className="datum-table-cell-text">COV.2-1</span></td>
          <th className="datum-table-cell" role="rowheader" scope="row"><span className="datum-table-cell-text">Each interface has a test</span></th>
        </tr>
      </tbody>
    </table>
  );
}

const STATES: Array<[string, string | undefined, ('selected' | 'selected focus')?]> = [
  ['default', undefined], ['hover', 'hover'], ['pressed', 'pressed'], ['focused', 'focus'],
  ['the record under it selected', undefined, 'selected'], ['the record under it selected and focused', undefined, 'selected focus'],
];

/** The Table's rows in groups, on the Components page; the stress fixture shows 3,000 rows in 60 groups. */
export function TableGroupsSpecimen({ fixture }: { fixture: string }) {
  const ja = useCopy() === COPY.ja;
  const words = ja ? JA : EN;
  const many = useMemo(() => (fixture === 'stress' ? manyGroups() : null), [fixture]);
  return (
    <Block title="Table, rows in groups" id="table-groups" group="Lists and tables" note={many
      ? 'Stress: 3,000 rows in 60 groups, one heading in ten wrapping. Only the rows in view, 10 more at each end, the focused row and the row of the group in view are in the page; the groups out of view are one spacer (decisions/0043, 0095).'
      : 'Records in groups in one table, under one heading row: each group is a body whose first row is its heading, a row among rows, with a count in whole words at its end. One Tab stop, and ↑/↓, Home, End, PageUp and PageDown go through every group. A group\'s row takes the focus and is read, and is never selected: the selection stays where it was, and Space and Enter do nothing there. A group with no records is kept, as its heading alone. The group\'s row stays under the column headings while its records scroll, and the next group\'s pushes it off. The heading sorts within each group, and the product does the sorting. Folding a group is not built.'}>
      <div className="wb-surface" data-table-groups="live" lang={ja ? 'ja' : undefined}
        style={{ maxInlineSize: '44rem', blockSize: many ? '28rem' : '13rem', overflow: 'auto', padding: 0 }}>
        <GroupedTable key={fixture} words={many ? EN : words} columns={ja && !many ? JA_COLUMNS : EN_COLUMNS} groups={many ?? undefined} start={many ? 'U1.3' : 'COV.2-2'} />
      </div>
      <div className="wb-examples">
        <Example caption="Every group in view: a group with none, and a heading that wraps">
          <div className="wb-surface" data-table-groups="whole" lang={ja ? 'ja' : undefined} style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <GroupedTable words={words} columns={ja ? JA_NARROW : EN_NARROW} start="FUN.1-1" />
          </div>
        </Example>
        <Example caption="Nothing selected, in a region narrower than its columns: it scrolls sideways, and each group's heading and count stay in view">
          <div className="wb-surface" data-table-groups="narrow" lang={ja ? 'ja' : undefined} style={{ inlineSize: '100%', maxInlineSize: '17rem', padding: 0, overflow: 'auto' }}>
            <GroupedTable words={words} columns={ja ? JA_NARROW : EN_NARROW} start={null} />
          </div>
        </Example>
        <Example caption="日本語">
          <div className="wb-surface" data-table-groups="ja" lang="ja" style={{ inlineSize: '100%', padding: 0, overflow: 'auto' }}>
            <GroupedTable words={JA} columns={JA_NARROW} start="COV.2-1" />
          </div>
        </Example>
      </div>
      <div className="wb-surface wb-matrix wb-states" data-table-groups="matrix" style={{ ['--cols' as string]: 1, maxInlineSize: '36rem' }}>
        <span />
        <span className="wb-matrix-head" lang="en">a group&rsquo;s row</span>
        {STATES.map(([name, force, record]) => (
          <div key={name} style={{ display: 'contents' }}>
            <span className="wb-matrix-head" lang="en">{name}</span>
            <StaticGroup label={`Group, ${name}`} force={force} record={record} />
          </div>
        ))}
      </div>
    </Block>
  );
}

/**
 * Work units and the one that is selected, as a product would hold them (Compositions): the register in groups in
 * a dock's body, the selected work unit beside it, and a button that selects one in another group and brings it
 * into view through the table's handle, below the column headings and its group's row.
 */
export function WorkUnitsDemo() {
  const ja = useCopy() === COPY.ja;
  const words = ja ? JA : EN;
  const columns = ja ? JA_COLUMNS : EN_COLUMNS;
  const table = useRef<TableHandle<string>>(null);
  const [selected, setSelected] = useState<string | null>('COV.2-2');
  const group = words.groups.find((each) => each.rows.some((r) => r.id === selected));
  const unit = group?.rows.find((r) => r.id === selected);
  const far = 'DPT.1-2';
  return (
    <div className="wb-surface" data-work-units="" lang={ja ? 'ja' : undefined}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--datum-space-16)', maxInlineSize: '60rem', padding: 0 }}>
      <div data-work-units-table="" style={{ flex: '3 1 22rem', minInlineSize: 0, blockSize: '14rem', overflow: 'auto' }}>
        <Table ref={table} label={words.label} columns={columns} groups={words.groups} getRowId={(r) => r.id} selected={selected} onSelect={setSelected} emptyLabel={words.none} />
      </div>
      <div style={{ flex: '1 1 14rem', minInlineSize: 0, padding: 'var(--datum-space-12)', display: 'grid', alignContent: 'start', gap: 'var(--datum-space-12)' }}>
        {/* The group's heading is a sentence, so it wraps as one; a property's value is one line. */}
        <p data-work-units-group="" style={{ margin: 0, overflowWrap: 'anywhere' }}>{group?.heading ?? words.nothing}</p>
        <PropertyGrid>
          <div className="datum-property-row"><dt>{words.ident}</dt><dd className="datum-mono">{unit?.id ?? words.nothing}</dd></div>
          <div className="datum-property-row"><dt>{words.verdict}</dt><dd>{unit?.verdict ?? words.nothing}</dd></div>
        </PropertyGrid>
        <div>
          <Button onClick={() => { setSelected(far); table.current?.scrollToRow(far); }}>{words.show(far)}</Button>
        </div>
      </div>
    </div>
  );
}
