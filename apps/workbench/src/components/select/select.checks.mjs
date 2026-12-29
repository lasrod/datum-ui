// The Select's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
import { AxeBuilder } from '@axe-core/playwright';

export default async function selectChecks({ hash, check, open }) {
  // The list has its field's direction, from the page or from a `dir` nearer to it, whatever the locale (#388). The
  // words of its options are put in Arabic, one with a Latin name in it: the page has no Arabic copy of its own.
  for (const [pageDir, local, expected] of [['ltr', null, 'ltr'], ['rtl', null, 'rtl'], ['ltr', 'rtl', 'rtl'], ['rtl', 'ltr', 'ltr']]) {
    const page = await open(hash({ page: 'components', dir: pageDir }));
    const demo = page.locator('[data-select-demo="live"]');
    if (local) await demo.evaluate((el, dir) => el.setAttribute('dir', dir), local);
    const field = demo.locator('.datum-select').first();
    await field.scrollIntoViewIfNeeded();
    await field.click();
    const list = page.locator('.datum-popover[data-kind="listbox"] [role="listbox"][data-rac]');
    await list.waitFor();
    await page.waitForTimeout(300);
    const at = await list.evaluate((el) => {
      const [box, over] = [document.querySelector('[data-select-demo="live"] .datum-select'), el.closest('.datum-popover')].map((each) => each.getBoundingClientRect());
      const labels = [...el.querySelectorAll('.datum-select-option-label')].slice(0, 2);
      labels.forEach((label, i) => { label.firstChild.data = ['المركبة', 'المركبة Ego_12 (AEB)'][i]; });
      return { direction: getComputedStyle(el).direction, left: over.left - box.left, right: over.right - box.right, words: labels.map((label) => {
        const text = document.createRange();
        text.selectNodeContents(label);
        const [t, row] = [text.getBoundingClientRect(), label.closest('[role="option"]').getBoundingClientRect()];
        return { start: getComputedStyle(el).direction === 'rtl' ? row.right - t.right : t.left - row.left, inside: t.left >= row.left && t.right <= row.right };
      }) };
    });
    check(`select: the list reads and hangs as its field does (page ${pageDir}${local ? `, field ${local}` : ''}), with Arabic and mixed words`,
      at.direction === expected && Math.abs(expected === 'rtl' ? at.right : at.left) <= 1 && at.words.length === 2 && at.words.every((w) => w.inside && w.start < 48), JSON.stringify(at));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    const back = await field.evaluate((el) => document.activeElement === el);
    check(`select: Escape gives the focus back (page ${pageDir}${local ? `, field ${local}` : ''})`, back);
    await page.context().close();
  }
  // Select: keys, an unavailable option's reason, the cut value's tooltip, right to left, forced colours
  {
    // The list that opened; the Components page also shows lists in place.
    const opened = (p) => p.locator('.datum-popover[data-kind="listbox"] [role="listbox"][data-rac]');
    const page = await open(hash({ page: 'components', theme: 'light', density: 'touch' }));
    const live = page.locator('[data-select-demo="live"]');
    const field = live.locator('.datum-select').first();
    await field.scrollIntoViewIfNeeded();
    await field.focus();
    await page.keyboard.press('Enter');
    const list = opened(page);
    await list.waitFor();
    const popover = await list.evaluate((el) => {
      const pop = el.closest('.datum-popover');
      return { theme: pop.getAttribute('data-datum-theme'), density: pop.getAttribute('data-datum-density'), width: pop.getBoundingClientRect().width };
    });
    const fieldWidth = (await field.boundingBox()).width;
    check('select: the list carries the root\'s theme and density', popover.theme === 'light' && popover.density === 'touch', JSON.stringify(popover));
    check('select: the list is at least as wide as the field', popover.width >= fieldWidth - 0.5, `${popover.width} / ${fieldWidth}`);
    check('select: it opens on the chosen option', await page.evaluate(() => document.activeElement?.getAttribute('aria-selected')) === 'true');
    // An option's reason and detail are drawn from data-text, so axe counts only its label as its visible text and
    // finds the name, the label alone, matching it; the reason is still seen, and still the description (#315).
    const listSelector = '.datum-popover[data-kind="listbox"]:not(.wb-static-overlay)';
    const axe = await new AxeBuilder({ page }).include(listSelector).withRules(['label-content-name-mismatch']).analyze();
    const mismatch = axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')));
    const passed = axe.passes.flatMap((v) => v.nodes.map((n) => n.html)).filter((html) => html.includes('aria-disabled="true"')).length;
    const reason = await list.evaluate((el) => {
      const option = [...el.querySelectorAll('[role="option"]')].find((o) => o.querySelector('[slot="label"]')?.textContent === 'Front cameras');
      const note = option.querySelector('.datum-select-option-note');
      const box = note.getBoundingClientRect();
      const words = (ids) => (ids ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
      return {
        drawn: getComputedStyle(note, '::before').content, shown: box.width > 0 && box.height > 0 && getComputedStyle(note).visibility === 'visible',
        name: words(option.getAttribute('aria-labelledby')), description: words(option.getAttribute('aria-describedby')),
        detail: getComputedStyle(el.querySelector('.datum-select-option-detail'), '::before').content,
      };
    });
    check('select: axe finds each option\'s name matching its visible label, an unavailable one with its reason included (#315)',
      mismatch.length === 0 && passed >= 1, JSON.stringify({ mismatch, passed }));
    check('select: an unavailable option\'s reason is drawn under its name, named by its label alone and described by the reason',
      reason.drawn === '"No goals"' && reason.shown && reason.name === 'Front cameras' && reason.description === 'No goals' && reason.detail === '"37 goals"', JSON.stringify(reason));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const reached = await page.evaluate(() => {
      const el = document.activeElement;
      const note = document.getElementById(el?.getAttribute('aria-describedby')?.split(' ')[0] ?? '');
      return { name: el?.querySelector('[slot="label"]')?.textContent, disabled: el?.getAttribute('aria-disabled'), note: note?.textContent };
    });
    check('select: ↓ reaches an unavailable option, described by its reason', reached.disabled === 'true' && reached.note === 'No goals', JSON.stringify(reached));
    await page.keyboard.press('Enter');
    check('select: Enter on it does nothing, and the list stays open', await list.isVisible());
    await page.keyboard.press('ArrowDown');
    const skipped = await page.evaluate(() => document.activeElement?.querySelector('[slot="label"]')?.textContent);
    check('select: ↓ goes on past a disabled option', skipped === 'Sensor fusion and object tracking', String(skipped));
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'detached' });
    // The focus comes back after the list is gone, in a later task in WebKit (#63): waited for, up to 2s.
    const back = await page.waitForFunction(() => document.activeElement?.classList.contains('datum-select'), null, { timeout: 2000 })
      .then(() => true, () => false);
    check('select: Escape closes it, and the field has the focus', back);
    // The cut value: whole in one tooltip on keyboard focus, and Escape dismisses it.
    const narrow = page.locator('[data-select-demo="narrow"] .datum-select');
    const cut = await narrow.evaluate((el) => { const t = el.querySelector('.datum-select-value-text'); return t.scrollWidth > t.clientWidth; });
    await live.locator('.datum-select').nth(1).focus();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    const tips = await page.locator('.datum-tooltip:not(.wb-static-overlay)', { hasText: 'Sensor fusion and object tracking' }).count();
    check('select: a cut value shows whole in one tooltip on keyboard focus', cut && tips === 1, `cut ${cut}, ${tips} tooltips`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('select: Escape dismisses that tooltip, and the field keeps the focus',
      (await page.locator('.datum-tooltip', { hasText: 'Sensor fusion and object tracking' }).count()) === 0 && await page.evaluate(() => document.activeElement?.classList.contains('datum-select')));
    // Right to left: the list hangs from the field's end, the right.
    await page.evaluate(() => document.querySelector('[data-select-demo="narrow"]').setAttribute('dir', 'rtl'));
    await narrow.click();
    await opened(page).waitFor();
    const ends = await page.evaluate(() => ({
      field: document.querySelector('[data-select-demo="narrow"] .datum-select').getBoundingClientRect().right,
      list: document.querySelector('[role="listbox"][data-rac]').closest('.datum-popover').getBoundingClientRect().right,
    }));
    check('select: right to left, the list is aligned to the field\'s end', Math.abs(ends.field - ends.list) <= 1, JSON.stringify(ends));
    await page.keyboard.press('Escape');
    await page.context().close();
    // Forced colours: a focused unavailable option keeps an outline, so where focus is still shows.
    const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const first = forced.locator('[data-select-demo="live"] .datum-select').first();
    await first.scrollIntoViewIfNeeded();
    await first.focus();
    await forced.keyboard.press('Enter');
    await opened(forced).waitFor();
    await forced.keyboard.press('ArrowDown');
    await forced.keyboard.press('ArrowDown');
    const outline = await forced.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    check('select: in forced colours a focused unavailable option keeps an outline', outline !== 'none', outline);
    await forced.context().close();
    // The composition: the dialog from the Diagram workspace's Edit menu, chosen by keyboard.
    const comp = await open(hash({ page: 'compositions' }));
    await comp.locator('.wb-diagram-workspace .datum-menubar').getByRole('menuitem', { name: 'Edit' }).click();
    await comp.getByRole('menuitem', { name: 'Add an away goal…' }).click();
    const dialog = comp.getByRole('dialog', { name: 'Add an away goal' });
    await dialog.waitFor();
    await dialog.locator('.datum-select').focus();
    await comp.keyboard.press('Enter');
    await opened(comp).waitFor();
    await comp.keyboard.press('ArrowDown');
    await comp.keyboard.press('Enter');
    await opened(comp).waitFor({ state: 'detached' });
    const rows = await dialog.getByRole('grid').locator('tbody [role="row"]').count();
    check('away goal: choosing a module lists only its goals, and the dialog stays open', rows === 4 && await dialog.isVisible(), `${rows} rows`);
    await comp.context().close();
  }
}
