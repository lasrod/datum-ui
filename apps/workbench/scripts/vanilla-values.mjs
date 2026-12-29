// Plain-HTML checks of values, trees, tables and lists, run by vanilla.mjs in its order (#390).

// A row action (decisions/0067): the "⋯" after the list, on the selected row, next in the Tab order, its menu by keyboard.
export async function rowActionChecks({ page, check }) {
  const saved = page.getByRole('listbox', { name: 'Saved places' });
  const action = page.locator('#saved-action');
  const centred = () => page.evaluate(() => {
    const row = document.querySelector('#saved-places [aria-selected="true"]').getBoundingClientRect();
    const button = document.querySelector('#saved-action').getBoundingClientRect();
    return Math.abs((button.top + button.height / 2) - (row.top + row.height / 2));
  });
  await saved.getByRole('option', { name: 'Shibuya station area' }).focus();
  await page.keyboard.press('Tab');
  check('vanilla row action: Tab goes from the list to the selected row\'s action, named for the row, centred on it',
    (await page.evaluate(() => document.activeElement?.id)) === 'saved-action'
    && (await action.getAttribute('aria-label')) === 'Actions for Shibuya station area' && (await centred()) <= 0.5);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowDown');
  check('vanilla row action: it moves to the row the arrows choose, and its name with it',
    (await action.getAttribute('aria-label')) === 'Actions for Shinjuku west exit' && (await centred()) <= 0.5, String(await centred()));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const opened = await page.evaluate(() => ({
    expanded: document.querySelector('#saved-action').getAttribute('aria-expanded'),
    first: document.activeElement?.textContent?.trim(),
    marked: document.querySelector('#saved-places [aria-selected="true"]').hasAttribute('data-context-target'),
    name: document.querySelector('#saved-menu [role="menu"]').getAttribute('aria-label'),
  }));
  check('vanilla row action: Enter opens its menu, named for the row, on its first item, and marks the row',
    opened.expanded === 'true' && opened.first === 'Go to this place' && opened.marked && opened.name === 'Actions for Shinjuku west exit', JSON.stringify(opened));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('vanilla row action: Escape closes it, back on the action, and the row is no longer marked',
    (await page.evaluate(() => document.activeElement?.id)) === 'saved-action' && (await action.getAttribute('aria-expanded')) === 'false'
    && !(await page.evaluate(() => document.querySelector('#saved-places [data-context-target]'))));
  // Back as it was, for the checks after these.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowUp');
  await page.evaluate(() => document.activeElement?.blur());
}

