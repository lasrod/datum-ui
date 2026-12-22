import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Dialog, StatusBar, StatusBarMessage } from '../../index';

describe('StatusBarMessage while a modal dialog is open (#131)', () => {
  it('keeps its live region in the accessibility tree, and its action behind the modal', () => {
    const page = (open: boolean, message: string) => (
      <DatumRoot>
        <StatusBar><StatusBarMessage action={{ label: 'Undo' }}>{message}</StatusBarMessage></StatusBar>
        <Dialog title="Export" open={open} onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>Choose a format.</Dialog>
      </DatumRoot>
    );
    const { rerender } = render(page(false, 'Statement changed.'));
    rerender(page(true, 'Statement changed.'));
    rerender(page(true, 'F-12 was filed.'));
    // Found by role, so neither it nor anything round it is hidden from assistive technology.
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('F-12 was filed.');
    const hidden = (el: Element) => !!el.closest('[inert], [aria-hidden="true"]') || [...parents(el)].some((e) => (e as HTMLElement).inert);
    expect(hidden(region)).toBe(false);
    expect(hidden(screen.getByText('Undo'))).toBe(true);
  });
});

/** An element and everything it is in. */
function* parents(el: Element | null) {
  for (let at = el; at; at = at.parentElement) yield at;
}

/** A product's status line: an edit says what changed and offers Undo; Undo says so, with no action. */
function Product({ onUndo = () => {} }: { onUndo?: () => void }) {
  const [message, setMessage] = useState<{ text: string; undo: boolean } | null>(null);
  return (
    <StatusBar>
      <button type="button" onClick={() => setMessage({ text: 'Moved G3 under S1', undo: true })}>Move</button>
      <StatusBarMessage action={message?.undo ? { label: 'Undo', onClick: () => { onUndo(); setMessage({ text: 'Undone', undo: false }); } } : undefined}>
        {message?.text}
      </StatusBarMessage>
    </StatusBar>
  );
}

describe('StatusBarMessage', () => {
  it('keeps its live region in the page from the start, empty, with no action', () => {
    render(<Product />);
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    expect(region.parentElement).toHaveClass('datum-statusbar-message');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('puts the message into the region that was there, and the action outside it', async () => {
    render(<Product />);
    const region = screen.getByRole('status');
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent('Moved G3 under S1');
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo).toHaveClass('datum-statusbar-button');
    expect(region).not.toContainElement(undo);
    expect(region.parentElement).toContainElement(undo);
  });

  it('replaces the message, and moves focus to it when the focused action goes', async () => {
    const onUndo = vi.fn();
    render(<Product onUndo={onUndo} />);
    await userEvent.click(screen.getByRole('button', { name: 'Move' }));
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Undone');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.getByRole('status')).toHaveFocus();
  });

  it('says the message focus moves to once: the region is quiet for it, and the next message is announced', async () => {
    const { rerender } = render(<StatusBar><StatusBarMessage messageKey={1} action={{ label: 'Undo', onClick: () => {} }}>Moved G3 under S1</StatusBarMessage></StatusBar>);
    const region = screen.getByRole('status');
    expect(region).not.toHaveAttribute('aria-live');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    rerender(<StatusBar><StatusBarMessage messageKey={2}>Undone</StatusBarMessage></StatusBar>);
    expect(region).toHaveFocus();
    expect(region).toHaveAttribute('aria-live', 'off');
    rerender(<StatusBar><StatusBarMessage messageKey={2}>Undone</StatusBarMessage></StatusBar>);
    expect(region).toHaveAttribute('aria-live', 'off');
    rerender(<StatusBar><StatusBarMessage messageKey={3}>Saved</StatusBarMessage></StatusBar>);
    expect(region).not.toHaveAttribute('aria-live');
    expect(region).toHaveTextContent('Saved');
  });

  it('keeps the region live when the action goes while focus is elsewhere', () => {
    const { rerender } = render(<StatusBar><button type="button">Other</button><StatusBarMessage action={{ label: 'Undo', onClick: () => {} }}>Moved</StatusBarMessage></StatusBar>);
    screen.getByRole('button', { name: 'Other' }).focus();
    rerender(<StatusBar><button type="button">Other</button><StatusBarMessage>Undone</StatusBarMessage></StatusBar>);
    expect(screen.getByRole('status')).not.toHaveAttribute('aria-live');
  });

  it('leaves focus alone when the action goes while focus is elsewhere', async () => {
    const { rerender } = render(<StatusBar><button type="button">Other</button><StatusBarMessage action={{ label: 'Undo', onClick: () => {} }}>Moved</StatusBarMessage></StatusBar>);
    const other = screen.getByRole('button', { name: 'Other' });
    other.focus();
    rerender(<StatusBar><button type="button">Other</button><StatusBarMessage>Saved</StatusBarMessage></StatusBar>);
    expect(other).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });
});

describe('StatusBarMessage, edge cases', () => {
  it('has a tone with its message, none with news or when empty, and the words are all that is said (#98)', () => {
    const { rerender } = render(<StatusBarMessage tone="error">Layout failed: G4 links to itself</StatusBarMessage>);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('data-tone', 'error');
    expect(region.textContent).toBe('Layout failed: G4 links to itself');
    rerender(<StatusBarMessage tone="error" />);
    expect(region).not.toHaveAttribute('data-tone');
    rerender(<StatusBarMessage>Saved</StatusBarMessage>);
    expect(region).not.toHaveAttribute('data-tone');
  });

  it('keeps the action and its focus when news arrives and it is relabelled (#139)', () => {
    const { rerender } = render(<StatusBarMessage action={{ label: 'Undo' }}>Statement changed</StatusBarMessage>);
    const undo = screen.getByRole('button', { name: 'Undo' });
    undo.focus();
    rerender(<StatusBarMessage action={{ label: 'Undo statement change' }}>Agent filed a finding on G3</StatusBarMessage>);
    expect(screen.getByRole('button', { name: 'Undo statement change' })).toBe(undo);
    expect(undo).toHaveFocus();
    expect(screen.getByRole('status').textContent).toBe('Agent filed a finding on G3');
  });

  it('does not move focus to an empty message when the focused action goes', async () => {
    const { rerender } = render(<StatusBar><StatusBarMessage action={{ label: 'Undo', onClick: () => {} }}>Moved</StatusBarMessage></StatusBar>);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    rerender(<StatusBar><StatusBarMessage /></StatusBar>);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('status')).not.toHaveFocus();
  });

  it('makes the same words a new element when the key changes, in the same region', () => {
    const { rerender } = render(<StatusBar><StatusBarMessage messageKey={1}>Undone</StatusBarMessage></StatusBar>);
    const region = screen.getByRole('status');
    const first = region.firstElementChild;
    rerender(<StatusBar><StatusBarMessage messageKey={1}>Undone</StatusBarMessage></StatusBar>);
    expect(region.firstElementChild).toBe(first);
    rerender(<StatusBar><StatusBarMessage messageKey={2}>Undone</StatusBarMessage></StatusBar>);
    expect(screen.getByRole('status')).toBe(region);
    expect(region.firstElementChild).not.toBe(first);
    expect(region).toHaveTextContent('Undone');
    expect(region.children).toHaveLength(1);
  });
});
