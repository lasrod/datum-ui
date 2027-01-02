// Content from a case or a file can reach a link. For any address, and for a dangerous one hidden the ways a browser
// sees through, a link DATUM draws goes only to a scheme on its list (docs/threat-model.md, "Content from outside").
// The browser's own URL parser is the judge, not the code under test.
import { render } from '@testing-library/react';
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DownloadLink, ExternalLink, externalHref, safeHref } from './index';

const ignored = fc.string({ unit: fc.constantFrom('\t', '\n', '\r'), maxLength: 2 });
const lead = fc.string({ unit: fc.constantFrom(' ', '\t', '\n', '\u0000', '\u001f'), maxLength: 3 });
/** `javascript:` and its like, in any case, behind leading controls and with tabs or newlines inside. */
const hidden = fc.constantFrom('javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:x', 'file:///etc/passwd')
  .chain((address) => fc.tuple(lead, ...[...address].map((letter) => fc.tuple(fc.boolean(), ignored)
    .map(([upper, gap]) => (upper ? letter.toUpperCase() : letter) + gap))).map((parts) => parts.join('')));
const address = fc.oneof(hidden, fc.webUrl(), fc.string({ unit: 'binary' }), fc.string());
const schemeOf = (href: string) => new URL(href, location.href).protocol;

describe('for any address', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('safeHref gives back only http, https and mailto', async () => {
    await fc.assert(fc.property(address, (text) => {
      const href = safeHref(text);
      if (href !== null) expect(['http:', 'https:', 'mailto:']).toContain(schemeOf(href));
    }));
  });

  it('externalHref gives back only http and https, with no user name, and the same again when asked twice', async () => {
    await fc.assert(fc.property(address, (text) => {
      const href = externalHref(text);
      if (href === null) return;
      const url = new URL(href);
      expect(['http:', 'https:']).toContain(url.protocol);
      expect(url.username + url.password).toBe('');
      expect(externalHref(href)).toBe(href);
    }));
  });

  it('refuses each hidden scheme', async () => {
    await fc.assert(fc.property(hidden, (text) => {
      expect(safeHref(text)).toBeNull();
      expect(externalHref(text)).toBeNull();
    }));
  });

  it('a link that is drawn goes nowhere else', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await fc.assert(fc.property(address, (text) => {
      const { container, unmount } = render(<><ExternalLink href={text}>Source</ExternalLink><DownloadLink href={text} fileName="a.txt">Save</DownloadLink></>);
      for (const link of container.querySelectorAll('a[href]')) expect(['http:', 'https:', 'blob:']).toContain(schemeOf(link.getAttribute('href')!));
      unmount();
    }), { numRuns: 60 });
  });
});
