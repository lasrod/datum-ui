import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DocumentBlock } from '../../index';

const TEXT = 'zlib License\n\n  1. The origin of this software must not be misrepresented.\n';

describe('DocumentBlock (decisions/0079)', () => {
  it('is a group named by its label, its text as given, in its own language, and not translated', () => {
    render(<DocumentBlock label="Licence of zlib" language="en">{TEXT}</DocumentBlock>);
    const block = screen.getByRole('group', { name: 'Licence of zlib' });
    expect(block.textContent).toBe(TEXT);
    expect(block).toHaveAttribute('lang', 'en');
    expect(block).toHaveAttribute('dir', 'ltr');
    expect(block).toHaveAttribute('translate', 'no');
    expect(screen.getByText('Licence of zlib')).not.toHaveAttribute('lang');
  });

  it('is one Tab stop, and none when it is as tall as its text', async () => {
    const user = userEvent.setup();
    const both = (maxRows: number | null) => <><DocumentBlock label="Licence" maxRows={maxRows}>{TEXT}</DocumentBlock><button type="button">Close</button></>;
    const { rerender } = render(both(8));
    const block = screen.getByRole('group', { name: 'Licence' });
    expect(block.style.getPropertyValue('--datum-document-max-rows')).toBe('8');
    await user.tab();
    expect(block).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    (document.activeElement as HTMLElement).blur();
    rerender(both(null));
    expect(screen.getByRole('group', { name: 'Licence' })).toHaveAttribute('data-whole');
    await user.tab();
    expect(screen.getByRole('button')).toHaveFocus();
  });

  it('keeps its name when the label is hidden, and passes an id and a ref to the block', () => {
    const ref = createRef<HTMLDivElement>();
    render(<DocumentBlock ref={ref} id="text" label="Licence" hideLabel>{TEXT}</DocumentBlock>);
    const block = screen.getByRole('group', { name: 'Licence' });
    expect(screen.getByText('Licence')).toHaveClass('datum-visually-hidden');
    expect(block).toHaveAttribute('id', 'text');
    expect(ref.current).toBe(block);
  });
});
