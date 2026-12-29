// The External link's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
/**
 * Narrows a box round one link a pixel at a time, and says at which widths the arrow is not straight after the
 * last character, on its line, clear of the text (#238). Runs in the page.
 */
export const ARROW_SWEEP = (link) => {
  const box = Object.assign(document.createElement('div'), { style: 'inline-size: 400px' });
  link.parentElement.insertBefore(box, link);
  box.append(link);
  // The last character: in the piece where there is one (#238), else at the end of the text.
  const text = link.querySelector('.datum-external-link-end')?.firstChild ?? link.firstChild;
  const range = document.createRange();
  range.setStart(text, text.length - 1);
  range.setEnd(text, text.length);
  const em = parseFloat(getComputedStyle(link).fontSize);
  const wrong = [];
  for (let width = Math.ceil(link.getBoundingClientRect().width) + 20; width >= 120; width -= 1) {
    box.style.inlineSize = `${width}px`;
    const char = range.getBoundingClientRect();
    const line = [...link.getClientRects()].at(-1);
    // The link's last fragment ends 1em after the last character, on its line, inside the box.
    const ok = Math.abs(line.top - char.top) < 2 && Math.abs(line.right - char.right - em) < 1 && line.right <= box.getBoundingClientRect().right + 0.5;
    if (!ok) wrong.push(width);
  }
  box.replaceWith(link);
  return wrong;
};

