import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnchoredTooltip, DatumRoot, TOOLTIP_WARM, useAnchoredTooltip, type AnchoredTooltipState, type AnchoredTooltipTarget } from '../../index';

/**
 * A canvas with no DOM node per term, as Assurance Forge's diagram is: the test stands in for its hit
 * test and reports what the pointer is on. Plain demonstration terms.
 */
const DEFINITIONS: Record<string, string> = {
  hazard: 'A potential source of harm.',
  mitigated: 'Reduced to an acceptable level by a measure.',
};
const at = (id: string, x = 40): AnchoredTooltipTarget => ({ id, rect: { x, y: 60, width: 48, height: 20 } });

let api: AnchoredTooltipState<AnchoredTooltipTarget>;
function Canvas({ delay }: { delay?: number }) {
  api = useAnchoredTooltip({ delay });
  return (
    <>
      <canvas tabIndex={0} aria-label="Diagram" />
      <AnchoredTooltip {...api.tooltipProps} text={api.target ? DEFINITIONS[api.target.id]! : ''} />
    </>
  );
}

const tip = () => screen.queryByRole('tooltip');
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const hover = (target: AnchoredTooltipTarget | null) => act(() => api.hover(target));

describe('AnchoredTooltip and useAnchoredTooltip', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('opens after the tooltip delay, as a tooltip on its surface, at a rectangle with no element', () => {
    render(<Canvas />);
    hover(at('hazard'));
    wait(599);
    expect(tip()).not.toBeInTheDocument();
    wait(1);
    expect(tip()).toHaveTextContent(DEFINITIONS.hazard!);
    expect(tip()).toHaveClass('datum-tooltip');
    // React Aria places it from a stand-in at the rectangle, which draws nothing and takes no pointer.
    const anchor = document.querySelector<HTMLElement>('[data-datum-anchor]')!;
    expect(anchor).toHaveAttribute('aria-hidden', 'true');
    expect(anchor.style).toMatchObject({ position: 'fixed', left: '40px', top: '60px', width: '48px', height: '20px', pointerEvents: 'none' });
    // Where it lands, the flip and the shift are checked in a real browser (interact.mjs).
  });

  it('takes the delay the product sets', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    expect(tip()).toBeInTheDocument();
  });

  it('moves to another target when the open one closes, and opens at once within the warm time of one closing', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    hover(at('mitigated', 120));
    wait(199);
    expect(tip()).toHaveTextContent(DEFINITIONS.hazard!);
    wait(1);
    expect(tip()).toHaveTextContent(DEFINITIONS.mitigated!);
    expect(document.querySelector<HTMLElement>('[data-datum-anchor]')!.style.left).toBe('120px');

    hover(null);
    wait(200);
    expect(tip()).not.toBeInTheDocument();
    wait(TOOLTIP_WARM - 250);
    hover(at('hazard'));
    expect(tip()).toHaveTextContent(DEFINITIONS.hazard!);

    // Past the warm time, the next one waits again.
    hover(null);
    wait(200 + TOOLTIP_WARM);
    hover(at('mitigated'));
    expect(tip()).not.toBeInTheDocument();
    wait(300);
    expect(tip()).toBeInTheDocument();
  });

  it('does not follow the pointer: a target keeps the rectangle it opened with', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard', 40));
    wait(300);
    hover(at('hazard', 90));
    expect(document.querySelector<HTMLElement>('[data-datum-anchor]')!.style.left).toBe('40px');
  });

  it('stays while the pointer is on it, and closes 200 ms after it leaves (WCAG 1.4.13)', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    hover(null);
    wait(150);
    fireEvent.pointerEnter(tip()!, { pointerType: 'mouse' });
    wait(1000);
    expect(tip()).toBeInTheDocument();
    fireEvent.pointerLeave(tip()!, { pointerType: 'mouse' });
    wait(199);
    expect(tip()).toBeInTheDocument();
    wait(1);
    expect(tip()).not.toBeInTheDocument();
  });

  it('keeps its own when the way to it crosses another target, as the next line of a statement', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    hover(at('mitigated'));
    wait(50);
    fireEvent.pointerEnter(tip()!, { pointerType: 'mouse' });
    wait(1000);
    expect(tip()).toHaveTextContent(DEFINITIONS.hazard!);
  });

  it('a pointer leaving and coming back to the same target in the gap keeps it', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    hover(null);
    wait(100);
    hover(at('hazard'));
    wait(1000);
    expect(tip()).toBeInTheDocument();
  });

  it('Escape dismisses it without moving focus, and goes no further', () => {
    const onEscape = vi.fn();
    render(<Canvas delay={300} />);
    const canvas = screen.getByLabelText('Diagram');
    canvas.focus();
    canvas.addEventListener('keydown', (event) => { if (event.key === 'Escape') onEscape(); });
    hover(at('hazard'));
    wait(300);
    fireEvent.keyDown(canvas, { key: 'Escape' });
    expect(tip()).not.toBeInTheDocument();
    expect(canvas).toHaveFocus();
    expect(onEscape).not.toHaveBeenCalled();
    // With none open, Escape is the canvas's again.
    fireEvent.keyDown(canvas, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a pointer press', () => fireEvent.pointerDown(screen.getByLabelText('Diagram'))],
    ['a wheel', () => fireEvent.wheel(screen.getByLabelText('Diagram'))],
    ['a scroll', () => fireEvent.scroll(document)],
    ['a window blur', () => fireEvent.blur(window)],
    ['a key', () => fireEvent.keyDown(screen.getByLabelText('Diagram'), { key: 'ArrowDown' })],
  ])('closes on %s, and stays closed for that target until the pointer leaves it', (_, close) => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    act(close);
    expect(tip()).not.toBeInTheDocument();
    hover(at('hazard'));
    wait(1000);
    expect(tip()).not.toBeInTheDocument();
    // Leaving it, then coming back, waits the whole delay: a dismissal is not a warm close.
    hover(null);
    hover(at('hazard'));
    wait(299);
    expect(tip()).not.toBeInTheDocument();
    wait(1);
    expect(tip()).toBeInTheDocument();
  });

  it('cancels one that is waiting to open, on a press or when the pointer leaves', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(200);
    fireEvent.pointerDown(screen.getByLabelText('Diagram'));
    wait(500);
    expect(tip()).not.toBeInTheDocument();
    hover(null);
    hover(at('mitigated'));
    wait(200);
    hover(null);
    wait(500);
    expect(tip()).not.toBeInTheDocument();
  });

  it('ignores modifier keys, and a press on the tooltip itself', () => {
    render(<Canvas delay={300} />);
    hover(at('hazard'));
    wait(300);
    fireEvent.keyDown(document.body, { key: 'Shift' });
    fireEvent.pointerDown(tip()!);
    expect(tip()).toBeInTheDocument();
  });

  it('never takes focus', () => {
    render(<Canvas delay={300} />);
    const canvas = screen.getByLabelText('Diagram');
    canvas.focus();
    hover(at('hazard'));
    wait(300);
    expect(canvas).toHaveFocus();
    expect(tip()).not.toHaveAttribute('tabindex');
  });

  it('opens nothing for empty text, and closes from its own Escape when controlled without the hook', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(<AnchoredTooltip text="" open anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} onOpenChange={onOpenChange} />);
    expect(tip()).not.toBeInTheDocument();
    rerender(<AnchoredTooltip text="A potential source of harm." open anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} onOpenChange={onOpenChange} />);
    expect(tip()).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('carries the theme, density and language of its root', () => {
    render(
      <DatumRoot theme="light" density="touch" lang="ja">
        <AnchoredTooltip text="危害の潜在的な原因。" open anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} />
      </DatumRoot>,
    );
    expect(tip()).toHaveAttribute('data-datum-theme', 'light');
    expect(tip()).toHaveAttribute('data-datum-density', 'touch');
    expect(tip()).toHaveAttribute('lang', 'ja');
  });
});
