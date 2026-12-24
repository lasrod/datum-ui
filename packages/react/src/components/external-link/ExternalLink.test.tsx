import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatumRoot, ExternalLink, externalHref } from '../../index';

const WIKI = 'https://wiki.example.org/display/SAF/HIL-run-0412';

describe('ExternalLink, its arrow with the last character (#238)', () => {
  it('puts the last character in a piece of its own, and the name has no space in it', () => {
    render(<ExternalLink href="https://example.org/safety/plan" mono />);
    const link = screen.getByRole('link', { name: 'https://example.org/safety/plan (opens in a new tab)' });
    expect(link).toHaveAttribute('data-end');
    expect(link.querySelector('.datum-external-link-end')).toHaveTextContent(/^n$/);
  });

  it('keeps a character of more than one code point whole, and leaves other children as they are', () => {
    const { rerender } = render(<ExternalLink href="https://example.org/">Flag 🇯🇵</ExternalLink>);
    expect(screen.getByRole('link').querySelector('.datum-external-link-end')!.textContent).toBe('🇯🇵');
    expect(screen.getByRole('link', { name: 'Flag 🇯🇵 (opens in a new tab)' })).toBeInTheDocument();
    rerender(<ExternalLink href="https://example.org/"><b>Bold</b></ExternalLink>);
    expect(screen.getByRole('link')).not.toHaveAttribute('data-end');
  });
});

describe('externalHref', () => {
  it('opens http and https addresses, as the parser writes them', () => {
    expect(externalHref(WIKI)).toBe(WIKI);
    expect(externalHref('http://example.org')).toBe('http://example.org/');
    expect(externalHref('https://example.org:8443/a?b=c#d')).toBe('https://example.org:8443/a?b=c#d');
    expect(externalHref('https://EXAMPLE.org/A')).toBe('https://example.org/A');
    expect(externalHref('https://en.wikipedia.org/wiki/Fault_tree_(analysis)')).toBe('https://en.wikipedia.org/wiki/Fault_tree_(analysis)');
    expect(externalHref('https://example.org/a;b')).toBe('https://example.org/a;b');
  });

  it('shows a host that is not ASCII in its punycode form', () => {
    // A Cyrillic а in place of the Latin a: the address shown cannot pass as apple.com.
    expect(externalHref('https://\u0430pple.com/')).toBe('https://xn--pple-43d.com/');
    expect(externalHref('https://例え.jp/パス')).toBe('https://xn--r8jz45g.jp/%E3%83%91%E3%82%B9');
  });

  it('refuses every scheme but http and https', () => {
    for (const text of [
      'javascript:alert(1)', 'data:text/html,<p>x</p>', 'data:text/html;base64,PHA+eDwvcD4=', 'file:///etc/passwd', 'file://host/share/x',
      'vbscript:msgbox(1)', 'blob:https://example.org/uuid', 'about:blank', 'mailto:team@example.org', 'ftp://example.org/x',
      'search-ms:query=x', 'ms-msdt:/id', 'smb://host/share', 'C:\\Reports\\run.pdf', 'reports/run.pdf', '/reports/run.pdf', '//example.org/x', '#top',
    ]) expect(externalHref(text), text).toBeNull();
  });

  it('refuses a scheme written in capitals', () => {
    for (const text of ['HTTPS://example.org', 'Https://example.org', 'hTTp://example.org', 'JavaScript:alert(1)', 'JAVASCRIPT:alert(1)']) {
      expect(externalHref(text), text).toBeNull();
    }
  });

  it('refuses a user name or password before the host', () => {
    for (const text of ['https://user:pass@example.org/', 'https://trusted.example@evil.example/', 'https://@evil.example/', 'https://:@evil.example/', 'http://a@b@evil.example']) {
      expect(externalHref(text), text).toBeNull();
    }
    // An @ after the host is part of the path, and the host is the one before it.
    expect(externalHref('https://example.org/people/@ada')).toBe('https://example.org/people/@ada');
  });

  it('refuses white space, controls, bidi and zero-width characters and backslashes', () => {
    for (const text of [
      ' https://example.org', 'https://example.org ', 'https://exa mple.org', 'https://example.org/a b', '\thttps://example.org', 'https://example.org/\n',
      'java\tscript:alert(1)', 'java\nscript:alert(1)', '\u0001javascript:alert(1)', 'https://example.org/\u0000',
      'https://example.org/\u00a0', 'https://example.org/\u3000', 'https://example.org/\u2028',
      'https://example.org/\u202egpj.exe', 'https://\u202eelpmaxe.org', 'https://example.org/\u2066x\u2069', 'https://example.org/\u200f', 'https://example.org/\u061c',
      'https://exam\u200bple.org', 'https://example.org/\u200d', 'https://example.org/\u2060', '\ufeffhttps://example.org', 'https://exam\u00adple.org',
      'https://example.org\\@evil.example', 'https:\\\\evil.example', 'https://evil.example\\example.org',
    ]) expect(externalHref(text), JSON.stringify(text)).toBeNull();
  });

  it('refuses an http address that is not absolute, and text the parser refuses', () => {
    for (const text of ['https:example.org', 'https:/example.org', 'https://', 'http:///x', 'https://exa%mple.org', '', 'https://[::1']) {
      expect(externalHref(text), text).toBeNull();
    }
  });

  it('takes the schemes a product allows, written without the colon', () => {
    expect(externalHref('mailto:team@example.org', ['https', 'mailto'])).toBe('mailto:team@example.org');
    expect(externalHref('http://example.org/', ['https'])).toBeNull();
    expect(externalHref('https://example.org/', ['HTTPS:'])).toBe('https://example.org/');
  });
});

