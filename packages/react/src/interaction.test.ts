import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusBack } from './interaction';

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
