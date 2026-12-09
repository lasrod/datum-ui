import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, DatumRoot, Dialog, Notice } from './index';

/** A product with a field the person is typing in, and a notice that arrives on its own. */
function Product({ onView = () => {}, initial = false }: { onView?: () => void; initial?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <DatumRoot theme="light" density="compact" lang="en">
      <input aria-label="Name" />
      <button type="button" onClick={() => setOpen(true)}>Arrive</button>
      <Notice open={open} onDismiss={() => setOpen(false)}
        actions={[{ label: 'Not now', onClick: () => setOpen(false) }, { label: 'View', primary: true, onClick: () => { onView(); setOpen(false); } }]}>
        Route checker proposed P1 for you to review.
      </Notice>
    </DatumRoot>
  );
}

const status = () => document.querySelector('.datum-notice [role="status"]')!;
const arrive = () => act(() => { screen.getByRole('button', { name: 'Arrive' }).click(); });

describe('Notice', () => {
  it('keeps its live region in the page while closed, empty and without a landmark', () => {
    render(<Product />);
    expect(status()).toBeInTheDocument();
    expect(status()).toHaveAttribute('aria-live', 'polite');
    expect(status()).toBeEmptyDOMElement();
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'View' })).toBeNull();
  });

  it('puts its text into the region that was already there, and takes no focus', async () => {
    render(<Product />);
    const region = status();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('Lane');
    arrive();
    expect(status()).toBe(region);
    expect(region).toHaveTextContent('Route checker proposed P1 for you to review.');
    // The announcement is the text alone: the actions are outside the live region.
    expect(region).not.toHaveTextContent('View');
    expect(screen.getByRole('region', { name: 'Notice' })).toBeInTheDocument();
    expect(name).toHaveFocus();
  });

  it('moves focus in with F6 and back with F6', async () => {
    render(<Product initial />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    await userEvent.keyboard('{F6}');
    expect(name).toHaveFocus();
  });

  it('dismisses on Escape with focus inside, and returns focus to where it came from', async () => {
    render(<Product initial />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}{Tab}');
    expect(screen.getByRole('button', { name: 'View' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(name).toHaveFocus();
  });

  it('leaves Escape alone while focus is elsewhere', async () => {
    render(<Product initial />);
    await userEvent.click(screen.getByRole('textbox', { name: 'Name' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('region', { name: 'Notice' })).toBeInTheDocument();
  });

  it('runs an action, and focus goes back when the action closes it', async () => {
    const onView = vi.fn();
    render(<Product initial onView={onView} />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}{Tab}{Enter}');
    expect(onView).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(name).toHaveFocus();
  });

  it('does not answer F6 while closed', async () => {
    render(<Product />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}');
    expect(name).toHaveFocus();
  });
});

/* --- Rising clear of keyboard focus (#54) ------------------------------------------------------- */

type Box = { top: number; left: number; width: number; height: number };

/**
 * jsdom has no layout: each element named here gets a box, and the notice's box moves up by its
 * `--datum-notice-lift`, as the CSS moves it. `keyboard` stands for the browser's `:focus-visible`.
 * The window is jsdom's, 1024 by 768.
 */
function layOut(boxes: Record<string, Box>, notice: Box = { top: 600, left: 600, width: 352, height: 100 }) {
  const input = { keyboard: true };
  const rect = ({ top, left, width, height }: Box) =>
    ({ x: left, y: top, top, left, width, height, right: left + width, bottom: top + height, toJSON() {} }) as DOMRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains('datum-notice')) {
      const lift = parseFloat(this.style.getPropertyValue('--datum-notice-lift')) || 0;
      return rect({ ...notice, top: notice.top - lift });
    }
    const box = boxes[this.dataset.box ?? ''];
    return box ? rect(box) : rect({ top: 0, left: 0, width: 0, height: 0 });
  });
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
    if (selector === ':focus-visible') return input.keyboard && this === document.activeElement;
    return matches.call(this, selector);
  });
  return input;
}

