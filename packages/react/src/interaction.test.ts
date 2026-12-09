import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canTakeFocus, focusBack, focusFirst, useWorkingFocus, workingFocus } from './interaction';

/** A box for the element, in window coordinates. */
const place = (element: Element, left: number, top: number, width = 120, height = 32) =>
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) });

describe('focusBack (#74)', () => {
  afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

  const button = () => {
    const element = document.createElement('button');
    document.body.append(element);
    element.scrollIntoView = vi.fn();
    return element;
  };

  it('focuses an element in view without moving the page', () => {
    const element = button();
    place(element, 40, 40);
    const focus = vi.spyOn(element, 'focus');
    focusBack(element);
    expect(element).toHaveFocus();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(element.scrollIntoView).not.toHaveBeenCalled();
  });

  it('scrolls an element outside the window the least distance into view', () => {
    const element = button();
    place(element, -711, 40);
    focusBack(element);
    expect(element).toHaveFocus();
    expect(element.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });

  it('scrolls an element that is mostly out of view', () => {
    const element = button();
    place(element, 40, window.innerHeight - 10);
    focusBack(element);
    expect(element.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('leaves the page where it is while at least half of the element can be seen', () => {
    const element = button();
    place(element, 40, window.innerHeight - 24);
    focusBack(element);
    expect(element).toHaveFocus();
    expect(element.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('focus never goes where it cannot stay (#94)', () => {
  afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

  /** A control in the page, and a modal beside it, as DATUM's Dialog marks one. */
  const page = () => {
    document.body.innerHTML = '<main><button>Wall 3</button></main><div class="scrim"><section role="dialog"><button>Close</button></section></div>';
    const [control, inModal] = [...document.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement];
    return { control, inModal, main: document.querySelector('main')!, scrim: document.querySelector<HTMLElement>('.scrim')! };
  };

  it('takes focus in the page, with no modal open', () => {
    const { control } = page();
    expect(canTakeFocus(control)).toBe(true);
    expect(canTakeFocus(null)).toBe(false);
    expect(canTakeFocus(document.createElement('button'))).toBe(false);
  });

  it('does not take it when inert', () => {
    const { control, main } = page();
    main.inert = true;
    main.setAttribute('inert', '');
    expect(canTakeFocus(control)).toBe(false);
    expect(focusBack(control)).toBe(false);
    expect(control).not.toHaveFocus();
  });

  it('does not take it behind a DATUM dialog that is open, before it has made the page inert', () => {
    const { control, inModal, scrim } = page();
    scrim.setAttribute('data-datum-modal', '');
    expect(canTakeFocus(control)).toBe(false);
    expect(canTakeFocus(inModal)).toBe(true);
    const focus = vi.spyOn(control, 'focus');
    expect(focusBack(control)).toBe(false);
    expect(focus).not.toHaveBeenCalled();
    expect(focusBack(inModal)).toBe(true);
    expect(inModal).toHaveFocus();
  });

  it('leaves what is after the dialog in the page to take focus: a popover or a dialog opened from it is above it', () => {
    const { control, scrim } = page();
    scrim.setAttribute('data-datum-modal', '');
    // Portaled after the dialog, as React Aria puts a popover or a second dialog at the body's end.
    const later = document.createElement('div');
    later.className = 'datum-popover';
    later.innerHTML = '<button>Reset order</button>';
    document.body.append(later);
    const inLater = later.querySelector('button')!;
    expect(canTakeFocus(inLater)).toBe(true);
    expect(focusBack(inLater)).toBe(true);
    expect(canTakeFocus(control)).toBe(false);
  });

  it("while the dialog closes, or for a modal of the product's, leaves it to inert and the browser", () => {
    const { control, scrim } = page();
    scrim.setAttribute('data-datum-modal', '');
    scrim.setAttribute('data-exiting', '');
    expect(canTakeFocus(control)).toBe(true);
    // A product's own modal that says so, hidden or not, is the browser's and inert's to decide.
    scrim.removeAttribute('data-datum-modal');
    scrim.querySelector('section')!.setAttribute('aria-modal', 'true');
    expect(canTakeFocus(control)).toBe(true);
  });

  it('says focus did not go where the browser would not take it, as behind a native modal', () => {
    const { control } = page();
    vi.spyOn(control, 'focus').mockImplementation(() => {});
    expect(canTakeFocus(control)).toBe(true);
    expect(focusBack(control)).toBe(false);
  });

  it('focusFirst goes on to the next that takes focus', () => {
    const { control, inModal } = page();
    vi.spyOn(control, 'focus').mockImplementation(() => {});
    expect(focusFirst([() => null, () => control, () => inModal])).toBe(true);
    expect(inModal).toHaveFocus();
  });

  it("does not refuse a native modal dialog earlier in the page over a DATUM dialog: the top layer is above it", () => {
    document.body.innerHTML = '<dialog open class="product"><button>Save</button></dialog><div data-datum-modal=""><section role="dialog"><button>Close</button></section></div>';
    const dialog = document.querySelector('dialog')!;
    const matches = dialog.matches.bind(dialog);
    vi.spyOn(dialog, 'matches').mockImplementation((selector: string) => selector === ':modal' || matches(selector));
    const save = dialog.querySelector('button')!;
    expect(canTakeFocus(save)).toBe(true);
    expect(focusBack(save)).toBe(true);
  });

  it("does not refuse what React Aria keeps above a modal, though it was portaled before the dialog in the same commit", () => {
    // A toggletip or consequence popover inside a Dialog's content: React places its portal before the dialog's own.
    document.body.innerHTML = '<div data-react-aria-top-layer=""><button>Undo</button></div><div data-datum-modal=""><section role="dialog"><button>Close</button></section></div>';
    const undo = document.querySelector('button')!;
    expect(canTakeFocus(undo)).toBe(true);
    expect(focusBack(undo)).toBe(true);
  });

  it('refuses the page behind a dialog portaled into a container inside the app, not only at the body', () => {
    // UNSAFE_PortalProvider: the page and the dialog's portal share the app's root.
    document.body.innerHTML = '<div id="app"><main><button>Wall 3</button></main><div id="portals"><div data-datum-modal=""><section role="dialog"><button>Close</button></section></div></div></div>';
    const [control, inModal] = [...document.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement];
    expect(canTakeFocus(control)).toBe(false);
    expect(canTakeFocus(inModal)).toBe(true);
    // A popover opened from the dialog, after it in the same container, is above it.
    const later = document.createElement('div');
    later.innerHTML = '<button>Reset order</button>';
    document.getElementById('portals')!.append(later);
    expect(canTakeFocus(later.querySelector('button'))).toBe(true);
  });

  it('says focus went to an element in a shadow root, where the document sees only the host', () => {
    document.body.innerHTML = '<div id="host"></div>';
    const root = document.getElementById('host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<button>Inside</button>';
    const inside = root.querySelector('button')!;
    expect(focusBack(inside)).toBe(true);
    expect(root.activeElement).toBe(inside);
    // Where it is in the page is where its host is: behind a dialog after it, not behind one around it.
    const scrim = document.createElement('div');
    scrim.setAttribute('data-datum-modal', '');
    document.body.append(scrim);
    expect(canTakeFocus(inside)).toBe(false);
    scrim.append(document.getElementById('host')!);
    expect(canTakeFocus(inside)).toBe(true);
  });
});

describe('workingFocus after a time with no component watching (#94, review 3)', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('starts again from where focus is, not from an element focused before', () => {
    document.body.innerHTML = '<button>Y</button><button>X</button><div class="datum-popover"><button>Reset</button></div>';
    const [y, x, item] = [...document.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
    const first = renderHook(() => useWorkingFocus());
    y.focus();
    first.unmount();
    // Unwatched: X is focused, then a menu opens from it and its command asks the question.
    x.focus();
    const second = renderHook(() => useWorkingFocus());
    item.focus();
    expect(workingFocus()).toBe(x);
    second.unmount();
  });

  it('forgets an element focused before it stopped watching, when it starts again in a menu', () => {
    document.body.innerHTML = '<button>Y</button><button>X</button><div class="datum-popover"><button>Reset</button></div>';
    const [y, x, item] = [...document.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
    const first = renderHook(() => useWorkingFocus());
    y.focus();
    first.unmount();
    x.focus();
    item.focus();
    const second = renderHook(() => useWorkingFocus());
    expect(workingFocus()).not.toBe(y);
    second.unmount();
  });
});
