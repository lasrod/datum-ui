import { afterEach, describe, expect, it, vi } from 'vitest';
import { canTakeFocus, focusBack } from './interaction';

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

  it('does not take it behind a modal that is open, before the modal has made the page inert', () => {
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

  it('counts only the topmost of stacked modals: a dialog opened from a dialog is not behind the first', () => {
    const { control, inModal, scrim } = page();
    scrim.setAttribute('data-datum-modal', '');
    // A second dialog, portaled after the first, as React Aria puts each ModalOverlay at the body's end.
    const second = document.createElement('div');
    second.setAttribute('data-datum-modal', '');
    second.innerHTML = '<section role="dialog"><button>Done</button></section>';
    document.body.append(second);
    const inSecond = second.querySelector('button')!;
    expect(canTakeFocus(inSecond)).toBe(true);
    expect(focusBack(inSecond)).toBe(true);
    expect(canTakeFocus(inModal)).toBe(false);
    expect(canTakeFocus(control)).toBe(false);
  });

  it("does not count one that says it is modal but is not rendered, as a product's static markup", () => {
    const { control, scrim } = page();
    scrim.querySelector('section')!.setAttribute('aria-modal', 'true');
    scrim.hidden = true;
    expect(canTakeFocus(control)).toBe(true);
  });

  it('does not count one that says it is modal inside a modal that is closing, as it does not count that modal', () => {
    const { control, scrim } = page();
    scrim.querySelector('section')!.setAttribute('aria-modal', 'true');
    scrim.setAttribute('data-datum-modal', '');
    scrim.setAttribute('data-exiting', '');
    expect(canTakeFocus(control)).toBe(true);
  });

  it('takes it again once the modal is closing, and behind one that says it is modal, does not', () => {
    const { control, scrim } = page();
    scrim.setAttribute('data-datum-modal', '');
    scrim.setAttribute('data-exiting', '');
    expect(canTakeFocus(control)).toBe(true);
    scrim.removeAttribute('data-datum-modal');
    scrim.removeAttribute('data-exiting');
    scrim.querySelector('section')!.setAttribute('aria-modal', 'true');
    expect(canTakeFocus(control)).toBe(false);
  });
});
