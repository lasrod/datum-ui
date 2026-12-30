import { AxeBuilder } from '@axe-core/playwright';
// The List's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
// List with an action (#128, decisions/0047): the arrows move only, Enter, Space or a click opens, a held
// key opens once, the Tab stop is kept across a lost window focus, and focus is never drawn as a selection.
export default async function listChecks({ open, hash, check, engine, chromiumOnly }) {
  {
    const page = await open(hash({ page: 'components' }));
    const list = page.locator('[data-list-action-demo]').getByRole('listbox', { name: 'Recent files' });
    const note = page.locator('[data-list-opened]');
    const opens = async () => Number(await note.getAttribute('data-list-opened'));
    const focused = () => page.evaluate(() => document.activeElement?.querySelector('.datum-list-item-label')?.textContent ?? document.activeElement?.tagName);
    const selected = () => list.evaluate((el) => el.querySelectorAll('[aria-selected="true"]').length);

    await list.getByRole('option', { name: /Braking system/ }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    check('action list: the arrows move the focus, select nothing and open nothing',
      (await focused()) === 'Perception' && (await selected()) === 0 && (await opens()) === 0, `${await focused()} ${await selected()} ${await opens()}`);

    // No selection surface or edge on the focused item: only the ring.
    const look = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return { outline: style.outlineStyle, edge: style.boxShadow };
    });
    check('action list: the focused item shows the ring and no selection edge', look.outline === 'solid' && look.edge === 'none', JSON.stringify(look));

    await page.keyboard.press('Enter');
    check('action list: Enter opens the focused item', (await opens()) === 1 && (await note.textContent()).startsWith('Opened Perception'), await note.textContent());
    // Held: the second keydown is a repeat.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    check('action list: a held Enter opens once', (await opens()) === 2, String(await opens()));
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press(' ');
    check('action list: Space opens the focused item', (await opens()) === 3 && (await note.textContent()).startsWith('Opened Steering assistance'), await note.textContent());
    await page.keyboard.press('Shift+Enter');
    check('action list: Shift+Enter does not open', (await opens()) === 3, String(await opens()));

    // The window loses the focus and gets it back: the Tab stop is where it was.
    await page.evaluate(() => { document.activeElement.blur(); window.dispatchEvent(new Event('blur')); });
    const stop = await list.evaluate((el) => el.querySelector('[tabindex="0"] .datum-list-item-label')?.textContent);
    await page.locator('[data-list-action-demo]').evaluate((box) => {
      const before = document.createElement('button');
      before.textContent = 'Before';
      before.dataset.listBefore = '';
      box.prepend(before);
      before.focus();
    });
    await page.keyboard.press('Tab');
    check('action list: after the window loses the focus, Tab returns to the item last focused, still not selected',
      stop === 'Steering assistance' && (await focused()) === 'Steering assistance' && (await selected()) === 0, `${stop} ${await focused()}`);

    await list.getByRole('option', { name: /Braking system/ }).click();
    check('action list: a click opens the item', (await opens()) === 4 && (await note.textContent()).startsWith('Opened Braking system'), await note.textContent());
    await list.getByRole('option', { name: /Archived case/ }).click({ force: true });
    check('action list: a click on an unavailable item opens nothing and leaves the focus where it was',
      (await opens()) === 4 && (await focused()) === 'Braking system', `${await opens()} ${await focused()}`);
    await list.getByRole('option', { name: /Perception/ }).dblclick();
    check('action list: a double click opens once', (await opens()) === 5, String(await opens()));
    // Space shows the press while it is down, and opens as it comes up. The pointer goes away first, so
    // the surface is the press's, not the hover's.
    await page.mouse.move(0, 0);
    await page.keyboard.down(' ');
    const down = await page.evaluate(() => ({ pressed: document.activeElement.hasAttribute('data-pressed'), background: getComputedStyle(document.activeElement).backgroundColor }));
    const before = await opens();
    await page.keyboard.up(' ');
    check('action list: Space shows the pressed surface while down and opens on its release',
      down.pressed && down.background !== 'rgba(0, 0, 0, 0)' && before === 5 && (await opens()) === 6, `${JSON.stringify(down)} ${before} ${await opens()}`);
    await page.context().close();
  }
  {
    // In forced colours an action list draws one outline, the focus's: the item the Tab stop is kept on draws none.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const list = page.locator('[data-list-action-demo]').getByRole('listbox', { name: 'Recent files' });
    await list.getByRole('option', { name: /Braking system/ }).focus();
    await page.keyboard.press('ArrowDown');
    const focusedOutline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    await page.keyboard.press('Tab');
    const kept = await list.evaluate((el) => getComputedStyle(el.querySelector('[tabindex="0"]')).outlineStyle);
    check('action list: in forced colours the focused item has the ring, and the item kept as the Tab stop has none',
      focusedOutline === 'solid' && kept === 'none', `${focusedOutline} ${kept}`);
    await page.context().close();
  }
  {
    // Groups and a second line (#136, #137, decisions/0048): one Tab stop, the arrows cross the groups past
    // their headings, the name is the label and the second line the description, and nothing moves.
    const page = await open(hash({ page: 'components' }));
    const list = page.locator('[data-list-groups-demo]').getByRole('listbox', { name: 'Findings' });
    const focused = () => page.evaluate(() => document.activeElement?.querySelector('.datum-list-item-label')?.textContent ?? document.activeElement?.tagName);
    const stops = await list.evaluate((el) => el.querySelectorAll('[tabindex="0"]').length);
    const headingStops = await list.evaluate((el) => [...el.querySelectorAll('.datum-list-heading')].filter((h) => h.tabIndex >= 0).length);
    check('grouped list: one Tab stop, and no heading takes the focus', stops === 1 && headingStops === 0, `${stops} ${headingStops}`);
    await list.getByRole('option', { name: /operating domain/ }).click();
    await page.keyboard.press('ArrowDown');
    check('grouped list: ArrowDown crosses into the next group, past its heading',
      (await focused()) === 'No failure rate target is stated for the hazard.', await focused());
    await page.keyboard.press('End');
    check('grouped list: End reaches the last group\'s last item', (await focused()).startsWith('No evidence is linked'), await focused());
    const read = await list.evaluate((el) => {
      const o = document.activeElement;
      const text = (ids) => (ids ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' ');
      return { name: text(o.getAttribute('aria-labelledby')), description: text(o.getAttribute('aria-describedby')), groups: el.querySelectorAll('[role="group"][aria-labelledby]').length };
    });
    check('grouped list: an option is named by its label and meta and described by its second line, in a named group',
      read.name === 'No evidence is linked, so the claim stands unsupported. gap' && read.description === 'F-4 · SCCG 5.1 · Gap' && read.groups === 3, JSON.stringify(read));
    // The label stops at two lines and the second line at one, each with an ellipsis.
    const clamp = await list.evaluate((el) => {
      const item = [...el.querySelectorAll('.datum-list-item-label')].find((l) => l.textContent.startsWith('The fault tree'));
      const line = parseFloat(getComputedStyle(item).lineHeight);
      const description = item.nextElementSibling;
      const lines = Math.round(item.getBoundingClientRect().height / line);
      // Its height with no limit, not scrollHeight: a browser with the standard line-clamp leaves the hidden lines out of that.
      item.style.cssText = '-webkit-line-clamp: none; line-clamp: none';
      const cut = Math.round(item.getBoundingClientRect().height / line) > lines;
      item.removeAttribute('style');
      return { lines, cut,
        descriptionLines: Math.round(description.getBoundingClientRect().height / parseFloat(getComputedStyle(description).lineHeight)) };
    });
    check('grouped list: a long label stops at two lines, and the second line is one', clamp.lines === 2 && clamp.cut && clamp.descriptionLines === 1, JSON.stringify(clamp));
    await page.context().close();
  }
  {
    // At touch density a short two-line item is shorter than the row's minimum: its text is centred in the
    // row, label and second line together, not spread to its edges.
    const page = await open(hash({ page: 'components', density: 'touch' }));
    const list = page.locator('[data-list-groups-demo]').getByRole('listbox', { name: 'Findings' });
    const at = await list.getByRole('option', { name: 'No failure rate target is stated for the hazard.' }).evaluate((option) => {
      const row = option.getBoundingClientRect();
      const label = option.querySelector('.datum-list-item-label').getBoundingClientRect();
      const description = option.querySelector('.datum-list-item-description').getBoundingClientRect();
      const line = parseFloat(getComputedStyle(option.querySelector('.datum-list-item-label')).lineHeight);
      // The label's box is its one line: a box grown to fill the row would put the space between the lines.
      return { above: label.top - row.top, below: row.bottom - description.bottom, between: description.top - label.bottom, labelSpare: label.height - line, height: row.height };
    });
    check('grouped list: at touch density a short two-line item is centred in its row, its two lines together',
      Math.abs(at.above - at.below) < 0.6 && Math.abs(at.between) < 0.6 && Math.abs(at.labelSpare) < 0.6 && at.height >= 48, JSON.stringify(at));
    await page.context().close();
  }
  {
    // The items change under the focus (#145, decisions/0050): the selected finding moves to the next element
    // two seconds after its button, while the focus is back in the list. Each group is its own list element,
    // so the option is mounted again under the other group; the focus and the Tab stop stay on it. Withdrawn,
    // the focus goes to the finding now at its place.
    const page = await open(hash({ page: 'components' }));
    const demo = page.locator('[data-list-groups-demo]');
    const list = demo.getByRole('listbox', { name: 'Findings' });
    const changes = page.locator('[data-list-changes]');
    const status = page.locator('[data-list-changed]');
    const target = 'No failure rate target is stated for the hazard.';
    const read = () => list.evaluate((el) => {
      const active = document.activeElement;
      const option = active?.closest('[role="option"]');
      const inside = option && el.contains(option);
      return {
        focused: inside ? option.querySelector('.datum-list-item-label')?.textContent : active?.tagName,
        group: inside ? option.closest('[role="group"]')?.querySelector('.datum-list-heading')?.textContent?.slice(0, 2) : undefined,
        stop: el.querySelector('[tabindex="0"] .datum-list-item-label')?.textContent,
        stops: el.querySelectorAll('[tabindex="0"]').length,
      };
    });
    // The demo's buttons are pressed by keyboard: WebKit focuses no button on a click, as Safari does not, and the
    // checks below are about the focus going from such a button back to the list, and staying on it (#63).
    const press = async (button) => {
      await button.focus();
      await page.keyboard.press('Enter');
    };
    await list.getByRole('option', { name: target }).click();
    await press(changes.getByRole('button', { name: 'Move it in 2 seconds' }));
    await page.keyboard.press('Shift+Tab');
    const before = await read();
    await status.filter({ hasText: 'moved' }).waitFor();
    const moved = await read();
    check('grouped list: the focused option moved to another group keeps the focus and the Tab stop',
      before.focused === target && before.group === 'G2' && moved.focused === target && moved.group === 'G3' && moved.stop === target && moved.stops === 1,
      JSON.stringify({ before, moved }));
    await page.keyboard.press('ArrowUp');
    check('grouped list: the keys go on from the moved option, in its new place',
      (await read()).focused === 'No evidence is linked, so the claim stands unsupported.', JSON.stringify(await read()));
    await page.keyboard.press('ArrowDown');
    await press(changes.getByRole('button', { name: 'Withdraw it in 2 seconds' }));
    await list.locator('[tabindex="0"]').focus();
    await status.filter({ hasText: 'withdrawn' }).waitFor();
    const gone = await read();
    check('grouped list: when the focused option goes, the focus and the Tab stop go to the option now at its place, the last',
      gone.focused === 'No evidence is linked, so the claim stands unsupported.' && gone.stop === gone.focused && gone.stops === 1, JSON.stringify(gone));
    // The buttons say why they are unavailable: the selected finding went, not that nothing is selected.
    const reason = await changes.getByRole('button', { name: 'Move it in 2 seconds' }).evaluate((el) =>
      (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim());
    check('grouped list demo: after a withdrawal, the changes say the selected finding was withdrawn', reason === 'The selected finding was withdrawn', reason);
    // With the focus outside the list, a change takes nothing from it.
    await press(changes.getByRole('button', { name: 'Restore' }));
    await list.getByRole('option', { name: target }).click();
    const move = changes.getByRole('button', { name: 'Move it in 2 seconds' });
    await press(move);
    await status.filter({ hasText: 'moved' }).waitFor();
    check('grouped list: a change while the focus is outside the list leaves the focus where it is',
      await move.evaluate((el) => document.activeElement === el), await page.evaluate(() => document.activeElement?.textContent));
    // What moves is the finding selected when the change arrives, not when its button was pressed: the arrows
    // in the list during the wait choose another.
    await press(changes.getByRole('button', { name: 'Restore' }));
    await list.getByRole('option', { name: target }).click();
    await press(move);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('ArrowUp');
    const chosen = (await read()).focused;
    await status.filter({ hasText: 'moved' }).waitFor();
    const after = await read();
    check('grouped list demo: the finding selected when the change arrives is the one that moves, and keeps the focus',
      chosen === 'The claim does not say in which operating domain it holds.' && after.focused === chosen && after.group === 'G2', JSON.stringify({ chosen, after }));
    await page.context().close();
  }
  {
    // Nothing selected (#140): in the Diagram workspace's Review, a grouped list with no finding chosen, the
    // first ArrowDown selects the item holding the Tab stop, the first group's first item, not the one after.
    const page = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
    const ws = page.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    await ws.getByRole('tab', { name: /^Review/ }).click();
    const list = ws.getByRole('listbox', { name: 'Review' });
    const before = await list.evaluate((el) => el.querySelectorAll('[aria-selected="true"]').length);
    const stop = list.locator('[role="option"][tabindex="0"]');
    await stop.evaluate((el) => { el.dataset.check140 = ''; el.focus(); });
    await page.keyboard.press('ArrowDown');
    const after = await list.evaluate((el) => {
      const first = el.querySelector('[data-check140]');
      return { first: document.activeElement === first, selected: first.getAttribute('aria-selected') };
    });
    check('grouped list with nothing selected: the first ArrowDown selects the first item, not the one after it',
      before === 0 && after.first && after.selected === 'true', JSON.stringify({ before, ...after }));
    await page.context().close();
  }
  {
    // Enter chooses the focused option (#148), and typing a name goes to it (#129, decisions/0052).
    const page = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
    const ws = page.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    await ws.getByRole('tab', { name: /^Review/ }).click();
    const list = ws.getByRole('listbox', { name: 'Review' });
    await list.locator('[role="option"][tabindex="0"]').focus();
    await page.keyboard.press('Enter');
    const chosen = await page.evaluate(() => ({ role: document.activeElement.getAttribute('role'), selected: document.activeElement.getAttribute('aria-selected') }));
    check('list with nothing selected: Enter selects the focused option', chosen.role === 'option' && chosen.selected === 'true', JSON.stringify(chosen));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const label = () => page.evaluate(() => document.activeElement?.querySelector('.datum-list-item-label')?.textContent ?? document.activeElement?.tagName);
    const action = page.locator('[data-list-action-demo]').getByRole('listbox');
    await action.getByRole('option', { name: /Braking system/ }).focus();
    await page.keyboard.type('per');
    check('list: typing a name moves the focus to the option it starts', (await label()) === 'Perception', await label());
    check('list: typing a name opens nothing in an action list', (await page.locator('[data-list-opened]').getAttribute('data-list-opened')) === '0');
    // With nothing available, one Tab stop, on the first option.
    const starting = page.locator('[data-list-starting-demo]').getByRole('listbox');
    const stops = await starting.evaluate((el) => [...el.querySelectorAll('[role="option"]')].map((o) => o.tabIndex));
    check('list with no available option: one Tab stop, on the first', stops[0] === 0 && stops.slice(1).every((t) => t === -1), stops.join(' '));
    await page.context().close();
  }
  for (const density of ['compact', 'comfortable', 'touch']) {
    // The icon is on the label's first line, however many it has (#134), and so is the meta where it fits; else it is
    // under the label, at the row's end (#387). A one-line row is no taller for it.
    const page = await open(hash({ page: 'components', density }));
    const at = await page.evaluate(() => {
      const line = (el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const first = range.getClientRects()[0];
        return first.top + first.height / 2;
      };
      const rows = [...document.querySelectorAll('[data-list-lines-demo] [role="option"]')].map((option) => {
        const name = option.querySelector('.datum-list-item-label');
        const icon = option.querySelector('svg').getBoundingClientRect();
        return { lines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight)),
          icon: icon.top + icon.height / 2 - line(name), meta: line(option.querySelector('.datum-list-item-meta')) - line(name),
          under: option.querySelector('.datum-list-item-meta').getBoundingClientRect().top - name.getBoundingClientRect().bottom };
      });
      const one = document.querySelector('[data-list-action-demo] [role="option"]');
      return { rows, one: one.getBoundingClientRect().height, least: parseFloat(getComputedStyle(one).minBlockSize) };
    });
    check(`list: the icon is on the label's first line, of several, the meta there or under the label, and a one-line row keeps its height (${density})`,
      at.rows.every((r) => r.lines >= 2 && Math.abs(r.icon) <= 1 && (Math.abs(r.meta) <= 1.5 || Math.abs(r.under) <= 1)) && at.rows.some((r) => r.under > -1) && Math.abs(at.one - at.least) < 0.1, JSON.stringify(at));
    await page.context().close();
  }
  for (const [locale, density, dir, text] of [['en', 'compact', 'ltr'], ['en', 'compact', 'rtl'], ['ja', 'touch', 'ltr'], ['en', 'compact', 'ltr', 200]]) {
    // A long name has the row's width: its meta is under it where the two do not fit (#387, decisions/0087), the
    // toggle and icon stay beside the name, no ordinary word is broken, and a short row is one line.
    const page = await open(hash({ page: 'screen-studio', view: 'specimen', fixture: 'stress', locale, density, dir }), { viewport: { width: text ? 640 : 1280, height: 800 } });
    if (text) {
      // Larger text leaves room for one dock, with the outliner in a tab.
      await page.evaluate((size) => { document.documentElement.style.fontSize = `${size}%`; }, text);
      await page.getByRole('tab', { name: 'Outliner' }).click();
    }
    await page.waitForTimeout(300);
    const rows = await page.getByRole('tree').first().evaluate((tree) => [...tree.querySelectorAll('.datum-list-item')].map((row) => {
      const [name, meta] = ['label', 'meta'].map((part) => row.querySelector(`.datum-list-item-${part}`));
      const [r, n, m] = [row, name, meta].map((el) => el.getBoundingClientRect());
      const before = [...row.children].slice(0, [...row.children].indexOf(name)).filter((el) => getComputedStyle(el).position !== 'absolute').map((el) => el.getBoundingClientRect());
      const node = document.createTreeWalker(name, NodeFilter.SHOW_TEXT).nextNode();
      const broken = [...node.data.matchAll(/[A-Za-z]+/g)].filter(({ 0: word, index }) => {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        return new Set([...range.getClientRects()].map((each) => Math.round(each.top))).size > 1;
      }).map((each) => each[0]);
      return { name: name.textContent, under: m.top >= n.bottom - 1, beside: m.top < n.bottom - 1 && (m.left >= n.right - 0.5 || m.right <= n.left + 0.5),
        with: before.every((b) => b.top < n.bottom && b.bottom > n.top), broken, inside: [n, m].every((b) => b.left >= r.left - 0.5 && b.right <= r.right + 0.5),
        end: getComputedStyle(row).direction === 'rtl' ? m.left - r.left : r.right - m.right };
    }));
    const long = rows.find((r) => /articulated|連結/.test(r.name));
    check(`long names (${locale}, ${density}, ${dir}${text ? `, ${text}% text` : ''}): the kind goes under a name it does not fit beside, at the row's end, and no word is broken`,
      !!long?.under && rows.every((r) => (r.under || r.beside) && r.with && r.inside && r.broken.length === 0 && r.end <= 16) && (!!text || rows.some((r) => r.beside)), JSON.stringify(rows));
    await page.context().close();
  }
  for (const density of ['compact', 'comfortable', 'touch']) {
    // A one-line name is in the middle of its row, with a long kind, a short one and none, however tall the row (#387).
    const page = await open(hash({ page: 'components', density }));
    const off = await page.evaluate(() => [...document.querySelectorAll('.datum-list-item')].filter((row) => row.offsetWidth && !row.querySelector('.datum-list-item-text')).flatMap((row) => {
      const [r, n] = [row, row.querySelector('.datum-list-item-label')].map((el) => el.getBoundingClientRect());
      const meta = row.querySelector('.datum-list-item-meta')?.getBoundingClientRect();
      const by = (n.top + n.height / 2) - (r.top + r.height / 2);
      return (meta && meta.top >= n.bottom - 1) || Math.abs(by) <= 1.5 ? [] : [`${row.textContent.slice(0, 40)}: ${by.toFixed(1)}`];
    }));
    check(`list rows: a name is in the middle of its row (${density})`, off.length === 0, off.slice(0, 5).join('; '));
    await page.context().close();
  }
  {
    // A code of up to four characters stays beside a name that wraps, so the codes make a column (#387).
    const page = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
    const tree = page.getByRole('tree').filter({ hasText: 'Urban roads' }).first();
    await tree.waitFor();
    const rows = await tree.evaluate((el) => [...el.querySelectorAll('.datum-list-item')].map((row) => {
      const [n, m] = ['label', 'meta'].map((part) => row.querySelector(`.datum-list-item-${part}`).getBoundingClientRect());
      return { meta: row.querySelector('.datum-list-item-meta').textContent, wraps: n.height > 30, beside: m.top < n.bottom - 1 && m.left >= n.right - 0.5, end: Math.round(m.right) };
    }));
    check('short codes: each stays beside its name, also one that wraps, and they end in one column',
      rows.some((r) => r.wraps) && rows.every((r) => r.meta.length > 4 || (r.beside && r.end === rows[0].end)), JSON.stringify(rows));
    await page.context().close();
  }
  for (const locale of ['en', 'ja']) {
    // Inset (#141, decisions/0059): a label starts where the heading's text does and a meta ends where the
    // text's box does, the rows reach 8px past both, and nothing scrolls sideways.
    const page = await open(hash({ page: 'components', locale }), { viewport: { width: 360, height: 800 } });
    const at = await page.locator('[data-list-inset-demo]').evaluate((box) => {
      const head = box.querySelector('.datum-subheading').getBoundingClientRect();
      return [...box.querySelectorAll('.datum-list-item')].map((row) => {
        const text = document.createRange();
        text.selectNodeContents(row.querySelector('.datum-list-item-label'));
        const r = row.getBoundingClientRect();
        const meta = row.querySelector('.datum-list-item-meta').getBoundingClientRect();
        return { start: text.getBoundingClientRect().left - head.left, end: meta.right - head.right, row: [r.left - head.left, r.right - head.right], spills: box.scrollWidth > box.clientWidth };
      });
    });
    const near = (a, b) => Math.abs(a - b) <= 0.5;
    check(`inset list: labels start with the heading, metas end with it, and rows reach 8px past both (${locale})`,
      at.length > 2 && at.every((r) => near(r.start, 0) && near(r.end, 0) && near(r.row[0], -8) && near(r.row[1], 8) && !r.spills), JSON.stringify(at));
    await page.context().close();
  }
  {
    // In forced colours a selected option and a focused one do not look alike (#129): the ring is the focus's.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const list = page.getByRole('listbox', { name: 'Entities' }).last();
    const look = (option) => option.evaluate((el) => ({ outline: getComputedStyle(el).outlineStyle, bar: getComputedStyle(el, '::before').content !== 'none' }));
    await list.getByRole('option', { name: /Target 1/ }).click();
    await page.keyboard.press('ArrowUp');
    const option = list.getByRole('option', { name: /Ego/ });
    const both = await look(option);
    await page.keyboard.press('Tab');
    const selected = await look(option);
    check('list: in forced colours the selection is a bar on the edge, and the ring is the focus\'s alone',
      both.bar && both.outline === 'solid' && selected.bar && selected.outline === 'none', JSON.stringify({ both, selected }));
    await page.context().close();
  }
  {
    // The row a context menu is open for (#252, decisions/0065): marked by the hook from the pointer and the
    // key, unmarked when the menu closes, outlined 1px in the control line only when it is not selected, and
    // the focus ring wins on a marked row that has the focus.
    const page = await open(hash({ page: 'components' }));
    const demo = page.locator('[data-list-menu-demo]');
    const look = (option) => option.evaluate((el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      el.append(probe);
      probe.style.color = 'var(--datum-line-control)';
      const line = getComputedStyle(probe).color;
      probe.style.color = 'var(--datum-focus-ring)';
      const ring = getComputedStyle(probe).color;
      probe.remove();
      return { marked: el.hasAttribute('data-context-target'), style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset,
        line: style.outlineColor === line, ring: style.outlineColor === ring, edge: style.boxShadow, background: style.backgroundColor };
    });
    // Found before a menu opens: an open menu hides the rest of the page from assistive technology.
    const pedestrian = demo.getByRole('option', { name: /Pedestrian 3/ });
    const target = demo.getByRole('option', { name: /Target 1/ });
    const ego = demo.getByRole('option', { name: /^Ego/ });
    const menu = page.locator('.datum-popover:not(.wb-static-overlay) [role="menu"]');
    const marked = () => page.evaluate(() => document.querySelectorAll('[data-context-target]:not(.wb-matrix *)').length);

    await pedestrian.click({ button: 'right' });
    await menu.waitFor();
    const right = await look(pedestrian);
    check('list: a right click marks its row with a 1px outline in the control line, inside the row, while the menu is open',
      right.marked && right.style === 'solid' && right.width === '1px' && right.offset === '-1px' && right.line
      && (await menu.getAttribute('aria-label')) === 'Pedestrian 3' && (await marked()) === 1, JSON.stringify(right));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    const closed = await look(pedestrian);
    check('list: Escape closes the menu and the mark goes with it', !closed.marked && (await marked()) === 0, JSON.stringify(closed));

    await target.focus();
    await page.keyboard.press('Shift+F10');
    await menu.waitFor();
    const keyed = await look(target);
    check('list: Shift+F10 marks the focused row, which is not selected', keyed.marked && keyed.style === 'solid' && keyed.width === '1px'
      && (await target.getAttribute('aria-selected')) === 'false', JSON.stringify(keyed));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    // The menu takes the focus, so a marked row with the focus is the page's own case. Back from the menu by
    // the key, the row has the focus as the keyboard's: the ring wins over the mark.
    const back = await target.evaluate((el) => el === document.activeElement && el.matches(':focus-visible'));
    await target.evaluate((el) => el.setAttribute('data-context-target', ''));
    const focused = await look(target);
    await target.evaluate((el) => el.removeAttribute('data-context-target'));
    check('list: on a marked row with the focus, the 2px focus ring wins', back && focused.width === '2px' && focused.ring && focused.offset === '-2px',
      JSON.stringify({ back, focused }));

    await page.keyboard.press('Shift+F10');
    await page.getByRole('menuitem', { name: 'Delete Target 1' }).press('Enter');
    await menu.waitFor({ state: 'detached' });
    check('list: a choice closes the menu and the mark goes with it', (await marked()) === 0
      && (await page.locator('[data-row-menu-said]').first().textContent()).startsWith('Chose Delete Target 1'), String(await marked()));

    const before = await look(ego);
    await ego.click({ button: 'right' });
    await menu.waitFor();
    const selected = await look(ego);
    check('list: a selected row the menu is open for looks as it did', selected.marked && selected.style === before.style
      && selected.edge === before.edge && selected.background === before.background, JSON.stringify({ before, selected }));
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
    await page.context().close();
  }
  {
    // In forced colours the context menu's row is a 1px CanvasText outline: not the 2px ring, not the 4px bar.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const demo = page.locator('[data-list-menu-demo]');
    const pedestrian = demo.getByRole('option', { name: /Pedestrian 3/ });
    const look = (el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('span');
      probe.style.color = 'CanvasText';
      document.body.append(probe);
      const text = getComputedStyle(probe).color;
      probe.remove();
      return { style: style.outlineStyle, width: style.outlineWidth, text: style.outlineColor === text, bar: getComputedStyle(el, '::before').content !== 'none' };
    };
    await pedestrian.click({ button: 'right' });
    await page.locator('.datum-popover:not(.wb-static-overlay) [role="menu"]').waitFor();
    const live = await pedestrian.evaluate(look);
    await page.keyboard.press('Escape');
    // The matrix's action list: its rows lose their outline in forced colours, and the mark must not.
    const action = await page.locator('.wb-matrix [data-action] [data-context-target]').first().evaluate(look);
    const selected = await page.locator('.wb-matrix [data-context-target][aria-selected="true"]').first().evaluate(look);
    check('list: in forced colours the context menu\'s row is a 1px CanvasText outline, in an action list too, and a selected one keeps only its bar',
      live.style === 'solid' && live.width === '1px' && live.text && !live.bar && action.width === '1px' && action.style === 'solid'
      && selected.bar && selected.style === 'none', JSON.stringify({ live, action, selected }));
    await page.context().close();
  }
  // A row action (#253, decisions/0067): a "⋯" the list owns, after it, on the selected row.
  const rowAction = (page) => {
    const demo = page.locator('[data-list-row-action-demo]');
    return { demo, list: demo.getByRole('listbox', { name: 'Problems' }), action: demo.locator('.datum-list-row-action:not([data-hover])') };
  };
  // Where the button stands against its row, and its hit area against the list row height.
  const placement = (page) => page.locator('[data-list-row-action-demo]').evaluate((box) => {
    const button = box.querySelector('.datum-list-row-action:not([data-hover])');
    const row = box.querySelector('[role="option"][aria-selected="true"]');
    const b = button.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    return {
      hidden: button.hidden, width: b.width, height: b.height,
      rowHeight: parseFloat(getComputedStyle(row).minBlockSize),
      offset: Math.round(((b.top + b.height / 2) - (r.top + r.height / 2)) * 100) / 100,
      endGap: Math.round((r.right - b.right) * 100) / 100,
    };
  });
  for (const [density, size] of [['compact', 24], ['comfortable', 32], ['touch', 48]]) {
    const page = await open(hash({ page: 'components', density }));
    const at = await placement(page);
    check(`list row action, ${density}: its hit area is a list row square (${size}px), centred on the selected row, 4px in from its end`,
      at.width === size && at.height === size && at.rowHeight === size && Math.abs(at.offset) <= 0.5 && at.endGap === 4 && !at.hidden, JSON.stringify(at));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const { demo, list, action } = rowAction(page);
    // Every row keeps the action's room: a label's lines do not change as the action moves.
    const lines = () => list.evaluate((el) => [...el.querySelectorAll('.datum-list-item-label')].map((label) => label.getBoundingClientRect().height).join(' '));
    const before = await lines();

    // The list scrolls in its own box: G7, the fourth row, stays in view as it scrolls 30px, and Sn1 leaves it.
    await list.getByRole('option', { name: /G7/ }).click();
    await page.mouse.move(0, 0);
    const start = await placement(page);
    await list.evaluate((el) => { el.scrollTop = 30; });
    await page.waitForTimeout(50);
    const scrolled = await placement(page);
    check('list row action: it follows the selected row when the list scrolls', Math.abs(scrolled.offset) <= 0.5 && !scrolled.hidden && !start.hidden, JSON.stringify({ start, scrolled }));
    await list.evaluate((el) => { el.scrollTop = 0; });
    await list.getByRole('option', { name: /Sn1/ }).click();
    await page.mouse.move(0, 0);
    await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(50);
    check('list row action: it is hidden while the selected row is scrolled out of the list', await action.evaluate((el) => el.hidden));
    await list.evaluate((el) => { el.scrollTop = 0; });
    await page.waitForTimeout(50);

    await list.getByRole('option', { name: /Sn1/ }).focus();
    await page.keyboard.press('Tab');
    const named = await page.evaluate(() => ({ name: document.activeElement?.getAttribute('aria-label'), action: document.activeElement?.classList.contains('datum-list-row-action') }));
    check('list row action: Tab goes from the list to the selected row\'s action, named for the row', named.action && named.name === 'Actions for Sn1: Evidence is stale', JSON.stringify(named));
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    const moved = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    const placed = await placement(page);
    check('list row action: it moves with the selection, and its name with it', moved === 'Actions for S2: No context for the strategy' && Math.abs(placed.offset) <= 0.5, `${moved} ${JSON.stringify(placed)}`);
    check('list row action: no label reflows as it moves', (await lines()) === before, `${before} / ${await lines()}`);
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu', { name: 'Actions for S2: No context for the strategy' });
    await menu.waitFor();
    const marked = await list.getByRole('option', { name: /S2/ }).evaluate((el) => el.hasAttribute('data-context-target'));
    check('list row action: Enter opens the row\'s menu, named for it, focus on its first item, and the row is marked',
      marked && (await page.evaluate(() => document.activeElement?.getAttribute('role'))) === 'menuitem');
    await page.keyboard.press('Escape');
    // The menu gives the focus back after it is gone, in a later task in WebKit (#63): waited for, up to 2s.
    const returned = await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Actions for S2: No context for the strategy', null, { timeout: 2000 })
      .then(() => true, () => false);
    check('list row action: Escape returns the focus to it', returned);

    // A mouse on another row: its own action, not a Tab stop, which opens that row's menu without selecting it.
    const g3 = list.getByRole('option', { name: /G3/ });
    await g3.hover();
    const pointer = demo.locator('.datum-list-row-action[data-hover]');
    const pointerAt = await pointer.evaluate((el) => ({ name: el.getAttribute('aria-label'), tabindex: el.getAttribute('tabindex') }));
    check('list row action: with a mouse, the row under it has an action of its own, named for it, not a Tab stop',
      pointerAt.name === 'Actions for G3: No evidence linked' && pointerAt.tabindex === '-1', JSON.stringify(pointerAt));
    await pointer.hover();
    const keepsHover = await g3.evaluate((el) => el.hasAttribute('data-hover') && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)');
    check('list row action: the row keeps its hover surface while the pointer is on its action', keepsHover);
    await pointer.click();
    await page.getByRole('menu', { name: 'Actions for G3: No evidence linked' }).waitFor();
    const opened = await g3.evaluate((el) => ({ selected: el.getAttribute('aria-selected'), target: el.hasAttribute('data-context-target') }));
    check('list row action: the pointer\'s action opens its row\'s menu without selecting the row, and marks the row', opened.selected === 'false' && opened.target, JSON.stringify(opened));
    await page.getByRole('menuitem', { name: 'Hide problems like this' }).click();
    await page.waitForTimeout(100);
    const said = await page.locator('[data-list-row-action-said]').textContent();
    const after = await g3.evaluate((el) => ({ selected: el.getAttribute('aria-selected'), target: el.hasAttribute('data-context-target') }));
    check('list row action: its command acts on that row, which is still not selected and no longer marked',
      said.includes('G3: No evidence linked') && after.selected === 'false' && !after.target, `${said} ${JSON.stringify(after)}`);

    // Closed, by a command and by Escape, its menu gives the focus to that row, not to the list's Tab stop elsewhere.
    const focusAt = () => page.evaluate(() => {
      const el = document.activeElement;
      const list = el.closest('[role="listbox"]')?.getBoundingClientRect();
      const row = el.getBoundingClientRect();
      return { name: el.getAttribute('role') === 'option' ? el.querySelector('.datum-list-item-label').textContent.slice(0, 2) : el.getAttribute('aria-label') ?? el.tagName, tabindex: el.tabIndex, in: !!list && row.top >= list.top - 0.5 && row.bottom <= list.bottom + 0.5 };
    });
    // The Tab stop is drawn after the focus moves, late in WebKit: waited for, up to 2s.
    const rowLanded = () => page.waitForFunction(() => document.activeElement.matches('[role="option"][tabindex="0"]'), null, { timeout: 2000 }).catch(() => {});
    await rowLanded();
    const commanded = await focusAt();
    await g3.hover();
    await pointer.click();
    await page.getByRole('menu', { name: 'Actions for G3: No evidence linked' }).waitFor();
    await page.keyboard.press('Escape');
    await rowLanded();
    const escaped = await focusAt();
    check('list row action: closing a menu the pointer opened gives its row the focus and the Tab stop',
      [commanded, escaped].every((f) => f.name === 'G3' && f.tabindex === 0 && f.in), JSON.stringify({ commanded, escaped }));

    // Shift+F10 on a row that is not selected: its menu, from the first item, and back to the row, with its ring.
    await page.mouse.move(0, 0);
    for (const key of ['Shift+F10', 'ContextMenu']) {
      const row = list.getByRole('option', { name: /G9/ });
      await row.focus();
      await page.keyboard.press(key);
      await page.getByRole('menu', { name: 'Actions for G9: Claim is not measurable' }).waitFor();
      await page.waitForFunction(() => document.activeElement.getAttribute('role') === 'menuitem', null, { timeout: 2000 }).catch(() => {});
      const inMenu = await page.evaluate(() => {
        const popover = document.activeElement.closest('.datum-popover');
        const menu = popover.getBoundingClientRect();
        const button = document.querySelector('[data-list-row-action-demo] .datum-list-row-action[aria-expanded="true"]').getBoundingClientRect();
        return { item: document.activeElement.textContent, menus: document.querySelectorAll('.datum-popover[data-trigger="MenuTrigger"]').length, near: Math.min(Math.abs(menu.top - button.bottom), Math.abs(menu.bottom - button.top)), button: button.width };
      });
      await page.keyboard.press('Escape');
      await rowLanded();
      const back = await focusAt();
      const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      const selected = await row.getAttribute('aria-selected');
      check(`list row action: ${key} opens the focused row's own menu, and Escape goes back to the row`,
        inMenu.item === 'Hide problems like this' && inMenu.menus === 1 && inMenu.near <= 8 && inMenu.button >= 24 && back.name === 'G9' && back.in && ring === 'solid' && selected === 'false', JSON.stringify({ inMenu, back, ring, selected }));
    }

    // The rows move under a pointer at rest: the row under it now has the hover, not the one it was on (review of #253).
    await list.evaluate((el) => { el.scrollTop = 0; });
    await g3.hover();
    // Drawn first: WebKit may draw the hover after the scroll is asked for, and the wait below would pass before it.
    await list.locator('[data-index="0"][data-hover]').waitFor({ timeout: 2000 }).catch(() => {});
    await list.evaluate((el) => { el.scrollTop = 24; });
    // WebKit can take over 300 ms to say that it scrolled; read what is there after two seconds at most.
    await page.waitForFunction(() => !document.querySelector('[data-list-row-action-demo] [role="option"][data-index="0"]').hasAttribute('data-hover'), null, { timeout: 2000 }).catch(() => {});
    const still = await demo.evaluate((box) => ({
      g3: box.querySelector('[role="option"][data-index="0"]').hasAttribute('data-hover'),
      pointer: box.querySelector('.datum-list-row-action[data-hover]')?.getAttribute('aria-label') ?? null,
    }));
    check('list row action: after the list scrolls under a still pointer, the row it left loses its hover and its action',
      !still.g3 && still.pointer !== 'Actions for G3: No evidence linked', JSON.stringify(still));
    await page.mouse.move(0, 0);
    await list.evaluate((el) => { el.scrollTop = 0; });

    // An open menu keeps its trigger, and so its anchor, when the row is scrolled out of the list.
    await list.getByRole('option', { name: /Sn1/ }).click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.getByRole('menu', { name: 'Actions for Sn1: Evidence is stale' }).waitFor();
    await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(100);
    const kept = await action.evaluate((el) => ({ hidden: el.hidden, expanded: el.getAttribute('aria-expanded') }));
    check('list row action: an open menu keeps its trigger shown when its row is scrolled out', !kept.hidden, JSON.stringify(kept));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(100);
    // Its trigger is hidden once the menu has closed, its row out of view: the focus goes to the list, not the page.
    const landed = await focusAt();
    check('list row action: Escape from a menu whose row is scrolled out puts the focus on the row, in view', landed.name === 'Sn' && landed.in, JSON.stringify(landed));
    await list.evaluate((el) => { el.scrollTop = 0; });

    const axe = await new AxeBuilder({ page }).include('[data-list-row-action-demo]').include('[data-testid="list-row-action-states"]').analyze();
    check('list row action: axe finds nothing in the list, its actions and the matrix, nested-interactive included',
      axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes.length}`).join(', '));
    await page.context().close();
  }

  // Under a finger the "⋯" is the only way to a row's commands: at least 48px wide, as high as its row up to 48px, within
  // the row, and drawn where it was. Firefox and WebKit give Playwright no coarse pointer.
  for (const [density, example, demo] of [['compact', 'list', '[data-list-row-action-demo]'], ['touch', 'list', '[data-list-row-action-demo]'], ['compact', 'find', '[data-find-demo]']]) {
    const at = {};
    for (const touch of [false, true]) {
      if (touch && engine !== 'chromium') break;
      const page = await open(hash(example === 'list' ? { page: 'components', view: 'frame', example, density } : { page: 'compositions', density }), touch ? { hasTouch: true, isMobile: true, viewport: { width: 800, height: 900 } } : { viewport: { width: 800, height: 900 } });
      const box = page.locator(demo).first();
      await box.getByRole('option').first().click();
      await page.waitForTimeout(100);
      at[touch ? 'touch' : 'mouse'] = await box.evaluate((el) => {
        const button = el.querySelector('.datum-list-row-action:not([data-hover])');
        const [b, r, list] = [button, el.querySelector('[role="option"][aria-selected="true"]'), el].map((node) => node.getBoundingClientRect());
        const glyph = getComputedStyle(button, '::after');
        const n = (v) => Math.round(v * 10) / 10;
        return { coarse: matchMedia('(pointer: coarse)').matches, width: n(b.width), height: n(b.height), row: n(r.height), within: b.top >= r.top - 0.5 && b.bottom <= r.bottom + 0.5 && b.left >= r.left && b.right <= r.right,
          glyph: [n(b.left + parseFloat(glyph.left) - list.left), n(b.top + parseFloat(glyph.top) - r.top), n(parseFloat(glyph.width)), n(parseFloat(glyph.height))],
          hit: [[2, 2], [b.width - 2, b.height - 2]].every(([x, y]) => document.elementFromPoint(b.left + x, b.top + y) === button) };
      });
      await page.context().close();
    }
    const touched = chromiumOnly('a coarse pointer is emulated in Chromium only');
    touched(`list row action (${example}, ${density}): under a coarse pointer it is a finger's, within its row, and drawn where it was`,
      at.touch?.coarse && at.touch.width >= 48 && at.touch.height >= Math.min(at.touch.row, 48) - 0.5 && at.touch.within && at.touch.hit && at.touch.row === at.mouse.row && at.touch.glyph.join() === at.mouse.glyph.join(), JSON.stringify(at));
  }
}
