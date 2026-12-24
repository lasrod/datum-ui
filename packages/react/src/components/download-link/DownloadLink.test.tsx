import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatumRoot, DownloadLink, type DownloadLinkProps } from '../../index';

const FILE = 'assurance-forge.mcpb';
const show = (props: Partial<DownloadLinkProps> = {}) => {
  const all = { href: '/files/af.mcpb', fileName: FILE, children: 'Download for Claude Desktop', ...props } as DownloadLinkProps;
  const ui = (more: Partial<DownloadLinkProps> = {}) => <DatumRoot theme="light" density="touch" lang="en"><DownloadLink {...({ ...all, ...more } as DownloadLinkProps)} /></DatumRoot>;
  const view = render(ui());
  return { update: (more: Partial<DownloadLinkProps>) => view.rerender(ui(more)) };
};

describe('DownloadLink', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('is a link to the file, saved under its name, in the same tab', () => {
    show({ variant: 'primary' });
    const link = screen.getByRole('link', { name: 'Download for Claude Desktop' });
    expect(link).toHaveAttribute('href', '/files/af.mcpb');
    expect(link).toHaveAttribute('download', FILE);
    expect(link).not.toHaveAttribute('target');
    expect(link).toHaveClass('datum-button');
    expect(link).toHaveAttribute('data-variant', 'primary');
  });

  it('is described by the file\'s name, unless its label says it', () => {
    const { update } = show();
    expect(screen.getByRole('link')).toHaveAccessibleDescription(FILE);
    update({ children: <>Download <b>{FILE}</b></> });
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-describedby');
  });

  it('takes an icon alone, with a name', () => {
    show({ iconOnly: true, icon: <svg />, children: undefined, 'aria-label': 'Download the bundle' } as Partial<DownloadLinkProps>);
    expect(screen.getByRole('link', { name: 'Download the bundle' })).toHaveAttribute('data-icon-only');
  });

  it('unavailable: no address, still a link with its Tab stop, and Enter says why', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const ref = createRef<HTMLAnchorElement>();
    const { update } = show({ unavailable: true, reason: 'No build for this system', onClick, ref });
    const link = screen.getByRole('link');
    expect(link).not.toHaveAttribute('href');
    expect(link).not.toHaveAttribute('download');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAccessibleDescription(`${FILE} No build for this system`);
    await user.tab();
    expect(link).toHaveFocus();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('No build for this system');
    expect(onClick).not.toHaveBeenCalled();
    // Available again, it is the same element, so focus stays.
    update({ unavailable: false });
    expect(ref.current).toBe(link);
    expect(link).toHaveFocus();
    expect(link).toHaveAttribute('href', '/files/af.mcpb');
    expect(link).not.toHaveAttribute('role');
  });

  it('leaves out an address that is not one to download from', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { update } = show({ href: 'javascript:alert(1)' });
    expect(screen.queryByRole('link')).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    update({ href: 'data:text/html,x' });
    expect(screen.queryByRole('link')).toBeNull();
    update({ href: 'blob:https://example.org/1' });
    expect(screen.getByRole('link')).toHaveAttribute('href', 'blob:https://example.org/1');
  });
});
