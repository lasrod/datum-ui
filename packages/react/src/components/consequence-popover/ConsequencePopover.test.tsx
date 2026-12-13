import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button, Checkbox, CONSEQUENCE_CLEAR_DELAY, ConsequencePopover, DatumRoot, Dialog, Menu, MenuItem, Notice, type ConsequenceAnchor } from '../../index';
import { consequenceBounds, placeConsequence } from './ConsequencePopover';

/** A view preference whose change does more than its label says, and a field after it. Plain demonstration copy. */
function Informing({ onUndo = () => {}, notice = false }: { onUndo?: () => void; notice?: boolean }) {
  const [shown, setShown] = useState(true);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLLabelElement>(null);
  return (
    <DatumRoot theme="dark" density="compact" lang="en">
      <Checkbox ref={undefined} label="Show hidden nodes" checked={shown} onChange={(event) => { setShown(event.target.checked); setOpen(!event.target.checked); }} />
      <span ref={box} />
      <input aria-label="Name" />
      <ConsequencePopover open={open} anchor={box} message="Hidden nodes are no longer exported."
        undo={{ onUndo: () => { onUndo(); setShown(true); }, shortcut: 'Ctrl+Z' }} onClose={() => setOpen(false)} />
      <Notice open={notice} onDismiss={() => {}} actions={[{ label: 'View', onClick: () => {} }]}>Route checker proposed P1.</Notice>
    </DatumRoot>
  );
}

const region = () => document.querySelector('.datum-consequence [role="status"]')!;
const popover = () => document.querySelector('.datum-consequence')!;
const check = () => screen.getByRole('checkbox', { name: 'Show hidden nodes' });
/** Animation frames the test runs itself, so "two frames on" does not depend on how busy the machine is. */
function manualFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let next = 0;
  const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => { next += 1; queue.set(next, callback); return next; });
  const caf = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => { queue.delete(id); });
  return {
    step(count: number) {
      for (let i = 0; i < count; i += 1) {
        const due = [...queue.values()];
        queue.clear();
        for (const callback of due) callback(performance.now());
      }
    },
    restore() { raf.mockRestore(); caf.mockRestore(); },
  };
}

/** Two frames: what the opening input or a focus move made the page scroll has been dispatched. */
const frames = () => act(() => new Promise<void>((done) => { setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => done()))); }));