/** A page with controls at the foot, where the notice's corner is, and one well clear of it. */
function Page({ initial = true, control }: { initial?: boolean; control?: { setOpen?: (open: boolean) => void } }) {
  const [open, setOpen] = useState(initial);
  if (control) control.setOpen = setOpen;
  return (
    <DatumRoot theme="light" density="compact" lang="en">
      <button type="button" data-box="clear">Clear of it</button>
      <button type="button" data-box="under">Propose a change…</button>
      <button type="button" data-box="below">Add evidence</button>
      <button type="button" data-box="near">Link a goal</button>
      <button type="button" data-box="higher">Problems</button>
      <textarea aria-label="Notes" data-box="tall" />
      <div data-box="clip" style={{ overflowX: 'hidden', overflowY: 'hidden' }}>
        <textarea aria-label="Log" data-box="tall" />
      </div>
      <div role="listbox" aria-label="Problems" tabIndex={0} data-box="tall" aria-activedescendant="p2">
        <div role="option" id="p1" aria-selected="false" data-box="clear">P1</div>
        <div role="option" id="p2" aria-selected="true" data-box="under">P2</div>
      </div>
      <Notice open={open} onDismiss={() => setOpen(false)}
        actions={[{ label: 'Not now', onClick: () => setOpen(false) }, { label: 'View', primary: true, onClick: () => setOpen(false) }]}>
        Route checker proposed P1 for you to review.
      </Notice>
    </DatumRoot>
  );
}

const BOXES = {
  clear: { top: 100, left: 40, width: 120, height: 32 },
  // Under the notice at rest (600 to 700, 600 to 952).
  under: { top: 650, left: 800, width: 120, height: 32 },
  // Under it at rest too; risen for `under` (542 to 642), 18px below its foot, 4px below it, and under it.
  below: { top: 660, left: 800, width: 120, height: 32 },
  near: { top: 646, left: 800, width: 120, height: 32 },
  higher: { top: 610, left: 640, width: 120, height: 32 },
  // Under it too, but taller than its 100px.
  tall: { top: 560, left: 640, width: 300, height: 160 },
  // A scroller that shows 60px of the tall one, all under the notice at rest.
  clip: { top: 600, left: 600, width: 400, height: 60 },
} satisfies Record<string, Box>;

const notice = () => document.querySelector<HTMLElement>('.datum-notice')!;
const lift = () => notice().style.getPropertyValue('--datum-notice-lift');
const focus = (element: HTMLElement) => act(() => { element.focus(); });