describe('ExternalLink', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps the interface\'s language for where it opens, round a text with its own lang (decisions/0060)', () => {
    render(<ExternalLink href={WIKI}><span lang="de">Prüfbericht</span></ExternalLink>);
    expect(screen.getByRole('link', { name: 'Prüfbericht (opens in a new tab)' })).toBeInTheDocument();
    expect(screen.getByText('(opens in a new tab)').closest('[lang="de"]')).toBeNull();
  });

  it('puts textLanguage on the text alone, and keeps the arrow with its last character (#352)', () => {
    const { rerender } = render(<ExternalLink href={WIKI} textLanguage="ja">試験結果</ExternalLink>);
    const link = screen.getByRole('link', { name: '試験結果 (opens in a new tab)' });
    expect(link).not.toHaveAttribute('lang');
    expect(link).toHaveAttribute('data-end');
    const text = link.querySelector('[lang="ja"]')!;
    expect(text.textContent).toBe('試験結果');
    expect(text.querySelector('.datum-external-link-end')!.textContent).toBe('果');
    expect(screen.getByText('(opens in a new tab)').closest('[lang]')).toBeNull();
    // As a field's `language`: an underscore is read, and null is a text with no language.
    rerender(<ExternalLink href={WIKI} textLanguage="en_GB">Results</ExternalLink>);
    expect(link.querySelector('[lang]')).toHaveAttribute('lang', 'en-GB');
    rerender(<ExternalLink href={WIKI} textLanguage={null}>HIL-0412</ExternalLink>);
    expect(link.querySelector('[lang]')).toHaveAttribute('lang', '');
    rerender(<ExternalLink href={WIKI}>Results</ExternalLink>);
    expect(link.querySelector('[lang]')).toBeNull();
  });

  it('keeps textLanguage on the text that stands in for a link that may not open (#352)', () => {
    const { container } = render(<ExternalLink href="file:///srv/a.pdf" textLanguage="ja">試験結果</ExternalLink>);
    expect(container.querySelector('.datum-external-link-text')).toHaveAttribute('lang', 'ja');
  });

  it('is a link named by its address and where it opens, to a new tab without an opener or referrer', () => {
    render(<ExternalLink href={WIKI} />);
    const link = screen.getByRole('link', { name: `${WIKI} (opens in a new tab)` });
    expect(link).toHaveAttribute('href', WIKI);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveClass('datum-external-link');
    // The text is an address, so it may break anywhere.
    expect(link).toHaveAttribute('data-break', 'anywhere');
  });

  it('says where it opens in the product\'s words, with no space before full-width punctuation', () => {
    const { rerender } = render(<ExternalLink href={WIKI} opensLabel="(opens in your browser)" />);
    expect(screen.getByRole('link')).toHaveAccessibleName(`${WIKI} (opens in your browser)`);
    expect(screen.getByRole('link').querySelector('.datum-visually-hidden')!.textContent).toBe(' (opens in your browser)');
    rerender(<ExternalLink href={WIKI} opensLabel="（新しいタブで開きます）" />);
    // No space of its own before full-width punctuation. (jsdom and Chromium both put one between the text
    // and the hidden span in the name, since the span is positioned.)
    expect(screen.getByRole('link').querySelector('.datum-visually-hidden')!.textContent).toBe('（新しいタブで開きます）');
  });

  it('shows a host that is not ASCII in punycode, as its text and its href', () => {
    render(<ExternalLink href={'https://\u0430pple.com/login'} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://xn--pple-43d.com/login');
    expect(link.textContent).toContain('https://xn--pple-43d.com/login');
    expect(link.textContent).not.toContain('\u0430');
  });

  it('is plain text, with no link, for an address that may not open', () => {
    for (const href of ['javascript:alert(1)', 'C:\\Reports\\run-0412.pdf', 'HTTPS://example.org', 'https://user:pass@example.org']) {
      const { unmount, container } = render(<ExternalLink href={href} mono />);
      expect(screen.queryByRole('link'), href).toBeNull();
      expect(container.querySelector('a'), href).toBeNull();
      const text = container.querySelector('.datum-external-link-text')!;
      expect(text.textContent).toBe(href);
      expect(text).toHaveClass('datum-mono');
      unmount();
    }
  });

  it('keeps its ref and the props a span takes when the address may not open', () => {
    const ref = { current: null as HTMLAnchorElement | HTMLSpanElement | null };
    render(<ExternalLink ref={ref} href="file:///C:/Reports/run-0412.pdf" id="where" title="Location" data-row="e3"
      aria-describedby="why" style={{ color: 'red' }} download="x" />);
    const text = document.getElementById('where')!;
    expect(text.tagName).toBe('SPAN');
    expect(ref.current).toBe(text);
    expect(text).toHaveAttribute('title', 'Location');
    expect(text).toHaveAttribute('data-row', 'e3');
    expect(text).toHaveAttribute('aria-describedby', 'why');
    expect(text.style.color).toBe('red');
    expect(text).not.toHaveAttribute('download');
  });

  it('opens in a new tab by the browser\'s own default when the product does not route it', () => {
    render(<ExternalLink href={WIKI} />);
    // After React's handler has run: nothing prevented the browser's default, which opens the tab
    // inside the click. The test then prevents it, since jsdom does not navigate.
    let prevented: boolean | null = null;
    const after = (event: Event) => { prevented = event.defaultPrevented; event.preventDefault(); };
    document.addEventListener('click', after);
    fireEvent.click(screen.getByRole('link'));
    document.removeEventListener('click', after);
    expect(prevented).toBe(false);
  });

  it('hands the address to onOpen inside the click, and prevents the default', async () => {
    const onOpen = vi.fn((_href: string, event: { defaultPrevented: boolean }) => expect(event.defaultPrevented).toBe(true));
    const user = userEvent.setup();
    render(<ExternalLink href={'https://\u0430pple.com'} onOpen={onOpen} />);
    await user.click(screen.getByRole('link'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0]![0]).toBe('https://xn--pple-43d.com/');
  });

  it('opens with Enter, and a middle click goes to onOpen too', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<ExternalLink href={WIKI} onOpen={onOpen} />);
    await user.tab();
    expect(screen.getByRole('link')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);
    const middle = new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 });
    expect(screen.getByRole('link').dispatchEvent(middle)).toBe(false);
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenLastCalledWith(WIKI, expect.anything());
  });

  it('lets the product\'s own click handler stop the opening', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<ExternalLink href={WIKI} onOpen={onOpen} onClick={(event) => event.preventDefault()} />);
    await user.click(screen.getByRole('link'));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shows the address that opens in a tooltip when its text is not that address', async () => {
    vi.useFakeTimers();
    render(<DatumRoot><ExternalLink href={WIKI}>HIL run 0412</ExternalLink></DatumRoot>);
    const link = screen.getByRole('link', { name: 'HIL run 0412 (opens in a new tab)' });
    // Prose text breaks as prose does.
    expect(link).not.toHaveAttribute('data-break');
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => link.focus());
    act(() => { vi.advanceTimersByTime(700); });
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent(WIKI);
    expect(tip).toHaveClass('datum-external-link-tooltip');
    expect(link).toHaveAccessibleDescription(WIKI);
  });

  it('shows no tooltip when its text is the address and nothing cuts it', async () => {
    vi.useFakeTimers();
    render(<DatumRoot><ExternalLink href={WIKI} /></DatumRoot>);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => screen.getByRole('link').focus());
    act(() => { vi.advanceTimersByTime(700); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('adds no tooltip of its own in a table cell that truncates, which shows the cell\'s', async () => {
    vi.useFakeTimers();
    render(<DatumRoot><div data-truncate=""><ExternalLink href={WIKI}>HIL run 0412</ExternalLink></div></DatumRoot>);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => screen.getByRole('link').focus());
    act(() => { vi.advanceTimersByTime(700); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  describe('cut by the box that clips it', () => {
    const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 20, x: left, y: 0, width: right - left, height: 20, toJSON: () => ({}) }) as DOMRect;
    beforeEach(() => {
      vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
    });
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
    // A clip box 100px wide, `levels` above the link, made to scroll 400px wide by a wide sibling.
    function place(linkRight: number, levels: number) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        // The boxes between the link and the clip are as wide as what they hold; only the clip is 100px.
        return this.tagName === 'A' ? rect(0, linkRight) : this.style.overflowX === 'hidden' ? rect(0, 100) : rect(0, 400);
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
        return this.style.overflowX === 'hidden' ? 100 : 400;
      });
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
      let inner = <ExternalLink href={WIKI} />;
      for (let level = 1; level < levels; level += 1) inner = <div>{inner}</div>;
      render(<DatumRoot><div style={{ overflowX: 'hidden' }}><div style={{ inlineSize: '400px' }} />{inner}</div></DatumRoot>);
      fireEvent.keyDown(document.body, { key: 'Tab' });
      act(() => screen.getByRole('link').focus());
      act(() => { vi.advanceTimersByTime(700); });
    }
    it('shows the address when the link runs past the clip, however far up the clip is', () => {
      vi.useFakeTimers();
      place(300, 6);
      expect(screen.getByRole('tooltip')).toHaveTextContent(WIKI);
    });
    it('shows none when the link fits, though a wide sibling makes the clip scroll', () => {
      vi.useFakeTimers();
      place(80, 1);
      expect(screen.queryByRole('tooltip')).toBeNull();
    });
  });
});
