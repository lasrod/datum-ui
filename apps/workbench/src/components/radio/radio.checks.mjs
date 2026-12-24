// The radio's checks in a real browser (decisions/0072, #325), run by apps/workbench/scripts/interact.mjs against a
// running dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function radioChecks({ hash, check, open, engine: run, skip, enginesToCompare }) {
  // Keyboard with none chosen: one Tab stop, Tab reaches the first, choosing nothing; the arrows choose. The keys
  // are the browser's, and DATUM promises no more (decisions/0072): Chromium's Shift+Tab to the last and its wrap
  // are checked as Chromium's. A button is put either side of a group, so Tab comes from just outside it. Each
  // way on a page of its own: Chromium goes back to the radio of a group focused last.
  const plainGroup = async (engine = run) => {
    const page = await open(hash({ page: 'components' }), { engine });
    const group = page.locator('[data-radio-demo="plain"] fieldset');
    await group.scrollIntoViewIfNeeded();
    await group.evaluate((el) => {
      const before = document.createElement('button');
      before.textContent = 'Before';
      before.id = 'radio-before';
      const after = document.createElement('button');
      after.textContent = 'After';
      after.id = 'radio-after';
      el.before(before);
      el.after(after);
    });
    const state = () => group.evaluate((el) => ({
      focused: [...el.querySelectorAll('input')].indexOf(document.activeElement),
      checked: [...el.querySelectorAll('input')].findIndex((input) => input.checked),
      count: el.querySelectorAll('input').length,
    }));
    return { page, state };
  };
  if (run !== 'chromium') {
    const why = 'a native group\'s Shift+Tab and wrap are each browser\'s own, and these record Chromium\'s (decisions/0072)';
    skip('radio (Chromium): with none chosen, Shift+Tab reaches the last radio and chooses nothing', why);
    skip('radio (Chromium): an arrow chooses, and Down from the last wraps to the first', why);
  } else {
    const { page, state } = await plainGroup();
    await page.locator('#radio-after').focus();
    await page.keyboard.press('Shift+Tab');
    const last = await state();
    check('radio (Chromium): with none chosen, Shift+Tab reaches the last radio and chooses nothing', last.focused === last.count - 1 && last.checked === -1, JSON.stringify(last));
    await page.keyboard.press('ArrowDown');
    const wrapped = await state();
    check('radio (Chromium): an arrow chooses, and Down from the last wraps to the first', wrapped.focused === 0 && wrapped.checked === 0, JSON.stringify(wrapped));
    await page.context().close();
  }
  {
    const { page, state } = await plainGroup();
    await page.locator('#radio-before').focus();
    await page.keyboard.press('Tab');
    const first = await state();
    check('radio: with none chosen, Tab reaches the first radio and chooses nothing', first.focused === 0 && first.checked === -1, JSON.stringify(first));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    check('radio: the group is one Tab stop', await page.evaluate(() => document.activeElement?.id === 'radio-after'));

    // A press on the description chooses, as on the label: the whole row is the target.
    const described = page.locator('[data-radio-demo="described"]');
    const asked = described.locator('.datum-radio').nth(1);
    // At the description's place: the label reaches over it, which is what makes the row the target.
    const text = await asked.locator('.datum-radio-description').boundingBox();
    await page.mouse.click(text.x + 4, text.y + 4);
    check('radio: a press on the description chooses the radio', await asked.locator('input').isChecked());
    await page.context().close();
  }

  // The (?)'s target, and the row's: at compact and at touch the row of one line is a control tall. Over a
  // description the mark's hit area is the label's line and the padding over it, 24px or more (WCAG 2.5.8), and a
  // list row wide (48px at touch); in height it is under DATUM's touch minimum, by the owner's choice
  // (decisions/0072). It starts on the row's top, ends where the description starts, so a press on the description
  // never opens the toggletip, and does not reach the row's end.
  for (const density of ['compact', 'touch']) {
    for (const locale of ['en', 'ja']) {
      const page = await open(hash({ page: 'components', density, locale }));
      const described = page.locator('[data-radio-demo="described"]');
      await described.scrollIntoViewIfNeeded();
      const m = await described.evaluate((root) => {
        // The sizes as used: a probe resolves the calc() that a custom property keeps as written.
        const size = (name) => {
          const probe = document.createElement('div');
          probe.style.blockSize = `var(${name})`;
          root.append(probe);
          const h = probe.getBoundingClientRect().height;
          probe.remove();
          return h;
        };
        const control = size('--datum-control-height');
        const row = size('--datum-list-row-height');
        const line = size('--datum-type-control-line-height');
        const marks = [...root.querySelectorAll('.datum-radio')].filter((r) => r.querySelector('.datum-radio-label .datum-toggletip')).map((r) => {
          const box = r.getBoundingClientRect();
          const hit = r.querySelector('.datum-radio-label .datum-toggletip').getBoundingClientRect();
          const description = r.querySelector('.datum-radio-description').getBoundingClientRect();
          // What a press at the middle of the description's first line reaches.
          const under = document.elementFromPoint(description.left + 4, description.top + 2);
          return { h: hit.height, w: hit.width, top: hit.top - box.top, gap: description.top - hit.bottom, short: box.right - hit.right,
            pressOnDescription: under?.closest('.datum-toggletip') ? 'toggletip' : under?.closest('.datum-radio') === r ? 'row' : 'other' };
        });
        const plain = [...document.querySelectorAll('[data-radio-demo="plain"] .datum-radio')].map((r) => r.getBoundingClientRect().height);
        return { control, row, line, marks, plain };
      });
      check(`radio at ${density}, ${locale}: a choice of one line is a control tall`, m.plain.every((h) => Math.abs(h - m.control) <= 0.5), JSON.stringify(m.plain));
      const pad = (m.control - m.line) / 2;
      check(`radio at ${density}, ${locale}: the (?)'s hit area is the label's line and the padding over it, a list row wide, starts on the row's top, ends where the description starts and short of the row's end`,
        m.marks.length === 2 && m.marks.every((k) => Math.abs(k.h - (pad + m.line)) <= 0.5 && k.h >= 24 && k.w >= Math.max(24, m.row) - 0.01
          && Math.abs(k.top) <= 0.5 && Math.abs(k.gap) <= 0.5 && k.short > 0),
        JSON.stringify({ row: m.row, pad, marks: m.marks.map(({ h, w, top, gap, short }) => ({ h, w, top, gap, short })) }));
      check(`radio at ${density}, ${locale}: a press on the description reaches the row, not the (?)`, m.marks.every((k) => k.pressOnDescription === 'row'),
        m.marks.map((k) => k.pressOnDescription).join(', '));
      await page.context().close();
    }
  }

  // WebKit drops :focus-visible from a radio an arrow key moved to. The ring is drawn from data-focus-visible
  // too, set while focus came by keyboard: after an arrow the focused radio, and the focused segment of a
  // segmented control, still show a ring.
  if (enginesToCompare.includes('webkit')) {
    const { page, state } = await plainGroup('webkit');
    await page.locator('#radio-before').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowDown');
    const moved = await state();
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    check('radio (WebKit): after an arrow, the focused radio still shows its focus ring', moved.focused === 1 && ring !== 'none', JSON.stringify({ ...moved, ring }));
    const camera = page.getByRole('radiogroup', { name: 'Camera' });
    await camera.scrollIntoViewIfNeeded();
    await camera.evaluate((el) => {
      const before = document.createElement('button');
      before.textContent = 'Before';
      before.id = 'segmented-before';
      el.before(before);
    });
    await page.locator('#segmented-before').focus();
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => document.activeElement?.value);
    await page.keyboard.press('ArrowRight');
    const segment = await page.evaluate(() => ({ value: document.activeElement?.value,
      ring: document.activeElement?.matches('.datum-segmented input') ? getComputedStyle(document.activeElement.nextElementSibling).outlineStyle : 'not a segment' }));
    check('segmented (WebKit): after an arrow, the focused segment still shows its focus ring', segment.value !== first && segment.ring !== 'none' && segment.ring !== 'not a segment',
      JSON.stringify({ first, ...segment }));
    await page.context().close();
  }

  // A radio in a checkbox's row draws no mixed mark: a radio of a group with none checked matches
  // :indeterminate, and the checkbox's mixed mark is for a checkbox alone (#325).
  {
    const page = await open(hash({ page: 'components' }));
    const m = await page.evaluate(() => {
      const holder = document.createElement('div');
      holder.innerHTML = '<label class="datum-checkbox"><input type="radio" name="mixed-325"><span>Radio</span></label>'
        + '<label class="datum-checkbox"><input type="checkbox"><span>Checkbox</span></label>';
      document.querySelector('[data-radio-states]').append(holder);
      const [radio, box] = holder.querySelectorAll('input');
      box.indeterminate = true;
      const mark = (el) => getComputedStyle(el, '::before').scale;
      const result = { radioIndeterminate: radio.matches(':indeterminate'), radioMark: mark(radio), checkboxMark: mark(box),
        radioFill: getComputedStyle(radio).backgroundColor, checkboxFill: getComputedStyle(box).backgroundColor };
      holder.remove();
      return result;
    });
    check('radio: in a checkbox\'s row with none checked, it matches :indeterminate but draws no mixed mark; a mixed checkbox still does (#325)',
      m.radioIndeterminate && m.radioMark === '0' && m.checkboxMark !== '0' && m.radioFill !== m.checkboxFill, JSON.stringify(m));
    await page.context().close();
  }

  // The long list: one Tab stop from the filter, none chosen; the arrows cross the groups; an unavailable choice
  // stays in the order, takes focus, keeps the choice where it was and says why on Space.
  {
    const page = await open(hash({ page: 'compositions' }));
    const dialog = page.locator('.wb-guideline-specimen').first();
    await dialog.scrollIntoViewIfNeeded();
    const list = dialog.getByRole('radiogroup', { name: 'Guideline' });
    const filter = dialog.getByRole('textbox', { name: 'Filter guidelines' });
    await filter.focus();
    await page.keyboard.press('Tab');
    const g11 = list.getByRole('radio', { name: 'G1.1 Goal states one claim' });
    check('radio list: Tab from the filter reaches the first guideline, and chooses none',
      await g11.evaluate((el) => el === document.activeElement) && await list.locator('input:checked').count() === 0);
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowDown');
    const g21 = list.getByRole('radio', { name: 'G2.1 Terms are defined' });
    check('radio list: the arrows cross from one pass to the next, and choose', await g21.isChecked() && await g21.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const g23 = list.getByRole('radio', { name: 'G2.3 Claims are in the present' });
    const g22 = list.getByRole('radio', { name: 'G2.2 No vague qualifiers' });
    check('radio list: an arrow onto an unavailable guideline focuses it, and the choice stays where it was',
      await g23.evaluate((el) => el === document.activeElement) && !await g23.isChecked() && await g22.isChecked());
    await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    const said = await g23.evaluate((el) => [...el.closest('.datum-radio').querySelectorAll('[role="status"]')].map((r) => r.textContent).join(''));
    check('radio list: Space on an unavailable guideline says why, and chooses nothing',
      said === 'Retired in this version of the guidelines' && !await g23.isChecked() && await g22.isChecked(), said);
    await page.keyboard.press('Escape');

    // Focus rings stay whole at the scroll area's edges, and the radios start where the filter field does.
    // The ring is measured from the computed outline, on the first radio scrolled to the top and on the last
    // scrolled to the end, against the area's padding box, where it clips.
    const ring = async (radio, end) => radio.evaluate((el, atEnd) => {
      const area = el.closest('.datum-scroll-area');
      area.scrollTop = atEnd ? area.scrollHeight : 0;
      el.focus({ preventScroll: true });
      const s = getComputedStyle(el);
      const reach = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
      const r = el.getBoundingClientRect();
      const a = area.getBoundingClientRect();
      const clip = { left: a.left + area.clientLeft, top: a.top + area.clientTop, right: a.left + area.clientLeft + area.clientWidth, bottom: a.top + area.clientTop + area.clientHeight };
      const field = el.closest('.wb-guideline').querySelector('.datum-input-group, .datum-input').getBoundingClientRect();
      return { reach, outline: s.outlineStyle, start: r.left - reach - clip.left, top: r.top - reach - clip.top, end: clip.right - (r.right + reach),
        bottom: clip.bottom - (r.bottom + reach), toField: r.left - field.left, visible: !atEnd || r.bottom <= clip.bottom };
    }, end);
    const top = await ring(g11, false);
    check('radio list: the first radio\'s focus ring is whole at the scroll area\'s start and top edges, and the radio starts where the filter field does',
      top.outline !== 'none' && top.reach >= 4 && top.start >= -0.01 && top.top >= -0.01 && Math.abs(top.toField) <= 0.5, JSON.stringify(top));
    const last = list.locator('input[type="radio"]').last();
    const bottom = await ring(last, true);
    check('radio list: scrolled to the end, the last radio\'s focus ring is whole at the bottom edge', bottom.visible && bottom.bottom >= -0.01 && bottom.start >= -0.01,
      JSON.stringify(bottom));

    // A choice the arrows reach near an edge is shown whole, its description too, not its radio alone.
    await g11.evaluate((el) => { el.closest('.datum-scroll-area').scrollTop = 0; });
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    await filter.focus();
    await page.keyboard.press('Tab');
    const cut = [];
    const count = await list.locator('input[type="radio"]').count();
    for (let i = 1; i < count; i += 1) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(30);
      const m = await page.evaluate(() => {
        const row = document.activeElement.closest('.datum-radio');
        const area = row.closest('.datum-scroll-area');
        const r = row.getBoundingClientRect();
        const a = area.getBoundingClientRect();
        return { name: row.querySelector('label').textContent, top: r.top - (a.top + area.clientTop), bottom: a.top + area.clientTop + area.clientHeight - r.bottom };
      });
      if (m.top < -0.5 || m.bottom < -0.5) cut.push(m);
    }
    await page.keyboard.press('Escape');
    check('radio list: each choice the arrows reach is scrolled into view whole, its description too', cut.length === 0, JSON.stringify(cut));

    // The edge lines: a 1px line at the list's top while content is scrolled past it, and at its bottom while
    // there is more below; level with the filter field, not with the scroll area's pull-out.
    const edges = async (where) => list.evaluate(async (el, at) => {
      const area = el.querySelector('.datum-scroll-area');
      area.scrollTop = at === 'top' ? 0 : at === 'end' ? area.scrollHeight : (area.scrollHeight - area.clientHeight) / 2;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const frame = el.querySelector('.datum-radio-list-frame');
      const line = (pseudo) => { const s = getComputedStyle(frame, pseudo); return { opacity: Number(s.opacity), width: s.borderTopWidth }; };
      const field = el.closest('.wb-guideline').querySelector('.datum-input-group, .datum-input').getBoundingClientRect();
      const f = frame.getBoundingClientRect();
      return { top: line('::before'), bottom: line('::after'), start: f.left - field.left, end: f.right - field.right };
    }, where);
    const atTop = await edges('top');
    const middle = await edges('middle');
    const atEnd = await edges('end');
    check('radio list: the top line shows only while content is scrolled past the top, the bottom one only while there is more below, each 1px and level with the filter field',
      atTop.top.opacity === 0 && atTop.bottom.opacity === 1 && middle.top.opacity === 1 && middle.bottom.opacity === 1
        && atEnd.top.opacity === 1 && atEnd.bottom.opacity === 0 && atTop.top.width === '1px' && Math.abs(atTop.start) <= 0.5 && Math.abs(atTop.end) <= 0.5,
      JSON.stringify({ atTop, middle, atEnd }));

    // Unavailable: its label and its description are both drawn in the disabled text colour.
    const dim = await g23.evaluate((el) => {
      const row = el.closest('.datum-radio');
      const probe = document.createElement('span');
      probe.style.color = 'var(--datum-text-disabled)';
      row.append(probe);
      const disabled = getComputedStyle(probe).color;
      probe.remove();
      return { disabled, label: getComputedStyle(row.querySelector('label')).color, description: getComputedStyle(row.querySelector('.datum-radio-description')).color };
    });
    check('radio list: an unavailable choice\'s label and description are both in the disabled text colour', dim.label === dim.disabled && dim.description === dim.disabled, JSON.stringify(dim));

    // Nothing matches: one sentence, no radios, never a blank area.
    const empty = page.locator('.wb-guideline-specimen').nth(1);
    check('radio list: filtered to nothing, the list says so in one sentence', await empty.locator('.datum-radio-list-empty').textContent() === 'No guideline matches “brake”.'
      && await empty.getByRole('radio').count() === 0);
    const still = await empty.evaluate((el) => {
      const frame = el.querySelector('.datum-radio-list-frame');
      return [getComputedStyle(frame, '::before').opacity, getComputedStyle(frame, '::after').opacity];
    });
    check('radio list: a list that does not scroll shows no edge line', still.every((o) => o === '0'), JSON.stringify(still));
    await page.context().close();
  }

  // Firefox makes a scrolling element a Tab stop of its own: the list's scroll area is not one (tabindex="-1"),
  // so Tab from the filter reaches a guideline, and Tab from there leaves the list.
  if (enginesToCompare.includes('firefox')) {
    const page = await open(hash({ page: 'compositions' }), { engine: 'firefox' });
    const dialog = page.locator('.wb-guideline-specimen').first();
    await dialog.scrollIntoViewIfNeeded();
    await dialog.getByRole('textbox', { name: 'Filter guidelines' }).focus();
    const stops = [];
    for (let i = 0; i < 2; i += 1) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => {
        const el = document.activeElement;
        return el.matches('input[type="radio"]') ? 'radio' : el.closest('.datum-radio-list') ? `in list: ${el.className}` : el.tagName.toLowerCase();
      }));
    }
    check('radio list (Firefox): Tab from the filter reaches a guideline, and the next Tab leaves the list; the scroll area is no Tab stop',
      stops[0] === 'radio' && !stops[1].startsWith('in list') && stops[1] !== 'radio', stops.join(' → '));
    await page.context().close();
  }

  // #350: a list scrolled, then filtered so short that nothing scrolls, keeps neither edge line; and #351: once the
  // filter is cleared, the chosen guideline is in view again, with the focus still in the filter.
  for (const name of enginesToCompare) {
    const page = await open(hash({ page: 'compositions' }), { engine: name });
    const dialog = page.locator('.wb-guideline-specimen').first();
    await dialog.scrollIntoViewIfNeeded();
    const filter = dialog.getByRole('textbox', { name: 'Filter guidelines' });
    const state = () => dialog.evaluate(async (el) => {
      await new Promise((done) => setTimeout(done, 150));
      const frame = el.querySelector('.datum-radio-list-frame');
      const area = frame.querySelector('.datum-scroll-area');
      const a = area.getBoundingClientRect();
      const r = el.querySelector('input:checked')?.closest('.datum-radio').getBoundingClientRect();
      return { lines: ['::before', '::after'].map((p) => getComputedStyle(frame, p).opacity).join(), scrolls: area.scrollHeight > area.clientHeight,
        top: area.scrollTop, inView: r ? r.top >= a.top - 0.5 && r.bottom <= a.bottom + 0.5 : null };
    });
    const got = {};
    for (const [where, part] of [['middle', 0.5], ['end', 1]]) {
      await dialog.locator('.datum-scroll-area').evaluate((el, p) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * p; }, part);
      await page.waitForTimeout(100);
      await filter.fill('G1.1');
      got[where] = await state();
      await filter.fill('');
    }
    check(`radio list (${name}): scrolled, then filtered until nothing scrolls, it shows no edge line (#350)`,
      Object.values(got).every((g) => !g.scrolls && g.lines === '0,0'), JSON.stringify(got));
    await dialog.locator('.datum-radio:has(input:not([aria-disabled="true"])) label').last().click();
    await filter.fill('G1');
    await filter.fill('');
    const cleared = await state();
    check(`radio list (${name}): the filter cleared, the chosen guideline is in view and the focus stays in the filter (#351)`,
      cleared.scrolls && cleared.top > 0 && cleared.inView === true && await filter.evaluate((el) => el === document.activeElement), JSON.stringify(cleared));
    // #360: typed to nothing and corrected, the list starts at what the filter finds, not at the chosen guideline.
    await filter.fill('Gx');
    await filter.fill('G');
    const loosened = await state();
    await filter.fill('G1x');
    await filter.fill('G1');
    const corrected = await state();
    check(`radio list (${name}): a search corrected from nothing starts at what it finds (#360)`, corrected.top === 0, JSON.stringify({ corrected, loosened }));
    await page.context().close();
  }
}