describe('Notice rising clear of keyboard focus', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rises so its foot is 8px above a covered control that keyboard focus reaches', () => {
    layOut(BOXES);
    render(<Page />);
    expect(notice()).not.toHaveAttribute('data-lift');
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    // 700 at rest, less 650 the control's top, and 8 between.
    expect(lift()).toBe('58px');
    expect(notice()).toHaveAttribute('data-lift');
    // Focus stays where it was: it takes none.
    expect(screen.getByRole('button', { name: 'Propose a change…' })).toHaveFocus();
  });

  it('does not move for pointer focus', () => {
    const input = layOut(BOXES);
    input.keyboard = false;
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('');
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('does not move for a control taller than itself', () => {
    layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('textbox', { name: 'Notes' }));
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('measures the active descendant of a widget, not the widget', async () => {
    layOut(BOXES);
    render(<Page />);
    const list = screen.getByRole('listbox', { name: 'Problems' });
    // The list is taller than the notice; its active option is under it.
    focus(list);
    expect(lift()).toBe('58px');
    // Arrow keys move the active descendant without a focus event.
    await act(async () => { list.setAttribute('aria-activedescendant', 'p1'); });
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('keeps its lift while focus is inside, so F6 in and back does not drop and raise it', async () => {
    layOut(BOXES);
    render(<Page />);
    const under = screen.getByRole('button', { name: 'Propose a change…' });
    focus(under);
    expect(lift()).toBe('58px');
    await userEvent.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    expect(lift()).toBe('58px');
    await userEvent.keyboard('{F6}');
    expect(under).toHaveFocus();
    expect(lift()).toBe('58px');
  });

  it('stays where it is for the next covered control that is already 8px clear of it', () => {
    layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('58px');
    focus(screen.getByRole('button', { name: 'Add evidence' }));
    expect(lift()).toBe('58px');
    // Back to the first, which it is 8px clear of: still no move.
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('58px');
  });

  it('moves for a covered control less than 8px below it, or under it where it is', () => {
    layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('58px');
    // 4px below its foot: it rises 4px more, to 8px above it.
    focus(screen.getByRole('button', { name: 'Link a goal' }));
    expect(lift()).toBe('62px');
    // Under it where it is: it rises further, 700 less 610 and 8.
    focus(screen.getByRole('button', { name: 'Problems' }));
    expect(lift()).toBe('98px');
    // A control it does not cover at rest still lets it rest.
    focus(screen.getByRole('button', { name: 'Clear of it' }));
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('rests rather than rise to where it would cover more of the control than at rest', () => {
    // At rest 50 to 160, over 1px of a control at 19 to 51 (vanilla.html at 640 by 400). Clearing it would
    // need 149px, the window allows 42, and at 42 the notice would cover 32px of it: it stays at rest.
    layOut({ ...BOXES, under: { top: 19, left: 800, width: 67, height: 32 } }, { top: 50, left: 600, width: 352, height: 110 });
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('');
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('measures how tall a control is by what can be seen of it', () => {
    layOut(BOXES);
    render(<Page />);
    // 160px tall, but 60px of it shows, all under the notice: 700 less 600 and 8.
    focus(screen.getByRole('textbox', { name: 'Log' }));
    expect(lift()).toBe('108px');
  });

  it('keeps its lift for pointer focus on a control it covers at rest', () => {
    const input = layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('58px');
    input.keyboard = false;
    focus(screen.getByRole('button', { name: 'Add evidence' }));
    expect(lift()).toBe('58px');
    // Pointer focus never moves it up, even onto one the risen notice is near.
    focus(screen.getByRole('button', { name: 'Link a goal' }));
    expect(lift()).toBe('58px');
  });

  it('does not move while a pointer is pressed, and measures again once it is released', async () => {
    const input = layOut(BOXES);
    render(<Page />);
    const under = screen.getByRole('button', { name: 'Propose a change…' });
    focus(under);
    expect(lift()).toBe('58px');
    // A press on a control it does not cover at rest: focus moves on the press, the notice does not.
    const clear = screen.getByRole('button', { name: 'Clear of it' });
    input.keyboard = false;
    fireEvent.pointerDown(clear);
    focus(clear);
    expect(lift()).toBe('58px');
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(lift()).toBe('58px');
    fireEvent.pointerUp(clear);
    expect(lift()).toBe('58px');
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('measures again on a key, which can turn pointer focus into keyboard focus', () => {
    const input = layOut(BOXES);
    render(<Page />);
    input.keyboard = false;
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(notice()).not.toHaveAttribute('data-lift');
    input.keyboard = true;
    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(lift()).toBe('58px');
  });

  it('does not measure again for a modifier alone, as Shift for Shift+click', () => {
    const input = layOut(BOXES);
    render(<Page />);
    input.keyboard = false;
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    // Chromium starts matching :focus-visible on Shift.
    input.keyboard = true;
    for (const key of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'AltGraph']) fireEvent.keyDown(document, { key });
    expect(notice()).not.toHaveAttribute('data-lift');
    fireEvent.keyDown(document, { key: 'a' });
    expect(lift()).toBe('58px');
  });

  it('lets keyboard focus lift it while a pointer is held', () => {
    layOut(BOXES);
    render(<Page />);
    fireEvent.pointerDown(document.body);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('58px');
  });

  it('recovers from a press whose release never reaches the page, when the window loses focus', async () => {
    const boxes = { ...BOXES, clear: { ...BOXES.clear } };
    layOut(boxes);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Clear of it' }));
    fireEvent.pointerDown(document.body);
    // A scroll brings the focused control under it while the press is held: nothing moves yet.
    boxes.clear = { ...BOXES.clear, top: 660, left: 800 };
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(notice()).not.toHaveAttribute('data-lift');
    act(() => { window.dispatchEvent(new Event('blur')); });
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(lift()).toBe('48px');
  });

  it('rests again when keyboard focus moves to something it does not cover at rest', () => {
    layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(notice()).toHaveAttribute('data-lift');
    focus(screen.getByRole('button', { name: 'Clear of it' }));
    expect(lift()).toBe('');
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('rests again when pointer focus moves outside it', () => {
    const input = layOut(BOXES);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(notice()).toHaveAttribute('data-lift');
    input.keyboard = false;
    focus(screen.getByRole('button', { name: 'Clear of it' }));
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('measures again on a scroll: a focused control scrolled under it is cleared, and scrolled away lets it rest', () => {
    const boxes = { ...BOXES, under: { ...BOXES.under, top: 300 } };
    layOut(boxes);
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(notice()).not.toHaveAttribute('data-lift');
    boxes.under = { ...BOXES.under, top: 660 };
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(lift()).toBe('48px');
    boxes.under = { ...BOXES.under, top: 300 };
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(notice()).not.toHaveAttribute('data-lift');
  });

  it('rises only as far as its host allows: 8px below the window\'s top', () => {
    // At rest 40 to 140; clearing the control would need 48px, and only 32px is there.
    layOut({ ...BOXES, under: { top: 100, left: 800, width: 120, height: 32 } }, { top: 40, left: 600, width: 352, height: 100 });
    render(<Page />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(lift()).toBe('32px');
  });

  it('does nothing while closed, and rests when it closes', async () => {
    layOut(BOXES);
    const control: { setOpen?: (open: boolean) => void } = {};
    render(<Page initial={false} control={control} />);
    focus(screen.getByRole('button', { name: 'Propose a change…' }));
    expect(notice()).not.toHaveAttribute('data-lift');
    expect(lift()).toBe('');
    act(() => control.setOpen!(true));
    // A notice that arrives over the focused control rises at once.
    expect(lift()).toBe('58px');
    await userEvent.keyboard('{F6}{Escape}');
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(lift()).toBe('');
    expect(notice()).not.toHaveAttribute('data-lift');
  });
});

describe('Notice, an action that opens a modal (#94)', () => {
  /** View opens a modal dialog and dismisses the notice in the same click. */
  function OpensModal() {
    const [open, setOpen] = useState(true);
    const [viewing, setViewing] = useState(false);
    return (
      <DatumRoot theme="dark" density="compact" lang="en">
        <input aria-label="Name" />
        <Notice open={open} onDismiss={() => setOpen(false)}
          actions={[{ label: 'View', primary: true, onClick: () => { setViewing(true); setOpen(false); } }]}>
          Route checker proposed P1 for you to review.
        </Notice>
        <Dialog title="Proposal P1" open={viewing} onOpenChange={setViewing} actions={(close) => <Button onClick={close}>Close</Button>}>
          <p>Route P1.</p>
        </Dialog>
      </DatumRoot>
    );
  }

  it('does not send focus back behind the modal as it closes: the modal takes it', async () => {
    render(<OpensModal />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'View' })).toHaveFocus();
    const sentBack = vi.spyOn(name, 'focus');
    await userEvent.keyboard('{Enter}');
    const modal = await screen.findByRole('dialog', { name: 'Proposal P1' });
    expect(sentBack).not.toHaveBeenCalled();
    await waitFor(() => expect(modal.contains(document.activeElement)).toBe(true));
  });
});
