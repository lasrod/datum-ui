// The External link's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function externalLinkChecks({ hash, check, open, active }) {
  // External link: its name, the arrow's room on the last line, the tooltip, keys, and opening
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const demo = page.locator('[data-external-link-demo]');
    await demo.scrollIntoViewIfNeeded();
    // The arrow is drawn in the link's end padding: the padding is on the last line box only, 1em wide,
    // and the last character ends where the padding starts, so the arrow cannot wrap alone.
    const lines = await demo.locator('a.datum-external-link').first().evaluate((link) => {
      const rects = [...link.getClientRects()];
      const text = link.firstChild;
      const range = document.createRange();
      range.setStart(text, text.length - 1);
      range.setEnd(text, text.length);
      const last = range.getBoundingClientRect();
      const em = parseFloat(getComputedStyle(link).fontSize);
      const end = rects[rects.length - 1];
      const after = getComputedStyle(link, '::after');
      return { lines: rects.length, gap: end.right - last.right, em, sameLine: Math.abs(end.top - last.top) <= 2, position: after.position, decoration: after.textDecorationLine };
    });
    check(`external link at ${density}: a long address wraps, and the arrow's 1em is on its last line, after its last character`,
      lines.lines > 2 && Math.abs(lines.gap - lines.em) <= 1 && lines.sameLine && lines.position === 'absolute', JSON.stringify(lines));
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
  check('external link: its text is its address, then the hidden words for where it opens', name === 'https://xn--pple-43d.example/login (opens in the note below)', name);
  await page.context().close();
}