describe('ConsequencePopover, informing', () => {
  it('keeps its live region in the page, empty, before it opens', () => {
    render(<Informing />);
    expect(region()).toBeInTheDocument();
    expect(region()).toHaveTextContent('');
    expect(popover()).not.toHaveAttribute('data-open');
    expect(popover()).not.toHaveAttribute('role');
    expect(popover()).toHaveAttribute('data-datum-theme', 'dark');
  });

  it('fills the region that was there, takes no focus, and is not closed by the click that opened it', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    const before = region();
    await user.click(check());
    expect(region()).toBe(before);
    expect(region()).toHaveTextContent('Hidden nodes are no longer exported.');
    // The announcement is the message alone: Undo is outside the region.
    expect(region()).not.toHaveTextContent('Undo');
    expect(screen.getByRole('group', { name: 'Hidden nodes are no longer exported.' })).toBeInTheDocument();
    expect(check()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription('Ctrl+Z');
  });

  it('closes at the next key, but not at a modifier alone, F6 or a key repeat', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    await user.keyboard('{Shift}{Control}');
    expect(popover()).toHaveAttribute('data-open');
    fireEvent.keyDown(check(), { key: 'a', repeat: true });
    expect(popover()).toHaveAttribute('data-open');
    await user.keyboard('{Tab}');
    expect(popover()).not.toHaveAttribute('data-open');
    // Closed, it keeps its message, hidden, so a fast key does not cut the announcement off.
    expect(region()).toHaveTextContent('Hidden nodes are no longer exported.');
  });

  it('closes on a press outside, and the press still reaches its target', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    await user.click(screen.getByRole('textbox', { name: 'Name' }));
    expect(popover()).not.toHaveAttribute('data-open');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('closes on a wheel and on a scroll of what holds its anchor', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    fireEvent.wheel(document.body);
    expect(popover()).not.toHaveAttribute('data-open');
    await user.click(check());
    await user.click(check());
    expect(popover()).toHaveAttribute('data-open');
    await frames();
    fireEvent.scroll(document.body);
    expect(popover()).not.toHaveAttribute('data-open');
  });

  it('is not closed by a scroll the opening input or a focus move caused', async () => {
    const clock = manualFrames();
    try {
      const user = userEvent.setup();
      render(<Informing />);
      await user.click(check());
      // As when focus() scrolls the control into view: the page answering, not the person.
      fireEvent.scroll(document.body);
      expect(popover()).toHaveAttribute('data-open');
      act(() => clock.step(2));
      act(() => { screen.getByRole('button', { name: 'Undo' }).focus(); });
      fireEvent.scroll(document.body);
      expect(popover()).toHaveAttribute('data-open');
    } finally {
      clock.restore();
    }
  });

  it('sends Tab and Shift+Tab from Undo back where F6 came from, and closes', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    await user.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    await user.tab();
    expect(check()).toHaveFocus();
    expect(popover()).not.toHaveAttribute('data-open');

    await user.click(check());
    await user.click(check());
    await user.keyboard('{F6}');
    await user.tab({ shift: true });
    expect(check()).toHaveFocus();
    expect(popover()).not.toHaveAttribute('data-open');
  });

  it('clears a closed message from its region a few seconds later, and keeps a new one', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    vi.useFakeTimers();
    try {
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(region()).toHaveTextContent('Hidden nodes are no longer exported.');
      act(() => { vi.advanceTimersByTime(CONSEQUENCE_CLEAR_DELAY - 100); });
      expect(region()).toHaveTextContent('Hidden nodes are no longer exported.');
      act(() => { vi.advanceTimersByTime(100); });
      expect(region()).toHaveTextContent('');
      expect(region()).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('closes on Escape, which goes no further', async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    render(<Informing />);
    await user.click(check());
    await user.keyboard('{Escape}');
    expect(popover()).not.toHaveAttribute('data-open');
    expect(outer).not.toHaveBeenCalled();
    document.removeEventListener('keydown', outer);
  });

  it('moves focus to Undo with F6 and back with F6, without closing', async () => {
    const user = userEvent.setup();
    render(<Informing />);
    await user.click(check());
    await user.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
    expect(popover()).toHaveAttribute('data-open');
    await user.keyboard('{F6}');
    expect(check()).toHaveFocus();
    expect(popover()).toHaveAttribute('data-open');
  });

  it('takes F6 before a notice that is also open', async () => {
    const user = userEvent.setup();
    render(<Informing notice />);
    await user.click(check());
    await user.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
  });

  it('undoes, closes, and returns focus from Undo to where it was', async () => {
    const user = userEvent.setup();
    const onUndo = vi.fn();
    render(<Informing onUndo={onUndo} />);
    await user.click(check());
    await user.keyboard('{F6}{Enter}');
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(popover()).not.toHaveAttribute('data-open');
    expect(check()).toBeChecked();
    expect(check()).toHaveFocus();
  });
});

/** A menu command that waits for a second thought, anchored to the menu's trigger once the menu has gone. */
function Confirming({ risky = false, onConfirm = () => {}, onCancel = () => {} }: { risky?: boolean; onConfirm?: () => void; onCancel?: () => void }) {
  const [anchor, setAnchor] = useState<ConsequenceAnchor | null>(null);
  return (
    <DatumRoot theme="light" density="comfortable" lang="en">
      <Menu label="Wall 3" trigger={<Button>Wall 3</Button>} onAction={(id, from) => { if (id === 'detach') setAnchor(from); }}>
        <MenuItem id="detach">Detach from template</MenuItem>
      </Menu>
      <input aria-label="Name" />
      <ConsequencePopover mode="confirm" open={anchor !== null} anchor={anchor} risky={risky}
        message="Detach Wall 3 from its template? Later changes to the template will not reach it."
        confirmLabel="Detach" onConfirm={onConfirm} onCancel={onCancel} onClose={() => setAnchor(null)} />
    </DatumRoot>
  );
}

const trigger = () => screen.getByRole('button', { name: 'Wall 3' });
async function detach(user: ReturnType<typeof userEvent.setup>) {
  await user.click(trigger());
  await user.click(screen.getByRole('menuitem', { name: 'Detach from template' }));
  return screen.findByRole('dialog', { name: /Detach Wall 3 from its template/ });
}

