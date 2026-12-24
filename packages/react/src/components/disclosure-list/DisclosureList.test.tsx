import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Disclosure, DisclosureList } from '../../index';

const item = (name: string) => screen.getByText(name).closest('details')!;

describe('DisclosureList (decisions/0078)', () => {
  it('is a named list of closed items, each with its name and what it carries', () => {
    render(<DisclosureList label="Components"><Disclosure label="abseil-cpp" meta="Apache-2.0">Text</Disclosure><Disclosure label="zlib">Text</Disclosure></DisclosureList>);
    expect(screen.getByRole('list', { name: 'Components' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(item('abseil-cpp').open).toBe(false);
    expect(item('abseil-cpp').querySelector('summary')!.textContent).toBe('abseil-cpp Apache-2.0');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('opens and closes by itself, and says so', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<DisclosureList label="Components"><Disclosure label="zlib" onOpenChange={onOpenChange}>Text</Disclosure></DisclosureList>);
    await user.click(screen.getByText('zlib'));
    expect(item('zlib').open).toBe(true);
    await user.click(screen.getByText('zlib'));
    expect(item('zlib').open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('stays as the product says when it keeps the state', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const list = (open: boolean) => <DisclosureList label="Components"><Disclosure label="zlib" open={open} onOpenChange={onOpenChange}>Text</Disclosure></DisclosureList>;
    const { rerender } = render(list(false));
    await user.click(screen.getByText('zlib'));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(item('zlib').open).toBe(false);
    rerender(list(true));
    expect(item('zlib').open).toBe(true);
  });

  it('hears find in page open it', () => {
    const onOpenChange = vi.fn();
    render(<DisclosureList label="Components"><Disclosure label="zlib" onOpenChange={onOpenChange}>Text</Disclosure></DisclosureList>);
    item('zlib').open = true;
    fireEvent(item('zlib'), new Event('toggle'));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(item('zlib').open).toBe(true);
  });
});
