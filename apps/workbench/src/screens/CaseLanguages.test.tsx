import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CaseLanguagesScreen, editDescription, showingValue, type LangText } from './CaseLanguages';

const values: LangText[] = [
  { lang: 'en-GB', text: 'Stops within the stated distance.' },
  { lang: 'en-US', text: 'Stops within the specified distance.' },
  { lang: 'ja', text: '規定の距離以内で停止する。' },
];

describe('Case languages: a description edit (decisions/0051)', () => {
  it('changes the value under its own tag, and keeps a second value in the same language', () => {
    const next = editDescription(values, 'en-GB', 'Stops short.');
    expect(next).toEqual([{ lang: 'en-GB', text: 'Stops short.' }, values[1], values[2]]);
  });

  it('removes only that value when it is emptied, and adds one under a tag it does not hold', () => {
    expect(editDescription(values, 'en-GB', '')).toEqual([values[1], values[2]]);
    expect(editDescription(values, 'de', 'Hält an.')).toEqual([...values, { lang: 'de', text: 'Hält an.' }]);
  });

  it('shows a text from a value with a full tag, by its primary subtag', () => {
    expect(showingValue(values, 'en')).toBe(values[0]);
    expect(showingValue(values, 'ja')).toBe(values[2]);
    expect(showingValue(values, undefined)).toBeUndefined();
  });
});

describe('Case languages screen (decisions/0051)', () => {
  it('edits an en-GB description as en-GB, keeps a second English value, and draws it on the node', async () => {
    const user = userEvent.setup();
    render(<CaseLanguagesScreen element={{ id: 'G2', name: { text: 'Braking is safe', lang: 'en' }, description: values }} />);
    const english = screen.getByTestId('description-en');
    expect(english).toHaveAttribute('lang', 'en-GB');
    await user.click(english);
    await user.keyboard('{End} Now.');
    await user.click(screen.getByTestId('name'));
    expect(screen.getByTestId('description-en')).toHaveAttribute('lang', 'en-GB');
    expect(screen.getByTestId('description-en')).toHaveValue('Stops within the stated distance. Now.');
    expect(screen.getByText('Stops within the specified distance.')).toHaveAttribute('lang', 'en-US');
    const node = screen.getByTestId('diagram-node');
    expect(node).toHaveTextContent('Stops within the stated distance. Now.');
    expect(screen.getAllByText('Stops within the stated distance. Now.').some((el) => el.getAttribute('lang') === 'en-GB' && node.contains(el))).toBe(true);
  });
});