export default async function externalLinkChecks({ hash, check, open, active, enginesToCompare }) {
  // External link: its name, the arrow's room on the last line, the tooltip, keys, and opening
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const demo = page.locator('[data-external-link-demo]');
    await demo.scrollIntoViewIfNeeded();
    // The arrow is in the piece with the last character (#238): on the last line, 1em past the character.
    const lines = await demo.locator('a.datum-external-link').first().evaluate((link) => {
      const rects = [...link.getClientRects()];
      const text = link.querySelector('.datum-external-link-end').firstChild;
      const range = document.createRange();
      range.setStart(text, text.length - 1);
      range.setEnd(text, text.length);
      const last = range.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(link).fontSize);
      const end = rects[rects.length - 1];
      const after = getComputedStyle(link.querySelector('.datum-external-link-end'), '::after');
      return { lines: rects.length, gap: end.right - last.right, em, sameLine: Math.abs(end.top - last.top) <= 2, display: after.display, own: getComputedStyle(link, '::after').content };
    });
    check(`external link at ${density}: a long address wraps, and the arrow's 1em is on its last line, after its last character`,
      lines.lines > 2 && Math.abs(lines.gap - lines.em) <= 1 && lines.sameLine && lines.display === 'inline-block' && lines.own === 'none', JSON.stringify(lines));
    const width = await demo.locator('a.datum-external-link').first().evaluate((link) => link.closest('.wb-surface').scrollWidth <= link.closest('.wb-surface').clientWidth);
    check(`external link at ${density}: a 150-character address never widens its box`, width);
    await page.context().close();
  }

  const page = await open(hash({ page: 'components' }));
  const demo = page.locator('[data-external-link-demo]');
  await demo.scrollIntoViewIfNeeded();
  const idn = demo.getByRole('link', { name: /xn--pple-43d/ });
  check('external link: a host that is not ASCII is its punycode, in the text and the href',
    (await idn.getAttribute('href')) === 'https://xn--pple-43d.example/login' && !(await idn.textContent()).includes('а'));
  check('external link: an address that may not open is text, with no link', (await demo.locator('.datum-external-link-text').count()) === 3
    && (await demo.locator('a', { hasText: /javascript:|file:|Reports/ }).count()) === 0);

  // Keyboard focus on a link whose text is not its address shows the address; Enter opens it through onOpen.
  const named = demo.locator('[lang="ja"] a');
  await named.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(800);
  const tip = await page.locator('.datum-external-link-tooltip').allTextContents();
  check('external link: keyboard focus on a text that is not the address shows the address in a tooltip',
    tip.length === 1 && tip[0] === 'https://wiki.example.org/display/SAF/HIL-run-0412', `${await active(page)} ${JSON.stringify(tip)}`);
  const pages = page.context().pages().length;
  await page.keyboard.press('Enter');
  const note = await page.locator('[data-external-link-opened]').textContent();
  check('external link: Enter opens it, through the product\'s onOpen, and no tab of its own', note.startsWith('Opened https://wiki.example.org/') && page.context().pages().length === pages, note);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('external link: Escape dismisses the tooltip', (await page.locator('.datum-external-link-tooltip').count()) === 0);

  // Its text is the address, then where it opens, hidden: the name a browser reads from it.
  const name = await page.evaluate(async () => {
    const link = [...document.querySelectorAll('[data-external-link-demo] a.datum-external-link')].find((a) => a.href.includes('xn--'));
    return link.textContent;
  });
  // #238: at every width, the arrow is straight after the last character, on its line.
  const sweep = await page.evaluate(`(${ARROW_SWEEP.toString()})(document.querySelector('[data-external-link-demo] a.datum-external-link.datum-mono'))`);
  check('external link: narrowed a pixel at a time, the arrow never stands alone or covers the text (#238)', sweep.length === 0, sweep.slice(0, 8).join(' '));
  // #352: a text in a language of its own keeps its arrow so too, and its hidden words are the interface's.
  const own = await page.evaluate(`(() => {
    const link = document.querySelector('[data-external-link-language] a');
    const langOf = (element) => element.closest('[lang]')?.lang;
    return { text: langOf(link.querySelector('.datum-external-link-end')), words: langOf(link.querySelector('.datum-visually-hidden')), wrong: (${ARROW_SWEEP.toString()})(link) };
  })()`);
  check('external link: a text with a textLanguage has its lang alone, and its arrow stays with its last character at every width (#352)',
    own.text === 'ja' && own.words !== 'ja' && own.wrong.length === 0, JSON.stringify(own));
  // #239: a monospace read-only value breaks as an address does.
  const breaks = await page.evaluate(() => {
    const value = Object.assign(document.createElement('p'), { className: 'datum-field-value datum-mono', textContent: 'berichte/bremsen-nass.pdf' });
    const prose = Object.assign(document.createElement('p'), { className: 'datum-field-value', textContent: 'Plain words' });
    document.querySelector('[data-external-link-demo]').append(value, prose);
    const got = [getComputedStyle(value).wordBreak, getComputedStyle(prose).wordBreak];
    value.remove();
    prose.remove();
    return got;
  });
  check('read-only field: a monospace value breaks between any two characters, and prose as before (#239)', breaks[0] === 'break-all' && breaks[1] === 'normal', breaks.join(' '));
  check('external link: its text is its address, then the hidden words for where it opens', name === 'https://xn--pple-43d.example/login (opens in the note below)', name);
  await page.context().close();

  // #352: many links in a scroller that is not positioned, as a dialog's body is not. WebKit scrolls a focused link
  // with all its boxes into view, so hidden words left behind by the scroll would take the link out of sight.
  for (const name of enginesToCompare) {
    const long = await open(hash({ page: 'components' }), { engine: name });
    await long.evaluate(() => {
      // The long address, which wraps: the short links do not show the defect.
      const link = document.querySelector('[data-external-link-demo] a.datum-external-link');
      const outer = Object.assign(document.createElement('div'), { id: 'long-links', style: 'position: fixed; inset: 20px auto auto 20px; z-index: 9; display: flex; inline-size: 260px; block-size: 120px' });
      const body = Object.assign(document.createElement('div'), { style: 'flex: 1; overflow: auto' });
      for (let i = 0; i < 24; i += 1) {
        const line = Object.assign(document.createElement('p'), { textContent: 'A change, described in a few words, ' });
        const copy = link.cloneNode(true);
        copy.tabIndex = 0;
        line.append(copy);
        body.append(line);
      }
      outer.append(body);
      document.body.append(outer);
      body.querySelector('a').focus();
    });
    const lost = [];
    for (let i = 1; i < 24; i += 1) {
      await long.keyboard.press('Tab');
      // WebKit may scroll a moment after the focus moves: out of sight is where the link stays, not where it starts.
      const seen = await long.waitForFunction(() => {
        const body = document.querySelector('#long-links > div');
        const area = body.getBoundingClientRect();
        const link = document.activeElement;
        return body.contains(link) && [...link.getClientRects()].some((r) => r.bottom > area.top && r.top < area.bottom);
      }, null, { timeout: 1000 }).then(() => true, () => false);
      if (!seen) lost.push(i);
    }
    check(`external link (${name}): in a long scroller, Tab never leaves the focused link out of sight (#352)`, lost.length === 0, `out of sight: ${lost.join(' ') || 'none'}`);
    await long.context().close();
  }
}
