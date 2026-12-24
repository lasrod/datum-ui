// The Document block's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function documentBlockChecks({ hash, check, open }) {
  for (const [density, width] of [['compact', 1280], ['touch', 320]]) {
    const page = await open(hash({ page: 'components', density }), { viewport: { width, height: 800 } });
    const states = page.getByTestId('document-block-states');
    const at = `${density}, ${width}px`;
    const boxes = await states.evaluate((el) => [...el.querySelectorAll('.datum-document-block:not([data-force])')].map((block) => {
      const lines = (block.clientHeight - 16) / parseFloat(getComputedStyle(block).lineHeight);
      return { sideways: block.scrollWidth - block.clientWidth, scrolls: block.scrollHeight > block.clientHeight + 1, lines: Math.round(lines * 10) / 10, stop: block.tabIndex };
    }));
    const [fits, long, , six, whole] = boxes;
    check(`document block: no text scrolls sideways, a long address included (${at})`, boxes.every((b) => b.sideways <= 0), JSON.stringify(boxes));
    check(`document block: a short text does not scroll, and a long one does past its lines (${at})`,
      !fits.scrolls && long.scrolls && long.lines === 16 && six.scrolls && six.lines === 6 && !whole.scrolls && whole.stop === -1, JSON.stringify(boxes));
    const indent = await states.locator('.datum-document-block').first().evaluate((el) => {
      const text = el.firstChild;
      const left = (i) => { const r = document.createRange(); r.setStart(text, i); r.setEnd(text, i + 1); return r.getBoundingClientRect().left; };
      return left(text.data.indexOf('Its')) - left(0);
    });
    check(`document block: a line's leading spaces are kept (${at})`, indent > 4, `${indent}px`);
    const block = states.getByRole('group', { name: 'Licence text', exact: true }).first();
    await block.scrollIntoViewIfNeeded();
    await block.focus();
    await page.keyboard.press('ArrowDown');
    const ring = await block.evaluate((el) => getComputedStyle(el).outlineStyle);
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(400);
    const scrolled = await block.evaluate((el) => el.scrollTop);
    check(`document block: the arrow keys scroll it, with the focus ring (${at})`, scrolled > 0 && ring === 'solid', `${scrolled}px, ${ring}`);
    await page.context().close();
  }
}
