import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DatumRoot, Notice } from './index';

/** A product with a field the person is typing in, and a notice that arrives on its own. */
function Product({ onView = () => {}, initial = false }: { onView?: () => void; initial?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <DatumRoot theme="light" density="compact" lang="en">
      <input aria-label="Name" />
      <button type="button" onClick={() => setOpen(true)}>Arrive</button>
      <Notice open={open} onDismiss={() => setOpen(false)}
        actions={[{ label: 'Not now', onClick: () => setOpen(false) }, { label: 'View', primary: true, onClick: () => { onView(); setOpen(false); } }]}>
        Route checker proposed P1 for you to review.
      </Notice>
    </DatumRoot>
  );
}

const status = () => document.querySelector('.datum-notice [role="status"]')!;
const arrive = () => act(() => { screen.getByRole('button', { name: 'Arrive' }).click(); });

describe('Notice', () => {
  it('keeps its live region in the page while closed, empty and without a landmark', () => {
    render(<Product />);
    expect(status()).toBeInTheDocument();
    expect(status()).toHaveAttribute('aria-live', 'polite');
    expect(status()).toBeEmptyDOMElement();
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'View' })).toBeNull();
  });

  it('puts its text into the region that was already there, and takes no focus', async () => {
    render(<Product />);
    const region = status();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('Lane');
    arrive();
    expect(status()).toBe(region);
    expect(region).toHaveTextContent('Route checker proposed P1 for you to review.');
    // The announcement is the text alone: the actions are outside the live region.
    expect(region).not.toHaveTextContent('View');
    expect(screen.getByRole('region', { name: 'Notice' })).toBeInTheDocument();
    expect(name).toHaveFocus();
  });

  it('moves focus in with F6 and back with F6', async () => {
    render(<Product initial />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    await userEvent.keyboard('{F6}');
    expect(name).toHaveFocus();
  });

  it('dismisses on Escape with focus inside, and returns focus to where it came from', async () => {
    render(<Product initial />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}{Tab}');
    expect(screen.getByRole('button', { name: 'View' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(name).toHaveFocus();
  });

  it('leaves Escape alone while focus is elsewhere', async () => {
    render(<Product initial />);
    await userEvent.click(screen.getByRole('textbox', { name: 'Name' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('region', { name: 'Notice' })).toBeInTheDocument();
  });

  it('runs an action, and focus goes back when the action closes it', async () => {
    const onView = vi.fn();
    render(<Product initial onView={onView} />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}{Tab}{Enter}');
    expect(onView).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Notice' })).toBeNull();
    expect(name).toHaveFocus();
  });

  it('does not answer F6 while closed', async () => {
    render(<Product />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.click(name);
    await userEvent.keyboard('{F6}');
    expect(name).toHaveFocus();
  });
});
