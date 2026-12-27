import { render } from '@testing-library/react';
import { ChangedText } from '../../index';

describe('ChangedText', () => {
  it('uses native changes with no extra words or spaces by default', () => {
    const { container } = render(<p>Stop in <ChangedText change="removed">18</ChangedText>{' '}
      <ChangedText change="added" dateTime="2026-12-25" className="datum-mono">21</ChangedText> m.</p>);
    expect(container.textContent).toBe('Stop in 18 21 m.');
    expect(container.querySelector('del.datum-changed-text')).toHaveTextContent('18');
    const added = container.querySelector('ins.datum-changed-text');
    expect(added).toHaveTextContent('21');
    expect(added).toHaveClass('datum-mono');
    expect(added).toHaveAttribute('datetime', '2026-12-25');
  });

  it('puts each localised spoken prefix before its value inside a table cell', () => {
    const { getByRole } = render(<table><tbody><tr><td>
      <ChangedText change="removed" spokenLabel="削除：">東口</ChangedText>{' '}
      <ChangedText change="added" spokenLabel="追加：">西口</ChangedText>
    </td></tr></tbody></table>);
    const cell = getByRole('cell');
    expect(cell.querySelector('del > .datum-visually-hidden')).toHaveTextContent('削除：');
    expect(cell.querySelector('ins > .datum-visually-hidden')).toHaveTextContent('追加：');
    expect(cell.textContent).toBe('削除： 東口 追加： 西口');
  });
});
