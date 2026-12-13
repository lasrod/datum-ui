import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Dialog, Popover, StatusBar, StatusBarButton, StatusBarMessage } from './index';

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

describe('StatusBarButton', () => {
  it('is a native button named by its label, with the tone as an attribute and no glyph element', () => {
    render(<StatusBarButton tone="warning">Review R3 stalled: agent quiet 4 min</StatusBarButton>);
    const button = screen.getByRole('button', { name: 'Review R3 stalled: agent quiet 4 min' });
    expect(button).toHaveClass('datum-statusbar-button');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-tone', 'warning');
    expect(button.children).toHaveLength(1);
  });

  it('draws no tone when neutral', () => {
    render(<StatusBarButton>Layers</StatusBarButton>);
    expect(screen.getByRole('button', { name: 'Layers' })).not.toHaveAttribute('data-tone');
  });

  it('carries the count in its name, and hides the track and the reserved text', () => {
    render(<StatusBarButton progress={{ value: 3, max: 5, valueLabel: '3 of 5 checked', longestValueLabel: '5 of 5 checked' }}>Review R2</StatusBarButton>);
    const button = screen.getByRole('button', { name: 'Review R2 3 of 5 checked' });
    // Valid content for a button: spans only, and nothing with a role inside it.
    expect(button.querySelector('[role]')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    const track = button.querySelector('.datum-progress-track')!;
    expect(track).toHaveAttribute('aria-hidden', 'true');
    expect(track.firstElementChild).toHaveStyle({ '--datum-progress': '60%' });
    expect(button.querySelector('.datum-statusbar-button-sizer')).toHaveAttribute('aria-hidden', 'true');
    expect(button.querySelector('.datum-statusbar-button-sizer')).toHaveTextContent('5 of 5 checked');
  });

  it('keeps the fill between empty and complete', () => {
    const { rerender } = render(<StatusBarButton progress={{ value: 0, max: 5, valueLabel: '0 of 5' }}>Review</StatusBarButton>);
    const fill = () => document.querySelector('.datum-progress-fill')!;
    expect(fill()).toHaveStyle({ '--datum-progress': '0%' });
    rerender(<StatusBarButton progress={{ value: 7, max: 5, valueLabel: '5 of 5' }}>Review</StatusBarButton>);
    expect(fill()).toHaveStyle({ '--datum-progress': '100%' });
    expect(document.querySelector('.datum-statusbar-button-sizer')).toBeNull();
  });

  it('passes button props through: aria-expanded, a click, Enter and Space', async () => {
    const onClick = vi.fn();
    render(<StatusBarButton aria-expanded={false} onClick={onClick}>2 errors</StatusBarButton>);
    const button = screen.getByRole('button', { name: '2 errors', expanded: false });
    await userEvent.click(button);
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('stays focusable when unavailable, does nothing when pressed, and can point at its reason', async () => {
    const onClick = vi.fn();
    render(
      <>
        <StatusBarButton unavailable aria-describedby="why" onClick={onClick}>Review R2</StatusBarButton>
        <p id="why">The review has not started.</p>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Review R2' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveAccessibleDescription('The review has not started.');
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('is expanded while the popover it triggers is open, and takes focus back on Escape', async () => {
    render(
      <DatumRoot theme="light" density="compact" lang="en">
        <Popover label="Findings" trigger={<StatusBarButton tone="warning">1 warning</StatusBarButton>}>
          <p>Lane width is below 3 m.</p>
        </Popover>
      </DatumRoot>,
    );
    const button = screen.getByRole('button', { name: '1 warning' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Findings' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(button).toHaveFocus());
  });
});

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

describe('StatusBar', () => {
  afterEach(() => vi.restoreAllMocks());

  it('tells its parent how tall it is, keeps it current, and takes it back when it goes (#72)', () => {
    let observed: ResizeObserverCallback | null = null;
    vi.stubGlobal('ResizeObserver', class { constructor(callback: ResizeObserverCallback) { observed = callback; } observe() {} disconnect() {} });
    let height = 24;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { height: this.classList.contains('datum-statusbar') ? height : 0, width: 0, top: 0, left: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    const ref = { current: null as HTMLElement | null };
    const { container, unmount } = render(<div><StatusBar ref={ref}>Ready</StatusBar></div>);
    const host = container.firstElementChild as HTMLElement;
    expect(ref.current).toHaveClass('datum-statusbar');
    expect(host.style.getPropertyValue('--datum-statusbar-block-size')).toBe('24px');
    height = 48;
    act(() => observed?.([], {} as ResizeObserver));
    expect(host.style.getPropertyValue('--datum-statusbar-block-size')).toBe('48px');
    unmount();
    expect(host.style.getPropertyValue('--datum-statusbar-block-size')).toBe('');
    vi.unstubAllGlobals();
  });
});
