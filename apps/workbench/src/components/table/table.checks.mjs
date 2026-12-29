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
}
