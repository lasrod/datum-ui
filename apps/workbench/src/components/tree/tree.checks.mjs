// The Tree's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function treeChecks({ open, hash, studio, check, active, box, windowState, longestTask }) {
  // Outliner tree
  {
    const page = await open(studio);
    await page.getByRole('radio', { name: 'Road' }).check({ force: true });
    const lane = page.getByRole('treeitem', { name: /^Lane −1/ });
    const road = page.getByRole('treeitem', { name: /^road_0412/ });
    await lane.click();
    check('tree: a child row is one level deeper', (await lane.getAttribute('aria-level')) === '2');
    await page.keyboard.press('ArrowLeft');
    check('tree: Left on a child moves to its parent, and selects it', (await road.getAttribute('aria-selected')) === 'true' && await road.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('ArrowLeft');
    check('tree: Left on an open branch closes it', (await road.getAttribute('aria-expanded')) === 'false' && (await lane.count()) === 0);
    await page.keyboard.press('ArrowRight');
    check('tree: Right opens it again', (await road.getAttribute('aria-expanded')) === 'true');
    await lane.click();
    await road.locator('.datum-tree-toggle').click();
    check('tree: closing over the focused row moves focus to the branch, not <body>', await road.evaluate((el) => el === document.activeElement), await active(page));
    check('tree: the mark toggles without selecting', (await road.getAttribute('aria-selected')) === 'false');
    const target = await road.locator('.datum-tree-toggle').evaluate((el) => {
      const r = el.getBoundingClientRect();
      const after = getComputedStyle(el, '::after');
      return { width: r.width - 2 * parseFloat(after.insetInlineStart), height: r.height - 2 * parseFloat(after.insetBlockStart) };
    });
    check('tree: the mark is a 24px target', target.width >= 24 && target.height >= 24, JSON.stringify(target));
    await page.context().close();
  }

  // A long tree: 5,010 rows, only those in view rendered (decisions/0043)
  {
    const page = await open(hash({ page: 'components', fixture: 'stress' }));
    const tree = page.getByRole('tree', { name: 'Storyboard' });
    await tree.scrollIntoViewIfNeeded();
    const first = await windowState(tree);
    check('long tree: of 5,010 rows, only those in view and a few beyond are in the page', first.rendered <= first.most, `${first.rendered} rendered, at most ${first.most}`);
    check('long tree: its scroller is as tall as every row, so the scrollbar says where the view is', Math.abs(first.scrollHeight - (5010 * first.row + 8)) <= first.row, `${first.scrollHeight} px for rows of ${first.row} px`);
    await tree.locator('[role="treeitem"][tabindex="0"]').focus();
    const times = {};
    times.key = await longestTask(page, () => page.keyboard.press('ArrowDown'));
    times.end = await longestTask(page, () => page.keyboard.press('End'));
    let state = await windowState(tree);
    check('long tree: End reaches the last row: rendered, focused and in view', state.text.startsWith('Event 10.10.49') && state.focusedIn && state.inView, JSON.stringify(state));
    await page.keyboard.press('Home');
    state = await windowState(tree);
    check('long tree: Home returns to the first row, in view', state.text.startsWith('Act 1') && state.inView, JSON.stringify(state));
    // Typing a name reaches a row 500 rows on, far out of view.
    times.typeahead = await longestTask(page, () => page.keyboard.press('a'));
    state = await windowState(tree);
    check('long tree: typing a name reaches a row far out of view, and brings it into view', state.text.startsWith('Act 2') && state.inView, JSON.stringify(state));
    times.collapse = await longestTask(page, () => page.keyboard.press('ArrowLeft'));
    const closed = await page.evaluate(() => document.activeElement.getAttribute('aria-expanded'));
    times.expand = await longestTask(page, () => page.keyboard.press('ArrowRight'));
    state = await windowState(tree);
    check('long tree: closing and opening a branch of 490 rows keeps the focus on it', closed === 'false' && state.text.startsWith('Act 2') && state.focusedIn
      && await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')) === 'true', JSON.stringify(state));
    // Scrolled away with the wheel, the focused row stays in the page with the focus; an arrow key
    // continues from it and brings the next row into view.
    await tree.hover();
    await page.mouse.wheel(0, 30000);
    await page.waitForTimeout(300);
    state = await windowState(tree);
    check('long tree: scrolled away, the focused row stays in the page and keeps the focus', state.text.startsWith('Act 2') && state.focusedIn && !state.inView && state.rendered <= state.most, JSON.stringify(state));
    // The rendered rows are a tree of their own: each follows its parent, so an engine that takes a
    // flat tree's parent from the nearest earlier row of a lower level gets it right.
    const orphans = await tree.evaluate((ul) => {
      const rows = [...ul.querySelectorAll(':scope > [role="treeitem"]')];
      const parent = (value) => value.match(/^(a\d+m\d+)e/)?.[1] ?? value.match(/^(a\d+)m/)?.[1] ?? null;
      return rows.flatMap((row, i) => {
        const level = Number(row.getAttribute('aria-level'));
        const before = rows.slice(0, i).reverse().find((r) => Number(r.getAttribute('aria-level')) < level);
        return (before?.dataset.value ?? null) === parent(row.dataset.value) ? [] : [row.dataset.value];
      });
    });
    check('long tree: every rendered row follows its parent, and so do the kept rows', orphans.length === 0, orphans.slice(0, 5).join(', '));
    await page.keyboard.press('ArrowDown');
    state = await windowState(tree);
    check('long tree: an arrow key then continues from the focused row, and brings it into view', state.text.startsWith('Maneuver 2.1') && state.inView, JSON.stringify(state));
    const bar = page.locator('[data-tree-stress]');
    times.rename = await longestTask(page, () => bar.getByRole('button', { name: 'Rename the selected row' }).click());
    const renamed = await tree.getByRole('treeitem', { name: /^Maneuver 2\.1 \(renamed\)/ }).count();
    times.add = await longestTask(page, () => bar.getByRole('button', { name: 'Add a row after it' }).click());
    const added = await tree.getByRole('treeitem', { name: /^Added event 1/ }).getAttribute('aria-selected');
    check('long tree: an edit renames a row, and another adds one', renamed === 1 && added === 'true', `${renamed}, ${added}`);
    // Opening is the longest of them, and can be done again: the best of three is what it costs, and the
    // others are what else the machine was doing (#106).
    const opens = [];
    for (let i = 0; i < 3; i++) opens.push(await longestTask(page, () => bar.getByRole('button', { name: 'Open again' }).click()));
    times.open = Math.min(...opens);
    const summary = Object.entries(times).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ');
    // Assurance Forge's budget is 50 ms a task. The development build measured 8 to 22 ms here, the
    // production build 9 to 18 ms (decisions/0043), so 50 ms leaves more than twice the margin.
    check('long tree: no task over 50 ms, even in the development build: open, a key, End, typing, a branch of 490 rows, an edit',
      Object.values(times).every((t) => t < 50), `${summary} ms`);
    await page.context().close();
  }

  // The row a context menu is open for (#252, decisions/0065): marked from the pointer and the key, unmarked
  // when the menu closes, a 1px outline when it is not selected, and 1px CanvasText in forced colours.
  for (const forcedColors of ['none', 'active']) {
    const page = await open(hash({ page: 'components' }), { forcedColors });
    const demo = page.locator('[data-tree-menu-demo]');
    const look = (row) => row.evaluate((el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      el.append(probe);
      probe.style.color = 'var(--datum-line-control)';
      const line = getComputedStyle(probe).color;
      probe.style.color = 'CanvasText';
      const text = getComputedStyle(probe).color;
      probe.remove();
      return { marked: el.hasAttribute('data-context-target'), style: style.outlineStyle, width: style.outlineWidth,
        line: style.outlineColor === line, text: style.outlineColor === text, edge: style.boxShadow };
    });
    const init = demo.getByRole('treeitem', { name: /^Init/ });
    const selected = demo.getByRole('treeitem', { selected: true });
    const menu = page.locator('.datum-popover:not(.wb-static-overlay) [role="menu"]');
    const marked = () => page.evaluate(() => document.querySelectorAll('[data-context-target]:not(.wb-matrix *)').length);
    const colour = forcedColors === 'active' ? 'text' : 'line';
    const name = forcedColors === 'active' ? 'in forced colours, ' : '';

    await init.click({ button: 'right' });
    await menu.waitFor();
    const right = await look(init);
    check(`tree: ${name}a right click marks its row with a 1px outline${forcedColors === 'active' ? ' in CanvasText' : ' in the control line'}`,
      right.marked && right.style === 'solid' && right.width === '1px' && right[colour] && (await init.getAttribute('aria-selected')) === 'false', JSON.stringify(right));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    // Escape gives the focus back to the row, so the ring may show: only the 1px outline must go.
    const after = await look(init);
    check(`tree: ${name}Escape closes the menu and the mark goes with it`, (await marked()) === 0 && !after.marked && after.width !== '1px', JSON.stringify(after));
    if (forcedColors === 'none') {
      await init.focus();
      await page.keyboard.press('Shift+F10');
      await menu.waitFor();
      const keyed = await look(init);
      check('tree: Shift+F10 marks the focused row', keyed.marked && keyed.style === 'solid' && keyed.width === '1px' && (await marked()) === 1, JSON.stringify(keyed));
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
      check('tree: back from the menu, the row has the ring and no mark', (await marked()) === 0 && (await look(init)).width === '2px', JSON.stringify(await look(init)));
    }
    const chosen = selected.first();
    await chosen.click({ button: 'right' });
    await menu.waitFor();
    const same = await look(chosen);
    check(`tree: ${name}a selected row the menu is open for has no outline of its own`, same.marked && same.style === 'none', JSON.stringify(same));
    await page.keyboard.press('Escape');
    await page.context().close();
  }
}

