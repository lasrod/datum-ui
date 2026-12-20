import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { DatumRoot, Table, TableList, TableListItem, type TableColumn } from '../../index';

// Claims and the pieces of evidence each rests on, as a register lists them (#261).
type Piece = { ref: string; text: string; meta?: string; counter?: boolean; lang?: string };
type Claim = { id: string; ident: string; pieces: Piece[]; argument: Piece[] };
const CLAIMS: Claim[] = [
  { id: 'g1', ident: 'G1', pieces: [
    { ref: 'Sn1', text: 'Brake test report', meta: 'Test result' },
    { ref: 'Sn3', text: 'Field incident record', counter: true },
  ], argument: [{ ref: 'S1', text: 'Argument over tests' }] },
  { id: 'g2', ident: 'G2', pieces: [{ ref: 'Sn4', text: 'ハザードログ', lang: 'ja' }], argument: [] },
];

function Register({ truncate = false, current = null, onOpen = () => {} }: {
  truncate?: boolean; current?: string | null; onOpen?: (ref: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>('g1');
  const list = (pieces: Piece[]) => (
    <TableList>
      {pieces.map((piece) => (
        <TableListItem key={piece.ref} reference={piece.ref} mono onOpen={() => onOpen(piece.ref)} meta={piece.meta}
          mark={piece.counter ? '⊖' : undefined} markLabel={piece.counter ? 'Counter-evidence' : undefined} selected={current === piece.ref}>
          {piece.lang ? <span lang={piece.lang}>{piece.text}</span> : piece.text}
        </TableListItem>
      ))}
    </TableList>
  );
  const columns: TableColumn<Claim>[] = [
    { id: 'ident', header: 'ID', cell: (r) => r.ident, rowHeader: true },
    { id: 'evidence', header: 'Evidence', cell: (r) => list(r.pieces), truncate, links: true },
    { id: 'argument', header: 'Argument', cell: (r) => list(r.argument) },
  ];
  return (
    <>
      <Table label="Claims" columns={columns} rows={CLAIMS} getRowId={(r) => r.id} selected={selected} onSelect={setSelected} />
      <button type="button">After</button>
    </>
  );
}

const row = (name: RegExp) => screen.getByRole('row', { name });
const reference = (name: string) => screen.getByRole('button', { name });

describe('TableList', () => {
  it('is a list a screen reader counts, its references out of the Tab order', async () => {
    const user = userEvent.setup();
    render(<Register />);
    const [evidence] = within(row(/G1/)).getAllByRole('list');
    expect(within(evidence!).getAllByRole('listitem')).toHaveLength(2);
    for (const button of within(row(/G1/)).getAllByRole('button')) expect(button).toHaveAttribute('tabindex', '-1');
    await user.tab();
    expect(row(/G1/)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('reads a mark by its meaning, not its glyph', () => {
    render(<Register />);
    const [, counter] = within(within(row(/G1/)).getAllByRole('list')[0]!).getAllByRole('listitem');
    expect(counter).toHaveTextContent('⊖Counter-evidenceSn3Field incident record');
    expect(within(counter!).getByText('⊖')).toHaveAttribute('aria-hidden', 'true');
    // The slot is kept on every item of a list that has a mark, in the CSS; the item without one has no mark.
    expect(within(row(/G1/)).getAllByRole('listitem')[0]!.querySelector('.datum-table-list-mark')).toBeNull();
  });

  it('describes each reference by its item\'s mark and text, so the arrow keys read each item whole (#322)', () => {
    render(<Register />);
    expect(reference('Sn3')).toHaveAccessibleDescription('Counter-evidence Field incident record');
    expect(reference('Sn1')).toHaveAccessibleDescription('Brake test report Test result');
  });

  it('carries several marks, each read by its meaning in one list, and the reference described by them (#322)', () => {
    render(
      <DatumRoot lang="en">
        <TableList>
          <TableListItem reference="CE2" onOpen={() => {}} mark="⊖" markLabel="Counter-evidence"
            marks={[{ mark: '✕', label: 'Defeated' }, { mark: '•' }]}>Rig not representative</TableListItem>
        </TableList>
      </DatumRoot>,
    );
    const item = screen.getByRole('listitem');
    const slot = item.querySelector('.datum-table-list-mark')!;
    expect(within(slot as HTMLElement).getByText('⊖')).toHaveAttribute('aria-hidden', 'true');
    expect(within(slot as HTMLElement).getByText('✕')).toHaveAttribute('aria-hidden', 'true');
    // A mark without a meaning is read as it is, as one mark alone is.
    expect(within(slot as HTMLElement).getByText('•')).not.toHaveAttribute('aria-hidden');
    expect(slot.querySelector('.datum-visually-hidden')).toHaveTextContent(/^Counter-evidence, Defeated$/);
    expect(screen.getByRole('button', { name: 'CE2' })).toHaveAccessibleDescription('Counter-evidence, Defeated Rig not representative');
  });

  it('says which item the product has selected with aria-current on its reference', () => {
    render(<Register current="Sn3" />);
    expect(reference('Sn3')).toHaveAttribute('aria-current', 'true');
    expect(reference('Sn1')).not.toHaveAttribute('aria-current');
    expect(reference('Sn3').closest('[role="listitem"]')).not.toHaveAttribute('aria-current');
  });

  it('keeps the list marked for its slot when asked, with no mark in it', () => {
    render(<TableList marks><TableListItem reference="Sn1" onOpen={() => {}}>Brake test report</TableListItem></TableList>);
    expect(screen.getByRole('list')).toHaveAttribute('data-marks');
  });

  it('goes along every reference of the row in reading order, across cells, and back with Escape (decisions/0046)', () => {
    render(<Register />);
    act(() => row(/G1/).focus());
    fireEvent.keyDown(row(/G1/), { key: 'F2' });
    expect(reference('Sn1')).toHaveFocus();
    fireEvent.keyDown(reference('Sn1'), { key: 'ArrowRight' });
    expect(reference('Sn3')).toHaveFocus();
    fireEvent.keyDown(reference('Sn3'), { key: 'ArrowRight' });
    expect(reference('S1')).toHaveFocus();
    // The last: no wrap.
    fireEvent.keyDown(reference('S1'), { key: 'ArrowRight' });
    expect(reference('S1')).toHaveFocus();
    fireEvent.keyDown(reference('S1'), { key: 'Home' });
    expect(reference('Sn1')).toHaveFocus();
    fireEvent.keyDown(reference('Sn1'), { key: 'End' });
    expect(reference('S1')).toHaveFocus();
    fireEvent.keyDown(reference('S1'), { key: 'ArrowLeft' });
    expect(reference('Sn3')).toHaveFocus();
    fireEvent.keyDown(reference('Sn3'), { key: 'Escape' });
    expect(row(/G1/)).toHaveFocus();
  });

  it('opens the piece with a click or Enter, and a click selects its row', async () => {
    const user = userEvent.setup();
    const opened: string[] = [];
    render(<Register onOpen={(ref) => opened.push(ref)} />);
    await user.click(reference('Sn4'));
    expect(opened).toEqual(['Sn4']);
    expect(row(/G2/)).toHaveAttribute('aria-selected', 'true');
    act(() => row(/G1/).focus());
    fireEvent.keyDown(row(/G1/), { key: 'F2' });
    await user.keyboard('{Enter}');
    expect(opened).toEqual(['Sn4', 'Sn1']);
  });

  it('lists every item of a cut cell in its tooltip, one per line, the focused reference marked, each part in its language', () => {
    vi.useFakeTimers();
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
    try {
      render(<DatumRoot theme="dark" density="compact" lang="en"><Register truncate /></DatumRoot>);
      const lines = () => [...screen.getByRole('tooltip').children].map((line) => line.textContent);
      act(() => row(/G1/).focus());
      act(() => { vi.advanceTimersByTime(1000); });
      expect(lines()).toEqual(['Sn1 Brake test report Test result', '⊖ Sn3 Field incident record']);
      fireEvent.keyDown(row(/G1/), { key: 'F2' });
      fireEvent.keyDown(reference('Sn1'), { key: 'ArrowRight' });
      act(() => { vi.advanceTimersByTime(1000); });
      expect([...screen.getByRole('tooltip').querySelectorAll('.datum-table-tooltip-current')].map((el) => el.textContent)).toEqual(['Sn3']);
      fireEvent.keyDown(reference('Sn3'), { key: 'Escape' });
      fireEvent.keyDown(row(/G1/), { key: 'Escape' });
      fireEvent.keyDown(row(/G1/), { key: 'ArrowDown' });
      act(() => { vi.advanceTimersByTime(1000); });
      const japanese = screen.getByRole('tooltip').querySelector('[lang="ja"]');
      expect(japanese).toHaveTextContent('ハザードログ');
    } finally {
      wide.mockRestore();
      narrow.mockRestore();
      vi.useRealTimers();
    }
  });
});
