import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CodeBlock } from '../../index';

const SETUP = '{\n  "command": "C:\\\\Tools\\\\forge.exe"\n}';

describe('CodeBlock (decisions/0061)', () => {
  it('is a group named by its label, its text as given, read from the left and not translated', () => {
    render(<CodeBlock label="Setup for other clients">{SETUP}</CodeBlock>);
    const block = screen.getByRole('group', { name: 'Setup for other clients' });
    expect(block.tagName).toBe('PRE');
    expect(block.textContent).toBe(SETUP);
    expect(block).toHaveAttribute('dir', 'ltr');
    expect(block).toHaveAttribute('translate', 'no');
    expect(screen.getByText('Setup for other clients')).toHaveClass('datum-field-label');
  });

  it('is one Tab stop, however short its text', async () => {
    const user = userEvent.setup();
    render(<><CodeBlock label="Command">npm test</CodeBlock><button type="button">Copy</button></>);
    await user.tab();
    expect(screen.getByRole('group', { name: 'Command' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Copy' })).toHaveFocus();
  });

  it('keeps its name when the label is hidden, and passes an id, a description and a ref to the block', () => {
    const ref = createRef<HTMLPreElement>();
    render(<><CodeBlock ref={ref} id="cmd" label="Command" hideLabel aria-describedby="note">npm test</CodeBlock><p id="note">Run it in a terminal.</p></>);
    const block = screen.getByRole('group', { name: 'Command' });
    expect(screen.getByText('Command')).toHaveClass('datum-visually-hidden');
    expect(block).toHaveAccessibleDescription('Run it in a terminal.');
    expect(block).toHaveAttribute('id', 'cmd');
    expect(ref.current).toBe(block);
  });
});
