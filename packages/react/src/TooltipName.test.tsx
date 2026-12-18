import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Button, Menu, MenuItem, Tooltip } from './index';

// A tooltip that only repeats its trigger's name does not describe it, or the name is read twice (#268).

const Icon = () => <svg aria-hidden="true" />;
const describedByTip = (trigger: HTMLElement) => {
  const tip = screen.getByRole('tooltip');
  return (trigger.getAttribute('aria-describedby') ?? '').split(' ').includes(tip.id);
};

describe('a tooltip that repeats its trigger’s name (#268)', () => {
  it('does not describe an icon-only menu trigger it names', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Actions" tooltip="Actions for Description 2"
        trigger={<Button icon={<Icon />} iconOnly aria-label="Actions for description 2" />}>
        <MenuItem id="copy">Copy</MenuItem>
      </Menu>,
    );
    await user.tab();
    await waitFor(() => expect(screen.getByRole('tooltip')).toBeInTheDocument());
    expect(describedByTip(screen.getByRole('button', { name: 'Actions for description 2' }))).toBe(false);
  });

  it('still describes a menu trigger with a tooltip that says more', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Actions" tooltip="Actions, Ctrl+."
        trigger={<Button icon={<Icon />} iconOnly aria-label="Actions" />}>
        <MenuItem id="copy">Copy</MenuItem>
      </Menu>,
    );
    await user.tab();
    await waitFor(() => expect(screen.getByRole('tooltip')).toBeInTheDocument());
    expect(describedByTip(screen.getByRole('button', { name: 'Actions' }))).toBe(true);
  });

  it('does not describe a button its Tooltip names, and describes one it says more about', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Tooltip text="Hide outliner"><Button icon={<Icon />} iconOnly aria-label="Hide Outliner" /></Tooltip>
        <Tooltip text="Hide the outliner (Ctrl+B)"><Button icon={<Icon />} iconOnly aria-label="Hide" /></Tooltip>
      </>,
    );
    await user.tab();
    await waitFor(() => expect(screen.getByRole('tooltip')).toBeInTheDocument());
    expect(describedByTip(screen.getByRole('button', { name: 'Hide Outliner' }))).toBe(false);
    await user.tab();
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('Hide the outliner (Ctrl+B)'));
    expect(describedByTip(screen.getByRole('button', { name: 'Hide' }))).toBe(true);
  });
});

describe('a Tooltip whose text comes to repeat the name, or stops (#268)', () => {
  it('keeps its focused trigger, the same element', async () => {
    const user = userEvent.setup();
    const field = (playing: boolean) => (
      <Tooltip text={playing ? 'Pause (Space)' : 'Play'}>
        <Button icon={<Icon />} iconOnly aria-label={playing ? 'Pause' : 'Play'} />
      </Tooltip>
    );
    const { rerender } = render(field(false));
    await user.tab();
    const button = screen.getByRole('button', { name: 'Play' });
    rerender(field(true));
    expect(screen.getByRole('button', { name: 'Pause' })).toBe(button);
    expect(button).toHaveFocus();
  });
});
