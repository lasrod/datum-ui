import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, createRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Button, Dialog, Field, Menu, MenuItem, Toggletip } from '../../index';

describe('Dialog', () => {
  function Demo({ role }: { role?: 'dialog' | 'alertdialog' }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Dialog role={role} title="Delete Target 2?" open={open} onOpenChange={setOpen}
          actions={(close) => <><Button autoFocus onClick={close}>Cancel</Button><Button onClick={close}>Delete</Button></>}>
          <p>Body</p>
        </Dialog>
      </>
    );
  }

  it('is named by its title, starts on the safe choice and keeps focus inside', async () => {
    const user = userEvent.setup();
    render(<Demo role="alertdialog" />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete Target 2?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('takes a toggletip after its title, outside its name and its description, before the body (#95)', async () => {
    const user = userEvent.setup();
    const dialog = (props: Partial<ComponentProps<typeof Dialog>>) => (
      <Dialog title="Add an away goal" open onOpenChange={() => {}} actions={() => <Button>Cancel</Button>}
        toggletip={<Toggletip label="More information: Add an away goal">A goal argued in another module.</Toggletip>} {...props}>
        <p>Pick the goal.</p><Field label="Filter" />
      </Dialog>
    );
    const { rerender } = render(dialog({ description: 'Cite a goal.' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Add an away goal');
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Cite a goal.');
    expect(screen.getByRole('heading')).toHaveAccessibleName('Add an away goal');
    const mark = screen.getByRole('button', { name: 'More information: Add an away goal' });
    expect(mark).not.toHaveFocus();
    await user.tab();
    expect(mark).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Filter' })).toHaveFocus();
    rerender(dialog({ role: 'alertdialog' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName('Add an away goal');
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Pick the goal.');
  });

  it('its body is a Tab stop named as the dialog is only while it scrolls, and keeps the focus it has (#339)', async () => {
    const user = userEvent.setup();
    const observers = new Set<() => void>();
    const Original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class { constructor(private readonly told: ResizeObserverCallback) {} run = () => this.told([], this); observe() { observers.add(this.run); } unobserve() {} disconnect() { observers.delete(this.run); } };
    let tall = 900;
    const heights = [vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => tall), vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400)];
    const styles = window.getComputedStyle;
    const overflow = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = styles(element, pseudo);
      if (element.matches('.datum-dialog-body')) style.overflowY = 'auto';
      return style;
    });
    const resize = () => act(() => observers.forEach((run) => run()));
    try {
      render(<Dialog title="About" open onOpenChange={() => {}} actions={() => <Button>Close</Button>}><p>Long</p></Dialog>);
      resize();
      const body = screen.getByRole('group', { name: 'About' });
      expect(screen.getByRole('dialog')).toHaveFocus();
      await user.tab();
      expect(body).toHaveFocus();
      tall = 300;
      resize();
      expect(body).toHaveFocus();
      expect(body).toHaveAttribute('tabindex', '0');
      await user.tab();
      expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
      await waitFor(() => expect(screen.queryByRole('group')).toBeNull());
    } finally {
      globalThis.ResizeObserver = Original;
      [...heights, overflow].forEach((spy) => spy.mockRestore());
    }
  });

  describe('where focus starts and returns (#125, #174)', () => {
    const frames = () => act(() => new Promise<void>((done) => { setTimeout(done, 80); }));
    const asking = (props: Partial<ComponentProps<typeof Dialog>> = {}) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}}
        actions={(close) => <><Button variant="danger" onClick={close}>Delete</Button><Button id="keep" onClick={close}>Cancel</Button><Button onClick={close}>Later</Button></>}
        {...props}>{props.children ?? <p>Body</p>}</Dialog>
    );

    it('an alert dialog with a danger action starts on the first action that is not one', () => {
      render(asking());
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('in a dialog inside another, starts on the safe action, or on `initialFocus`', async () => {
      const inside = (props: Partial<ComponentProps<typeof Dialog>>) => (
        <Dialog title="Scenes" open onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
          <button>First</button>
          {asking(props)}
        </Dialog>
      );
      const { rerender } = render(inside({ open: false }));
      screen.getByRole('button', { name: 'First' }).focus();
      rerender(inside({}));
      await frames();
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
      rerender(inside({ open: false }));
      await frames();
      expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
      rerender(inside({ role: 'dialog', initialFocus: 'keep' }));
      await frames();
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('does not start on an unavailable action while another is safe', () => {
      render(asking({ actions: () => <><Button unavailable reason="Nothing to go back to">Back</Button><Button>Cancel</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('skips a disabled action, and starts on the dialog itself when no action is safe', () => {
      const { unmount } = render(asking({ actions: () => <><Button disabled>Cancel</Button><Button>Keep</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus();
      unmount();
      render(asking({ actions: () => <Button variant="danger">Delete</Button> }));
      expect(screen.getByRole('alertdialog')).toHaveFocus();
    });

    it('leaves a dialog, and an alert dialog with no danger action, to start on itself', () => {
      const { unmount } = render(asking({ role: 'dialog' }));
      expect(screen.getByRole('dialog')).toHaveFocus();
      unmount();
      render(asking({ actions: () => <Button>Close</Button> }));
      expect(screen.getByRole('alertdialog')).toHaveFocus();
    });

    it('leaves focus where an `autoFocus` inside it put it', () => {
      render(asking({ actions: () => <><Button>Cancel</Button><Button autoFocus>Later</Button><Button variant="danger">Delete</Button></> }));
      expect(screen.getByRole('button', { name: 'Later' })).toHaveFocus();
    });

    it('starts on `initialFocus`, by id or by ref, or the first control inside it', () => {
      const ref = createRef<HTMLDivElement>();
      const { unmount } = render(asking({ role: 'dialog', initialFocus: 'keep' }));
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
      unmount();
      render(asking({ initialFocus: ref, children: <div ref={ref}><input aria-label="Name" /></div> }));
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    });

    it('starts as it would without one when `initialFocus` finds nothing in the dialog', () => {
      render(<><button id="outside">Outside</button>{asking({ initialFocus: 'outside' })}</>);
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    });

    it('does not take focus back when it renders again', async () => {
      const { rerender } = render(asking());
      screen.getByRole('button', { name: 'Later' }).focus();
      rerender(asking({ title: 'Delete Target 3?' }));
      expect(screen.getByRole('button', { name: 'Later' })).toHaveFocus();
    });

    function Page({ origin, dialog, where = true }: { origin: boolean; dialog: ReactNode; where?: boolean }) {
      return <>{origin && <button>Origin</button>}{where && <div data-testid="where"><button>Region</button></div>}{dialog}</>;
    }
    const region = () => screen.queryByTestId('where');

    it('returns focus to what opened it, not to `returnFocus`, while that is in the page', async () => {
      const { rerender } = render(<Page origin dialog={asking({ open: false })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      rerender(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={asking({ open: false, returnFocus: region })} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Origin' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when what opened it has gone', async () => {
      const { rerender } = render(<Page origin dialog={asking({ open: false })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      rerender(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin={false} dialog={asking({ open: false, returnFocus: region })} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when nothing had focus as it opened, and it is taken away whole', async () => {
      const { rerender } = render(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={null} />);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('leaves focus alone when the product has moved it, or `returnFocus` gives nothing', async () => {
      const { rerender } = render(<Page origin dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin dialog={asking({ open: false, returnFocus: region })} />);
      screen.getByRole('button', { name: 'Origin' }).focus();
      await frames();
      expect(screen.getByRole('button', { name: 'Origin' })).toHaveFocus();
      act(() => (document.activeElement as HTMLElement).blur());
      rerender(<Page origin where={false} dialog={asking({ returnFocus: region })} />);
      rerender(<Page origin where={false} dialog={asking({ open: false, returnFocus: region })} />);
      await frames();
      expect(document.body).toHaveFocus();
    });

    it('a dialog opened in another returns to its `returnFocus`, not the other dialog\'s first control, when its row has gone', async () => {
      const list = (rows: string[], asked: boolean) => (
        <Dialog title="Scenes" open onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
          <button>First</button>
          {rows.map((row) => <button key={row} id={row}>{row}</button>)}
          {asking({ open: asked, returnFocus: () => document.getElementById('B') })}
        </Dialog>
      );
      const { rerender } = render(list(['A', 'B'], false));
      screen.getByRole('button', { name: 'A' }).focus();
      rerender(list(['A', 'B'], true));
      await frames(); // the other dialog sees focus go into this one
      rerender(list(['B'], false));
      await waitFor(() => expect(screen.getByRole('button', { name: 'B' })).toHaveFocus());
    });

    it('returns focus to `returnFocus` when what opened it is now disabled', async () => {
      const page = (open: boolean, left: boolean) => (
        <><button disabled={!left}>Delete selected</button><div data-testid="where"><button>Region</button></div>{asking({ open, returnFocus: region })}</>
      );
      const { rerender } = render(page(false, true));
      screen.getByRole('button', { name: 'Delete selected' }).focus();
      rerender(page(true, true));
      rerender(page(false, false));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Region' })).toHaveFocus());
    });

    it('a dialog that takes another\'s place inside a third returns to its `returnFocus`, not behind the third', async () => {
      const page = (outer: boolean, step: number) => (
        <>
          <button>Behind</button>
          <Dialog title="Scenes" open={outer} onOpenChange={() => {}} actions={() => <Button>Close</Button>}>
            <button>First</button><button id="opener">Opener</button>
            {step > 0 && asking({ key: step, returnFocus: () => document.getElementById('opener') } as Partial<ComponentProps<typeof Dialog>>)}
          </Dialog>
        </>
      );
      const { rerender } = render(page(false, 0));
      screen.getByRole('button', { name: 'Behind' }).focus();
      rerender(page(true, 0));
      await frames();
      screen.getByRole('button', { name: 'Opener' }).focus();
      for (const step of [1, 2, 0]) { rerender(page(true, step)); await frames(); }
      expect(screen.getByRole('button', { name: 'Opener' })).toHaveFocus();
    });

    it('a dialog that a menu opened returns to the menu\'s trigger, not to `returnFocus`', async () => {
      const user = userEvent.setup();
      function Demo() {
        const [open, setOpen] = useState(false);
        return (
          <Page origin={false} dialog={<>
            <Menu label="Object" trigger={<Button>Object</Button>}><MenuItem id="delete" onAction={() => setOpen(true)}>Delete…</MenuItem></Menu>
            {asking({ open, onOpenChange: setOpen, returnFocus: region })}
          </>} />
        );
      }
      render(<Demo />);
      await user.click(screen.getByRole('button', { name: 'Object' }));
      await user.click(screen.getByRole('menuitem', { name: 'Delete…' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Object' })).toHaveFocus());
    });

    describe('when the page is still inert in the frame after it closes, as after awaited work (#226)', () => {
      // The frame comes before React's passive effects here, so before React Aria frees the page: Firefox and WebKit do so about half of the time.
      const close = async (change: () => void) => {
        const acting = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
        const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => { queueMicrotask(() => run(0)); return 0; });
        acting.IS_REACT_ACT_ENVIRONMENT = false;
        try {
          change();
          await new Promise((done) => { setTimeout(done, 60); });
        } finally {
          acting.IS_REACT_ACT_ENVIRONMENT = true;
          frame.mockRestore();
        }
      };
      /** A dialog beside `children`, taken away whole from outside React's events. With `open` false React Aria frees the page first. */
      let set: (open: boolean) => void = () => {};
      function Awaited({ children, ...props }: Partial<ComponentProps<typeof Dialog>>) {
        const [open, setOpen] = useState(false);
        set = setOpen;
        return <>{children}{open && asking(props)}</>;
      }
      it.each([['with', region], ['without', undefined]] as const)('returns focus to what opened it, %s `returnFocus`', async (_, returnFocus) => {
        render(<StrictMode><Awaited returnFocus={returnFocus}><button>Origin</button><div data-testid="where"><button>Region</button></div></Awaited></StrictMode>);
        const origin = screen.getByRole('button', { name: 'Origin' });
        await userEvent.setup().tab(); // by a key: React Aria waits longer after a focus that nobody's key or press gave
        expect(origin).toHaveFocus();
        act(() => set(true));
        await frames();
        expect(origin).not.toHaveFocus();
        const focused: string[] = [];
        const note = (event: FocusEvent) => focused.push((event.target as HTMLElement).textContent!);
        // jsdom gives focus to an inert element, and a browser does not.
        const focus = HTMLElement.prototype.focus;
        const given = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function give(this: HTMLElement) {
          if (!this.closest('[inert], [aria-hidden="true"]')) focus.call(this);
        });
        document.addEventListener('focusin', note);
        await close(() => set(false));
        document.removeEventListener('focusin', note);
        given.mockRestore();
        expect(origin).toHaveFocus();
        expect(focused).toEqual(['Origin']);
      });

      it('leaves focus alone when something else has taken it', async () => {
        render(<Awaited returnFocus={region}><button>Origin</button><div data-testid="where"><button>Region</button></div><button>Next</button></Awaited>);
        screen.getByRole('button', { name: 'Origin' }).focus();
        act(() => set(true));
        await frames();
        await close(() => { set(false); setTimeout(() => screen.getByRole('button', { name: 'Next' }).focus(), 30); });
        expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
      });
    });

    it('returns focus without a ring after a press, also when the product closes it or takes it away (#174)', async () => {
      const user = userEvent.setup();
      function Demo({ gone }: { gone: boolean }) {
        const [open, setOpen] = useState(false);
        return (
          <>
            <Button onClick={() => setOpen(true)}>Open</Button>
            {(!gone || open) && asking({ open, actions: () => <Button onClick={() => setOpen(false)}>Done</Button> })}
          </>
        );
      }
      for (const gone of [false, true]) {
        const { unmount } = render(<Demo gone={gone} />);
        await user.click(screen.getByRole('button', { name: 'Open' }));
        await user.click(screen.getByRole('button', { name: 'Done' }));
        const open = screen.getByRole('button', { name: 'Open' });
        await waitFor(() => expect(open).toHaveFocus());
        await waitFor(() => expect(open).toHaveAttribute('data-quiet-focus'));
        unmount();
      }
    });
  });

  it('has no description by default, so a form or a list is not read out as it opens (#159)', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
  });

  it('an alert dialog is described by its body\'s paragraphs, never its controls (#159)', () => {
    render(
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
        <p id="own">You can undo this.</p>
        <label><input type="checkbox" /> Do not ask again</label>
      </Dialog>,
    );
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene. You can undo this.');
    expect(screen.getByText('You can undo this.')).toHaveAttribute('id', 'own');
  });

  it('an alert dialog\'s description has its paragraphs\' words, not a control inside them (#175)', async () => {
    const asking = (when: string) => (
      <Dialog role="alertdialog" title="Restore this copy?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>The file has changed {when}. <Toggletip label="About restoring over a changed file">The copy replaces it.</Toggletip></p>
        <p>See<br /><a href="https://example.com/log">the log</a>.<span hidden> Draft.</span></p>
      </Dialog>
    );
    const { rerender } = render(asking('since'));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveAccessibleDescription('The file has changed since. See the log.');
    rerender(asking('twice'));
    expect(dialog).toHaveAccessibleDescription('The file has changed twice. See the log.');
    // Also when a component inside the paragraph changes by itself.
    dialog.querySelector('.datum-dialog-body > p')!.firstChild!.textContent = 'The file was deleted ';
    await waitFor(() => expect(dialog).toHaveAccessibleDescription('The file was deleted twice. See the log.'));
  });

  it('an alert dialog\'s description follows its paragraphs as they change', () => {
    const asking = (more: boolean) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
        {more ? <p>Its route goes too.</p> : null}
      </Dialog>
    );
    const { rerender } = render(asking(false));
    rerender(asking(true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene. Its route goes too.');
  });

  it('an alert dialog\'s description keeps its order when a paragraph comes before another, or after none', () => {
    const asking = (before: boolean, message: boolean) => (
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        {before ? <p>It is in use.</p> : null}
        {message ? <p>It is removed from the scene.</p> : null}
        <label><input type="checkbox" /> Do not ask again</label>
      </Dialog>
    );
    const { rerender } = render(asking(false, false));
    rerender(asking(false, true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is removed from the scene.');
    rerender(asking(true, true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('It is in use. It is removed from the scene.');
  });

  it('an alert dialog\'s description follows a paragraph that a component inside it draws later', async () => {
    let loaded!: (value: boolean) => void;
    function Consequences() {
      const [done, setDone] = useState(false);
      loaded = setDone;
      return done ? <p key="done">3 routes go too.</p> : <p key="wait">Looking for routes…</p>;
    }
    render(
      <Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <Consequences />
      </Dialog>,
    );
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Looking for routes…');
    await act(async () => loaded(true));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('3 routes go too.');
  });

  it('a dialog that stops being an alert dialog loses the description it had', () => {
    const asking = (role: 'dialog' | 'alertdialog') => (
      <Dialog role={role} title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>
        <p>It is removed from the scene.</p>
      </Dialog>
    );
    const { rerender } = render(asking('alertdialog'));
    expect(screen.getByRole('alertdialog')).toHaveAttribute('aria-describedby');
    rerender(asking('dialog'));
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
  });

  it('an alert dialog whose body has no paragraph is described by its body', () => {
    render(<Dialog role="alertdialog" title="Delete Target 2?" open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Cancel</Button>}>You can undo this.</Dialog>);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('You can undo this.');
  });

  it('needs no children when its description is its whole message (#159)', () => {
    render(<Dialog role="alertdialog" title="Not saved" description="The disk is full." open onOpenChange={() => {}} actions={(close) => <Button onClick={close}>Close</Button>} />);
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('The disk is full.');
  });

  it('is described by its description alone when it has one, drawn first in the body (#37)', async () => {
    const user = userEvent.setup();
    function Long() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open</Button>
          <Dialog title="Add an away goal" description="Choose a goal from another module to cite." open={open} onOpenChange={setOpen}
            actions={(close) => <Button onClick={close}>Cancel</Button>}>
            <ul>{['G1', 'G2', 'G3'].map((g) => <li key={g}>{g}</li>)}</ul>
          </Dialog>
        </>
      );
    }
    render(<Long />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an away goal' });
    expect(dialog).toHaveAccessibleDescription('Choose a goal from another module to cite.');
    const description = screen.getByText('Choose a goal from another module to cite.');
    expect(description.tagName).toBe('P');
    expect(description.parentElement?.firstElementChild).toBe(description);
  });

  it('returns focus to what opened it', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });
});
