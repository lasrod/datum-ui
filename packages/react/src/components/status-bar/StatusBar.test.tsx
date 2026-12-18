import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusBar } from '../../index';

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
