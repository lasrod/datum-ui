import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Checkbox, ReviewMark, safeHref, DatumRoot, Field, PropertyGrid, PropertyRow, Toggletip, TOGGLETIP_DELAY } from '../../index';

/** A property panel with two settings explained behind marks, and a field after them. Plain demonstration copy. */
function Panel({ onKey = () => {} }: { onKey?: () => void }) {
  return (
    <DatumRoot theme="light" density="touch" lang="en" onKeyDown={onKey}>
      <PropertyGrid>
        <PropertyRow label={<>Snap to grid<Toggletip label="More information: Snap to grid" link={{ label: 'Snapping guideline', href: '#snap' }}>Points snap to the nearest 0.5 m.</Toggletip></>} value="On" />
        <PropertyRow label={<>Lane width<Toggletip variant="warning">This value overrides the template's.</Toggletip></>} value="3.50" unit="m" />
      </PropertyGrid>
      <input aria-label="Name" />
    </DatumRoot>
  );
}

const snap = () => screen.getByRole('button', { name: 'More information: Snap to grid' });
const warning = () => screen.getByRole('button', { name: 'Warning' });
const regionOf = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-controls')!)!;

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
/** React's pointer enter and leave come from pointerover and pointerout; jsdom keeps no pointerType of its own. */
function pointer(element: Element, type: 'over' | 'out', pointerType = 'mouse') {
  const event = new MouseEvent(`pointer${type}`, { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(element, event);
}

describe('Toggletip', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('is a named disclosure button, with its live region in the page, empty, while closed', () => {
    render(<Panel />);
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
    expect(snap()).toHaveAttribute('type', 'button');
    expect(warning()).toHaveAttribute('data-variant', 'warning');
    const region = regionOf(snap());
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toBeEmptyDOMElement();
    // Through the overlay root: theme, density and language travel with it.
    expect(region).toHaveAttribute('data-datum-theme', 'light');
    expect(region).toHaveAttribute('data-datum-density', 'touch');
    expect(region).toHaveAttribute('lang', 'en');
  });

  it('opens and pins on a click, fills the region, keeps focus, and closes on a second click', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    const region = regionOf(snap());
    await user.click(snap());
    expect(snap()).toHaveAttribute('aria-expanded', 'true');
    expect(regionOf(snap())).toBe(region);
    expect(region).toHaveTextContent('Points snap to the nearest 0.5 m.');
    expect(region).toHaveAttribute('data-open');
    expect(snap()).toHaveFocus();
    await user.click(snap());
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
    expect(region).toBeEmptyDOMElement();
  });

  it('opens on Enter and Space, but not on focus alone', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.tab();
    expect(snap()).toHaveFocus();
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{Enter}');
    expect(snap()).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Enter}');
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard(' ');
    expect(snap()).toHaveAttribute('aria-expanded', 'true');
  });

  it('starts a warning with its localisable lead word', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.click(warning());
    expect(regionOf(warning())).toHaveTextContent("Warning: This value overrides the template's.");
    expect(regionOf(warning()).querySelector('strong')).toHaveTextContent('Warning:');
    // The lead stays on a line with the first word.
    expect(regionOf(warning()).querySelector('p')!.textContent).toBe("Warning:\u00a0This value overrides the template's.");
  });

  it('takes the whole lead from the product, and joins full-width punctuation without a space', async () => {
    const user = userEvent.setup();
    render(<DatumRoot lang="ja"><span>車線幅<Toggletip variant="warning" warningLabel="注意" warningLead="注意：">テンプレートの値を上書きしています。</Toggletip></span></DatumRoot>);
    const mark = screen.getByRole('button', { name: '注意' });
    await user.click(mark);
    expect(regionOf(mark).querySelector('p')!.textContent).toBe('注意：\u2060テンプレートの値を上書きしています。');
  });

  it('is not closed by a scroll its own opening caused, but by one after it', async () => {
    const clock = manualFrames();
    try {
      const user = userEvent.setup();
      render(<Panel />);
      await user.click(snap());
      // As when focus() scrolls the panel that holds it: the page answering the click.
      fireEvent.scroll(document.body);
      expect(snap()).toHaveAttribute('aria-expanded', 'true');
      act(() => clock.step(2));
      fireEvent.scroll(document.body);
      expect(snap()).toHaveAttribute('aria-expanded', 'false');
    } finally {
      clock.restore();
    }
  });

  it('closes on Escape with focus on its button, and the Escape goes no further', async () => {
    const user = userEvent.setup();
    const onKey = vi.fn();
    render(<Panel onKey={onKey} />);
    await user.click(snap());
    await user.keyboard('{Escape}');
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
    expect(snap()).toHaveFocus();
    expect(onKey).not.toHaveBeenCalled();
  });

  it('closes on a press outside, not on a press on its text', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.click(snap());
    await user.click(regionOf(snap()).querySelector('p')!);
    expect(snap()).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByText('On'));
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
  });

  it('is one at a time: opening another closes it', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.click(snap());
    await user.click(warning());
    expect(warning()).toHaveAttribute('aria-expanded', 'true');
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
  });

  it('reaches its link by Tab, goes on past the button after it, and back with Shift+Tab', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.click(snap());
    await user.tab();
    const link = screen.getByRole('link', { name: 'Snapping guideline' });
    expect(link).toHaveFocus();
    expect(snap()).toHaveAttribute('aria-expanded', 'true');
    await user.tab({ shift: true });
    expect(snap()).toHaveFocus();
    await user.tab();
    expect(link).toHaveFocus();
    await user.tab();
    // Past the link: whatever follows the button in the page, and the toggletip closes behind it.
    expect(warning()).toHaveFocus();
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when focus leaves its button for somewhere else', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.click(snap());
    act(() => { screen.getByRole('textbox', { name: 'Name' }).focus(); });
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens on hover after 300 ms, stays while the pointer is on its text, and closes 200 ms after it leaves both', () => {
    vi.useFakeTimers();
    render(<Panel />);
    const button = snap();
    pointer(button, 'over');
    act(() => { vi.advanceTimersByTime(TOGGLETIP_DELAY - 1); });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    act(() => { vi.advanceTimersByTime(1); });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    pointer(button, 'out');
    pointer(regionOf(button), 'over');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    pointer(regionOf(button), 'out');
    act(() => { vi.advanceTimersByTime(199); });
    expect(button).toHaveAttribute('aria-expanded', 'true');
    act(() => { vi.advanceTimersByTime(1); });
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('pins on a click after hover opened it, rather than closing', () => {
    vi.useFakeTimers();
    render(<Panel />);
    const button = snap();
    pointer(button, 'over');
    act(() => { vi.advanceTimersByTime(TOGGLETIP_DELAY); });
    fireEvent.pointerDown(button, { pointerType: 'mouse' });
    fireEvent.click(button);
    pointer(button, 'out');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(button).toHaveAttribute('aria-expanded', 'true');
  });

  it('does not open on a touch hover', () => {
    vi.useFakeTimers();
    render(<Panel />);
    pointer(snap(), 'over', 'touch');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(snap()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Toggletip hosts', () => {
  it('sits after a checkbox\'s label, so the checkbox keeps its own name', () => {
    render(<Checkbox label="Snap to grid" toggletip={<Toggletip>Points snap to the nearest 0.5 m.</Toggletip>} />);
    const box = screen.getByRole('checkbox', { name: 'Snap to grid' });
    const mark = screen.getByRole('button', { name: 'More information' });
    expect(box.closest('label')).not.toContainElement(mark);
    expect(mark.parentElement).toHaveClass('datum-checkbox-group');
  });

  it('sits beside a field\'s label, so the field keeps its own name and its hint', () => {
    render(<Field label="Lane width" hint="Between 2.50 and 5.00 m" toggletip={<Toggletip>Measured at the lane's centre line.</Toggletip>} />);
    const input = screen.getByRole('textbox', { name: 'Lane width' });
    expect(input).toHaveAccessibleDescription('Between 2.50 and 5.00 m');
    const mark = screen.getByRole('button', { name: 'More information' });
    expect(screen.getByText('Lane width').closest('label')).not.toContainElement(mark);
    expect(mark.parentElement).toHaveClass('datum-field-label-row');
  });
});

describe('safeHref', () => {
  it('keeps relative links and http, https, mailto and the page\'s own scheme', () => {
    for (const href of ['#snap', 'guide/snapping', '/guide', '//example.org/guide', 'https://example.org/a', 'http://example.org', 'mailto:team@example.org', `${location.protocol}//host/x`]) {
      expect(safeHref(href)).toBe(href);
    }
  });

  it('refuses script and data links, however they are disguised', () => {
    for (const href of ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', '\u0001javascript:alert(1)', 'data:text/html,<p>x</p>', 'vbscript:x', 'file:///etc/passwd']) {
      expect(safeHref(href), href).toBeNull();
    }
  });

  it('leaves a refused link out of an open toggletip, and says why', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <DatumRoot>
        <span>Snap<Toggletip label="More information: Snap" link={{ label: 'Guideline', href: 'javascript:alert(1)' }}>Points snap to the nearest 0.5 m.</Toggletip></span>
      </DatumRoot>,
    );
    await user.click(screen.getByRole('button', { name: 'More information: Snap' }));
    expect(screen.getByText('Points snap to the nearest 0.5 m.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('Guideline')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('javascript:alert(1)'));
    warn.mockRestore();
  });
});

describe('ReviewMark (#371)', () => {
  it('leaves a plain mark in the sentence without adding a control or a word joiner', () => {
    const { container } = render(<p>Speed: <ReviewMark>42 km/h</ReviewMark>.</p>);
    expect(container.textContent).toBe('Speed: 42 km/h.');
    expect(container.querySelector('mark')).toHaveTextContent('42 km/h');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names the button with the marked text and discloses the explanation in place', async () => {
    const user = userEvent.setup();
    const { container } = render(<p>Speed: <ReviewMark explanation="Missing from the log.">42 km/h</ReviewMark>.</p>);
    const word = screen.getByRole('button', { name: '42 km/h' });
    expect(container.textContent).toBe('Speed: 42 km/h.');
    await user.tab();
    expect(word).toHaveFocus();
    expect(word).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{Enter}');
    expect(regionOf(word)).toHaveTextContent('Missing from the log.');
    await user.keyboard('{Escape}');
    expect(word).toHaveFocus();
    expect(regionOf(word)).toBeEmptyDOMElement();
    await user.keyboard(' ');
    expect(word).toHaveAttribute('aria-expanded', 'true');
    await user.click(word);
    expect(word).toHaveAttribute('aria-expanded', 'false');
  });
});
