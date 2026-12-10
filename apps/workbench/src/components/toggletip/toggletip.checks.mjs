// The Toggletip's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function toggletipChecks({ hash, check, open, active, box }) {
  // Toggletip: keys, focus, what closes it, hover timing, its caret, the flip, its hit area
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-help-demo="live"]');
    await live.scrollIntoViewIfNeeded();
    const snap = live.getByRole('button', { name: 'More information: Snap to grid' });
    const lane = live.getByRole('button', { name: 'Warning: Lane width' });
    const regionOf = (button) => button.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')));
    const tipOf = (mark) => mark.evaluate((el) => {
      const tip = document.getElementById(el.getAttribute('aria-controls'));
      const b = el.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const caret = tip.querySelector('.datum-toggletip-caret')?.getBoundingClientRect();
      const glyph = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      return { open: tip.hasAttribute('data-open'), expanded: el.getAttribute('aria-expanded'), text: tip.textContent, placement: tip.dataset.placement,
        focus: document.activeElement === el, top: t.top - glyph.y, bottom: glyph.y - t.bottom, start: t.left - glyph.x,
        caretX: caret ? caret.left + caret.width / 2 - glyph.x : null };
    });
    check('toggletip: its live region is in the page, empty, before it opens', (await regionOf(snap)) !== null
      && (await snap.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')).textContent)) === '');

    await snap.focus();
    let tip = await tipOf(snap);
    check('toggletip: focus alone does not open it', !tip.open && tip.expanded === 'false', JSON.stringify(tip));
    await page.keyboard.press('Enter');
    tip = await tipOf(snap);
    check('toggletip: Enter opens it, fills the region, and focus stays on the mark', tip.open && tip.expanded === 'true' && tip.focus && tip.text.startsWith('Points snap'), JSON.stringify(tip));
    // The caret is under the glyph's centre; the surface 19px below it (12px chip, 2px clear, a 5px caret);
    // the caret's centre 14px from the surface's start.
    check('toggletip: below the mark, its caret under the glyph', tip.placement === 'bottom' && Math.abs(tip.caretX) <= 1 && Math.abs(tip.top - 19) <= 1 && Math.abs(tip.start + 14) <= 1, JSON.stringify(tip));
    await page.keyboard.press('Tab');
    check('toggletip: Tab from an open one reaches its link', (await active(page)) === 'Snapping guideline', await active(page));
    await page.keyboard.press('Shift+Tab');
    check('toggletip: Shift+Tab goes back to the mark', await snap.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    tip = await tipOf(snap);
    check('toggletip: Tab past its link goes on to what follows the mark, and it closes', !tip.open && await lane.evaluate((el) => el === document.activeElement), JSON.stringify(tip));
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    tip = await tipOf(lane);
    check('toggletip: Escape closes it, and focus stays on the mark', !tip.open && tip.focus && tip.text === '', JSON.stringify(tip));
    await page.keyboard.press('Enter');
    check('toggletip: a warning leads with its word, kept on a line with the first', /^Warning:\u00a0\S/.test((await tipOf(lane)).text), (await tipOf(lane)).text);
    await page.mouse.click(5, 500);
    check('toggletip: a press outside closes it', !(await tipOf(lane)).open);

    // Hover: 300 ms to open, stays while the pointer is on its text, 200 ms after it leaves both.
    const b = await snap.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(150);
    const early = (await tipOf(snap)).open;
    await page.waitForTimeout(250);
    const late = (await tipOf(snap)).open;
    check('toggletip: hover opens it after 300 ms, not before', !early && late, `${early} ${late}`);
    const text = await page.locator('.datum-toggletip-content[data-open][role="status"]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, text.y + 2, { steps: 4 });
    await page.mouse.move(text.x + text.width / 2, text.y + text.height / 2, { steps: 4 });
    await page.waitForTimeout(500);
    check('toggletip: it stays while the pointer is on its text', (await tipOf(snap)).open);
    await page.mouse.move(5, 500);
    await page.waitForTimeout(100);
    const leaving = (await tipOf(snap)).open;
    await page.waitForTimeout(250);
    check('toggletip: it closes 200 ms after the pointer leaves both', leaving && !(await tipOf(snap)).open);

    // The hit area reaches into the column gap, never onto the value.
    const hits = await live.evaluate((host) => [...host.querySelectorAll('.datum-property-row')].map((row) => {
      const value = row.querySelector('dd').getBoundingClientRect();
      const mark = row.querySelector('.datum-toggletip').getBoundingClientRect();
      const onValue = document.elementFromPoint(value.left + 1, mark.top + mark.height / 2);
      return !onValue?.closest('.datum-toggletip');
    }));
    check('toggletip: its hit area stops short of the value', hits.every(Boolean), JSON.stringify(hits));

    // Near the bottom of the window, it opens above, its caret below it, still on the glyph.
    await snap.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await snap.click();
    tip = await tipOf(snap);
    check('toggletip: with no room below it opens above, its caret on the glyph', tip.placement === 'top' && Math.abs(tip.bottom - 19) <= 1 && Math.abs(tip.caretX) <= 1, JSON.stringify(tip));
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(100);
    check('toggletip: a scroll of the page closes it', !(await tipOf(snap)).open);
    await page.context().close();

    // At touch density a checkbox's mark has a 48px square on the glyph; a property label's is a row tall and
    // only as wide as the glyph and the column gap either side, so it ends where the value starts. The line
    // does not grow.
    const touch = await open(hash({ page: 'components', density: 'touch' }));
    const area = await touch.evaluate(() => {
      const live = document.querySelector('[data-help-demo="live"]');
      const mark = live.querySelector('.datum-property-row .datum-toggletip');
      const r = mark.getBoundingClientRect();
      const box = live.querySelector('.datum-checkbox-group .datum-toggletip').getBoundingClientRect();
      return { w: r.width, h: r.height, toValue: Math.round(mark.closest('.datum-property-row').querySelector('dd').getBoundingClientRect().left - r.right),
        labelLine: mark.parentElement.getBoundingClientRect().height, checkbox: [box.width, box.height] };
    });
    check('toggletip: at touch density the hit areas are 48px, or up to the value in a property label, and the line does not grow',
      area.w === 32 && area.h === 48 && area.toValue >= 0 && area.checkbox.join() === '48,48' && area.labelLine < 48, JSON.stringify(area));
    await touch.context().close();

  }
}