export async function valueChecks({ page, check }) {
  const field = page.getByRole('spinbutton', { name: 'Altitude' });
  check('a plain input gets the quantity role and range', (await field.getAttribute('aria-valuemin')) === '120');
  check('it reads in the display form at rest', (await field.inputValue()) === '1 240', await field.inputValue());
  await field.focus();
  check('it opens as plain text', (await field.inputValue()) === '1240', await field.inputValue());
  await page.keyboard.press('ArrowUp');
  check('arrow keys step by the definition', (await field.inputValue()) === '1250', await field.inputValue());
  await page.keyboard.press('Control+A');
  await page.keyboard.type('1,5');
  check('a comma is refused, with words', (await page.locator('#alt-message').textContent()).includes('Use a point'));
  await page.keyboard.press('Control+A');
  await page.keyboard.type('５００');
  await field.blur();
  check('a full-width entry is understood, and formatted on blur', (await field.inputValue()) === '500', await field.inputValue());
  check('the message clears', await page.locator('#alt-message').isHidden());
  await field.focus();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('10');
  await field.blur();
  check('out of range is refused on blur', (await field.getAttribute('aria-invalid')) === 'true' && (await page.locator('#alt-message').textContent()).includes('120 m or more'));
  check('a refused entry stays as typed', (await field.inputValue()) === '10');

  const coordinates = await page.evaluate(() => [...document.querySelectorAll('.datum-property-row')].map((row) => {
    const input = row.querySelector('.datum-quantity-input');
    const value = row.querySelector('.datum-quantity-value');
    const unit = row.querySelector('.datum-quantity-unit');
    return { end: (input ?? value).getBoundingClientRect().right, unit: unit.getBoundingClientRect().x };
  }));
  const spread = (list) => Math.max(...list) - Math.min(...list);
  check('read-only and editable values share an end', spread(coordinates.map((c) => c.end)) <= 0.5);
  check('units share a start', spread(coordinates.map((c) => c.unit)) <= 0.5);

  const plot = page.getByRole('slider', { name: 'Frame time' });
  const box = await plot.boundingBox();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
  // Waits for the state, not for a time: how long it takes depends on how busy the machine is (#106).
  const contextIs = (state) => page.waitForFunction((s) => document.querySelector('#frame-context')?.dataset.state === s, state, { timeout: 2000 }).then(() => true, () => false);
  check('the chart says when a reading is inspected', await contextIs('inspected'));
  await page.mouse.move(10, 10);
  check('and when it is the latest again', await contextIs('latest'));

  // A row's part (decisions/0068): drawn from plain markup, in the row's indent, from the parent's mark column.
  const part = await page.evaluate(() => {
    const row = document.querySelector('[role="tree"] [data-part="selected"]');
    const box = row.querySelector('.datum-tree-part').getBoundingClientRect();
    const toggle = row.querySelector('.datum-tree-toggle').getBoundingClientRect();
    const r = row.getBoundingClientRect();
    return { width: box.width, height: box.height, rowHeight: r.height, start: toggle.x - box.x, elbow: getComputedStyle(row.querySelector('.datum-tree-part'), '::before').display };
  });
  check('a tree row\'s selected part draws its elbow in the row\'s indent, one step back and the row tall',
    part.elbow === 'block' && part.width === 32 && part.start === 16 && Math.abs(part.height - part.rowHeight) < 0.5, JSON.stringify(part));
  const indents = await page.evaluate(() => [...document.querySelectorAll('[role="tree"] [role="treeitem"]')]
    .map((row) => [Number(row.getAttribute('aria-level')), row.querySelector('.datum-tree-toggle').getBoundingClientRect().x]));
  const step = (level) => indents.find(([l]) => l === level)[1] - indents.find(([l]) => l === level - 1)[1];
  check('a tree indents by one step per level, past level 4 too', [2, 3, 4, 5].every((l) => Math.abs(step(l) - 16) <= 0.5),
    indents.map(([l, x]) => `${l}:${x}`).join(' '));
  check('a branch has a mark and a leaf has none', await page.evaluate(() => {
    const mark = (el) => getComputedStyle(el.querySelector('.datum-tree-toggle'), '::before').content;
    const rows = [...document.querySelectorAll('[role="treeitem"]')];
    return rows.every((row) => (mark(row) !== 'none') === row.hasAttribute('aria-expanded'));
  }));
  // The table in plain HTML: every row, the heading row too, has the same columns, from the
  // one custom property; the sort buttons are Tab stops with no script.
  const columns = await page.evaluate(() => [...document.querySelectorAll('#sources [role="row"]')]
    .map((row) => [...row.children].map((cell) => Math.round(cell.getBoundingClientRect().x * 2) / 2)));
  check('a table\'s columns start at one x in every row, the heading row too',
    columns.every((xs) => xs.every((x, i) => x === columns[0][i])), JSON.stringify(columns));
  check('a table\'s selected row has its edge', await page.evaluate(() =>
    getComputedStyle(document.querySelector('#sources [aria-selected="true"]')).boxShadow.includes('inset')));
  check('a table\'s path truncates on one line', await page.evaluate(() => {
    const text = document.querySelector('#sources [aria-selected="true"] [data-truncate] .datum-table-cell-text');
    return text.scrollWidth > text.clientWidth && getComputedStyle(text).whiteSpace === 'nowrap';
  }));
  // A list in a cell (#261): its items a list, the references in one column with and without a mark.
  check('a table\'s list in a cell: items a screen reader counts, references at one x', await page.evaluate(() => {
    const list = document.querySelector('#sources .datum-table-list');
    const items = [...list.querySelectorAll(':scope > [role="listitem"]')];
    const xs = items.map((item) => item.querySelector('.datum-reference').getBoundingClientRect().left);
    return list.getAttribute('role') === 'list' && items.length === 2 && Math.abs(xs[0] - xs[1]) < 0.5;
  }));
  check('a table\'s sort buttons are Tab stops without script', await page.evaluate(() =>
    [...document.querySelectorAll('#sources .datum-table-sort')].every((button) => button.tabIndex === 0)));
}

// The choice field's options are named by the code they show, then the language, as React's are (WCAG 2.5.3).
export async function choiceAndDisclosureChecks({ page, check }) {
  check('plain HTML choice field: each option\'s name starts with the code it shows: "JA Japanese", "EN English"',
    (await page.getByRole('radio', { name: 'JA Japanese', exact: true }).count()) === 1
    && (await page.getByRole('radio', { name: 'EN English', exact: true }).count()) === 1,
    JSON.stringify(await page.locator('#place-name-field input[type="radio"]').evaluateAll((inputs) => inputs.map((i) => i.labels[0]?.textContent))));

  // A list whose items unfold, and a document in it, work with no script (decisions/0078, 0079).
  {
    const row = page.locator('#sources summary').first();
    await row.focus();
    await page.keyboard.press('Enter');
    const opened = await row.evaluate((el) => el.parentElement.open);
    await page.keyboard.press('Tab');
    const reached = await page.evaluate(() => document.activeElement.matches('#sources .datum-document-block'));
    await row.focus();
    await page.keyboard.press('Space');
    check('plain HTML disclosure list: Enter opens a row, Tab reaches its document, Space closes it',
      opened && reached && !(await row.evaluate((el) => el.parentElement.open)), JSON.stringify({ opened, reached }));
  }
}
