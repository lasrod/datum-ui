// Field's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function fieldChecks({ hash, check, open, enginesToCompare }) {
  // To the middle, and its scroll event heard: one that comes after a list opens closes the list, as it should.
  const centre = (locator) => locator.evaluate((el) => new Promise((done) => {
    el.scrollIntoView({ block: 'center' });
    requestAnimationFrame(() => requestAnimationFrame(done));
  }));
  // Suggestions right to left, by `dir` alone: the list reads and hangs as its field does.
  {
    const page = await open(hash({ page: 'components', dir: 'rtl' }));
    const field = page.getByTestId('suggestion-demo').getByRole('combobox');
    await centre(field);
    await field.focus();
    await page.keyboard.press('ArrowDown');
    await page.getByRole('listbox', { name: 'Approval status' }).waitFor();
    const drawn = await page.evaluate(() => {
      const group = document.activeElement.closest('.datum-input-group').getBoundingClientRect();
      const option = document.querySelector('.datum-select-option[data-active]');
      const list = option.closest('.datum-popover').getBoundingClientRect();
      const label = option.querySelector('.datum-select-option-label');
      const text = document.createRange();
      text.selectNodeContents(label);
      return { edge: list.right - group.right, start: list.right - text.getBoundingClientRect().right, direction: getComputedStyle(option).direction };
    });
    check('suggestions: right to left the list hangs from the field\'s right edge and its words start there', Math.abs(drawn.edge) < 1 && drawn.start < 48 && drawn.direction === 'rtl', JSON.stringify(drawn));
    await page.context().close();
  }
  // Suggestions (decisions/0081, #359): the keys, the pointer, undo, and what the product hears.
  for (const [density, width] of [['compact', 1280], ['touch', 390]]) {
    const page = await open(hash({ page: 'components', density }), { viewport: { width, height: 800 } });
    const at = `${density}, ${width}px`;
    const demo = page.getByTestId('suggestion-demo');
    await centre(demo);
    const field = demo.getByRole('combobox', { name: 'Approval status' });
    const times = () => demo.locator('[data-times]').getAttribute('data-times');
    const now = () => field.evaluate((el) => ({ value: el.value, open: el.getAttribute('aria-expanded'), active: document.getElementById(el.getAttribute('aria-activedescendant') ?? '')?.textContent ?? null, focused: el === document.activeElement }));
    await field.focus();
    check(`suggestions: focus opens nothing (${at})`, (await now()).open === 'false');
    await page.keyboard.press('ArrowDown');
    const list = page.getByRole('listbox', { name: 'Approval status' });
    await list.waitFor();
    const opened = await now();
    const place = await page.evaluate(() => {
      const box = document.querySelector('.datum-popover[data-kind="listbox"]:not(.wb-static-overlay)').getBoundingClientRect();
      const group = document.activeElement.closest('.datum-input-group').getBoundingClientRect();
      const chevron = document.activeElement.nextElementSibling.getBoundingClientRect();
      const active = getComputedStyle(document.querySelector('.datum-select-option[data-active]'));
      return { left: box.left - group.left, wide: box.width - group.width, gap: box.top - group.bottom, inside: box.right <= innerWidth && box.bottom <= innerHeight, chevron: [chevron.width, chevron.height], group: group.height, ring: active.outlineStyle };
    });
    check(`suggestions: ↓ opens the list on the value it has, under the field and as wide (${at})`,
      opened.open === 'true' && opened.active === 'Draft' && opened.focused && Math.abs(place.left) < 1 && place.wide > -1 && Math.abs(place.gap - 4) < 1.5 && place.inside && place.ring === 'solid', JSON.stringify({ opened, place }));
    check(`suggestions: the chevron is a control's height across (${at})`, place.chevron[0] >= { compact: 32, touch: 48 }[density] - 0.5 && place.chevron[1] >= 24, JSON.stringify(place));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const chosen = await now();
    check(`suggestions: Enter types the value, closes, and commits nothing yet (${at})`, chosen.value === 'In review' && chosen.open === 'false' && chosen.focused && await times() === '0', JSON.stringify(chosen));
    await page.keyboard.press('ControlOrMeta+z');
    const undone = await now();
    check(`suggestions: undo takes a chosen value back (${at})`, undone.value === 'Draft', JSON.stringify(undone));
    // By the pointer, from a text half typed: nothing is committed until the field is left.
    await field.fill('half ty');
    await demo.locator('.datum-input-suggest').click();
    await list.getByRole('option', { name: 'Released' }).click();
    const pressed = await now();
    check(`suggestions: a press on the chevron and on a value keeps the focus and commits nothing (${at})`, pressed.value === 'Released' && pressed.focused && await times() === '0', JSON.stringify(pressed));
    await page.keyboard.press('Enter');
    check(`suggestions: the next Enter commits it, as typed (${at})`, await times() === '1' && (await demo.locator('[data-times]').textContent()) === 'Committed: Released');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Tab');
    const left = await now();
    check(`suggestions: Tab closes the list and chooses nothing (${at})`, left.value === 'Released' && left.open === 'false' && !left.focused, JSON.stringify(left));
    // In a dialog: one Escape each for the list, the text and the dialog.
    await page.getByRole('button', { name: 'Edit status…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Approval status' });
    const inside = dialog.getByRole('combobox');
    await inside.waitFor();
    await page.waitForFunction(() => document.activeElement?.id === 'suggestion-in-dialog');
    await page.keyboard.type('x');
    await page.keyboard.press('ArrowDown');
    await list.waitFor();
    const reachable = await list.evaluate((el) => !el.closest('[aria-hidden="true"], [inert]'));
    await page.keyboard.press('Escape');
    const first = [await list.count(), await dialog.count(), await inside.inputValue()];
    await page.keyboard.press('Escape');
    const second = [await dialog.count(), await inside.inputValue()];
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
    const order = JSON.stringify([first, second, await dialog.count()]);
    check(`suggestions: in a dialog Escape closes the list, then puts the text back, then closes the dialog (${at})`, reachable && order === JSON.stringify([[0, 1, 'Draftx'], [1, 'Draft'], 0]), order);
    await page.context().close();
  }
  // Field in a language: the name a browser computes, lang, and a status that drops when there is no room.
  {
    const page = await open(hash({ page: 'components' }));
    const matrix = page.getByTestId('language-field-states');
    await matrix.scrollIntoViewIfNeeded();
    const english = matrix.getByRole('textbox', { name: 'Description EN, English', exact: true }).first();
    check('language field: the name has the code seen, then the language', await english.count() === 1 && await english.getAttribute('lang') === 'en');
    const shown = matrix.getByRole('textbox', { name: 'Description JA, Japanese', exact: true }).first();
    const said = await shown.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '));
    check('language field: the status is the description, not the name', said === 'Shown', said);
    check('language field: a value with no language is named so, and is lang=""',
      await matrix.getByRole('textbox', { name: 'Description no language', exact: true }).first().getAttribute('lang') === '');
    const readOnly = matrix.getByRole('group', { name: 'Description DE, German', exact: true }).first();
    check('language field: read-only is a group named by its label, its text in its language',
      await readOnly.count() === 1 && await readOnly.evaluate((el) => el.querySelector('.datum-field-value').lang === 'de'));
    // Its lines start and end where the text of an editable field does (#185, decisions/0060).
    const edges = await matrix.evaluate((el) => {
      const text = el.querySelector('.datum-field-value');
      const area = el.querySelector('textarea.datum-input');
      const inner = (e) => { const s = getComputedStyle(e); return [parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), parseFloat(s.borderRightWidth) + parseFloat(s.paddingRight)]; };
      const from = (e) => { const r = e.getBoundingClientRect(); const f = e.closest('.datum-field').getBoundingClientRect(); return [r.left - f.left + inner(e)[0], f.right - r.right + inner(e)[1]]; };
      return { text: from(text), area: from(area) };
    });
    check('language field: a read-only text starts and ends where an editable one does', edges.text[0] > 0 && edges.text.every((v, i) => Math.abs(v - edges.area[i]) < 0.1), JSON.stringify(edges));
    // Tab from the last stop before it goes to the first stop after it: nothing in it takes focus.
    const before = await readOnly.evaluate((el) => {
      const stops = [...document.querySelectorAll('input, textarea, select, button, a[href], [tabindex]')]
        .filter((s) => s.tabIndex >= 0 && !s.disabled && s.getClientRects().length);
      const prior = stops.filter((s) => el.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_PRECEDING && !el.contains(s)).at(-1);
      prior?.focus();
      return !!prior && document.activeElement === prior;
    });
    await page.keyboard.press('Tab');
    const landed = await readOnly.evaluate((el) => {
      const now = document.activeElement;
      return { inside: el.contains(now), after: !!(el.compareDocumentPosition(now) & Node.DOCUMENT_POSITION_FOLLOWING), tag: now?.tagName };
    });
    check('language field: Tab passes over a read-only field, which is not a Tab stop', before && !landed.inside && landed.after, JSON.stringify(landed));
    // A code is in the monospace face, in the control and read-only; its label is not (#214).
    const faces = await page.evaluate(() => [...document.querySelectorAll('.datum-field:has(.datum-mono)')].map((el) =>
      ['.datum-mono', '.datum-field-label'].map((part) => getComputedStyle(el.querySelector(part)).fontFamily.includes('Mono'))));
    check('field: a code is in mono, editable and read-only, and its label is not', faces.length > 1 && faces.every(([value, label]) => value && !label), JSON.stringify(faces));
    const grid = page.getByTestId('language-label-grid');
    const rows = await grid.evaluate((el) => [...el.querySelectorAll('.datum-field-label-row')].map((row) => {
      const label = row.querySelector('label').getBoundingClientRect();
      const status = row.querySelector('.datum-field-label-status')?.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      return { labelTop: label.top, statusTop: status?.top, statusEnd: status?.right, rowEnd: r.right, over: row.scrollWidth > row.clientWidth };
    }));
    const dropped = rows[1];
    check('label row: a status with no room beside the label takes a line of its own at the row\'s end, inside it',
      dropped.statusTop > dropped.labelTop + 8 && Math.abs(dropped.statusEnd - dropped.rowEnd) <= 0.5 && !dropped.over, JSON.stringify(dropped));
    await page.context().close();
  }

  // An action at the label row's end (decisions/0066): its hit area ends on the control's top edge and reaches none
  // of it, at compact and touch and on a tighter label line; Tab goes mark, action, control; it is named from the
  // label; its menu's end is on its end; a text action's ring is round its words.
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const matrix = page.getByTestId('field-action-states');
    await matrix.scrollIntoViewIfNeeded();
    const measure = () => matrix.evaluate((el) => [...el.querySelectorAll('.datum-field-label-action')].map((action) => {
      const hit = action.getBoundingClientRect();
      const field = action.closest('.datum-field');
      const control = field.querySelector('.datum-input-group, textarea.datum-input, .datum-field-value').getBoundingClientRect();
      // The row ends where its last line does: the line's middle is half a line above that.
      const row = field.querySelector('.datum-field-label-row');
      const glyph = getComputedStyle(action, '::after');
      const lineMiddle = row.getBoundingClientRect().bottom - parseFloat(getComputedStyle(row).lineHeight) / 2;
      const glyphMiddle = hit.bottom - parseFloat(glyph.bottom) - parseFloat(glyph.height) / 2;
      return { gap: control.top - hit.bottom, height: hit.height, centre: glyphMiddle - lineMiddle, end: field.getBoundingClientRect().right - hit.right };
    }));
    const rows = await measure();
    check(`field action (${density}): the 24px hit area ends on the control's top edge, the glyph centred on the line`,
      rows.length >= 4 && rows.every((r) => Math.abs(r.gap) < 0.5 && Math.abs(r.height - 24) < 0.5 && Math.abs(r.centre) < 0.5 && Math.abs(r.end) < 0.5), JSON.stringify(rows[0]));
    // A FieldLabel in a product's own label | field grid: no control under it, so the hit area is centred on the
    // label's first line, itself centred in a control's height, and stays inside the row. Also in a grid that
    // centres the row on its field and takes DATUM's padding off it, as Assurance Forge's does (#323).
    const inGrid = (centred) => matrix.evaluate((el, centred) => {
      const host = document.createElement('div');
      host.style.cssText = `display: grid; grid-template-columns: 10rem 1fr; gap: 8px${centred ? '; align-items: center' : ''}`;
      const row = el.querySelector('.datum-field-label-row:has(> .datum-field-label-action)').cloneNode(true);
      if (centred) row.style.paddingBlockStart = '0';
      const input = document.createElement('input');
      input.className = 'datum-input';
      host.append(row, input);
      el.append(host);
      const hit = row.querySelector('.datum-field-label-action').getBoundingClientRect();
      const box = row.getBoundingClientRect();
      const style = getComputedStyle(row);
      const glyph = getComputedStyle(row.querySelector('.datum-field-label-action'), '::after');
      const lineMiddle = box.top + parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2;
      const glyphMiddle = hit.bottom - parseFloat(glyph.bottom) - parseFloat(glyph.height) / 2;
      const field = input.getBoundingClientRect();
      const result = { above: hit.top - box.top, below: box.bottom - hit.bottom, centre: glyphMiddle - lineMiddle, hitCentre: (hit.top + hit.bottom) / 2 - lineMiddle,
        toField: (hit.top + hit.bottom) / 2 - (field.top + field.bottom) / 2 };
      host.remove();
      return result;
    }, centred);
    const grid = await inGrid(false);
    check(`field action (${density}): beside its field in a grid, it is centred on the label's line and inside the row`,
      grid.above >= -0.5 && grid.below >= -0.5 && Math.abs(grid.centre) < 0.5 && Math.abs(grid.hitCentre) < 0.5, JSON.stringify(grid));
    const centredGrid = await inGrid(true);
    check(`field action (${density}): beside its field in a grid that centres the row and takes its padding off, it is centred on the label's line and the field (#323)`,
      Math.abs(centredGrid.centre) < 0.5 && Math.abs(centredGrid.hitCentre) < 0.5 && Math.abs(centredGrid.toField) < 0.5, JSON.stringify(centredGrid));
    // A product's tighter label line (an 11px font on a 14px line, #247): the area still ends on the control.
    await matrix.evaluate((el) => el.querySelectorAll('.datum-field-label-row').forEach((row) => { row.style.fontSize = '11px'; row.style.lineHeight = '14px'; }));
    const tight = await measure();
    check(`field action (${density}): on a 14px label line it still ends on the control's top edge, the glyph on the line`,
      tight.every((r) => Math.abs(r.gap) < 0.5 && Math.abs(r.centre) < 0.5), JSON.stringify(tight[0]));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const matrix = page.getByTestId('field-action-states');
    await matrix.scrollIntoViewIfNeeded();
    const field = matrix.locator('.datum-field').filter({ has: page.locator('.datum-toggletip') }).first();
    const mark = field.locator('.datum-toggletip');
    await mark.focus();
    await page.keyboard.press('Tab');
    const second = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    await page.keyboard.press('Tab');
    const third = await page.evaluate(() => document.activeElement?.tagName);
    check('field action: Tab goes from the mark to the action, then to the control', second === 'Actions for Description JA, Japanese' && third === 'TEXTAREA', `${second} → ${third}`);
    // Its menu opens below it, with its end on the trigger's end, named as the trigger is.
    const trigger = field.locator('.datum-field-label-action');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu', { name: 'Actions for Description JA, Japanese' });
    await menu.waitFor();
    const [t, m] = [await trigger.boundingBox(), await menu.locator('xpath=..').boundingBox()];
    check('field action: the menu opens below, its end on the trigger\'s end', Math.abs((t.x + t.width) - (m.x + m.width)) < 1 && m.y >= t.y + t.height,
      JSON.stringify({ triggerEnd: t.x + t.width, menuEnd: m.x + m.width }));
    check('field action: the menu holds the whole text\'s commands under a heading for them',
      await menu.getByRole('group', { name: 'Description, all languages' }).count() === 1);
    await page.keyboard.press('Escape');
    // A text action's box is its reach, a list row tall, with its words in the middle; its ring, 1px round the box of
    // their line, is round the words, which are in the box's middle (#288).
    const text = await page.getByTestId('text-action-states').evaluate((el) => {
      const action = el.querySelector('.datum-field-action');
      const r = action.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(action);
      const words = range.getBoundingClientRect();
      const ring = getComputedStyle(action, '::after');
      const field = action.closest('.datum-field').querySelector('textarea').getBoundingClientRect();
      return { box: [r.width, r.height], words: [words.width, words.height], ring: [parseFloat(ring.width), parseFloat(ring.height)],
        middle: parseFloat(ring.top) + parseFloat(ring.height) / 2 - r.height / 2, start: r.left - field.left };
    });
    check('text action: its box is a list row tall, 24px, the words in its middle; its ring is round the words; it starts on the field\'s edge',
      Math.abs(text.box[1] - 24) < 0.5 && Math.abs(text.box[0] - text.words[0]) < 1 && Math.abs(text.ring[0] - text.words[0]) < 1
      && Math.abs(text.ring[1] - 16) < 0.5 && Math.abs(text.middle) < 0.5 && Math.abs(text.start) < 0.5, JSON.stringify(text));
    // Set at the labels' size: the metadata size by default, and raised with them by --datum-field-label-size (#288).
    const sizes = await page.getByTestId('text-action-states').evaluate((el) => [...el.querySelectorAll('.datum-field')].map((field) => {
      const label = getComputedStyle(field.querySelector('.datum-field-label'));
      const action = field.querySelector('.datum-field-action');
      const style = getComputedStyle(action);
      return { label: [label.fontSize, label.lineHeight], action: [style.fontSize, style.lineHeight], height: action.getBoundingClientRect().height };
    }));
    const raised = sizes.filter((s) => s.label[0] === '14px');
    check('text action: set at the size of the labels round it, 12px by default and 14px with labels raised, its box still 24px',
      sizes.length >= 10 && raised.length >= 5 && sizes.some((s) => s.label[0] === '12px')
      && sizes.every((s) => s.action[0] === s.label[0] && s.action[1] === s.label[1] && Math.abs(s.height - 24) < 0.5), JSON.stringify(sizes.map((s) => s.action[0])));
    await page.context().close();
  }
  {
    // In forced colours a text action is told from text by the link colour and an underline at rest (#289).
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const action = page.getByTestId('text-action-states').locator('.datum-field-action').first();
    await action.scrollIntoViewIfNeeded();
    const look = await action.evaluate((el) => {
      const probe = document.createElement('a');
      probe.href = '#';
      document.body.append(probe);
      const link = getComputedStyle(probe).color;
      probe.remove();
      const style = getComputedStyle(el);
      return { color: style.color, link, line: style.textDecorationLine };
    });
    check('text action, forced colours: link colour and an underline at rest (#289)', look.color === look.link && look.line === 'underline', JSON.stringify(look));
    // Disabled, it is grey and not underlined, as a disabled control is in forced colours (found in review).
    const off = await action.evaluate((el) => {
      const copy = el.cloneNode(true);
      copy.disabled = true;
      el.after(copy);
      const style = getComputedStyle(copy);
      const grey = document.createElement('span');
      grey.style.color = 'GrayText';
      document.body.append(grey);
      const result = { color: style.color, grey: getComputedStyle(grey).color, line: style.textDecorationLine };
      copy.remove();
      grey.remove();
      return result;
    });
    check('text action, forced colours: disabled, it is GrayText and not underlined', off.color === off.grey && off.line === 'none', JSON.stringify(off));
    await page.context().close();
  }

  // One command at the label row's end (#309): hung, sized and placed as a menu's trigger is, its icon where the
  // ellipsis is, at the same size and stroke, at compact and touch; the label does not wrap for it.
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const matrix = page.getByTestId('field-command-states');
    await matrix.scrollIntoViewIfNeeded();
    const boxes = await matrix.evaluate((el) => [...el.querySelectorAll('.datum-field-label-action')].map((action) => {
      const hit = action.getBoundingClientRect();
      const field = action.closest('.datum-field');
      const f = field.getBoundingClientRect();
      const control = field.querySelector('.datum-input-group, textarea.datum-input, .datum-field-value').getBoundingClientRect();
      const row = field.querySelector('.datum-field-label-row');
      const svg = action.querySelector(':scope > svg');
      // The glyph: the command's icon, or the menu's ellipsis drawn by ::after.
      let glyph;
      if (svg) {
        const g = svg.getBoundingClientRect();
        glyph = { size: [g.width, g.height], middle: (g.top + g.bottom) / 2, start: g.left - hit.left, stroke: getComputedStyle(svg).strokeWidth, after: getComputedStyle(action, '::after').content };
      } else {
        const g = getComputedStyle(action, '::after');
        const size = [parseFloat(g.width), parseFloat(g.height)];
        glyph = { size, middle: hit.bottom - parseFloat(g.bottom) - size[1] / 2, start: parseFloat(g.left) };
      }
      const lineMiddle = row.getBoundingClientRect().bottom - parseFloat(getComputedStyle(row).lineHeight) / 2;
      return {
        command: !!svg, menu: action.getAttribute('aria-haspopup') !== null, hit: [hit.width, hit.height], gap: control.top - hit.bottom,
        end: f.right - hit.right, centre: glyph.middle - lineMiddle, glyph, x: hit.left - f.left,
      };
    }));
    const commands = boxes.filter((b) => b.command);
    check(`field command (${density}): its 24px hit area ends on the control's top edge and the field's end, the icon 16px, centred on the line, stroke 1.5, no ellipsis`,
      commands.length >= 20 && commands.every((b) => Math.abs(b.gap) < 0.5 && Math.abs(b.end) < 0.5 && b.hit.every((v) => Math.abs(v - 24) < 0.5)
        && b.glyph.size.every((v) => Math.abs(v - 16) < 0.5) && Math.abs(b.centre) < 0.5 && b.glyph.stroke === '1.5px' && b.glyph.after === 'none'),
      JSON.stringify(commands[0]));
    // Beside a menu, in one column: the same place and size, the glyph at the same place in its hit area.
    const pairs = await matrix.evaluate((el) => [...el.querySelectorAll('.wb-field-list')].map((list) => [...list.querySelectorAll('.datum-field-label-action')].map((a) => {
      const r = a.getBoundingClientRect();
      const svg = a.querySelector(':scope > svg');
      const g = svg ? svg.getBoundingClientRect() : null;
      const after = getComputedStyle(a, '::after');
      return { left: r.left, right: r.right, width: r.width, height: r.height,
        glyphStart: g ? g.left - r.left : parseFloat(after.left), glyphFromBottom: g ? r.bottom - g.bottom : parseFloat(after.bottom) };
    })));
    check(`field command (${density}): beside a menu's trigger, the same position and size, the glyph in the same place`,
      pairs.length >= 4 && pairs.every(([menu, command]) => menu && command && ['left', 'right', 'width', 'height', 'glyphStart', 'glyphFromBottom'].every((k) => Math.abs(menu[k] - command[k]) < 0.5)),
      JSON.stringify(pairs[0]));
    // A short label on a dock-wide row stays on one line: the row keeps the action's room at its end, and no more.
    const label = await page.getByTestId('field-command-composition').evaluate((el) => [...el.querySelectorAll('.datum-field-label-row:has(svg)')].map((row) => {
      const text = row.querySelector('.datum-field-label');
      return { lines: Math.round(text.getBoundingClientRect().height / parseFloat(getComputedStyle(text).lineHeight)), row: row.getBoundingClientRect().height, line: parseFloat(getComputedStyle(row).lineHeight) };
    }));
    check(`field command (${density}): the label beside it stays on one line, and the row is one line tall`,
      label.length === 2 && label.every((r) => r.lines === 1 && Math.abs(r.row - r.line) < 0.5), JSON.stringify(label));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const composition = page.getByTestId('field-command-composition');
    await composition.scrollIntoViewIfNeeded();
    const [stop, kept] = await composition.getByRole('button', { name: 'Stop citing', exact: true }).all();
    const describedBy = (el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | ');
    check('field command: a button named by its command, no popup, described by the field\'s label',
      await stop.getAttribute('aria-haspopup') === null && await stop.getAttribute('aria-expanded') === null && await stop.evaluate(describedBy) === 'Evidence');
    // Reached by Tab from the description's menu trigger, after the description's text.
    await composition.getByRole('button', { name: 'Actions for Description EN, English' }).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    check('field command: Tab reaches it after the field above it', await stop.evaluate((el) => document.activeElement === el));
    // Its name shows as a tooltip above it.
    const tip = page.getByRole('tooltip').filter({ hasText: 'Stop citing' });
    await tip.waitFor();
    const [t, b] = [await tip.boundingBox(), await stop.boundingBox()];
    check('field command: its name shows as a tooltip above it on keyboard focus', t.y + t.height <= b.y + 0.5, JSON.stringify({ tipBottom: t.y + t.height, top: b.y }));
    await page.keyboard.press('Enter');
    const said = await page.getByTestId('field-command-said').textContent();
    check('field command: Enter runs it', said === 'Stop citing: nothing behind it here.', said);
    // Unavailable: a Tab stop, it says why, and runs nothing.
    await page.keyboard.press('Tab');
    const state = await kept.evaluate((el) => ({ focused: document.activeElement === el, disabled: el.getAttribute('aria-disabled'), said: el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | ') }));
    await page.keyboard.press('Enter');
    const after = await page.getByTestId('field-command-said').textContent();
    check('field command: unavailable, it is a Tab stop described by the label and its reason, and Enter runs nothing',
      state.focused && state.disabled === 'true' && state.said === 'Evidence | A reviewed case keeps its citations' && after === said, JSON.stringify({ ...state, after }));
    // Its reason stands clear of the field's control, not over its value.
    const why = page.locator('.datum-tooltip[data-reason]').filter({ hasText: 'A reviewed case keeps its citations' });
    await why.waitFor();
    const [w, control] = [await why.boundingBox(), await kept.evaluate((el) => {
      const r = el.closest('.datum-field-label-row').nextElementSibling.getBoundingClientRect();
      return { bottom: r.bottom };
    })];
    check('field command: unavailable, its reason stands clear of the field\'s control', w.y >= control.bottom, JSON.stringify({ reasonTop: w.y, controlBottom: control.bottom }));
    await page.context().close();
  }
  {
    // Forced colours: the icon in the button's text colour, GrayText when unavailable.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const composition = page.getByTestId('field-command-composition');
    await composition.scrollIntoViewIfNeeded();
    const colours = await composition.evaluate((el) => {
      const probe = (color) => { const s = document.createElement('span'); s.style.color = color; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
      return { strokes: [...el.querySelectorAll('.datum-field-label-action > svg')].map((svg) => getComputedStyle(svg).stroke), text: probe('ButtonText'), grey: probe('GrayText') };
    });
    check('field command, forced colours: its icon is ButtonText, GrayText when unavailable',
      colours.strokes.length === 2 && colours.strokes[0] === colours.text && colours.strokes[1] === colours.grey, JSON.stringify(colours));
    await page.context().close();
  }

  // At the end of a list of groups of fields (#288): its box one group gap after the last group, and the row after the
  // list further from it than that by a step of the spacing scale or more, at compact and touch.
  const SCALE = [0, 4, 8, 12, 16, 24, 32, 48, 64];
  for (const [density, row] of [['compact', 24], ['touch', 48]]) {
    const page = await open(hash({ page: 'components', density }));
    const list = page.getByTestId('field-action-list');
    await list.scrollIntoViewIfNeeded();
    const gaps = await list.evaluate((el) => {
      const action = el.querySelector('.datum-field-action').getBoundingClientRect();
      const items = [...el.querySelectorAll('[data-item]')];
      const last = items.at(-1).getBoundingClientRect();
      const following = el.querySelector('.datum-checkbox').getBoundingClientRect();
      const between = items.length > 1 ? items[1].getBoundingClientRect().top - items[0].getBoundingClientRect().bottom : null;
      return { box: action.height, before: action.top - last.bottom, after: following.top - action.bottom, between };
    });
    const step = SCALE.find((v) => v > gaps.before + 0.5);
    check(`list-end action (${density}): its box is a list row; it is one group gap after the last group; more after it than before, by a scale step`,
      Math.abs(gaps.box - row) < 0.5 && Math.abs(gaps.before - gaps.between) < 0.5 && step !== undefined && gaps.after >= step - 0.5, JSON.stringify(gaps));
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'components' }));
    const list = page.getByTestId('field-action-list');
    await list.scrollIntoViewIfNeeded();
    const add = list.getByRole('button', { name: 'Add a description' });
    check('list-end action: a plain button described by the list\'s name, opening nothing',
      await add.getAttribute('aria-haspopup') === null && await add.getAttribute('aria-expanded') === null
      && await add.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' ')) === 'Descriptions');
    await add.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    const added = await page.evaluate(() => ({ name: document.activeElement.labels?.[0]?.textContent, items: document.querySelectorAll('[data-testid="field-action-list"] [data-item]').length }));
    check('list-end action: adding moves focus into the first field of the new item, whose label is the announcement', added.name === 'Description 3' && added.items === 3, JSON.stringify(added));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.classList.contains('datum-field-action'));
    const dismissed = await page.evaluate(() => ({ focus: document.activeElement.textContent, items: document.querySelectorAll('[data-testid="field-action-list"] [data-item]').length }));
    check('list-end action: Escape on the empty new item removes it and puts focus back on the action', dismissed.focus === 'Add a description' && dismissed.items === 2, JSON.stringify(dismissed));
    // Left empty from its menu trigger, by Shift+Tab out of the group, it goes too (review of #288).
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    await page.keyboard.press('Shift+Tab');
    const onTrigger = await page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);
    await page.keyboard.press('Shift+Tab');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="field-action-list"] [data-item]').length === 2);
    const left = await page.evaluate(() => ({ items: document.querySelectorAll('[data-testid="field-action-list"] [data-item]').length, focus: document.activeElement.labels?.[0]?.textContent }));
    check('list-end action: a new item left empty by Shift+Tab through its menu trigger is removed, and focus stays where it went',
      /Description 3/.test(onTrigger) && left.items === 2 && left.focus === 'Reference', JSON.stringify({ onTrigger, ...left }));
    // Removing an item: focus goes to the next item's first field, else the previous one's.
    await list.getByRole('button', { name: 'Actions for Description 1' }).click();
    await page.getByRole('menuitem', { name: 'Remove Description 1' }).click();
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="field-action-list"] [data-item]').length === 1);
    await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
    const next = await page.evaluate(() => document.activeElement.value);
    check('list-end action: removing an item moves focus to the first field of the next item', next.startsWith('Measured'), next);
    await list.getByRole('button', { name: 'Actions for Description 1' }).click();
    await page.getByRole('menuitem', { name: 'Remove Description 1' }).click();
    await page.waitForFunction(() => document.activeElement?.classList.contains('datum-field-action'));
    check('list-end action: removing the last item left moves focus to the action', true);
    // Where the list cannot grow it is unavailable with its reason, and keeps its Tab stop.
    const full = page.getByTestId('field-action-list-full').getByRole('button', { name: 'Add a description' });
    await full.focus();
    await page.keyboard.press('Enter');
    const state = await full.evaluate((el) => ({
      disabled: el.getAttribute('aria-disabled'), focused: document.activeElement === el,
      said: el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | '),
      items: el.closest('[data-testid]').querySelectorAll('[data-item]').length,
    }));
    const tip = await page.locator('.datum-tooltip[data-reason]').filter({ hasText: 'up to 2 descriptions' }).isVisible();
    check('list-end action: where the list cannot grow it is unavailable, a Tab stop, says why, and adds nothing',
      state.disabled === 'true' && state.focused && state.said === 'Descriptions | This specimen holds up to 2 descriptions' && state.items === 2 && tip, JSON.stringify({ ...state, tip }));
    await page.context().close();
  }

  // A field's error that comes while it has focus is said (#251)
  // A description that changes under focus is not read, so the error is said once in the field's polite
  // region; typing on with the same error says nothing more, and leaving the error empties the region.
  {
    const page = await open(hash({ page: 'components' }));
    const field = page.getByTestId('typed-check-field').getByRole('textbox', { name: 'Language tag' });
    const region = page.getByTestId('typed-check-field').locator('[role="status"]');
    await field.scrollIntoViewIfNeeded();
    await field.click();
    await page.keyboard.press('End');
    await region.evaluate((el) => {
      window.__fieldSaid = 0;
      new MutationObserver((records) => { window.__fieldSaid += records.reduce((n, r) => n + r.addedNodes.length, 0); })
        .observe(el, { childList: true });
    });
    await page.keyboard.type(' GB');
    const typed = { said: await page.evaluate(() => window.__fieldSaid), text: await region.textContent(), invalid: await field.getAttribute('aria-invalid') };
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    // Read once the field is valid again: the region empties in the same render.
    await page.waitForFunction((el) => !el.hasAttribute('aria-invalid'), await field.elementHandle(), { timeout: 2000 }).catch(() => {});
    const cleared = { text: await region.textContent(), invalid: await field.getAttribute('aria-invalid') };
    check('field: an error that comes while it has focus is said once, and goes with it (#251)',
      typed.said === 1 && typed.text === 'Error: A tag has no spaces, such as en-GB.' && typed.invalid === 'true' && cleared.text === '' && cleared.invalid === null,
      JSON.stringify({ typed, cleared }));
    await page.context().close();
  }

  // A standalone input, refused (#254)
  // A single-line input with no input group takes the error boundary when refused, and its focus ring moves
  // outside it, as a group's and a text area's do.
  {
    const page = await open(hash({ page: 'components' }));
    const input = page.locator('input.datum-input[aria-invalid="true"]:not(.datum-input-group > *):not(:disabled)').first();
    await input.scrollIntoViewIfNeeded();
    const read = () => input.evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--datum-status-error)';
      el.parentElement.append(probe);
      const error = getComputedStyle(probe).color;
      probe.remove();
      const cs = getComputedStyle(el);
      return { error, sides: [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor], offset: parseFloat(cs.outlineOffset), outline: cs.outlineStyle };
    });
    const rest = await read();
    await input.hover();
    const hovered = await read();
    await input.focus();
    const focused = await read();
    check('standalone input: refused, all four sides take the error colour, hovered too (#254)',
      [...rest.sides, ...hovered.sides].every((c) => c === rest.error), JSON.stringify({ rest, hovered }));
    check('standalone input: refused and focused, the ring is outside the error boundary (#254)',
      focused.outline === 'solid' && focused.offset > 0 && focused.sides.every((c) => c === rest.error), JSON.stringify(focused));
    await page.context().close();
  }

  // Multi-line field (decisions/0042, #50)
  // A text area grows a line at a time from 3 lines to 10, then scrolls; it has no resize grip; one line
  // of it is one control tall, its first line where an input's text sits. A field label's mark ends on the
  // control's top edge, a single-line field's, a text area's or a select's, so its top row of pixels is the field's
  // (it overlapped by 0.91px, #50). Beside its field in a product's own grid, a label's line is on the
  // field's first line, and its mark's hit area stays in the label column.
  {
    for (const density of ['compact', 'comfortable', 'touch']) {
      const page = await open(hash({ page: 'components', density }));
      const matrix = page.locator('[data-testid="multiline-states"]');
      await matrix.scrollIntoViewIfNeeded();
      const shape = await matrix.evaluate((m) => {
        const areas = [...m.querySelectorAll('textarea')];
        const cs = getComputedStyle(areas[0]);
        const lh = parseFloat(cs.lineHeight);
        const control = parseFloat(cs.getPropertyValue('--datum-control-height'));
        const height = (el) => Math.round(el.getBoundingClientRect().height * 100) / 100;
        const short = height(areas[0]);
        const long = areas[4];
        const capped = { height: height(long), scrolls: long.scrollHeight > long.clientHeight };
        const probe = areas[0];
        const kept = probe.value;
        probe.style.setProperty('--datum-textarea-rows', '1');
        const heights = [];
        for (let lines = 0; lines <= 12; lines += 1) {
          probe.value = Array.from({ length: lines }, (_, i) => `Line ${i + 1}`).join('\n');
          heights.push(height(probe));
        }
        probe.style.removeProperty('--datum-textarea-rows');
        probe.value = kept;
        return { lh, control, pad: parseFloat(cs.paddingTop), resize: areas.map((a) => getComputedStyle(a).resize), short, capped, heights };
      });
      check(`multi-line field at ${density}: no resize grip, and its first line inset (control − line) / 2 − 1`,
        shape.resize.every((r) => r === 'none') && shape.pad === (shape.control - shape.lh) / 2 - 1, JSON.stringify({ resize: [...new Set(shape.resize)], pad: shape.pad }));
      check(`multi-line field at ${density}: one line is one control tall, and it grows a line at a time to 10, then scrolls`,
        shape.heights[0] === shape.control && shape.heights[1] === shape.control
          && shape.heights.slice(2, 11).every((h, i) => h - shape.heights[i + 1] === shape.lh)
          && shape.heights[11] === shape.heights[10] && shape.heights[12] === shape.heights[10]
          && shape.short === shape.control + 2 * shape.lh && shape.capped.height === shape.control + 9 * shape.lh && shape.capped.scrolls,
        JSON.stringify(shape));

      // Every field label's mark on the page, in view: its hit area ends on its control's top edge.
      const marks = await page.locator('.datum-field > .datum-field-label-row .datum-toggletip').all();
      const results = [];
      for (const mark of marks) {
        await mark.scrollIntoViewIfNeeded();
        results.push(await mark.evaluate((m) => {
          const row = m.parentElement;
          const control = row.parentElement.querySelector(':scope > .datum-input-group, :scope > textarea, :scope > .datum-select').getBoundingClientRect();
          const b = m.getBoundingClientRect();
          const line = row.getBoundingClientRect();
          const glyph = b.top + parseFloat(getComputedStyle(m, '::after').top) + parseFloat(getComputedStyle(m, '::after').height) / 2;
          const x = Math.min(Math.max((b.left + b.right) / 2, control.left + 1), control.right - 1);
          return { gap: Math.round((control.top - b.bottom) * 100) / 100, topRow: !document.elementFromPoint(x, control.top + 0.5)?.closest('.datum-toggletip'),
            glyphOnLine: Math.abs(glyph - (line.top + line.height / 2)) <= 0.5 };
        }));
      }
      check(`field label's mark at ${density}: its hit area ends on the control's top edge, the control keeps its top row, the glyph is on the label's line`,
        results.length >= 6 && results.every((r) => r.gap >= 0 && r.gap <= 0.5 && r.topRow && r.glyphOnLine), JSON.stringify(results.filter((r) => !(r.gap >= 0 && r.gap <= 0.5 && r.topRow && r.glyphOnLine)).slice(0, 3)) + ` of ${results.length}`);

      const grid = page.locator('[data-testid="field-label-grid"]');
      await grid.scrollIntoViewIfNeeded();
      const beside = await grid.evaluate((g) => [...g.querySelectorAll(':scope > .datum-field-label-row')].map((row) => {
        const field = row.nextElementSibling;
        const control = field.querySelector('.datum-input-group, textarea').getBoundingClientRect();
        const control1 = parseFloat(getComputedStyle(field).getPropertyValue('--datum-control-height'));
        const label = row.querySelector('label').getBoundingClientRect();
        const mark = row.querySelector('.datum-toggletip')?.getBoundingClientRect();
        return { lineOnFirstLine: Math.abs(label.top + label.height / 2 - (control.top + control1 / 2)) <= 0.5,
          markInColumn: mark ? mark.right <= field.getBoundingClientRect().left + 0.5 && mark.left >= label.right - 0.5 : null };
      }));
      check(`field label beside its field at ${density}: its line is on the field's first line, and its mark's hit area stays in the label column`,
        beside.length === 3 && beside.every((r) => r.lineOnFirstLine && r.markInColumn !== false) && beside.some((r) => r.markInColumn === true), JSON.stringify(beside));
      await page.context().close();
    }

    // In a composition: the diagram workspace's Details, a Description named by its label and described by its hint.
    const page = await open(hash({ page: 'compositions' }));
    const description = page.getByRole('textbox', { name: 'Description', exact: true });
    const said = await description.evaluate((el) => ({ tag: el.tagName, hint: document.getElementById(el.getAttribute('aria-describedby'))?.textContent, help: !!el.closest('.datum-field').querySelector('.datum-field-label-row .datum-toggletip') }));
    check('diagram details: a Description text area, with its hint as its description and a mark after its label', said.tag === 'TEXTAREA' && said.hint?.startsWith('Plain text') && said.help, JSON.stringify(said));
    await page.context().close();
  }

  // #349: a label too long for its column breaks after its language's dot, never before it, and an English one still
  // breaks between its words.
  for (const name of enginesToCompare) {
    const page = await open(hash({ page: 'components' }), { engine: name });
    const wrong = await page.evaluate(() => {
      const row = document.querySelector('.datum-field-label-row:has(.datum-field-language)').cloneNode(true);
      const label = row.querySelector('.datum-field-label');
      const language = label.querySelector('.datum-field-language');
      const box = document.createElement('div');
      box.append(row);
      document.querySelector('.wb-surface').append(box);
      const bad = [];
      const last = document.createRange();
      const code = document.createRange();
      for (const text of ['成果物名', '説明', 'Artifact name']) {
        label.replaceChildren(document.createTextNode(text), language);
        last.setStart(label.firstChild, text.length - 1);
        last.setEnd(label.firstChild, text.length);
        code.selectNodeContents(language);
        for (let width = 200; width >= 64; width -= 4) {
          box.style.inlineSize = `${width}px`;
          const end = last.getBoundingClientRect().top;
          const dot = language.getClientRects()[0].top;
          if (Math.abs(end - dot) > 4) bad.push(`${text} at ${width}: the dot starts a line`);
          // Where the word and the code fit on one line together, they stay together.
          const word = Object.assign(document.createElement('span'), { style: 'white-space: nowrap; position: absolute' });
          word.append(text.split(' ').at(-1), language.cloneNode(true));
          label.append(word);
          const fits = word.getBoundingClientRect().width <= label.parentElement.clientWidth - parseFloat(getComputedStyle(label.parentElement).paddingRight) - 40;
          word.remove();
          if (fits && Math.abs(code.getClientRects()[0].top - dot) > 4) bad.push(`${text} at ${width}: broken with room`);
        }
      }
      box.remove();
      return bad;
    });
    check(`field label (${name}): a language's dot never starts a line, at any width (#349)`, wrong.length === 0, wrong.slice(0, 4).join('; '));
    await page.context().close();
  }
}