describe('ConsequencePopover, confirming', () => {
  it('is a non-modal dialog named by its message, and starts on the action', async () => {
    const user = userEvent.setup();
    render(<Confirming />);
    const dialog = await detach(user);
    expect(dialog).not.toHaveAttribute('aria-modal', 'true');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    // The message is not also a live region: the dialog's name says it.
    expect(popover().querySelector('[role="status"]')).toBeNull();
  });

  it('starts on Cancel when the action is risky', async () => {
    const user = userEvent.setup();
    render(<Confirming risky />);
    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
  });

  it('keeps Tab between its two buttons', async () => {
    const user = userEvent.setup();
    render(<Confirming />);
    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('confirms, closes, and returns focus to the menu\'s trigger', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<Confirming onConfirm={onConfirm} onCancel={onCancel} />);
    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    await frames();
    await user.keyboard('{Enter}');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    // Focus going back to the trigger as it closes is not someone leaving the question.
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it('answers Escape and a press outside with Cancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<Confirming onCancel={onCancel} />);
    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger()).toHaveFocus();

    await detach(user);
    await user.click(screen.getByRole('textbox', { name: 'Name' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBeNull();
    // The press went through, so focus is where it was put.
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('answers a click outside that came without a press, and focus moving out, with Cancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<Confirming onCancel={onCancel} />);
    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    await frames();
    // As a script or an assistive technology clicks: no pointer events.
    act(() => { screen.getByRole('textbox', { name: 'Name' }).click(); });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();

    await detach(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
    await frames();
    act(() => { screen.getByRole('textbox', { name: 'Name' }).focus(); });
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  describe('a question, then a dialog (#102)', () => {
    function Asking({ opens }: { opens: 'answer' | 'click' }) {
      const [anchor, setAnchor] = useState<ConsequenceAnchor | null>(null);
      const [dialog, setDialog] = useState(false);
      return (
        <DatumRoot>
          <Button onClick={(event) => setAnchor(event.currentTarget)}>Ask</Button>
          <Button onClick={() => setDialog(true)}>Export</Button>
          <ConsequencePopover mode="confirm" open={anchor !== null} anchor={anchor} message="Turn off checks?"
            confirmLabel="Turn off" onConfirm={() => { if (opens === 'answer') setDialog(true); }}
            onCancel={() => { if (opens === 'answer') setDialog(true); }} onClose={() => setAnchor(null)} />
          <Dialog title="Export settings" open={dialog} onOpenChange={setDialog} actions={(close) => <Button onClick={close}>Close</Button>} />
        </DatumRoot>
      );
    }
    it('a click where nothing takes focus goes back to the control, and the dialog returns there', async () => {
      const user = userEvent.setup();
      render(<><Asking opens="answer" /><p>Elsewhere</p></>);
      await user.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus());
      await frames();
      act(() => { screen.getByText('Elsewhere').click(); });
      await frames();
      expect(screen.getByRole('dialog', { name: 'Export settings' })).toHaveFocus();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus());
    });

    it('a script clicking the control that asks, again, asks again with the focus in the question', async () => {
      const user = userEvent.setup();
      render(<Asking opens="click" />);
      await user.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus());
      await frames();
      act(() => { screen.getByRole('button', { name: 'Ask' }).click(); });
      await frames();
      expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus();
    });

    it('what the answer clicks or focuses is the product\'s doing, not someone leaving', async () => {
      const user = userEvent.setup();
      const onCancel = vi.fn();
      render(<Confirming onCancel={onCancel} onConfirm={() => screen.getByRole('textbox', { name: 'Name' }).click()} />);
      await detach(user);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Detach' })).toHaveFocus());
      await frames();
      await user.keyboard('{Enter}');
      await frames();
      expect(onCancel).not.toHaveBeenCalled();
      expect(trigger()).toHaveFocus();
    });

    it('an answer that replaces the control with a field that takes focus keeps it there', async () => {
      const user = userEvent.setup();
      function Renaming() {
        const [anchor, setAnchor] = useState<ConsequenceAnchor | null>(null);
        const [renaming, setRenaming] = useState(false);
        const bar = useRef<HTMLButtonElement>(null);
        return (
          <DatumRoot>
            <button type="button" ref={bar}>Bar</button>
            {renaming ? <input aria-label="New name" autoFocus /> : <Button onClick={(event) => setAnchor(event.currentTarget)}>Rename</Button>}
            <ConsequencePopover mode="confirm" open={anchor !== null} anchor={anchor} message="Rename everywhere?" confirmLabel="Rename it"
              returnFocus={() => bar.current} onConfirm={() => setRenaming(true)} onClose={() => setAnchor(null)} />
          </DatumRoot>
        );
      }
      render(<Renaming />);
      await user.click(screen.getByRole('button', { name: 'Rename' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Rename it' })).toHaveFocus());
      await user.keyboard('{Enter}');
      await frames();
      expect(screen.getByRole('textbox', { name: 'New name' })).toHaveFocus();
    });

    it('when the control has gone before the answer, returnFocus has focus as the product hears it', async () => {
      const user = userEvent.setup();
      let heard: Element | null = null;
      const bar = { current: null as HTMLButtonElement | null };
      const asking = (row: boolean, open: boolean, anchor: Element | null) => (
        <DatumRoot>
          <button type="button" ref={bar}>Bar</button>
          {row && <button type="button">Row</button>}
          <ConsequencePopover mode="confirm" open={open} anchor={anchor} message="Delete?" confirmLabel="Delete"
            returnFocus={() => bar.current} onConfirm={() => { heard = document.activeElement; }} onClose={() => {}} />
        </DatumRoot>
      );
      const { rerender } = render(asking(true, false, null));
      const row = screen.getByRole('button', { name: 'Row' });
      act(() => row.focus());
      rerender(asking(true, true, row));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus());
      rerender(asking(false, true, row));
      await user.keyboard('{Enter}');
      expect(heard).toBe(bar.current);
    });

    const seenFrom = () => {
      const seen: string[] = [];
      const note = (event: FocusEvent) => { seen.push((event.target as Element).textContent!); };
      document.addEventListener('focusin', note, true);
      return { seen, stop: () => document.removeEventListener('focusin', note, true) };
    };

    it('a click without a press puts focus on what was clicked, and the dialog gives it back there', async () => {
      const user = userEvent.setup();
      render(<Asking opens="click" />);
      await user.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus());
      await frames();
      const { seen, stop } = seenFrom();
      act(() => { screen.getByRole('button', { name: 'Export' }).click(); });
      await frames();
      stop();
      expect(screen.getByRole('dialog', { name: 'Export settings' })).toHaveFocus();
      expect(seen[0]).toBe('Export');
      expect(seen).not.toContain('Ask');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Export' })).toHaveFocus());
    });

    it.each(['Turn off', 'Cancel', 'Escape'])('%s, when it opens a dialog, gives focus back to the control that asked', async (answer) => {
      const user = userEvent.setup();
      render(<Asking opens="answer" />);
      await user.click(screen.getByRole('button', { name: 'Ask' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus());
      if (answer === 'Cancel') await user.tab({ shift: true });
      await user.keyboard(answer === 'Escape' ? '{Escape}' : '{Enter}');
      await frames();
      expect(screen.getByRole('dialog', { name: 'Export settings' })).toHaveFocus();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus());
    });
  });

  it('is not cancelled by focus moving to another surface F6 reaches', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    function WithNotice() {
      const [anchor, setAnchor] = useState<ConsequenceAnchor | null>(null);
      return (
        <DatumRoot>
          <Button onClick={(event) => setAnchor(event.currentTarget)}>Ask</Button>
          <ConsequencePopover mode="confirm" open={anchor !== null} anchor={anchor} message="Turn off checks?"
            confirmLabel="Turn off" onConfirm={() => {}} onCancel={onCancel} onClose={() => setAnchor(null)} />
          <Notice open onDismiss={() => {}} actions={[{ label: 'View', onClick: () => {} }]}>Route checker proposed P1.</Notice>
        </DatumRoot>
      );
    }
    render(<WithNotice />);
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Turn off' })).toHaveFocus());
    await frames();
    act(() => { screen.getByRole('button', { name: 'View' }).focus(); });
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Turn off checks?' })).toBeInTheDocument();
  });

  it('is not closed by a scroll, a wheel, a key or a window blur', async () => {
    const user = userEvent.setup();
    render(<Confirming />);
    await detach(user);
    fireEvent.scroll(document.body);
    fireEvent.wheel(document.body);
    act(() => { window.dispatchEvent(new Event('blur')); });
    await user.keyboard('a');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('ConsequencePopover, closed from outside (#53)', () => {
  let close: () => void = () => {};
  /** A confirm the product closes itself, after removing the control that opened it. */
  function Removed({ withFallback }: { withFallback: boolean }) {
    const [open, setOpen] = useState(false);
    const [opener, setOpener] = useState(true);
    const button = useRef<HTMLButtonElement>(null);
    const region = useRef<HTMLDivElement>(null);
    close = () => { setOpener(false); setOpen(false); };
    return (
      <DatumRoot theme="light" density="compact" lang="en">
        <div ref={region}><input aria-label="Reviewer" /></div>
        {opener ? <Button ref={button} onClick={() => setOpen(true)}>Cancel review</Button> : null}
        <ConsequencePopover mode="confirm" open={open} anchor={button} message="Cancel this review?"
          confirmLabel="Cancel review" cancelLabel="Keep reviewing" onConfirm={() => {}} onClose={() => setOpen(false)}
          returnFocus={withFallback ? () => region.current : undefined} />
      </DatumRoot>
    );
  }

  it('sends focus to returnFocus when the control that opened it is gone', async () => {
    const user = userEvent.setup();
    render(<Removed withFallback />);
    await user.click(screen.getByRole('button', { name: 'Cancel review' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Keep reviewing' })).toBeInTheDocument());
    await waitFor(() => expect(popover().contains(document.activeElement)).toBe(true));
    act(() => close());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Reviewer' })).toHaveFocus();
  });

  it('leaves focus on the body without one, as before', async () => {
    const user = userEvent.setup();
    render(<Removed withFallback={false} />);
    await user.click(screen.getByRole('button', { name: 'Cancel review' }));
    await waitFor(() => expect(popover().contains(document.activeElement)).toBe(true));
    act(() => close());
    expect(document.activeElement).toBe(document.body);
  });
});

describe('ConsequencePopover, one at a time', () => {
  it('a new consequence replaces the one before it', async () => {
    const user = userEvent.setup();
    function Two() {
      const [first, setFirst] = useState(true);
      const [second, setSecond] = useState(false);
      return (
        <DatumRoot>
          <button type="button" onClick={() => setSecond(true)}>Second</button>
          <ConsequencePopover open={first} anchor={{ x: 10, y: 10, width: 0, height: 0 }} message="First" onClose={() => setFirst(false)} />
          <ConsequencePopover open={second} anchor={{ x: 10, y: 40, width: 0, height: 0 }} message="Second" onClose={() => setSecond(false)} />
        </DatumRoot>
      );
    }
    render(<Two />);
    // The press that asks for the second is also the next interaction for the first.
    await user.click(screen.getByRole('button', { name: 'Second' }));
    const open = document.querySelectorAll('.datum-consequence[data-open]');
    expect(open).toHaveLength(1);
    expect(open[0]).toHaveTextContent('Second');
  });
});

describe('ConsequencePopover, inside its region (#53)', () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
  const size = { width: 384, height: 80 };
  const viewport = (width: number, height: number) => ({ width, height });
  /** A region 8px in, as consequenceBounds gives it. */
  const inside = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

  it('is bounded 8px inside its region, and never nearer than 12px to the window', () => {
    expect(consequenceBounds(box(464, 72, 1216, 568), viewport(1480, 900))).toEqual({ left: 472, top: 80, right: 1208, bottom: 560 });
    expect(consequenceBounds(box(1224, 72, 1476, 688), viewport(1480, 900))).toEqual({ left: 1232, top: 80, right: 1468, bottom: 680 });
    expect(consequenceBounds(null, viewport(1480, 900))).toEqual({ left: 12, top: 12, right: 1468, bottom: 888 });
  });

  it('is bounded by the window where its region is taller or wider than the window', () => {
    expect(consequenceBounds(box(-40, -200, 1600, 1400), viewport(1480, 900))).toEqual({ left: 12, top: 12, right: 1468, bottom: 888 });
  });

  it('stays start-aligned below its anchor where that fits', () => {
    const at = placeConsequence({ anchor: box(500, 72, 600, 104), bounds: inside(472, 80, 1208, 560), size, viewportHeight: 900, rtl: false });
    expect(at).toEqual({ left: 500, top: 108, side: 'below', step: 'region' });
  });

  it('moves back inside the region where start-aligned would cross its end', () => {
    const at = placeConsequence({ anchor: box(1111, 72, 1216, 104), bounds: inside(472, 80, 1208, 560), size, viewportHeight: 900, rtl: false });
    expect(at.left + size.width).toBe(1208);
  });

  it("starts at the region's start when it is wider than the region, as only its widest button makes it", () => {
    const at = placeConsequence({ anchor: box(1300, 72, 1400, 104), bounds: inside(1232, 80, 1440, 680), size: { width: 240, height: 160 }, viewportHeight: 900, rtl: false });
    expect(at.left).toBe(1232);
  });

  it("aligns with its anchor's end, and moves back inside from the region's start, right to left", () => {
    expect(placeConsequence({ anchor: box(800, 72, 900, 104), bounds: inside(472, 80, 1208, 560), size, viewportHeight: 900, rtl: true }).left).toBe(900 - 384);
    expect(placeConsequence({ anchor: box(472, 72, 580, 104), bounds: inside(472, 80, 1208, 560), size, viewportHeight: 900, rtl: true }).left).toBe(472);
  });

  it('with no region, goes above its anchor where it does not fit below in the window and there is more room above', () => {
    const window900 = inside(12, 12, 1468, 888);
    expect(placeConsequence({ anchor: box(500, 840, 600, 872), bounds: window900, size, viewportHeight: 900, rtl: false }).top).toBe(840 - 4 - 80);
    expect(placeConsequence({ anchor: box(500, 40, 600, 72), bounds: window900, size: { width: 384, height: 900 }, viewportHeight: 900, rtl: false }).top).toBe(76);
  });

  // D16: a centre from 72 to 568 above a bottom dock, with the window's foot at 900.
  const centre = inside(472, 80, 1208, 560);

  it('1. goes below its anchor inside the region where that fits', () => {
    expect(placeConsequence({ anchor: box(500, 400, 600, 432), bounds: centre, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 436, side: 'below', step: 'region' });
    // Exactly to the region's foot, 8px in, still fits.
    expect(placeConsequence({ anchor: box(500, 444, 600, 476), bounds: centre, size, viewportHeight: 900, rtl: false }).side).toBe('below');
  });

  it("2. goes above its anchor inside the region where below would cross the region's foot, though the window has room below", () => {
    // A control in the centre's bar just above the bottom dock: below would reach 532 + 4 + 80 = 616, over the dock.
    const at = placeConsequence({ anchor: box(500, 500, 600, 532), bounds: centre, size, viewportHeight: 900, rtl: false });
    expect(at).toEqual({ left: 500, top: 500 - 4 - 80, side: 'above', step: 'region' });
    expect(at.top).toBeGreaterThanOrEqual(centre.top);
  });

  it('3. in a region too short for it on either side, falls back to the window: below where that fits, else above, else the side with more room', () => {
    // A strip 72px tall: neither side fits inside it.
    const strip = inside(472, 508, 1208, 572);
    expect(placeConsequence({ anchor: box(500, 520, 600, 552), bounds: strip, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 556, side: 'below', step: 'window' });
    // The window's foot is near: above, in the window.
    expect(placeConsequence({ anchor: box(500, 520, 600, 552), bounds: strip, size, viewportHeight: 620, rtl: false })).toEqual({ left: 500, top: 436, side: 'above', step: 'window' });
    // Taller than either side of the window: the side with more room.
    const tall = { width: 384, height: 600 };
    expect(placeConsequence({ anchor: box(500, 520, 600, 552), bounds: strip, size: tall, viewportHeight: 900, rtl: false }).side).toBe('above');
    expect(placeConsequence({ anchor: box(500, 300, 600, 332), bounds: strip, size: tall, viewportHeight: 900, rtl: false }).side).toBe('below');
  });

  it('goes above its anchor where below would cover the control that has the focus, and above fits (#184)', () => {
    const anchor = box(500, 300, 600, 332);
    const next = box(500, 360, 800, 440);
    const place = (avoid: ReturnType<typeof box> | null, over = {}) =>
      placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: false, avoid, ...over });
    expect(place(next)).toEqual({ left: 500, top: 300 - 4 - 80, side: 'above', step: 'region' });
    // Also once it is open below, as the focus arrives.
    expect(place(next, { kept: { side: 'below', step: 'region' } }).side).toBe('above');
    // One beside it, or far below, is not covered.
    expect(place(box(900, 360, 1200, 440)).side).toBe('below');
    expect(place(box(500, 430, 800, 500)).side).toBe('below');
    // With no room above, or both sides covered, it is below as before.
    expect(place(box(500, 160, 800, 180), { anchor: box(500, 100, 600, 132) }).side).toBe('below');
    expect(place(box(500, 200, 800, 440)).side).toBe('below');
  });

  it('keeps the side it is on while that still fits, so a moving control does not flip it back and forth', () => {
    // Both sides fit: opening, it is below; already above, it stays above.
    const anchor = box(500, 300, 600, 332);
    expect(placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: false }).side).toBe('below');
    expect(placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: false, kept: { side: 'above', step: 'region' } }).side).toBe('above');
    // Above no longer fits inside the region: below again.
    expect(placeConsequence({ anchor: box(500, 120, 600, 152), bounds: centre, size, viewportHeight: 900, rtl: false, kept: { side: 'above', step: 'region' } }).side).toBe('below');
    // Inside the region wins over keeping its side: above would fit in the window, below fits in the region.
    expect(placeConsequence({ anchor: box(500, 150, 600, 182), bounds: centre, size, viewportHeight: 900, rtl: false, kept: { side: 'above', step: 'region' } }).side).toBe('below');
  });

  it('keeps a side only at the step that chose it: the window starts below again', () => {
    // Above, inside the centre, by its foot. The centre's part in view then shrinks too short for it on
    // either side, and the window has room on both: below, as the window decides, not kept above and
    // crossing the centre's top over what is above it.
    const shrunk = inside(472, 480, 1208, 560);
    const anchor = box(500, 500, 600, 532);
    const kept = placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: false });
    expect(kept).toEqual({ left: 500, top: 416, side: 'above', step: 'region' });
    expect(placeConsequence({ anchor, bounds: shrunk, size, viewportHeight: 900, rtl: false, kept })).toEqual({ left: 500, top: 536, side: 'below', step: 'window' });
    // Above where the window chose it, it stays above while that still fits in the window.
    expect(placeConsequence({ anchor, bounds: shrunk, size, viewportHeight: 900, rtl: false, kept: { side: 'above', step: 'window' } }))
      .toEqual({ left: 500, top: 416, side: 'above', step: 'window' });
    // Above where the window chose it, and the region has room on both sides again: the region starts below.
    expect(placeConsequence({ anchor: box(500, 300, 600, 332), bounds: centre, size, viewportHeight: 900, rtl: false, kept: { side: 'above', step: 'window' } }))
      .toEqual({ left: 500, top: 336, side: 'below', step: 'region' });
  });

  it('with its control partly outside the region, takes the side that is still inside it, or the window', () => {
    // Crossing the region's foot: below cannot be inside, above can.
    expect(placeConsequence({ anchor: box(500, 540, 600, 580), bounds: centre, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 456, side: 'above', step: 'region' });
    // Crossing the region's top: above cannot be inside, below can.
    expect(placeConsequence({ anchor: box(500, 60, 600, 92), bounds: centre, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 96, side: 'below', step: 'region' });
  });

  it("with its control held at the edge of the region it scrolled out of, is held 8px inside that edge, inside the region", () => {
    // A line at the region's top: below, 8px in, not 4px from the line.
    expect(placeConsequence({ anchor: box(500, 72, 600, 72), bounds: centre, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 80, side: 'below', step: 'region' });
    // Tall, it still ends 8px inside the region's foot, clear of the dock below it.
    const at = placeConsequence({ anchor: box(500, 72, 600, 72), bounds: centre, size: { width: 384, height: 470 }, viewportHeight: 900, rtl: false });
    expect(at).toEqual({ left: 500, top: 80, side: 'below', step: 'region' });
    expect(at.top + 470).toBeLessThanOrEqual(centre.bottom);
    // A line at the region's foot: above, 8px in, not below it over the dock.
    expect(placeConsequence({ anchor: box(500, 568, 600, 568), bounds: centre, size, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 560 - 80, side: 'above', step: 'region' });
    // Too tall for the region even so: the window decides, 4px from the line, as before.
    expect(placeConsequence({ anchor: box(500, 72, 600, 72), bounds: centre, size: { width: 384, height: 490 }, viewportHeight: 900, rtl: false })).toEqual({ left: 500, top: 76, side: 'below', step: 'window' });
  });

  it("holds only an anchor on its region's edge: one beyond the window's edge, on a page that scrolls the document, is 4px from it, out of view with it", () => {
    // A region taller than the window, which scrolls with the document: the window bounds it.
    const page = consequenceBounds(box(0, -2000, 1000, 3000), viewport(1000, 900));
    expect(page).toEqual({ left: 12, top: 12, right: 988, bottom: 888 });
    // Its control scrolled 300px above the window's top: not held at the window's top, 300px from it.
    expect(placeConsequence({ anchor: box(100, -300, 200, -268), bounds: page, size, viewportHeight: 900, rtl: false }))
      .toEqual({ left: 100, top: -264, side: 'below', step: 'window' });
    // And 300px below the window's foot: not held at the window's foot.
    expect(placeConsequence({ anchor: box(100, 1200, 200, 1232), bounds: page, size, viewportHeight: 900, rtl: false }))
      .toEqual({ left: 100, top: 1200 - 4 - 80, side: 'above', step: 'window' });
  });

  it('places it the same way down, right to left', () => {
    for (const anchor of [box(500, 400, 600, 432), box(500, 500, 600, 532), box(500, 520, 600, 552)]) {
      const ltr = placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: false });
      const rtl = placeConsequence({ anchor, bounds: centre, size, viewportHeight: 900, rtl: true });
      expect([rtl.top, rtl.side]).toEqual([ltr.top, ltr.side]);
    }
  });

  it("starts below again when its anchor changes while it is open, rather than keeping the old anchor's side", () => {
    const rect = (top: number, height: number, left = 0, width = 1000) => ({ left, right: left + width, top, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    function Two({ at }: { at: 'a' | 'b' }) {
      const a = useRef<HTMLButtonElement>(null);
      const b = useRef<HTMLButtonElement>(null);
      return (
        <div data-datum-region="" data-testid="region">
          <button type="button" ref={b} data-testid="b">B</button>
          <button type="button" ref={a} data-testid="a">A</button>
          <ConsequencePopover open anchor={at === 'a' ? a : b} message="Hidden nodes are no longer exported." onClose={() => {}} />
        </div>
      );
    }
    const original = HTMLElement.prototype.getBoundingClientRect;
    const rects = new Map<string, DOMRect>([['region', rect(0, 600)], ['a', rect(540, 32, 20, 100)], ['b', rect(200, 32, 20, 100)]]);
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('datum-consequence')) return rect(0, 100, 0, 300);
      return rects.get(this.dataset.testid ?? '') ?? original.call(this);
    });
    try {
      const { rerender } = render(<Two at="a" />);
      const pop = document.querySelector<HTMLElement>('.datum-consequence[data-open]')!;
      // A at the region's foot: above it, inside the region.
      expect(pop.style.top).toBe(`${540 - 4 - 100}px`);
      // The product points it at B, in the middle of the region, without closing it: below B, where it fits.
      rerender(<Two at="b" />);
      expect(pop.style.top).toBe(`${200 + 32 + 4}px`);
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps its side while a point it is anchored to moves, a new object each render', () => {
    // No region under a point in this document: the window bounds it, 12px in from 0 to 768.
    const original = HTMLElement.prototype.getBoundingClientRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('datum-consequence')) return { left: 0, right: 300, top: 0, bottom: 100, width: 300, height: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
      return original.call(this);
    });
    const At = ({ y }: { y: number }) => (
      <DatumRoot>
        <ConsequencePopover open anchor={{ x: 40, y, width: 0, height: 0 }} message="Hidden nodes are no longer exported." onClose={() => {}} />
      </DatumRoot>
    );
    try {
      const { rerender } = render(<At y={700} />);
      const pop = document.querySelector<HTMLElement>('.datum-consequence[data-open]')!;
      // Near the window's foot: above.
      expect(pop.style.top).toBe(`${700 - 4 - 100}px`);
      // Panned up, frame by frame, to where both sides fit: still above, not flipped below.
      for (const y of [650, 500, 300]) {
        rerender(<At y={y} />);
        expect(pop.style.top).toBe(`${y - 4 - 100}px`);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps its side while the element its ref points to remounts, as a virtualised row does', () => {
    const rect = (top: number, height: number, left = 0, width = 1000) => ({ left, right: left + width, top, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    const rects = new Map<string, DOMRect>([['region', rect(0, 600)], ['a', rect(540, 32, 20, 100)]]);
    function Row({ mount }: { mount: number }) {
      const a = useRef<HTMLButtonElement>(null);
      return (
        <div data-datum-region="" data-testid="region">
          <button key={mount} type="button" ref={a} data-testid="a">A</button>
          <ConsequencePopover open anchor={a} message="Hidden nodes are no longer exported." onClose={() => {}} />
        </div>
      );
    }
    const original = HTMLElement.prototype.getBoundingClientRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('datum-consequence')) return rect(0, 100, 0, 300);
      return rects.get(this.dataset.testid ?? '') ?? original.call(this);
    });
    try {
      const { rerender } = render(<Row mount={1} />);
      const pop = document.querySelector<HTMLElement>('.datum-consequence[data-open]')!;
      expect(pop.style.top).toBe(`${540 - 4 - 100}px`);
      // Scrolled to where both sides fit, its row drawn again as a new element: still above.
      rects.set('a', rect(200, 32, 20, 100));
      rerender(<Row mount={2} />);
      expect(pop.style.top).toBe(`${200 - 4 - 100}px`);
    } finally {
      spy.mockRestore();
    }
  });

  it('narrows to the nearest region that holds its anchor: a dock, the centre, a panel, or one a product marks', async () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, top: 0, bottom: 300, width, height: 300, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
    for (const [region, width] of [['datum-workspace-dock', 224], ['datum-panel', 300], [null, 400]] as const) {
      function Region() {
        const anchor = useRef<HTMLButtonElement>(null);
        return (
          <div className={region ?? undefined} data-datum-region={region ? undefined : ''} data-testid="region">
            <Button ref={anchor}>Cancel review</Button>
            <ConsequencePopover mode="confirm" open anchor={anchor} message="Cancel this review?" confirmLabel="Cancel review" cancelLabel="Keep reviewing"
              onConfirm={() => {}} onClose={() => {}} />
          </div>
        );
      }
      const { unmount } = render(<Region />);
      const spy = vi.spyOn(screen.getByTestId('region'), 'getBoundingClientRect').mockReturnValue(rect(100, width));
      // A render places it again.
      await act(async () => { await new Promise((done) => requestAnimationFrame(() => done(null))); });
      expect((document.querySelector('.datum-consequence[data-open]') as HTMLElement).style.getPropertyValue('--datum-consequence-room')).toBe(`${width - 16}px`);
      spy.mockRestore();
      unmount();
    }
  });
});
