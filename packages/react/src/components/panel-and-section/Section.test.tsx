import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DatumRoot, Panel, Section, Toggletip } from '../../index';

/** An inspector with a section whose title has a mark, and a field in its body. Plain demonstration copy. */
function Inspector({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <DatumRoot theme="dark" density="compact" lang="en">
      <input aria-label="Heading" />
      <Panel title="Inspector">
        <Section title="Requested behaviour" defaultOpen={defaultOpen}
          toggletip={<Toggletip label="More information: Requested behaviour">What the scenario asks of this vehicle.</Toggletip>}>
          <input aria-label="Set speed" />
        </Section>
        <Section title="Events" defaultOpen={false}>
          <p>No events</p>
        </Section>
      </Panel>
    </DatumRoot>
  );
}

const header = (name = 'Requested behaviour') => screen.getByRole('button', { name });
const mark = () => screen.getByRole('button', { name: 'More information: Requested behaviour' });
const body = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-controls')!)!;

describe('Section', () => {
  it('is a heading holding a disclosure button named by the title alone', () => {
    render(<Inspector />);
    const heading = screen.getByRole('heading', { level: 3, name: 'Requested behaviour' });
    expect(within(heading).getByRole('button')).toBe(header());
    expect(header()).toHaveAttribute('aria-expanded', 'true');
    expect(body(header())).toBeVisible();
    // The mark is beside the heading, not in it: neither the button's name nor the heading's.
    expect(heading).not.toContainElement(mark());
    expect(header()).not.toContainElement(mark());
  });

  it('toggles with a click, Enter and Space, and hides the body until found', async () => {
    const user = userEvent.setup();
    render(<Inspector />);
    await user.click(header());
    expect(header()).toHaveAttribute('aria-expanded', 'false');
    expect(body(header())).toHaveAttribute('hidden', 'until-found');
    expect(screen.queryByRole('textbox', { name: 'Set speed' })).toBeNull();
    header().focus();
    await user.keyboard('{Enter}');
    expect(header()).toHaveAttribute('aria-expanded', 'true');
    expect(body(header())).not.toHaveAttribute('hidden');
    await user.keyboard(' ');
    expect(header()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens when find in page reaches its closed body', () => {
    render(<Inspector defaultOpen={false} />);
    fireEvent(body(header()), new Event('beforematch'));
    expect(header()).toHaveAttribute('aria-expanded', 'true');
  });

  it('never toggles from its mark, and Tab goes header, mark, body', async () => {
    const user = userEvent.setup();
    render(<Inspector />);
    await user.click(mark());
    expect(mark()).toHaveAttribute('aria-expanded', 'true');
    expect(header()).toHaveAttribute('aria-expanded', 'true');
    await user.click(mark());
    screen.getByRole('textbox', { name: 'Heading' }).focus();
    await user.tab();
    expect(header()).toHaveFocus();
    await user.tab();
    expect(mark()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Set speed' })).toHaveFocus();
    await user.tab();
    expect(header('Events')).toHaveFocus();
  });

  it('can be controlled', async () => {
    const user = userEvent.setup();
    const seen = vi.fn();
    function Controlled() {
      const [open, setOpen] = useState(false);
      return <Section title="Lane" open={open} onOpenChange={(next) => { seen(next); setOpen(next); }}><p>Body</p></Section>;
    }
    render(<Controlled />);
    expect(header('Lane')).toHaveAttribute('aria-expanded', 'false');
    await user.click(header('Lane'));
    expect(seen).toHaveBeenCalledWith(true);
    expect(header('Lane')).toHaveAttribute('aria-expanded', 'true');
  });

  it('takes its level from the panel or section it is in, or from level', () => {
    render(
      <>
        <Panel title="Docked" level={3}>
          <Section title="Outer"><Section title="Inner"><p>Body</p></Section></Section>
        </Panel>
        <Section title="Loose" level={5}><p>Body</p></Section>
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Outer' })).toHaveProperty('tagName', 'H4');
    expect(screen.getByRole('heading', { name: 'Inner' })).toHaveProperty('tagName', 'H5');
    expect(screen.getByRole('heading', { name: 'Loose' })).toHaveProperty('tagName', 'H5');
  });
});
