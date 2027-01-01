// The Table's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
// Table: one Tab stop, rows, headings, sort, the sticky head, cut cells
export default async function tableChecks({ open, hash, check, windowState, longestTask, chromiumOnly, TRACE, AX_TREE, engine, enginesToCompare }) {
  // A row's cells for VoiceOver (#415): Safari reads each as blank where the row has content-visibility: auto
  {
    const page = await open(hash({ page: 'components' }));
    const rows = await page.locator('.datum-table-row').evaluateAll((items) => items.map((item) => getComputedStyle(item).contentVisibility));
    check('table: no row has content-visibility: auto, with which VoiceOver reads its cells as blank', rows.length > 0 && rows.every((value) => value === 'visible'), `${rows.length} rows, ${[...new Set(rows)]}`);
    await page.context().close();
  }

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
    // Opening, like End, is measured three times and the best kept: one open alone measured 101 to 108 ms on a
    // loaded runner for code that passed before and after (#286), so the others are what else the machine did.
    const opens = [];
    for (let i = 0; i < 3; i++) opens.push(await longestTask(stress, () => stress.locator('[data-table-stress]').getByRole('button', { name: 'Open again' }).click()));
    tableTimes.open = Math.min(...opens);
    const { sort, ...bounded } = tableTimes;
    // The development build measured up to 47 ms for End alone and 83 ms within a full accept run, too
    // near 50 ms to hold it to the budget;
    // the production build is under 20 ms (decisions/0043).
    chromiumOnly(TRACE)('long table: no task over 100 ms in the development build: open, a key, End, PageUp',
      Object.values(bounded).every((t) => t < 100), `${Object.entries(tableTimes).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} ms (opens ${opens.map((t) => t.toFixed(0)).join(', ')}); a sort includes the page's own sort of 3,000 records`);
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
  // A list in a cell (#261, decisions/0069): one item a line, references in one column whether or not an item has a
  // mark, a wrapped line under its text, room between items for a ring, and the item the product selected kept.
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const live = page.locator('[data-table-list="live"]');
    await live.scrollIntoViewIfNeeded();
    const grid = live.getByRole('grid');
    const first = grid.locator('tbody [role="row"]').first();
    const items = await first.getByRole('listitem').count();
    check(`table list (${density}): a cell's items are a list a screen reader counts`, await first.getByRole('list').count() === 1 && items === 3, `${items}`);
    const geometry = await grid.evaluate((table) => {
      const lists = [...table.querySelectorAll('.datum-table-list')];
      const refs = lists.flatMap((list) => [...list.querySelectorAll(':scope > [role="listitem"] > .datum-reference')].map((b) => Math.round(b.getBoundingClientRect().left * 2) / 2));
      const marked = [...table.querySelectorAll('[role="listitem"]')].filter((item) => item.querySelector('.datum-table-list-mark'));
      // The wrapped item: every line of its text starts at one x, past its reference.
      const wrapped = [...table.querySelectorAll('.datum-table-list-text')].find((text) => text.getClientRects().length > 1 || text.getBoundingClientRect().height > 30);
      const range = document.createRange();
      range.selectNodeContents(wrapped.firstChild);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1);
      const lineStarts = [...new Set(rects.map((r) => Math.round(r.top)))].map((top) => Math.min(...rects.filter((r) => Math.round(r.top) === top).map((r) => r.left)));
      const own = wrapped.parentElement.querySelector('.datum-reference').getBoundingClientRect();
      // The space between two items, and how far the second's focus ring reaches above it.
      const [a, b] = lists[0].querySelectorAll(':scope > [role="listitem"]');
      return {
        refs, markedCount: marked.length, lineStarts, refEnd: own.right,
        gap: b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
      };
    });
    check(`table list (${density}): the references of items with and without a mark, and of every row, start at one x`,
      geometry.markedCount > 0 && geometry.refs.every((x) => Math.abs(x - geometry.refs[0]) <= 0.5), JSON.stringify(geometry.refs));
    check(`table list (${density}): a wrapped item's lines all start under its text, past its reference`,
      geometry.lineStarts.length > 1 && geometry.lineStarts.every((x) => Math.abs(x - geometry.lineStarts[0]) <= 1 && x > geometry.refEnd), JSON.stringify(geometry));
    check(`table list (${density}): 4px between items`, Math.abs(geometry.gap - 4) <= 0.5, `${geometry.gap}`);
    // F2, then → along every reference of the row in reading order; the ring is round the reference, inside the row.
    await first.focus();
    await page.keyboard.press('F2');
    const visited = [];
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const at = await page.evaluate(() => {
        const button = document.activeElement;
        const style = getComputedStyle(button);
        const reach = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
        const r = button.getBoundingClientRect();
        const row = button.closest('[role="row"]').getBoundingClientRect();
        const item = button.closest('[role="listitem"]');
        const before = item.previousElementSibling?.getBoundingClientRect();
        return {
          text: button.textContent, ring: style.outlineStyle, cell: getComputedStyle(button.closest('.datum-table-cell-text')).outlineStyle,
          inRow: r.top - reach >= row.top - 0.5, clear: before ? r.top - reach >= before.bottom : true,
        };
      });
      visited.push(at.text);
      rings.push(at);
      await page.keyboard.press('ArrowRight');
    }
    check(`table list (${density}): F2 and → go along the row's references in reading order`, visited.join(',') === 'Sn1,Sn2,Sn3', visited.join(','));
    check(`table list (${density}): the ring is round the reference, not the cell, inside the row and off the item above`,
      rings.every((r) => r.ring === 'solid' && r.cell === 'none' && r.inRow && r.clear), JSON.stringify(rings));
    // The item the product selected keeps its edge once the focus has left the table.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    const kept = await grid.evaluate((table) => {
      const button = table.querySelector('.datum-reference[aria-current="true"]');
      const edge = button && getComputedStyle(button.closest('[role="listitem"]'), '::before');
      return { ref: button?.textContent, edge: edge ? `${edge.borderInlineStartWidth} ${edge.borderInlineStartStyle}` : null, focus: table.contains(document.activeElement) };
    });
    check(`table list (${density}): the item the product selected keeps a 1px edge once the focus has gone`,
      kept.ref === 'Sn3' && kept.edge === '1px solid' && !kept.focus, JSON.stringify(kept));
    // A click on a reference in a row not chosen chooses the row and keeps the item it opened (found in review).
    const other = grid.locator('tbody [role="row"]:not([aria-selected="true"])').filter({ has: page.locator('.datum-reference') }).first();
    const name = await other.locator('.datum-reference').first().textContent();
    await other.locator('.datum-reference').first().click();
    const clicked = await grid.evaluate((table) => ({
      row: table.querySelector('[role="row"][aria-selected="true"] .datum-reference[aria-current="true"]')?.textContent ?? null,
      count: table.querySelectorAll('.datum-reference[aria-current="true"]').length,
    }));
    check(`table list (${density}): a click on a reference in another row chooses the row and keeps the item it opened`,
      clicked.row === name && clicked.count === 1, JSON.stringify({ name, ...clicked }));
    await page.context().close();
  }
  {
    // A cut column: each item one line, and the row's tooltip lists every item whole, one a line.
    const page = await open(hash({ page: 'components' }));
    const cut = page.locator('[data-table-list="cut"]');
    await cut.scrollIntoViewIfNeeded();
    await cut.locator('tbody [role="row"]').first().focus();
    await page.waitForTimeout(900);
    const lines = await page.evaluate(() => [...(document.querySelector('.datum-table-tooltip')?.children ?? [])].map((line) => line.textContent));
    check('table list: a cut cell\'s tooltip lists every item, one a line', lines.length === 3 && lines[1].startsWith('Sn2 Brake model checked') && lines[2].includes('Sn3 Field incident record'), JSON.stringify(lines));
    await page.context().close();
  }
  // A reference too long to sit beside its text in a 190px column (#330): only its item stacks, its text under it on
  // one line and its identifier whole, and the short items keep their column; cut, every item stays one line, the
  // reference at most half the list. Engines size a subgrid's spanning items each in their own code.
  for (const engine of enginesToCompare) {
    const page = await open(hash({ page: 'components' }), { engine });
    const narrow = page.locator('[data-table-list="narrow"]');
    await narrow.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    // The lines a piece of text takes: the distinct tops of its rects.
    const geometry = await narrow.evaluate((surface) => {
      const lines = (element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size;
      };
      const list = surface.querySelector('tbody [role="row"] .datum-table-list');
      const items = [...list.querySelectorAll(':scope > [role="listitem"]')].map((item) => {
        const ref = item.querySelector('.datum-reference');
        const text = item.querySelector('.datum-table-list-text');
        const r = ref.getBoundingClientRect();
        const t = text.getBoundingClientRect();
        return { ref: ref.textContent, refLeft: r.left, refRight: r.right, refBottom: r.bottom, refLines: lines(ref), textLeft: t.left, textTop: t.top, textWidth: t.width, textLines: lines(text) };
      });
      return { cell: list.getBoundingClientRect().width, items };
    });
    const long = geometry.items.find((item) => item.ref.startsWith('ACP2'));
    const short = geometry.items.filter((item) => item !== long);
    check(`table list narrow (${engine}): a long reference's text goes under it, on one line, and the identifier stays whole`,
      Math.abs(geometry.cell - 190) <= 1 && long.textTop >= long.refBottom - 0.5 && Math.abs(long.textLeft - long.refLeft) <= 1
      && long.textWidth > 40 && long.textLines === 1 && long.refLines === 1, JSON.stringify({ cell: geometry.cell, long }));
    check(`table list narrow (${engine}): the short items keep their shared columns, not pushed past the long reference`,
      short.length === 2 && short.every((item) => Math.abs(item.refLeft - long.refLeft) <= 0.5 && Math.abs(item.textLeft - short[0].textLeft) <= 0.5
        && item.textLeft < long.refRight - 40 && item.textTop < item.refBottom), JSON.stringify(short));
    const cut = page.locator('[data-table-list="narrow-cut"]');
    await cut.scrollIntoViewIfNeeded();
    const cutGeometry = await cut.evaluate((surface) => {
      const list = surface.querySelector('tbody [role="row"] .datum-table-list');
      const line = parseFloat(getComputedStyle(list).lineHeight);
      return {
        list: list.getBoundingClientRect().width, line,
        stacked: list.querySelectorAll('[data-stack]').length,
        items: [...list.querySelectorAll(':scope > [role="listitem"]')].map((item) => {
          const ref = item.querySelector('.datum-reference');
          const text = item.querySelector('.datum-table-list-text');
          return { ref: ref.textContent, height: item.getBoundingClientRect().height, refWidth: ref.getBoundingClientRect().width,
            refCut: ref.scrollWidth > ref.clientWidth, textWidth: text.getBoundingClientRect().width };
        }),
      };
    });
    const cutLong = cutGeometry.items.find((item) => item.ref.startsWith('ACP2'));
    check(`table list narrow, cut (${engine}): one line per item, the identifier at most half the list and cut, every text kept`,
      cutGeometry.stacked === 0 && cutGeometry.items.every((item) => item.height <= cutGeometry.line + 1 && item.textWidth > 40)
      && cutLong.refWidth <= cutGeometry.list / 2 + 0.5 && cutLong.refCut, JSON.stringify(cutGeometry));
    await page.context().close();
  }
  {
    // A thousand claims of one to four pieces each: rows of different heights, windowed (decisions/0043).
    const page = await open(hash({ page: 'components', fixture: 'stress' }));
    const live = page.locator('[data-table-list="live"]');
    await live.scrollIntoViewIfNeeded();
    const grid = live.getByRole('grid');
    const body = grid.locator('tbody');
    await grid.locator('tbody [tabindex="0"]').focus();
    await page.keyboard.press('End');
    const state = await windowState(body);
    const last = await page.evaluate(() => document.activeElement.getAttribute('aria-rowindex'));
    // Rendered rows meet: each starts where the one before it (or its spacer) ends.
    const seams = await body.evaluate((el) => {
      const parts = [...el.children].map((child) => child.getBoundingClientRect());
      return parts.slice(1).map((r, i) => Math.abs(r.top - parts[i].bottom)).filter((d) => d > 0.5).length;
    });
    check('long table list: rows of one to four items, windowed: End reaches row 1,001 of 1,001, in view, and the rows meet',
      await grid.getAttribute('aria-rowcount') === '1001' && last === '1001' && state.inView && state.rendered <= state.most && seams === 0, `${last} ${seams} ${JSON.stringify(state)}`);
    await page.keyboard.press('F2');
    await page.keyboard.press('End');
    const end = await page.evaluate(() => document.activeElement.textContent);
    check('long table list: F2 and End reach the last reference of the last row', end === 'Sn4000', end);
    await page.context().close();
  }
  // A row that is unavailable, with a reason (#298): reached by the arrows and selected, aria-disabled, described by
  // its reason, shown in its tooltip; Enter says it and runs nothing.
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-table-unavailable="live"]');
    await live.scrollIntoViewIfNeeded();
    const grid = live.getByRole('grid');
    const cited = grid.getByRole('row', { name: /Hazard log/ });
    await grid.locator('tbody [tabindex="0"]').focus();
    await page.keyboard.press('ArrowDown');
    const onIt = await page.evaluate(() => {
      const row = document.activeElement;
      return { name: row.textContent, selected: row.getAttribute('aria-selected'), disabled: row.getAttribute('aria-disabled') };
    });
    check('table unavailable: ↓ moves onto the unavailable row and selects it', onIt.name.includes('Hazard log') && onIt.selected === 'true' && onIt.disabled === 'true', JSON.stringify(onIt));
    // The description as Chromium computes it, from its accessibility tree.
    if (engine === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      const node = await cdp.send('DOM.getDocument').then(() => cited.evaluate((row) => row.dataset.id));
      const tree = await cdp.send('Accessibility.getFullAXTree');
      const rowNode = tree.nodes.find((n) => n.role?.value === 'row' && n.name?.value?.includes('Hazard log') && (n.properties ?? []).some((p) => p.name === 'disabled'));
      const description = rowNode?.description?.value ?? null;
      check('table unavailable: the row is aria-disabled and described by its reason', description === 'Already cited by Sn1', `${node} ${description}`);
    } else chromiumOnly(AX_TREE)('table unavailable: the row is aria-disabled and described by its reason');
    // Keyboard focus shows the reason in the tooltip, under the row's name.
    await page.waitForTimeout(450);
    const tip = await page.evaluate(() => {
      const t = document.querySelector('.datum-table-tooltip');
      const name = document.activeElement.querySelector('[role="rowheader"]').getBoundingClientRect();
      const box = t?.getBoundingClientRect();
      // The reason is the first line; the row's cut cells follow it.
      return t ? { text: t.firstElementChild?.textContent, below: box.top - name.bottom, start: box.left - name.left } : null;
    });
    check('table unavailable: keyboard focus shows the reason under the row\'s name', tip?.text === 'Already cited by Sn1' && tip.below >= 0 && Math.abs(tip.start) <= 1, JSON.stringify(tip));
    await page.keyboard.press('Enter');
    const said = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((r) => r.textContent).join('|'));
    const note = await page.locator('[data-table-unavailable-said]').textContent();
    check('table unavailable: Enter says the reason and does not run the action', said.includes('Already cited by Sn1') && !note.startsWith('Cited'), `${note}`);
    await page.keyboard.press('Escape');
    check('table unavailable: Escape closes the reason, and the row keeps the focus',
      (await page.locator('.datum-table-tooltip').count()) === 0 && await page.evaluate(() => document.activeElement?.getAttribute('aria-disabled') === 'true'));
    await page.keyboard.press('ArrowDown');
    const past = await page.evaluate(() => document.activeElement.textContent);
    await page.keyboard.press('Enter');
    check('table unavailable: ↓ goes on past it, and Enter there runs the action', past.includes('Fault tree') && (await page.locator('[data-table-unavailable-said]').textContent()).startsWith('Cited E3'), past);
    // The pointer resting on the row shows the reason too.
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    const box = await cited.locator('[role="gridcell"]').last().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
    await page.waitForTimeout(450);
    const hovered = await page.evaluate(() => document.querySelector('.datum-table-tooltip')?.firstElementChild?.textContent ?? null);
    check('table unavailable: the pointer resting on the row shows its reason', hovered === 'Already cited by Sn1', `${hovered}`);
    // Three looks: unavailable, selected, and both.
    const looks = await page.locator('[data-table-unavailable-matrix]').evaluate((matrix) => {
      const of = (label) => {
        const row = matrix.querySelector(`[aria-label="${label}"] tbody [role="row"]`);
        const style = getComputedStyle(row);
        return `${style.color} ${style.backgroundColor}`;
      };
      return [of('Default, unavailable'), of('Selected'), of('Selected, unavailable')];
    });
    check('table unavailable: unavailable, selected and both are three looks', new Set(looks).size === 3, JSON.stringify(looks));
    await page.context().close();
    // In the away-goal dialog, Enter on a goal cited already says why and the dialog stays open.
    const comp = await open(hash({ page: 'compositions' }));
    await comp.locator('.wb-diagram-workspace .datum-menubar').getByRole('menuitem', { name: 'Edit' }).click();
    await comp.getByRole('menuitem', { name: 'Add an away goal…' }).click();
    const dialog = comp.getByRole('dialog', { name: 'Add an away goal' });
    await dialog.waitFor();
    const goals = dialog.getByRole('grid');
    await goals.locator('tbody [tabindex="0"]').focus();
    let reached = null;
    for (let i = 0; i < 8 && !reached; i++) {
      await comp.keyboard.press('ArrowDown');
      reached = await comp.evaluate(() => (document.activeElement?.getAttribute('aria-disabled') === 'true' ? document.activeElement.textContent : null));
    }
    await comp.keyboard.press('Enter');
    const inDialog = await comp.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((r) => r.textContent).join('|'));
    check('table unavailable: in a dialog, Enter on a goal cited already says why, and the dialog stays open',
      reached !== null && inDialog.includes('Already cited here') && (await dialog.count()) === 1, `${reached}`);
    await comp.context().close();
    // Forced colours: an unavailable row's text is GrayText.
    const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const gray = await forced.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'GrayText';
      document.body.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { row: getComputedStyle(document.querySelector('[data-table-unavailable="live"] [aria-disabled="true"]')).color, expected };
    });
    check('table unavailable: in forced colours an unavailable row is GrayText', gray.row === gray.expected, JSON.stringify(gray));
    await forced.context().close();
  }

  // Rows in groups (#425, decisions/0095): one grid, one Tab stop, a group's row among the rows, stuck under the headings
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-table-groups="live"]');
    await live.scrollIntoViewIfNeeded();
    const grid = live.getByRole('grid');
    // Where things are, from the scroller's top: the heading row, each group's row, and the focused row.
    const placed = () => live.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const at = (node) => { const r = node.getBoundingClientRect(); return { top: Math.round((r.top - box.top) * 100) / 100, bottom: Math.round((r.bottom - box.top) * 100) / 100 }; };
      const active = document.activeElement?.closest?.('[role="row"]');
      const groups = [...el.querySelectorAll('.datum-table-group')].map((group) => ({ id: group.dataset.group, ...at(group) }));
      // The group's row that is over the records now: the last one at or above the place where one sticks.
      const head = at(el.querySelector('.datum-table-head'));
      const stuck = groups.filter((group) => group.top <= head.bottom + 0.5).at(-1) ?? null;
      return {
        scrollTop: el.scrollTop, height: el.clientHeight, head, groups, stuck,
        active: active && el.contains(active) ? { ...at(active), id: active.dataset.id ?? null, group: active.dataset.group ?? null, selected: active.getAttribute('aria-selected') } : null,
        selected: [...el.querySelectorAll('[aria-selected="true"]')].map((row) => row.dataset.id),
      };
    });
    const structure = await grid.evaluate((table) => {
      const bodies = [...table.querySelectorAll('tbody')];
      const heads = table.querySelectorAll('thead [role="row"]').length;
      const first = table.querySelector('tbody [role="row"][data-id]');
      const cells = [...first.children].map((cell) => cell.getBoundingClientRect());
      return {
        heads, bodies: bodies.length, stops: [...table.querySelectorAll('[tabindex]')].filter((el) => el.tabIndex === 0).length,
        groups: bodies.map((body) => {
          const row = body.firstElementChild;
          const cell = row.firstElementChild;
          const box = cell.getBoundingClientRect();
          return {
            group: row.matches('.datum-table-group[role="row"]') && !row.hasAttribute('aria-selected'), cells: row.children.length, role: cell.getAttribute('role'), scope: cell.getAttribute('scope'),
            span: cell.getAttribute('aria-colspan'), named: body.getAttribute('aria-labelledby') === cell.id, text: row.textContent, rows: body.querySelectorAll('[role="row"]').length,
            // The heading starts where the first column does and its count ends where the last column does.
            start: Math.abs(box.left - cells[0].left), end: Math.abs(box.right - cells.at(-1).right),
            countEnd: Math.abs((row.querySelector('.datum-table-group-count')?.getBoundingClientRect().right ?? NaN) - cells.at(-1).right),
          };
        }),
      };
    });
    check('table groups: one grid with one heading row and a body per group, each named by its row: one row header across the columns',
      structure.heads === 1 && structure.bodies === 4 && structure.groups.every((g) => g.group && g.cells === 1 && g.role === 'rowheader' && g.scope === 'rowgroup' && g.span === '3' && g.named),
      JSON.stringify(structure.groups.map(({ text, ...rest }) => rest)));
    check('table groups: a group reads as its heading, a space, and its count in whole words',
      structure.groups[0].text === 'ATE_COV.2 Analysis of coverage 2 of 4 decided', structure.groups[0].text);
    check('table groups: a group with no records is kept, as its row alone', structure.groups[1].rows === 1 && structure.groups[1].text.startsWith('ATE_IND.2'), JSON.stringify(structure.groups[1]));
    check('table groups: the heading starts at the first column\'s start and the count ends at the last column\'s end',
      structure.groups.every((g) => g.start <= 0.5 && g.end <= 0.5 && g.countEnd <= 0.5), JSON.stringify(structure.groups.map((g) => [g.start, g.end, g.countEnd])));
    check('table groups: one Tab stop', structure.stops === 1, String(structure.stops));
    // A group's row is a list row high at one line, with its rule; the rule under it is the one the first record would have.
    const rules = await grid.evaluate((table) => [...table.querySelectorAll('.datum-table-group')].map((row) => {
      const style = getComputedStyle(row);
      const next = row.nextElementSibling;
      return { top: style.borderTopWidth, bottom: style.borderBottomWidth, next: next ? getComputedStyle(next).borderTopWidth : null, weight: getComputedStyle(row.firstElementChild).fontWeight,
        count: getComputedStyle(row.querySelector('.datum-table-group-count')).fontWeight, background: style.backgroundColor };
    }));
    check('table groups: one rule between rows, never two: under a group\'s row its own, above it its own, and none under an empty group',
      rules.map((r) => `${r.top}/${r.bottom}/${r.next}`).join(' ') === '0px/1px/0px 1px/0px/null 1px/1px/0px 1px/1px/0px', JSON.stringify(rules));
    check('table groups: the heading is medium and its count regular', rules.every((r) => r.weight === '500' && r.count === '400'), JSON.stringify(rules[0]));

    // The keys go through every group; a group's row takes the focus and leaves the selection.
    await grid.locator('[tabindex="0"]').focus();
    const start = await placed();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const onEmpty = await placed();
    check('table groups: ↓ from a group\'s last record goes to the next group\'s row, an empty group\'s too, and the selection stays',
      start.active?.id === 'COV.2-2' && onEmpty.active?.group === 'ind' && onEmpty.active.selected === null && onEmpty.selected.join() === 'COV.2-4', JSON.stringify({ start: start.active, onEmpty }));
    await page.keyboard.press(' ');
    await page.keyboard.press('Enter');
    const after = await placed();
    check('table groups: Space and Enter on a group\'s row do nothing: no selection, no scroll',
      after.active?.group === 'ind' && after.selected.join() === 'COV.2-4' && after.scrollTop === onEmpty.scrollTop, JSON.stringify(after));
    check('table groups: the focused group\'s row is the one Tab stop while the focus is on it',
      await grid.evaluate((table) => [...table.querySelectorAll('[tabindex]')].filter((el) => el.tabIndex === 0).map((el) => el.dataset.group).join()) === 'ind');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const intoNext = await placed();
    check('table groups: ↓ again crosses the next group\'s row into its first record, and selects it',
      intoNext.active?.id === 'FUN.1-1' && intoNext.selected.join() === 'FUN.1-1', JSON.stringify(intoNext.active));
    check('table groups: a record brought into view is below the heading row and its group\'s row',
      intoNext.active.top >= intoNext.groups.find((g) => g.id === 'fun').bottom - 0.5 && intoNext.active.bottom <= intoNext.height + 0.5, JSON.stringify(intoNext));
    await page.keyboard.press('End');
    const atEnd = await placed();
    check('table groups: End goes to the last row, in view, and selects it', atEnd.active?.id === 'DPT.1-2' && atEnd.selected.join() === 'DPT.1-2' && atEnd.active.bottom <= atEnd.height + 0.5, JSON.stringify(atEnd.active));
    // Up a row at a time from the end: no row is left under the heading row or under the group's row stuck below it.
    const under = [];
    let doubled = 0;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('ArrowUp');
      const now = await placed();
      const floor = now.active.group !== null ? now.head.bottom - 1 : Math.max(now.head.bottom, now.stuck?.bottom ?? 0);
      if (now.active.top < floor - 0.5) under.push(`${now.active.id ?? now.active.group} ${now.active.top} < ${floor}`);
      // A group's row at the heading row has its own rule under the heading row's: its top is one rule above the head's end.
      if (now.active.group !== null && now.active.group !== 'cov' && Math.abs(now.active.top - now.head.bottom) < 0.5) doubled += 1;
    }
    const atTop = await placed();
    check('table groups: moving up never leaves the focused row under the heading row or the stuck group\'s row', under.length === 0, under.join('; '));
    check('table groups: a group\'s row brought up to the heading row puts its rule under the heading row\'s, not below it', doubled === 0, String(doubled));
    check('table groups: ↑ from the first record goes to the first group\'s row, which is the first row', atTop.active?.group === 'cov' && atTop.scrollTop === 0, JSON.stringify(atTop.active));
    await page.keyboard.press('ArrowUp');
    check('table groups: ↑ from the first group\'s row goes to the sorted heading', await page.evaluate(() => document.activeElement?.closest('[role="columnheader"]')?.getAttribute('aria-sort')) === 'ascending');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Home');
    const home = await placed();
    check('table groups: Home goes to the first row of any kind, and the selection stays', home.active?.group === 'cov' && home.selected.length === 1, JSON.stringify(home));
    // From the end, where the first group's row was pushed off long ago: Home shows it in its place, not where it was drawn.
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
    const back = await placed();
    check('table groups: Home from the end scrolls to the start, where the first group\'s row belongs', back.active?.group === 'cov' && back.scrollTop === 0 && Math.abs(back.active.top - back.head.bottom) <= 0.5, JSON.stringify(back));
    // PageUp onto a group's row that is stuck over its records: the view goes to the group's start.
    await page.keyboard.press('End');
    await live.evaluate((el) => { el.scrollTop = 200; });
    await grid.locator('[data-group="fun"]').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    const onStuck = await placed();
    const funRow = onStuck.groups.find((g) => g.id === 'fun');
    check('table groups: ↑ back to a group\'s row shows it in its place, its first record under it', onStuck.active?.group === 'fun' && Math.abs(funRow.top - (onStuck.head.bottom - 1)) <= 0.5, JSON.stringify(onStuck));
    await page.keyboard.press('Home');

    // The group's row sticks under the heading row while its records scroll, and the next one pushes it off.
    await live.evaluate((el) => { el.scrollTop = 60; });
    const first = await placed();
    check('table groups: scrolled, the group\'s row stays under the heading row, its rule on the pixel it had',
      Math.abs(first.groups[0].top - first.head.bottom) <= 0.5 && first.groups[1].top > first.groups[0].bottom - 0.5, JSON.stringify(first));
    const cover = await live.evaluate((el) => {
      const group = el.querySelector('.datum-table-group');
      const box = group.getBoundingClientRect();
      // What is drawn in the middle of the stuck row: the row, not a record passing under it.
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { covers: group.contains(top), alpha: getComputedStyle(group).backgroundColor };
    });
    check('table groups: the stuck row covers the records that pass under it', cover.covers && !/, 0\)$|transparent/.test(cover.alpha), JSON.stringify(cover));
    // What a cell positions, as a link and a list's item are, passes under it too.
    const over = await live.evaluate((el) => {
      const texts = [...el.querySelectorAll('.datum-table-cell-text')];
      texts.forEach((text) => { text.style.position = 'relative'; });
      const group = el.querySelector('.datum-table-group');
      const wrong = [];
      const before = el.scrollTop;
      for (const y of [28, 36, 44, 52, 60]) {
        el.scrollTop = y;
        const box = group.getBoundingClientRect();
        for (let x = box.left + 14; x < box.right - 14; x += 12) if (!group.contains(document.elementFromPoint(x, box.top + box.height / 2))) wrong.push(`${y}: ${Math.round(x - box.left)}`);
      }
      el.scrollTop = before;
      texts.forEach((text) => { text.style.position = ''; });
      return wrong;
    });
    check('table groups: the stuck row covers positioned content in the records under it, as a link is', over.length === 0, over.slice(0, 8).join('; '));
    const pushed = [];
    for (const top of [90, 100, 110, 120, 160, 200]) {
      await live.evaluate((el, y) => { el.scrollTop = y; }, top);
      const now = await placed();
      // No two group rows overlap, and none is over the heading row's end by more than its own rule.
      const overlap = now.groups.some((g, i) => i > 0 && g.top < now.groups[i - 1].bottom - 0.5);
      const stuckAt = now.stuck ? now.stuck.top : null;
      if (overlap || (now.stuck && now.stuck.id !== 'cov' && now.stuck.top > now.head.bottom - 1 + 0.5 && now.stuck.top < now.head.bottom - 0.5)) pushed.push(`${top}: ${JSON.stringify(now.groups)}`);
      if (top === 200 && !(now.stuck?.id === 'fun' && Math.abs(stuckAt - (now.head.bottom - 1)) <= 0.5)) pushed.push(`200: ${JSON.stringify(now.stuck)}`);
    }
    check('table groups: the next group\'s row pushes the stuck one off and sticks in its place, its rule under the heading row\'s', pushed.length === 0, pushed.join('; '));

    // A focused group's row that scrolls away goes under the column headings, not over them.
    await grid.locator('[tabindex="0"]').focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 12 && !await page.evaluate(() => document.activeElement?.dataset.group === 'ind'); i++) await page.keyboard.press('ArrowUp');
    const leaving = await live.evaluate((el) => {
      const row = el.querySelector('[data-group="ind"]');
      const head = el.querySelector('.datum-table-head');
      const wrong = [];
      let crossed = 0;
      for (let y = 0; y <= el.scrollHeight - el.clientHeight; y += 4) {
        el.scrollTop = y;
        const h = head.getBoundingClientRect();
        const r = row.getBoundingClientRect();
        if (r.top > h.bottom - 6 || r.bottom < h.top) continue;
        crossed += 1;
        if (!head.contains(document.elementFromPoint(h.left + h.width / 2, h.bottom - 4))) wrong.push(y);
      }
      return { focused: document.activeElement === row, crossed, wrong };
    });
    check('table groups: a focused group\'s row that scrolls away goes under the column headings', leaving.focused && leaving.crossed > 0 && leaving.wrong.length === 0, JSON.stringify(leaving));

    // Tab into a table that is scrolled, with nothing selected: its one Tab stop, the first group's row, is drawn stuck; the view goes to its place.
    const narrow = page.locator('[data-table-groups="narrow"]');
    await narrow.scrollIntoViewIfNeeded();
    await narrow.evaluate((el) => {
      el.style.blockSize = '9rem';
      el.insertAdjacentHTML('beforebegin', '<button type="button" data-before-table>Before</button>');
      el.previousElementSibling.focus();
      el.scrollTop = 50;
    });
    const from = await narrow.evaluate((el) => ({ scrollTop: el.scrollTop, selected: el.querySelectorAll('tbody [aria-selected="true"]').length }));
    // Past the headings that sort.
    for (let i = 0; i < 4 && !await page.evaluate(() => document.activeElement?.matches('tbody [role="row"]')); i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(60);
    const entered = await narrow.evaluate((el) => ({ scrollTop: el.scrollTop, group: document.activeElement?.dataset.group ?? null }));
    check('table groups: Tab into a scrolled table with nothing selected goes to the first group\'s row in its place', from.scrollTop > 20 && from.selected === 0 && entered.group === 'cov' && entered.scrollTop === 0, JSON.stringify({ from, entered }));
    // The window loses the focus and gets it back while the group's row is stuck: the place that was read stays.
    const kept = await narrow.evaluate((el) => {
      const row = document.activeElement;
      el.scrollTop = 50;
      const real = document.hasFocus;
      document.hasFocus = () => false;
      row.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      document.hasFocus = real;
      row.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      return { scrollTop: el.scrollTop, visible: row.matches(':focus-visible') };
    });
    check('table groups: the window\'s return to a stuck group\'s row scrolls nothing', kept.scrollTop === 50 && kept.visible, JSON.stringify(kept));
    await narrow.evaluate((el) => { el.style.blockSize = ''; el.previousElementSibling.remove(); });

    // The group as Chromium's accessibility tree has it.
    if (engine === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('DOM.getDocument');
      const tree = await cdp.send('Accessibility.getFullAXTree');
      const named = tree.nodes.filter((n) => n.role?.value === 'rowgroup' && n.name?.value?.startsWith('ATE_')).map((n) => n.name.value);
      const header = tree.nodes.find((n) => n.role?.value === 'rowheader' && n.name?.value?.startsWith('ATE_COV.2'));
      const rowNode = tree.nodes.find((n) => n.role?.value === 'row' && n.name?.value?.startsWith('ATE_COV.2'));
      check('table groups: each group is a row group named by its heading and count, its row a row with one row header',
        named.length >= 4 && named.includes('ATE_COV.2 Analysis of coverage 2 of 4 decided') && !!header && rowNode?.name?.value === 'ATE_COV.2 Analysis of coverage 2 of 4 decided',
        JSON.stringify({ named: named.slice(0, 4), header: header?.name?.value, row: rowNode?.name?.value }));
    } else chromiumOnly(AX_TREE)('table groups: each group is a row group named by its heading and count, its row a row with one row header');
    await page.context().close();

    // The product brings a record of another group into view: below the heading row and its group's row, focus and all else left.
    const comp = await open(hash({ page: 'compositions' }));
    const units = comp.locator('[data-work-units]');
    await units.scrollIntoViewIfNeeded();
    // By the keyboard: a click does not focus a button in WebKit, and the focus is what this reads.
    await units.getByRole('button', { name: 'Show DPT.1-2' }).focus();
    await comp.keyboard.press('Enter');
    await comp.waitForTimeout(100);
    const shown = await units.locator('[data-work-units-table]').evaluate((el) => {
      const box = el.getBoundingClientRect();
      const row = el.querySelector('[data-id="DPT.1-2"]').getBoundingClientRect();
      const group = el.querySelector('[data-group="dpt"]').getBoundingClientRect();
      return { top: row.top - box.top, bottom: row.bottom - box.top, height: el.clientHeight, groupBottom: group.bottom - box.top, selected: el.querySelector('[aria-selected="true"]')?.dataset.id, focus: document.activeElement?.textContent.trim().slice(0, 40) };
    });
    check('table groups: scrollToRow brings a record of another group into view, below its group\'s row, and leaves the focus',
      shown.top >= shown.groupBottom - 0.5 && shown.bottom <= shown.height + 0.5 && shown.selected === 'DPT.1-2' && shown.focus === 'Show DPT.1-2', JSON.stringify(shown));
    await comp.context().close();

    // Right to left: the heading at the right, the count at the left, the columns' ends.
    const rtl = await open(hash({ page: 'components', dir: 'rtl' }));
    const mirrored = await rtl.locator('[data-table-groups="live"]').evaluate((el) => {
      const row = el.querySelector('.datum-table-group');
      const text = row.querySelector('.datum-table-group-text').getBoundingClientRect();
      const count = row.querySelector('.datum-table-group-count').getBoundingClientRect();
      const cells = [...el.querySelector('tbody [role="row"][data-id]').children].map((cell) => cell.getBoundingClientRect());
      return { text: Math.abs(text.right - cells[0].right), count: Math.abs(count.left - cells.at(-1).left), order: count.right < text.left };
    });
    check('table groups: right to left, the heading starts at the right and the count ends at the left', mirrored.text <= 0.5 && mirrored.count <= 0.5 && mirrored.order, JSON.stringify(mirrored));
    await rtl.context().close();

    // Forced colours: the stuck row still covers what passes under it, and its rules are drawn.
    const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    await forced.locator('[data-table-groups="live"]').scrollIntoViewIfNeeded();
    const inForced = await forced.locator('[data-table-groups="live"]').evaluate((el) => {
      el.scrollTop = 60;
      const group = el.querySelector('.datum-table-group');
      const box = group.getBoundingClientRect();
      const style = getComputedStyle(group);
      return { covers: group.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)), background: style.backgroundColor, rule: style.borderBottomWidth, canvas: getComputedStyle(document.documentElement).backgroundColor };
    });
    check('table groups: in forced colours the stuck row covers what passes under it, and keeps its rule',
      inForced.covers && inForced.rule === '1px' && !/, 0\)$|transparent/.test(inForced.background), JSON.stringify(inForced));
    await forced.context().close();

    // 3,000 rows in 60 groups: only those in view are in the page, with the row of the group in view; the keys reach the others.
    const stress = await open(hash({ page: 'components', fixture: 'stress' }));
    const long = stress.locator('[data-table-groups="live"]');
    await long.scrollIntoViewIfNeeded();
    const longGrid = long.getByRole('grid');
    const state = () => long.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const head = el.querySelector('.datum-table-head').getBoundingClientRect();
      const rows = [...el.querySelectorAll('tbody [role="row"]')];
      const active = document.activeElement;
      const r = active.getBoundingClientRect();
      const stuck = [...el.querySelectorAll('.datum-table-group')].filter((g) => g.getBoundingClientRect().top <= head.bottom + 0.5).at(-1);
      // The first record whose top is in view below the stuck row.
      const floor = stuck ? stuck.getBoundingClientRect().bottom : head.bottom;
      const firstInView = rows.find((row) => row.dataset.id && row.getBoundingClientRect().top >= floor - 0.5);
      return {
        rendered: rows.length, bodies: el.querySelectorAll('tbody').length, hidden: el.querySelectorAll('tbody[aria-hidden="true"]').length, count: el.querySelector('table').getAttribute('aria-rowcount'),
        focusedIn: el.contains(active) && active.matches('[role="row"]'), index: active.getAttribute('aria-rowindex'), text: active.textContent.slice(0, 24),
        inView: r.top >= floor - 0.5 && r.bottom <= box.bottom + 0.5, stuck: stuck?.dataset.group ?? null, stuckIndex: stuck?.getAttribute('aria-rowindex') ?? null,
        firstInView: firstInView?.dataset.id ?? null, scrollHeight: el.scrollHeight, scrollTop: el.scrollTop,
        // Rows and spacers leave no gap and do not overlap: each body starts where the one before ends.
        meets: [...el.querySelectorAll('tbody')].every((body, i, all) => i === 0 || Math.abs(body.getBoundingClientRect().top - all[i - 1].getBoundingClientRect().bottom) <= 0.5),
      };
    });
    let now = await state();
    check('long table groups: of 3,000 rows in 60 groups, only those in view and a few beyond are in the page, the rest one hidden body, and it says how many there are',
      now.rendered < 80 && now.count === '3001' && now.hidden === 1 && now.bodies <= 4, JSON.stringify(now));
    await longGrid.locator('[tabindex="0"]').focus();
    await stress.keyboard.press('End');
    await stress.waitForTimeout(150);
    now = await state();
    check('long table groups: End reaches the last row: rendered, focused, row 3,001 of 3,001, in view below its group\'s row',
      now.index === '3001' && now.focusedIn && now.inView && now.stuck === 'g59' && now.meets, JSON.stringify(now));
    const settled = now.scrollHeight;
    // To the middle by the scrollbar: the row of the group in view is in the page, stuck, though its place is far above.
    await long.evaluate((el) => { el.scrollTop = el.scrollHeight * 0.4; });
    await stress.waitForTimeout(150);
    now = await state();
    const groupOfFirst = now.firstInView?.match(/^U(\d+)\./)?.[1];
    check('long table groups: scrolled to the middle, the row of the group in view is stuck under the headings, and the focused row keeps the focus',
      now.stuck !== null && groupOfFirst !== undefined && now.stuck === `g${Number(groupOfFirst) - 1}` && now.focusedIn && now.index === '3001' && now.rendered < 90 && now.meets, JSON.stringify(now));
    await stress.keyboard.press('ArrowUp');
    await stress.waitForTimeout(150);
    now = await state();
    check('long table groups: an arrow key then continues from the focused row, and brings it into view', now.index === '3000' && now.inView && now.focusedIn, JSON.stringify(now));
    await stress.keyboard.press('Home');
    await stress.waitForTimeout(150);
    now = await state();
    check('long table groups: Home reaches the first row, the first group\'s', now.index === '2' && now.text.startsWith('Group 1') && now.scrollTop === 0, JSON.stringify(now));
    // A group's row far away, by PageDown: rows and groups' rows alike.
    for (let i = 0; i < 6; i++) await stress.keyboard.press('PageDown');
    await stress.waitForTimeout(150);
    now = await state();
    check('long table groups: PageDown moves by screenfuls through the groups, and the row is in view', Number(now.index) > 40 && Number(now.index) < 140 && now.inView && now.meets, JSON.stringify(now));
    check('long table groups: the table\'s length is steady once its rows are seen', Math.abs(now.scrollHeight - settled) / settled < 0.02, `${now.scrollHeight} / ${settled}`);
    // A screenful from a group's row whose own records are scrolled out of the page: more than a row, and not past what was in view.
    await stress.keyboard.press('Home');
    await stress.waitForTimeout(150);
    await long.evaluate((el) => { el.scrollTop = 700; });
    await stress.waitForTimeout(150);
    await stress.keyboard.press('PageDown');
    await stress.waitForTimeout(150);
    const paged = await state();
    check('long table groups: PageDown from a group\'s row whose records are out of the page still moves a screenful', Number(paged.index) > 6 && Number(paged.index) < 30 && paged.inView, JSON.stringify(paged));
    // From the first record in view below the stuck row, a screenful down keeps a row in view: none is passed over unseen.
    await stress.keyboard.press('Home');
    await stress.waitForTimeout(150);
    for (let i = 0; i < 8; i++) await stress.keyboard.press('ArrowDown');
    const step = await long.evaluate((el) => {
      const active = document.activeElement;
      const group = active.parentElement.querySelector('.datum-table-group');
      el.scrollTop += active.getBoundingClientRect().top - group.getBoundingClientRect().bottom;
      const box = el.getBoundingClientRect();
      const seen = [...el.querySelectorAll('tbody [data-id]')].filter((row) => row.getBoundingClientRect().bottom <= box.top + el.clientHeight + 0.5);
      return { from: Number(active.getAttribute('aria-rowindex')), last: Number(seen.at(-1).getAttribute('aria-rowindex')) };
    });
    await stress.keyboard.press('PageDown');
    await stress.waitForTimeout(150);
    const to = Number((await state()).index);
    check('long table groups: PageDown from the first record in view stops at one that was in view', to > step.from + 5 && to <= step.last, JSON.stringify({ ...step, to }));
    // Up by screenfuls through a group whose heading wraps: its row is rendered as the record is, and the record is below it.
    // In a page of its own, where no height is known yet.
    const fresh = await open(hash({ page: 'components', fixture: 'stress' }));
    const freshLong = fresh.locator('[data-table-groups="live"]');
    await freshLong.scrollIntoViewIfNeeded();
    await freshLong.getByRole('grid').locator('[tabindex="0"]').focus();
    for (let i = 0; i < 16; i++) await fresh.keyboard.press('PageDown');
    const hidden = [];
    const passed = new Set();
    for (let i = 0; i < 14; i++) {
      await fresh.keyboard.press('PageUp');
      await fresh.waitForTimeout(60);
      const step = await freshLong.evaluate((el) => {
        const active = document.activeElement;
        const group = active.parentElement.querySelector('.datum-table-group');
        const r = active.getBoundingClientRect();
        const top = active === group ? el.querySelector('.datum-table-head').getBoundingClientRect().bottom - 1 : group.getBoundingClientRect().bottom;
        return { index: active.getAttribute('aria-rowindex'), group: group.dataset.group, under: top - r.top, below: r.bottom - el.getBoundingClientRect().bottom };
      });
      passed.add(step.group);
      if (step.under > 0.5 || step.below > 0.5) hidden.push(JSON.stringify(step));
    }
    check('long table groups: PageUp into a group whose heading wraps shows the record below it', hidden.length === 0 && passed.has('g3'), hidden.join('; ') || [...passed].join());
    await fresh.context().close();
    await stress.context().close();
  }

  // Columns that do not fit (#426, decisions/0096): they leave for a second line, and the rest scrolls sideways.
  {
    const page = await open(hash({ page: 'components' }));
    const pane = (name) => page.locator(`[data-table-fit="${name}"]`);
    const frames = (on = page) => on.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    // What is there: the headings and the second line's labels, and whether anything is past the pane's edge.
    const read = (locator) => locator.evaluate((el) => {
      const there = (node) => node.getClientRects().length > 0;
      const edge = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth * (el.getBoundingClientRect().width / el.offsetWidth);
      const headings = [...el.querySelectorAll('.datum-table-heading')].filter(there);
      // Every value of every record, and how often it is drawn: once, in its cell or in the second line under its heading's name.
      const wrong = [];
      const names = Object.fromEntries([...el.querySelectorAll('.datum-table-heading')].map((h) => [h.dataset.column, h.textContent.trim()]));
      for (const row of el.querySelectorAll('tbody [data-id]')) {
        const cells = [...row.querySelectorAll('.datum-table-cell[data-below]')];
        const values = [...row.querySelectorAll('.datum-table-value')].filter(there);
        for (const cell of cells) {
          const label = `${names[cell.dataset.column]}: `;
          const second = values.filter((v) => v.querySelector('.datum-visually-hidden').textContent === label);
          const times = Number(there(cell)) + second.length;
          if (times !== 1 || (second[0] && second[0].querySelector('.datum-table-value-text').textContent !== cell.querySelector('.datum-table-cell-text').textContent)) wrong.push(`${row.dataset.id} ${label}${times}`);
        }
      }
      return {
        headings: headings.map((h) => h.textContent.trim()), second: [...el.querySelector('tbody [data-id]').querySelectorAll('.datum-table-value')].filter(there).map((v) => v.firstElementChild.textContent.trim()),
        over: el.scrollWidth - el.clientWidth, cut: headings.filter((h) => h.getBoundingClientRect().right > edge + 0.5).length, wrong, more: el.querySelector('table').getAttribute('data-more'),
      };
    });
    const at = {};
    for (const name of ['wide', 'medium', 'narrow', 'zoom']) at[name] = await read(pane(name));
    check('table fit: where the columns fit, all are there and there is no second line', at.wide.headings.length === 6 && at.wide.second.length === 0, JSON.stringify(at.wide));
    check('table fit: in a pane of 560px the date and the kind have left, for the second line',
      at.medium.headings.join() === 'Identifier,Name,Size,Status' && at.medium.second.join() === 'Kind:,Updated:', JSON.stringify(at.medium));
    check('table fit: in a pane of 360px the size and the status have too', at.narrow.headings.join() === 'Identifier,Name' && at.narrow.second.join() === 'Kind:,Size:,Status:,Updated:', JSON.stringify(at.narrow));
    check('table fit: at 200 % zoom the table is as in a pane half as wide', at.zoom.headings.join() === 'Identifier,Name' && at.zoom.second.join() === 'Kind:,Size:,Status:,Updated:', JSON.stringify(at.zoom));
    check('table fit: every value is drawn once, in its column or under its heading\'s name', Object.values(at).every((each) => each.wrong.length === 0), JSON.stringify(Object.values(at).map((each) => each.wrong.slice(0, 3))));
    check('table fit: with the least important gone nothing is past the pane\'s edge', Object.values(at).every((each) => each.over <= 0 && each.cut === 0 && each.more === null), JSON.stringify(Object.values(at).map(({ over, cut, more }) => [over, cut, more])));
    // Each step at its own width, 48, 40, 33 and 27rem, and nothing cut on either side of one.
    const steps = [];
    for (const rem of [48, 40, 33, 27]) {
      for (const width of [rem * 16, rem * 16 - 1]) {
        await pane('wide').evaluate((el, px) => { el.style.inlineSize = `${px}px`; }, width);
        await frames();
        const now = await read(pane('wide'));
        steps.push(`${width}:${now.headings.length}${now.over > 0 || now.wrong.length ? ' cut' : ''}`);
      }
    }
    check('table fit: a column leaves at the width the columns up to it need, and not before', steps.join() === '768:6,767:5,640:5,639:4,528:4,527:3,432:3,431:2', steps.join());
    // Text at twice the size is a pane half as wide too.
    await pane('wide').evaluate((el) => { el.style.inlineSize = '860px'; document.documentElement.style.fontSize = '200%'; });
    await frames();
    const larger = await read(pane('wide'));
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await frames();
    check('table fit: with the text at 200 % the columns leave as at a narrow width', larger.headings.join() === 'Identifier,Name' && larger.wrong.length === 0, JSON.stringify(larger));

    // The name in Chromium's accessibility tree: each value once, after its heading's name.
    if (engine === 'chromium') {
      const cdp = await page.context().newCDPSession(page);
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      const names = {};
      for (const name of ['wide', 'narrow']) {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-table-fit="${name}"] [data-id="E1"]` });
        const { nodes } = await cdp.send('Accessibility.queryAXTree', { nodeId });
        names[name] = nodes.filter((n) => !n.ignored && ['rowheader', 'gridcell'].includes(n.role?.value)).map((n) => n.name?.value);
      }
      check('table fit: a screen reader is given each value once, in its cell or after its heading\'s name in the row\'s header',
        names.wide.length === 6 && names.wide[1] === 'Brake test report' && names.narrow.length === 2
        && names.narrow[1].replace(/[\s\u00a0]+/g, ' ').replace(/ :/g, ':') === 'Brake test report Kind: Test report Size: 1 204 kB Status: Passed Updated: 2026-12-03', JSON.stringify(names));
    } else chromiumOnly(AX_TREE)('table fit: a screen reader is given each value once, in its cell or after its heading\'s name in the row\'s header');

    // The headings' keys pass a heading that has left; the sort stays.
    const onHeading = () => page.evaluate(() => document.activeElement?.closest('[role="columnheader"]')?.dataset.column ?? document.activeElement?.tagName);
    await page.keyboard.press('Tab');
    await pane('medium').locator('tbody [tabindex="0"]').focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    const keys = [await onHeading()];
    for (const key of ['End', 'ArrowRight', 'Home', 'End']) { await page.keyboard.press(key); keys.push(await onHeading()); }
    check('table fit: ←, →, Home and End go along the headings that are there', keys.join() === 'name,name,name,id,name', keys.join());

    // The focus in a column that leaves, or in the second line as the column comes back, is not lost.
    const wide = pane('sorted');
    await wide.evaluate((el) => { el.style.inlineSize = '860px'; });
    await frames();
    await wide.getByRole('button', { name: 'Updated' }).click();
    await wide.getByRole('button', { name: 'Updated' }).focus();
    await wide.evaluate((el) => { el.style.inlineSize = '560px'; });
    await frames();
    const heading = await onHeading();
    const order = await wide.evaluate((el) => el.querySelector('tbody [data-id]').dataset.id);
    // The date's sort is offered above the table too, and says the order while the heading is gone.
    const field = page.getByRole('button', { name: /^Updated, oldest first|Sort by/ }).filter({ hasText: 'Updated, oldest first' });
    const said = { shown: await field.count(), headings: (await read(wide)).headings.join() };
    await field.click();
    await page.getByRole('option', { name: 'Updated, newest first' }).click();
    await frames();
    const newest = await wide.evaluate((el) => el.querySelector('tbody [data-id]').dataset.id);
    check('table fit: a column that leaves and sorts is sorted from outside the table, which shows the order while its heading is gone', said.shown === 1 && !said.headings.includes('Updated') && newest === 'E1', JSON.stringify({ said, newest }));
    // Where a heading takes its sort with it and nothing else offers it, the column may not leave (WCAG 1.4.4).
    const lost = await page.evaluate(() => [...document.querySelectorAll('[data-table-fit]:not([data-table-fit="sorted"]) .datum-table-heading[data-below] .datum-table-sort')].length);
    check('table fit: in the other examples no column that sorts may leave', lost === 0, String(lost));
    check('table fit: a heading that leaves with the focus passes it to one that stays, and the sort stays', heading === 'id' && order === 'E4', `${heading} ${order}`);
    const links = pane('links');
    await links.locator('[data-id="E1"]').focus();
    await page.keyboard.press('F2');
    const link = await page.evaluate(() => ({ tag: document.activeElement.tagName, second: !!document.activeElement.closest('.datum-table-second'), seen: document.activeElement.getClientRects().length > 0 }));
    check('table fit: F2 on a row goes to a link in the second line', link.tag === 'A' && link.second && link.seen, JSON.stringify(link));
    await links.evaluate((el) => { el.style.inlineSize = '600px'; });
    await frames();
    const back = await page.evaluate(() => document.activeElement?.dataset?.id ?? document.activeElement?.tagName);
    await page.keyboard.press('F2');
    const cell = await page.evaluate(() => ({ tag: document.activeElement.tagName, cell: document.activeElement.closest('.datum-table-cell')?.dataset.column }));
    await links.evaluate((el) => { el.style.inlineSize = '300px'; });
    await frames();
    const again = await page.evaluate(() => document.activeElement?.dataset?.id ?? document.activeElement?.tagName);
    check('table fit: a link that goes with its column gives the focus to its row, both ways, and F2 finds it where it is now',
      back === 'E1' && cell.tag === 'A' && cell.cell === 'path' && again === 'E1', JSON.stringify({ back, cell, again }));

    // The floor. What is where, from the pane's start.
    const floor = (locator) => locator.evaluate((el) => {
      const table = el.querySelector('table');
      const rtl = getComputedStyle(el).direction === 'rtl';
      const outer = el.getBoundingClientRect();
      const from = outer.left + el.clientLeft;
      const to = from + el.clientWidth;
      const at = (node) => { const r = node.getBoundingClientRect(); return rtl ? { start: Math.round(to - r.right), end: Math.round(to - r.left) } : { start: Math.round(r.left - from), end: Math.round(r.right - from) }; };
      const name = el.querySelector('tbody [data-pin]');
      const box = name.getBoundingClientRect();
      const x = rtl ? to - 4 : from + 4;
      const over = document.elementFromPoint(x, box.top + 6);
      const sign = getComputedStyle(table.querySelector('thead'), '::after');
      const rule = getComputedStyle(name, '::after');
      const head = el.querySelector('.datum-table-heading[data-pin]');
      return {
        more: table.getAttribute('data-more'), pinned: table.hasAttribute('data-pinned'), scrolled: Math.abs(Math.round(el.scrollLeft)), room: el.clientWidth,
        name: at(name), head: at(head), covers: name.contains(over), opaque: !/, 0\)$|transparent/.test(getComputedStyle(name).backgroundColor),
        sign: sign.content !== 'none' && sign.position === 'sticky', rule: rule.content === 'none' ? 0 : parseFloat(rule.borderInlineEndWidth),
        groups: [...el.querySelectorAll('.datum-table-group')].map((g) => ({ text: at(g.querySelector('.datum-table-group-text')).start, count: at(g.querySelector('.datum-table-group-count')).end })),
      };
    });
    const slide = async (locator, to) => {
      await locator.evaluate((el, x) => { el.scrollLeft = (getComputedStyle(el).direction === 'rtl' ? -1 : 1) * (x === 'end' ? el.scrollWidth : x); }, to);
      await page.waitForTimeout(80);
      return floor(locator);
    };
    const scroll = pane('scroll');
    await scroll.scrollIntoViewIfNeeded();
    const rest = await slide(scroll, 0);
    const mid = await slide(scroll, 110);
    const end = await slide(scroll, 'end');
    check('table fit: while more columns lie to the end a chevron in the heading row says so, and at the end it goes', rest.more === 'end' && rest.sign && mid.more === 'start end' && mid.sign && end.more === 'start' && !end.sign, JSON.stringify([rest, mid, end]));
    check('table fit: the name\'s column stays at the pane\'s start, heading and cells, over what passes under it',
      [mid, end].every((each) => each.pinned && each.name.start === 0 && each.head.start === 0 && each.covers && each.opaque) && rest.name.start > 0, JSON.stringify([rest, mid, end]));
    check('table fit: a 1px rule at the name\'s end once scrolled, and none before', rest.rule === 0 && mid.rule === 1 && end.rule === 1, JSON.stringify([rest.rule, mid.rule, end.rule]));
    // The room after the name (#437): 8px to the rule, out of the gap, so its text has the width it has unpinned.
    await slide(scroll, 110);
    const gap = await scroll.evaluate((el) => {
      const table = el.querySelector('table');
      const cells = [...el.querySelectorAll('[data-pin]')];
      const text = (cell) => { const s = getComputedStyle(cell); return cell.getBoundingClientRect().width - parseFloat(s.paddingInlineStart) - parseFloat(s.paddingInlineEnd); };
      const room = cells.map((cell) => parseFloat(getComputedStyle(cell).paddingInlineEnd));
      const stuck = cells.map(text);
      const rows = [...el.querySelectorAll('tr')].map((row) => row.offsetHeight);
      table.removeAttribute('data-pinned');
      const free = cells.map(text);
      const same = [...el.querySelectorAll('tr')].every((row, i) => row.offsetHeight === rows[i]);
      table.setAttribute('data-pinned', '');
      return { room: [...new Set(room)], moved: Math.max(...stuck.map((width, i) => Math.abs(width - free[i]))), same };
    });
    check('table fit: 8px stand between the name\'s text and the rule at its end, and its text and rows are as they were', gap.room.join() === '8' && gap.moved < 0.1 && gap.same, JSON.stringify(gap));
    // A heading row made taller, as by a heading that wraps: the name's heading is stretched to cover what passes under it.
    const level = await scroll.evaluate((el) => {
      const other = el.querySelector('.datum-table-heading[data-column="date"]');
      other.style.paddingBlockEnd = '40px';
      const tops = [...el.querySelectorAll('.datum-table-sort')].map((button) => {
        const text = document.createRange();
        text.selectNodeContents(button.firstChild);
        return Math.round(text.getBoundingClientRect().top - el.getBoundingClientRect().top);
      });
      other.style.paddingBlockEnd = '';
      return tops;
    });
    check('table fit: where a heading wraps, the name\'s heading stays level with the rest', level.length > 2 && new Set(level).size === 1, level.join());
    // The keys: a row's arrows keep the place sideways, → scrolls it as any region, and a heading stops clear of the name and the chevron.
    await slide(scroll, 110);
    await scroll.locator('tbody [tabindex="0"]').evaluate((row) => row.focus({ preventScroll: true }));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const kept = (await floor(scroll)).scrolled;
    await slide(scroll, 0);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    const pressed = (await floor(scroll)).scrolled;
    check('table fit: ↑ and ↓ keep the place sideways, and → on a row scrolls the pane', kept === 110 && pressed > 20, `${kept} ${pressed}`);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    const clear = async () => scroll.evaluate((el) => {
      const r = document.activeElement.getBoundingClientRect();
      const name = el.querySelector('.datum-table-heading[data-pin]');
      const left = el.getBoundingClientRect().left;
      const stuck = Math.abs(name.getBoundingClientRect().left - left) < 1 && !name.contains(document.activeElement);
      const from = stuck ? name.getBoundingClientRect().right : left;
      // The chevron's room, while there is one.
      const edge = left + el.clientWidth - (el.querySelector('table').matches('[data-more~="end"]') ? 24 : 0);
      const mids = [r.left + 3, r.right - 3].map((x) => document.elementFromPoint(x, r.top + r.height / 2));
      return { column: document.activeElement.closest('th').dataset.column, seen: mids.every((node) => document.activeElement.contains(node)), clear: r.left >= from - 0.5 && r.right <= edge + 0.5 };
    });
    const stops = [];
    // From where the last heading is partly in view, which a browser's own focus leaves cut.
    await slide(scroll, 120);
    for (const key of ['End', 'Home']) { await page.keyboard.press(key); await page.waitForTimeout(400); stops.push(await clear()); }
    check('table fit: a heading reached by the keys is whole, clear of the name\'s column and of the chevron', stops.map((stop) => stop.column).join() === 'date,id' && stops.every((stop) => stop.seen && stop.clear), JSON.stringify(stops));

    // Focus, selection and layers under a sideways scroll.
    await page.keyboard.press('ArrowDown');
    await slide(scroll, 110);
    const layers = await scroll.evaluate(() => {
      const row = document.activeElement;
      const name = row.querySelector('[data-pin]');
      const ring = getComputedStyle(row, '::after');
      const start = getComputedStyle(name, '::before');
      return { focused: row.matches('[role="row"]:focus-visible'), ring: `${ring.outlineStyle} ${ring.outlineWidth}`, over: Number(ring.zIndex) > Number(getComputedStyle(name).zIndex), start: start.borderInlineStartWidth, same: start.borderInlineStartColor === ring.outlineColor,
        selected: getComputedStyle(name).backgroundColor === getComputedStyle(row).backgroundColor, layer: getComputedStyle(row.parentElement).isolation };
    });
    check('table fit: the focused row\'s ring is drawn over the name\'s cell and closed at the pane\'s start, on the selected surface',
      layers.focused && layers.ring === 'solid 2px' && layers.over && layers.start === '2px' && layers.same && layers.selected && layers.layer === 'isolate', JSON.stringify(layers));

    // The pointer on the selected row: it keeps its surface, and so does the name's cell.
    await scroll.locator('[aria-selected="true"] [data-pin]').hover();
    const under = await scroll.locator('[aria-selected="true"]').evaluate((row) => ({ hover: row.matches(':hover'), pinned: row.closest('table').hasAttribute('data-pinned'), name: getComputedStyle(row.querySelector('[data-pin]')).backgroundColor, row: getComputedStyle(row).backgroundColor }));
    check('table fit: the name\'s cell of a selected row keeps the row\'s surface under the pointer', under.hover && under.pinned && under.name === under.row, JSON.stringify(under));
    await page.mouse.move(0, 0);
    // At widths about where the name is let go, it stays or it does not: scrolling does not change it.
    const flips = [];
    for (const width of [284, 288, 292, 296, 300, 304]) {
      await scroll.evaluate((el, w) => { el.style.inlineSize = `${w}px`; el.scrollLeft = 0; }, width);
      await frames();
      const states = new Set();
      for (const to of [20, 40, 60, 80]) {
        await slide(scroll, to);
        states.add(await scroll.locator('table').evaluate((table) => table.hasAttribute('data-pinned')));
      }
      flips.push([width, [...states].join('/')]);
    }
    check('table fit: a narrow pane keeps the name or lets it go, and scrolling does not flip it', flips.every(([, s]) => !s.includes('/')) && new Set(flips.map(([, s]) => s)).size === 2, JSON.stringify(flips));
    await scroll.evaluate((el) => { el.style.inlineSize = '560px'; el.scrollLeft = 0; });
    await frames();
    // A cut cell out of the pane: the focused row's tooltip stands under the name, in the pane, with the heading's name.
    const cutPane = page.locator('[data-table-demo="live"]');
    await cutPane.scrollIntoViewIfNeeded();
    const was = await cutPane.evaluate((el) => { const before = el.style.inlineSize; el.style.inlineSize = '330px'; el.scrollLeft = 0; return before; });
    await frames();
    await cutPane.locator('tbody [tabindex="0"]').focus();
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
    const cutTip = page.locator('.datum-tooltip:not(.wb-beside-chosen *)').filter({ hasText: 'Location: ' });
    const tipSeen = await cutTip.first().waitFor({ timeout: 3000 }).then(() => true, () => false);
    const tipAt = tipSeen ? await cutTip.first().boundingBox() : null;
    const paneAt = await cutPane.boundingBox();
    check('table fit: a cut cell that is out of the pane has its tooltip under the name, with its heading\'s name', tipSeen && tipAt.x >= paneAt.x - 1 && tipAt.x < paneAt.x + paneAt.width, JSON.stringify({ tipSeen, tipAt, paneAt }));
    await page.keyboard.press('Escape');
    await cutPane.evaluate((el, before) => { el.style.inlineSize = before; }, was);

    // Groups: the heading and its count stay in the pane, over the name's cell, and the head over all.
    const groups = pane('groups');
    await groups.scrollIntoViewIfNeeded();
    const inPane = [];
    for (const to of [0, 90, 'end']) {
      const now = await slide(groups, to);
      inPane.push(now.groups.every((g) => g.text === 12 && g.count === now.room - 12) ? 'in' : JSON.stringify(now.groups));
    }
    check('table fit: under a sideways scroll a group\'s heading and its count stay in the pane', inPane.join() === 'in,in,in', inPane.join());
    const stacked = await groups.evaluate((el) => {
      el.scrollLeft = 90;
      const wrong = [];
      for (let top = 0; top <= el.scrollHeight - el.clientHeight; top += 7) {
        el.scrollTop = top;
        const left = el.getBoundingClientRect().left;
        const head = el.querySelector('thead');
        const line = head.getBoundingClientRect();
        for (const x of [6, 30, 206, 300]) {
          if (!head.contains(document.elementFromPoint(left + x, line.top + line.height / 2))) wrong.push(`head ${top} ${x}`);
          const stuck = [...el.querySelectorAll('.datum-table-group')].filter((g) => g.getBoundingClientRect().top <= line.bottom + 0.5).at(-1);
          const r = stuck.getBoundingClientRect();
          const y = Math.min(r.bottom, r.top + r.height / 2);
          if (y > line.bottom && !stuck.contains(document.elementFromPoint(left + x, y))) wrong.push(`group ${top} ${x}`);
        }
      }
      return wrong;
    });
    check('table fit: the headings are over a group\'s row, and a group\'s row over the name\'s cells that pass under it', stacked.length === 0, stacked.slice(0, 6).join('; '));

    // A long table: rows change height as columns leave, and the focused row and the keys hold.
    const stress = await open(hash({ page: 'components', fixture: 'stress' }));
    const long = stress.locator('[data-table-fit="wide"]');
    await long.scrollIntoViewIfNeeded();
    await stress.keyboard.press('Tab');
    await long.locator('tbody [tabindex="0"]').focus();
    await stress.keyboard.press('PageDown');
    await stress.keyboard.press('PageDown');
    const state = () => long.evaluate((el) => {
      const rows = [...el.querySelectorAll('tbody > tr')];
      const active = document.activeElement;
      const r = active.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const records = rows.filter((row) => row.dataset.id);
      const first = records.find((row) => row.getBoundingClientRect().bottom > box.top + 30);
      return { index: Number(active.getAttribute('aria-rowindex')), row: active.matches('[role="row"]'), rendered: records.length, second: active.querySelectorAll('.datum-table-value').length,
        // WebKit scrolls by whole pixels, so a row brought to an edge is less than one past it.
        inView: r.top > el.querySelector('thead').getBoundingClientRect().bottom - 1 && r.bottom < box.top + el.clientHeight + 1,
        past: [el.querySelector('thead').getBoundingClientRect().bottom - r.top, r.bottom - box.top - el.clientHeight].map((n) => Math.round(n * 100) / 100), height: Math.round(first?.getBoundingClientRect().height ?? 0), total: el.scrollHeight,
        meets: rows.every((row, i) => i === 0 || Math.abs(row.getBoundingClientRect().top - rows[i - 1].getBoundingClientRect().bottom) <= 0.5),
        blank: !first || first.getBoundingClientRect().top > box.top + 80 };
    });
    const before = await state();
    // Where the first row drawn is, each time the table has just brought the focused row back: the browser may paint then.
    await long.evaluate((el) => {
      const own = Element.prototype.scrollIntoView;
      window.drawnFrom = { gaps: [], end: () => { Element.prototype.scrollIntoView = own; } };
      Element.prototype.scrollIntoView = function scrollIntoView(...args) {
        own.apply(this, args);
        queueMicrotask(() => {
          const top = el.getBoundingClientRect().top;
          const first = [...el.querySelectorAll('tbody > tr')].find((row) => row.dataset.id && row.getBoundingClientRect().bottom > top + 30);
          window.drawnFrom.gaps.push(first ? Math.round(first.getBoundingClientRect().top - top) : 9999);
        });
      };
      el.style.inlineSize = '360px';
    });
    await stress.waitForTimeout(200);
    const after = await state();
    const gaps = await long.evaluate(() => { window.drawnFrom.end(); return window.drawnFrom.gaps; });
    check('long table fit: as the focused row is brought back, the rows round it are drawn before the browser can paint', gaps.length > 0 && gaps.every((gap) => gap <= 80), JSON.stringify(gaps));
    await stress.keyboard.press('ArrowDown');
    await stress.waitForTimeout(100);
    const on = await state();
    await stress.keyboard.press('End');
    await stress.waitForTimeout(200);
    const last = await state();
    check('long table fit: as columns leave the rows grow, and the focused row keeps the focus and stays in view, with no gap between rows',
      after.index === before.index && after.row && after.height > before.height && after.total > before.total * 1.3 && after.meets && after.inView && !after.blank && after.rendered < 60, JSON.stringify({ before, after }));
    check('long table fit: ↓ then goes on from it and End reaches the last row, in view', on.index === before.index + 1 && on.inView && last.index === 3001 && last.inView && last.meets, JSON.stringify({ on, last }));
    // Scrolled at once after a key, by the scrollbar: the row the key went to is let go.
    await stress.keyboard.press('Home');
    await stress.keyboard.press('End');
    await long.evaluate((el) => new Promise((done) => requestAnimationFrame(() => { el.scrollTop = 4000; done(); })));
    await stress.waitForTimeout(400);
    const free = await long.evaluate((el) => el.scrollTop);
    check('long table fit: a scroll right after a key is not undone', Math.abs(free - 4000) < 2000, String(free));
    // A focused row the person has scrolled away from is left there when the width changes.
    await long.evaluate((el) => { el.style.inlineSize = '860px'; });
    await stress.waitForTimeout(400);
    const far = await long.evaluate((el) => ({ index: document.activeElement.getAttribute('aria-rowindex'), top: el.scrollTop, end: el.scrollHeight - el.clientHeight }));
    check('long table fit: a new width does not bring back a focused row that was scrolled away from', far.index === '3001' && far.top < far.end / 2, JSON.stringify(far));
    // A scroll's event can come after a new width has moved the rows: the focused row was in view, and stays so.
    await stress.keyboard.press('Home');
    await stress.keyboard.press('PageDown');
    await stress.keyboard.press('PageDown');
    await stress.waitForTimeout(400);
    const held = await state();
    await long.evaluate((el) => { el.style.inlineSize = '360px'; el.getBoundingClientRect(); el.dispatchEvent(new Event('scroll')); });
    await stress.waitForTimeout(400);
    const late = await state();
    check('long table fit: a scroll event that comes after the new width does not lose the focused row', held.inView && late.index === held.index && late.height > held.height && late.inView, JSON.stringify({ held, late }));
    // Near the end, the table gets shorter as its rows are measured, and the browser moves the pane back to the new end.
    const ends = [];
    for (const ups of [1, 2, 4]) {
      await long.evaluate((el) => { el.style.inlineSize = '860px'; });
      await stress.waitForTimeout(300);
      await stress.keyboard.press('End');
      for (let i = 0; i < ups; i++) await stress.keyboard.press('PageUp');
      await stress.waitForTimeout(300);
      const from = await state();
      await long.evaluate((el) => { el.style.inlineSize = '360px'; });
      await stress.waitForTimeout(600);
      const to = await state();
      ends.push({ from: from.index, to: to.index, was: from.inView, inView: to.inView, past: to.past, blank: to.blank });
    }
    check('long table fit: near the end too, the focused row stays in view as columns leave', ends.every((e) => e.from === e.to && e.was && e.inView && !e.blank), JSON.stringify(ends));
    await stress.context().close();

    // Right to left, and forced colours.
    const rtl = await open(hash({ page: 'components', dir: 'rtl' }));
    const other = rtl.locator('[data-table-fit="scroll"]');
    await other.scrollIntoViewIfNeeded();
    await other.evaluate((el) => { el.scrollLeft = -110; });
    const inGroups = rtl.locator('[data-table-fit="groups"]');
    await inGroups.evaluate((el) => { el.scrollLeft = -90; });
    await rtl.waitForTimeout(80);
    const mirrored = await floor(other);
    // The groups' pane may have its scrollbar at the left, which is not part of the room.
    const mirroredGroups = await inGroups.evaluate((el) => {
      const from = el.getBoundingClientRect().left + el.clientLeft;
      return [...el.querySelectorAll('.datum-table-group')].map((g) => [Math.round(from + el.clientWidth - g.querySelector('.datum-table-group-text').getBoundingClientRect().right), Math.round(g.querySelector('.datum-table-group-count').getBoundingClientRect().left - from)].join());
    });
    check('table fit: right to left, the name stays at the right, and a group\'s heading and count in the pane',
      mirrored.more === 'start end' && mirrored.name.start === 0 && mirrored.covers && mirrored.sign && mirrored.rule === 1 && mirroredGroups.every((each) => each === '12,12'), JSON.stringify({ mirrored, mirroredGroups }));
    await rtl.context().close();
    const forced = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const drawn = forced.locator('[data-table-fit="scroll"]');
    await drawn.scrollIntoViewIfNeeded();
    await drawn.evaluate((el) => { el.scrollLeft = 110; });
    await forced.waitForTimeout(80);
    const colours = await drawn.evaluate((el) => {
      const row = el.querySelector('tbody [aria-selected="true"]');
      const sign = getComputedStyle(el.querySelector('thead'), '::after');
      const outline = getComputedStyle(row, '::after');
      return { sign: sign.backgroundColor, ground: getComputedStyle(el.querySelector('thead'), '::before').backgroundColor, outline: `${outline.outlineStyle} ${outline.outlineWidth}`, start: getComputedStyle(row.querySelector('[data-pin]'), '::before').borderInlineStartWidth,
        rule: getComputedStyle(row.querySelector('[data-pin]'), '::after').borderInlineEndWidth };
    });
    check('table fit: in forced colours the chevron, the rule and the selected row\'s outline are drawn over the name\'s cell',
      colours.sign !== colours.ground && colours.outline === 'solid 2px' && colours.start === '2px' && colours.rule === '1px', JSON.stringify(colours));
    await forced.context().close();
    await page.context().close();
  }
}
