import { StrictMode, createRef } from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArrivalMark } from '../../index';

const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe('ArrivalMark', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('marks a change for a second, and not its first showing', () => {
    const show = (n: number) => <StrictMode><ArrivalMark value={n}>{n} findings</ArrivalMark></StrictMode>;
    const { container, rerender } = render(show(2));
    const mark = container.querySelector('span.datum-arrival')!;
    expect(mark).not.toHaveAttribute('data-arrived');
    rerender(show(3));
    expect(mark).toHaveTextContent('3 findings');
    expect(mark).toHaveAttribute('data-arrived');
    wait(999);
    expect(mark).toHaveAttribute('data-arrived');
    wait(1);
    expect(mark).not.toHaveAttribute('data-arrived');
  });

  it('takes several changes within a second as one, and marks the next after it', () => {
    const { container, rerender } = render(<ArrivalMark value={1} />);
    const mark = container.querySelector('.datum-arrival')!;
    const set = vi.spyOn(mark, 'setAttribute');
    rerender(<ArrivalMark value={2} />);
    wait(900);
    rerender(<ArrivalMark value={3} />);
    expect(set).toHaveBeenCalledTimes(1);
    wait(100);
    // The second change does not make the second longer.
    expect(mark).not.toHaveAttribute('data-arrived');
    rerender(<ArrivalMark value={4} />);
    expect(set).toHaveBeenCalledTimes(2);
    expect(mark).toHaveAttribute('data-arrived');
  });

  it('marks nothing when it renders again with the same value', () => {
    const { container, rerender } = render(<ArrivalMark value="R2">Review R2</ArrivalMark>);
    rerender(<ArrivalMark value="R2">Review R2, open</ArrivalMark>);
    expect(container.querySelector('[data-arrived]')).toBeNull();
  });

  it('takes a new key as a first showing', () => {
    const { container, rerender } = render(<ArrivalMark key="a" value={2}>2</ArrivalMark>);
    rerender(<ArrivalMark key="b" value={9}>9</ArrivalMark>);
    expect(container.querySelector('[data-arrived]')).toBeNull();
  });

  it('leaves no timer when it goes, and passes on its ref, class and attributes', () => {
    const ref = createRef<HTMLSpanElement>();
    const show = (n: number) => <ArrivalMark ref={ref} value={n} className="datum-meta" id="count">{n}</ArrivalMark>;
    const { rerender, unmount } = render(show(1));
    expect(ref.current).toHaveClass('datum-arrival', 'datum-meta');
    expect(ref.current).toHaveAttribute('id', 'count');
    expect(ref.current).not.toHaveAttribute('value');
    rerender(show(2));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
