// The Table's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
// Table: one Tab stop, rows, headings, sort, the sticky head, cut cells
export default async function tableChecks({ open, hash, check, active, box, windowState, longestTask }) {
  {
    const page = await open(hash({ page: 'components' }));
    const surface = page.locator('[data-table-demo="live"]');
    const grid = surface.getByRole('grid', { name: 'Evidence' });
    // Every row, the heading row too, has the same columns.
    const xs = await grid.evaluate((table) => [...table.querySelectorAll('[role="row"]')]
      .map((row) => [...row.children].map((cell) => Math.round(cell.getBoundingClientRect().left * 2) / 2)));
    check('table: a column starts at one x in the heading row and every row', xs.every((row) => row.every((x, i) => Math.abs(x - xs[0][i]) <= 0.5)), JSON.stringify(xs[0]));
    // The selected row is the Tab stop, and keys move from it.
    await page.keyboard.press('Tab');
    await grid.locator('[tabindex="0"]').focus();
    await page.keyboard.press('ArrowDown');
    const second = await page.evaluate(() => document.activeElement?.getAttribute('aria-selected'));
    check('table: ↓ moves the focus and the selection together', second === 'true', String(second));
    // A focused selection keeps its edge inside the ring, as a list's does.
    const ring = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return { offset: style.outlineOffset, edge: style.boxShadow };
    });
    check('table: a focused selection shows its edge inside the ring', ring.offset === '-2px' && ring.edge.includes('3px 0px 0px 0px inset'), JSON.stringify(ring));
    // Up from the first row reaches the sorted heading; Enter sorts.
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    const onHeading = await page.evaluate(() => document.activeElement?.closest('[role="columnheader"]')?.getAttribute('aria-sort'));
    check('table: ↑ from the first row goes to the sorted heading', onHeading === 'ascending', String(onHeading));
    await page.keyboard.press('Enter');
    const flipped = await grid.locator('[role="columnheader"][aria-sort="descending"]').count();
    check('table: Enter on a heading flips its direction', flipped === 1);
    await page.keyboard.press('Enter');
    // The heading row stays at the top of the scroller, and End leaves the focused row below it.
    await surface.evaluate((el) => { el.scrollTop = 0; });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    const placed = await surface.evaluate((el) => {
      const head = el.querySelector('.datum-table-head').getBoundingClientRect();
      const row = document.activeElement.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return { headTop: head.top - box.top, headBottom: head.bottom, rowTop: row.top, rowBottom: row.bottom, boxBottom: box.bottom, scrolled: el.scrollTop };
    });
    check('table: the heading row sticks to the top of the scroller', placed.scrolled > 0 && Math.abs(placed.headTop) <= 1, JSON.stringify(placed));
    check('table: End leaves the focused row in view, below the heading row', placed.rowTop >= placed.headBottom - 0.5 && placed.rowBottom <= placed.boxBottom + 0.5, JSON.stringify(placed));
    // Up a row at a time from the end: a row that would pass under the heading row is brought
    // out from under it, though it is still inside the scroller.
    const hidden = [];
    const rowCount = await grid.locator('tbody [role="row"]').count();
    for (let i = 0; i < rowCount - 1; i++) {
      await page.keyboard.press('ArrowUp');
      const under = await surface.evaluate((el) => {
        const head = el.querySelector('.datum-table-head').getBoundingClientRect();
        return document.activeElement.getBoundingClientRect().top < head.bottom - 0.5;
      });
      if (under) hidden.push(i);
    }
    check('table: moving up never leaves the focused row under the heading row', hidden.length === 0, hidden.join(','));
    await page.keyboard.press('Home');
    // A cut cell shows its full text on the focused row, and Escape closes it.
    const cut = await grid.evaluate((table) => {
      const rows = [...table.querySelectorAll('tbody [role="row"]')];
      return rows.findIndex((row) => [...row.querySelectorAll('[data-truncate] .datum-table-cell-text')].some((t) => t.scrollWidth > t.clientWidth));
    });
    for (let i = 0; i < cut; i++) await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(900);
    const tip = page.locator('.datum-table-tooltip');
    const tipText = await tip.textContent().catch(() => null);
    const full = await page.evaluate(() => document.activeElement.querySelector('[data-truncate] .datum-table-cell-text')?.textContent);
    check('table: the focused row shows its cut cell in full', tipText === full, `${tipText} / ${full}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('table: Escape closes it, and the row keeps the focus', (await tip.count()) === 0 && await page.evaluate(() => document.activeElement?.getAttribute('role') === 'row'));
    // A tooltip waiting to open goes when the focus leaves its row before it opens.
    const firstCut = grid.locator('tbody [role="row"]').nth(cut);
    await firstCut.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(900);
    check('table: a tooltip waiting to open goes when the focus leaves the row', (await tip.count()) === 0);
    // The focused row's tooltip stays while the pointer passes over other cells.
    await firstCut.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(900);
    const before = await tip.count();
    const others = grid.locator('tbody [role="row"]').nth(cut + 3).locator('[data-truncate]');
    await others.hover();
    await page.mouse.move(5, 5, { steps: 4 });
    await page.waitForTimeout(400);
    check('table: the focused row\'s tooltip stays while the pointer passes over other cells', before === 1 && (await tip.count()) === 1, `${before}`);
    await page.keyboard.press('Escape');
    // A tooltip the pointer opened closes on Escape though the focus is elsewhere.
    await page.evaluate(() => document.activeElement?.blur());
    await grid.locator('tbody [role="row"]').nth(cut).locator('[data-truncate]').hover();
    await page.waitForTimeout(900);
    const opened = await tip.count();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    check('table: Escape closes a tooltip the pointer opened, wherever the focus is', opened === 1 && (await tip.count()) === 0, `${opened}`);
    // The selected row keeps its surface under the pointer.
    const selectedRow = grid.locator('tbody [aria-selected="true"]');
    await page.mouse.move(5, 5);
    await page.waitForTimeout(100);
    const rest = await selectedRow.evaluate((row) => getComputedStyle(row).backgroundColor);
    await selectedRow.hover();
    await page.waitForTimeout(100);
    const hovered = await selectedRow.evaluate((row) => getComputedStyle(row).backgroundColor);
    check('table: the selected row keeps its surface under the pointer', rest === hovered, `${rest} / ${hovered}`);
    await page.context().close();
    // 3,000 rows: only those in view are in the page; the keys reach the others.
    const stress = await open(hash({ page: 'components', fixture: 'stress' }));
    const longSurface = stress.locator('[data-table-demo="live"]');
    await longSurface.scrollIntoViewIfNeeded();
    const long = longSurface.getByRole('grid');
    const body = long.locator('tbody');
    let rowsNow = await windowState(body);
    check('long table: of 3,000 rows, only those in view and a few beyond are in the page, and it says how many there are',
      rowsNow.rendered <= rowsNow.most && await long.getAttribute('aria-rowcount') === '3001', `${rowsNow.rendered} rendered, at most ${rowsNow.most}`);
    await long.locator('tbody [tabindex="0"]').focus();
    // The stress diagram above renders its 1,505 nodes in a task of its own after the page scrolls
    // to the table (about 100 ms in a development build): it is let finish first, so the timing is the table's.
    await stress.waitForTimeout(1000);
    const tableTimes = {};
    tableTimes.key = await longestTask(stress, () => stress.keyboard.press('ArrowDown'));
    // End is the longest of them: the best of three is what it costs, and the others are what else the machine
    // was doing (#106). One press alone measured 56 to 105 ms on CI for the same code.
    const ends = [];
    for (let i = 0; i < 3; i++) {
      if (i > 0) await stress.keyboard.press('Control+Home');
      ends.push(await longestTask(stress, () => stress.keyboard.press('End')));
    }
    tableTimes.end = Math.min(...ends);
    rowsNow = await windowState(body);
    const lastIndex = await stress.evaluate(() => document.activeElement.getAttribute('aria-rowindex'));
    check('long table: End reaches the last row: rendered, focused, row 3,001 of 3,001, in view below the heading row', lastIndex === '3001' && rowsNow.focusedIn && rowsNow.inView, `${lastIndex} ${JSON.stringify(rowsNow)}`);
    tableTimes.pageUp = await longestTask(stress, () => stress.keyboard.press('PageUp'));
    const pagedTo = await stress.evaluate(() => Number(document.activeElement.getAttribute('aria-rowindex')));
    rowsNow = await windowState(body);
    check('long table: PageUp moves a screenful, and the row is in view', pagedTo < 3001 && pagedTo > 3001 - 40 && rowsNow.inView, `${pagedTo} ${JSON.stringify(rowsNow)}`);
    await stress.keyboard.press('Control+Home');
    await longSurface.hover();
    await stress.mouse.wheel(0, 20000);
    await stress.waitForTimeout(300);
    rowsNow = await windowState(body);
    check('long table: scrolled away, the focused row stays in the page with the focus', rowsNow.focusedIn && !rowsNow.inView, JSON.stringify(rowsNow));
    await stress.keyboard.press('ArrowDown');
    rowsNow = await windowState(body);
    const secondIndex = await stress.evaluate(() => document.activeElement.getAttribute('aria-rowindex'));
    check('long table: an arrow key then continues from the focused row, and brings it into view', secondIndex === '3' && rowsNow.inView, `${secondIndex} ${JSON.stringify(rowsNow)}`);
    tableTimes.sort = await longestTask(stress, () => longSurface.getByRole('button', { name: 'Name' }).click());
    tableTimes.open = await longestTask(stress, () => stress.locator('[data-table-stress]').getByRole('button', { name: 'Open again' }).click());
    const { sort, ...bounded } = tableTimes;
    // The development build measured up to 47 ms for End alone and 83 ms within a full accept run, too
    // near 50 ms to hold it to the budget;
    // the production build is under 20 ms (decisions/0043).
    check('long table: no task over 100 ms in the development build: open, a key, End, PageUp',
      Object.values(bounded).every((t) => t < 100), `${Object.entries(tableTimes).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} ms; a sort includes the page's own sort of 3,000 records`);
    await stress.context().close();
    // Links in a cell (#122): not a Tab stop; F2 reaches them from the row, Escape returns, a focused
    // link in a cut cell shows its ring and the cell's full text, and Enter on it opens the link.
    const linked = await open(hash({ page: 'components' }));
    const linkGrid = linked.locator('[data-table-demo="live"]').getByRole('grid', { name: 'Evidence' });
    const stops = await linkGrid.evaluate((table) => [...table.querySelectorAll('a[href]')].map((a) => a.tabIndex));
    check('table: a link in a cell is not a Tab stop', stops.length > 0 && stops.every((t) => t === -1), JSON.stringify(stops));
    await linkGrid.locator('tbody [role="row"]').filter({ has: linked.locator('a[href]') }).first().focus();
    await linked.keyboard.press('F2');
    const onLink = await linked.evaluate(() => document.activeElement?.tagName);
    check('table: F2 on a row moves to its link', onLink === 'A', String(onLink));
    await linked.waitForFunction(() => [...document.querySelectorAll('[role="tooltip"]')].some((t) => t.textContent.includes('https://')), null, { timeout: 3000 }).catch(() => {});
    const seen = await linked.evaluate(() => {
      const text = document.activeElement.closest('.datum-table-cell-text');
      return { ring: text ? getComputedStyle(text).outlineStyle : 'no text box', tip: [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent).find((t) => t.includes('https://')) ?? '' };
    });
    check('table: a focused link in a cut cell shows a ring and the cell\'s full text', seen.ring !== 'none' && seen.tip.includes('https://'), JSON.stringify(seen));
    // The first Escape closes the tooltip without moving the focus (WCAG 1.4.13); the next goes back to the row.
    await linked.keyboard.press('Escape');
    const closed = await linked.evaluate(() => ({ on: document.activeElement?.tagName, tips: document.querySelectorAll('[role="tooltip"]').length }));
    check('table: Escape on a link closes its cell\'s tooltip and keeps the focus', closed.on === 'A' && closed.tips === 0, JSON.stringify(closed));
    await linked.keyboard.press('Escape');
    const back = await linked.evaluate(() => document.activeElement?.getAttribute('role'));
    check('table: Escape then returns from the link to its row', back === 'row', String(back));
    await linked.keyboard.press('F2');
    await linked.keyboard.press('Enter');
    const said = await linked.locator('[data-table-said]').textContent();
    check('table: Enter on the link opens it, not the row\'s action', said.startsWith('Opened https://'), said);
    // Several links in a cut cell (#135): each is read from its start, the cell is not painted blank where the
    // ellipsis stood, and the tooltip underlines the one that has focus.
    for (const dir of ['ltr', 'rtl']) {
      const several = linked.locator('[data-table-linked]');
      await several.evaluate((el, to) => { el.dir = to; }, dir);
      await several.locator('tbody [role="row"]').first().focus();
      await linked.keyboard.press('F2');
      await linked.waitForFunction(() => document.querySelector('.datum-table-tooltip-current'), null, { timeout: 3000 }).catch(() => {});
      const read = [];
      for (let i = 0; i < 3; i++) {
        read.push(await linked.evaluate(() => {
          const link = document.activeElement;
          const text = link.closest('.datum-table-cell-text');
          const box = text.getBoundingClientRect();
          const at = [...link.getClientRects()].reduce((a, b) => (b.width > a.width ? b : a));
          const tip = document.querySelector('.datum-table-tooltip-current')?.textContent;
          return { from: Math.round(at.left - box.left), room: Math.round(box.width), clip: getComputedStyle(text).textOverflow, marked: link.textContent.startsWith(tip ?? '?') };
        }));
        await linked.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
      }
      check(`table (${dir}): each link of a cut cell is read from its start, and the tooltip marks it`, read.every((r) => r.from >= 0 && r.from < r.room / 4 && r.clip === 'clip' && r.marked), JSON.stringify(read));
      await linked.keyboard.press('Escape');
      await linked.keyboard.press('Escape');
      const rest = await several.locator('.datum-table-cell-text').nth(1).evaluate((el) => ({ scroll: el.scrollLeft, overflow: getComputedStyle(el).textOverflow }));
      check(`table (${dir}): back on the row the cell is at its start with its ellipsis`, rest.scroll === 0 && rest.overflow === 'ellipsis', JSON.stringify(rest));
    }
    await linked.context().close();
    // A (?) on every row (decisions/0056, #97): one Tab stop, F2 to the mark, and a click on it selects its row.
    const asked = await open(hash({ page: 'components' }));
    const help = asked.locator('[data-table-help]');
    const chosen = () => help.locator('tbody [aria-selected="true"]').evaluateAll((rows) => rows.map((r) => r.textContent.replace(/\u2060/g, '')).join('|'));
    const onMark = () => asked.evaluate(() => ({ on: document.activeElement.getAttribute('aria-label') ?? document.activeElement.getAttribute('role'), open: document.activeElement.getAttribute('aria-expanded') }));
    // A compact row is 24px and paints nothing outside itself, so the mark's chip and its ring fit inside it.
    const ringIn = await help.locator('tbody [role="row"] .datum-toggletip').first().evaluate((el) => {
      el.focus();
      const row = el.closest('[role="row"]').getBoundingClientRect();
      const at = el.getBoundingClientRect();
      const chip = getComputedStyle(el, '::before');
      const out = Math.max(0, parseFloat(chip.outlineOffset) + parseFloat(chip.outlineWidth));
      const top = at.top + parseFloat(chip.top) - out;
      return { above: top - row.top, below: row.bottom - (top + parseFloat(chip.height) + 2 * out) };
    });
    check('table help: the chip and its focus ring are whole inside a compact row', ringIn.above >= 0 && ringIn.below >= 0, JSON.stringify(ringIn));
    check('table help: the marks are not Tab stops', await help.evaluate((el) => [...el.querySelectorAll('button, [tabindex]')].filter((n) => n.tabIndex === 0).length) === 1);
    await help.locator('tbody [aria-selected="true"]').focus();
    await asked.keyboard.press('F2');
    await asked.keyboard.press('Enter');
    let mark = await onMark();
    check('table help: F2 goes to the row\'s mark, and Enter opens it', mark.on === 'About this problem: Plan given, not a result' && mark.open === 'true', JSON.stringify(mark));
    await asked.keyboard.press('Escape');
    mark = await onMark();
    check('table help: Escape closes it and keeps the focus', mark.open === 'false', JSON.stringify(mark));
    await asked.keyboard.press('Escape');
    check('table help: Escape then returns to the row', (await onMark()).on === 'row');
    const other = help.getByRole('button', { name: 'About this problem: Report has no date' });
    await other.click();
    check('table help: a click on another row\'s mark opens it and selects its row, as on a link', await other.getAttribute('aria-expanded') === 'true' && (await chosen()).startsWith('Report has no date'), await chosen());
    await asked.context().close();
    // Right to left, the selected row's edge is on its inline start, the right.
    const rtl = await open(hash({ page: 'components' }));
    const edge = await rtl.evaluate(() => {
      const row = document.querySelector('[data-table-demo="live"] [aria-selected="true"]');
      row.closest('table').setAttribute('dir', 'rtl');
      return getComputedStyle(row).boxShadow;
    });
    check('table: right to left, the selected edge is on the right', edge.includes('-1px 0px 0px 0px inset'), edge);
    await rtl.context().close();
    // In forced colours a selected row keeps an outline.
    const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const outline = await forced.evaluate(() => getComputedStyle(document.querySelector('[data-table-demo="live"] [aria-selected="true"]')).outlineStyle);
    check('table: in forced colours a selected row keeps an outline', outline !== 'none', outline);
    await forced.context().close();
  }
}
