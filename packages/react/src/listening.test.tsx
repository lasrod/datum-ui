import { useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchoredTooltip, Button, ConsequencePopover, DatumRoot, Notice, Select, Table } from './index';

/**
 * An overlay closes on an Escape or a press from the moment it is drawn (#152). React runs passive effects
 * some time after an update it was not waiting on is on screen, so these run without `act`, which would
 * hide that time: the input comes as soon as the document changes.
 */
const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
let root: Root;
let host: HTMLElement;
let was: boolean | undefined;

beforeEach(() => {
  was = env.IS_REACT_ACT_ENVIRONMENT;
  env.IS_REACT_ACT_ENVIRONMENT = false;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  root.unmount();
  await new Promise((done) => setTimeout(done, 20));
  host.remove();
  env.IS_REACT_ACT_ENVIRONMENT = was;
});

/** Runs `input` in the microtask after `selector` first matches: before any later task, as passive effects are. */
const asSoonAs = (selector: string, input: () => void) => new Promise<void>((done) => {
  const observer = new MutationObserver(() => {
    if (!document.querySelector(selector)) return;
    observer.disconnect();
    input();
    done();
  });
  observer.observe(document, { subtree: true, childList: true, attributes: true });
});
const escape = () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); };
const press = () => { document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true })); };

let show: (open: boolean) => void;
function Asking({ onClose, confirming }: { onClose: () => void; confirming: boolean }) {
  const [open, setOpen] = useState(false);
  show = setOpen;
  const shared = { open, anchor: { x: 10, y: 10, width: 0, height: 0 }, message: 'Wall 3 is detached.', onClose };
  return (
    <DatumRoot>
      {confirming
        ? <ConsequencePopover {...shared} mode="confirm" confirmLabel="Detach" onConfirm={() => {}} />
        : <ConsequencePopover {...shared} />}
      <Button>Elsewhere</Button>
    </DatumRoot>
  );
}

describe('an overlay hears the input that comes right after it is drawn (#152)', () => {
  it.each([
    ['Escape', escape, false], ['a press elsewhere', press, false],
    ['Escape', escape, true], ['a press elsewhere', press, true],
  ] as const)('ConsequencePopover: %s (%#)', async (_, input, confirming) => {
    const onClose = vi.fn();
    root.render(<Asking onClose={onClose} confirming={confirming} />);
    await vi.waitFor(() => expect(document.querySelector('.datum-consequence')).not.toBeNull());
    await new Promise((done) => setTimeout(done, 20));
    const sent = asSoonAs('.datum-consequence[data-open]', input);
    show(true);
    await sent;
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['ConsequencePopover\'s Undo', '.datum-consequence[data-open]', 'Undo', (open: boolean) => (
      <ConsequencePopover open={open} anchor={{ x: 10, y: 10, width: 0, height: 0 }} message="Wall 3 is detached." onClose={() => {}} undo={{ onUndo: () => {} }} />
    )],
    ['Notice\'s action', '.datum-notice[data-open]', 'Reload', (open: boolean) => (
      <Notice open={open} actions={[{ label: 'Reload', onClick: () => {} }]} onDismiss={() => {}}>The file has changed.</Notice>
    )],
  ] as const)('F6 to %s (#176)', async (_, selector, name, surface) => {
    function Arriving() {
      const [open, setOpen] = useState(false);
      show = setOpen;
      return <DatumRoot><Button>Elsewhere</Button>{surface(open)}</DatumRoot>;
    }
    root.render(<Arriving />);
    await vi.waitFor(() => expect(document.querySelector('button')).not.toBeNull());
    await new Promise((done) => setTimeout(done, 20));
    document.querySelector<HTMLElement>('button')!.focus();
    const sent = asSoonAs(selector, () => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true }));
    });
    show(true);
    await sent;
    expect(document.activeElement?.textContent).toContain(name);
  });

  it('AnchoredTooltip: Escape', async () => {
    const onOpenChange = vi.fn();
    function Tip() {
      const [open, setOpen] = useState(false);
      show = setOpen;
      return <DatumRoot><AnchoredTooltip open={open} anchorRect={{ x: 10, y: 10, width: 10, height: 10 }} text="A potential source of harm." onOpenChange={onOpenChange} /></DatumRoot>;
    }
    root.render(<Tip />);
    await new Promise((done) => setTimeout(done, 20));
    const sent = asSoonAs('[role="tooltip"]', escape);
    show(true);
    await sent;
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each([
    ['a Select\'s cut value', '.datum-select', <Select key="s" label="Runtime" value="a" onChange={() => {}} options={[{ value: 'a', label: 'A long runtime name' }]} />],
    ['a Table\'s cut cell', '[data-truncate]', (
      <Table<{ id: string; name: string }, string> key="t" label="Runs" selected={null} onSelect={() => {}} rows={[{ id: 'r1', name: 'A long run name' }]} getRowId={(row) => row.id}
        columns={[{ id: 'name', header: 'Name', truncate: true, cell: (row) => row.name }]} />
    )],
  ])('the tooltip of %s, opened by hover: Escape', async (_, target, element) => {
    // The text is cut: 400px of it in 100px.
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
    try {
      root.render(<DatumRoot>{element}</DatumRoot>);
      await vi.waitFor(() => expect(document.querySelector(target)).not.toBeNull());
      await new Promise((done) => setTimeout(done, 20));
      const sent = asSoonAs('[role="tooltip"]', escape);
      // jsdom has no PointerEvent: React Aria listens to the mouse there, and the table to either.
      for (const type of ['pointerover', 'mouseover']) document.querySelector(target)!.dispatchEvent(new MouseEvent(type, { bubbles: true }));
      await sent;
      await new Promise((done) => setTimeout(done, 50));
      expect(document.querySelector('[role="tooltip"]')).toBeNull();
    } finally {
      wide.mockRestore();
      narrow.mockRestore();
    }
  });
});
