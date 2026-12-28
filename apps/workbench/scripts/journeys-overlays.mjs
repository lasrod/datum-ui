// Journeys across several components, in a real browser: overlays, forms and status inside a screen (#390).
// Run by interact.mjs, whose helpers they take, so every check prints and counts as the others do.
export default async function overlayJourneys({ check, hash, open, studio }) {
  {
    // The base rule reaches pseudo-elements (#221): the spinner's 2px ring is inside its 16px.
    const page = await open(hash({ page: 'components' }));
    const spinner = await page.locator('.datum-button[data-loading]').first().evaluate((el) => {
      const { boxSizing, width, height } = getComputedStyle(el, '::after');
      return { boxSizing, width, height };
    });
    check('loading button: its spinner is 16px with its ring', spinner.boxSizing === 'border-box' && spinner.width === '16px' && spinner.height === '16px', JSON.stringify(spinner));
    // #220: the same width, nothing to see for 300 ms, then the spinner in the label's place, which is still the name.
    const demo = page.locator('[data-loading-demo]');
    await demo.scrollIntoViewIfNeeded();
    const widths = () => demo.evaluate((el) => [...el.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.width]; }).flat().join(' '));
    const drawn = (button) => button.evaluate((el) => {
      const ring = el.getBoundingClientRect();
      const after = getComputedStyle(el, '::after');
      return { label: getComputedStyle(el).color, spinner: after.content === 'none' ? null : after.opacity, middle: ring.width / 2 - (parseFloat(after.left) + parseFloat(after.marginLeft) + 8 + 1) };
    });
    const before = await widths();
    const slow = demo.getByRole('button', { name: 'Create in 2 s', exact: true });
    // Both read in the page as the press is answered, so a slow machine cannot read them late.
    const early = await slow.evaluate((el) => new Promise((done) => {
      new MutationObserver((_, o) => { o.disconnect(); done({ label: getComputedStyle(el).color, spinner: getComputedStyle(el, '::after').opacity }); }).observe(el, { attributes: true, attributeFilter: ['data-loading'] });
      el.click();
    }));
    check('loading button: nothing is drawn at first', early.spinner === '0' && early.label !== 'rgba(0, 0, 0, 0)', JSON.stringify(early));
    await page.waitForTimeout(500);
    const late = await drawn(slow);
    check('loading button: then the spinner is in the middle, in place of the label', late.spinner === '1' && late.label === 'rgba(0, 0, 0, 0)' && Math.abs(late.middle) < 1, JSON.stringify(late));
    check('loading button: no button changes width or place', await widths() === before);
    check('loading button: its label is still its name', await slow.getAttribute('aria-busy') === 'true' && await slow.count() === 1);
    await page.context().close();
  }

  // --- Japanese breaks between phrases (#126) in a dialog, a field message, a popover and a table ---
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const breaks = await page.evaluate(() => ['[data-testid="dialog-ja"] .datum-dialog-title', '[data-testid="dialog-ja"] .datum-dialog-body > p', '[data-testid="dialog-ja"] .datum-field-message', '[data-testid="popover-ja"] p', '[lang="ja"] .datum-table-cell-text']
      .map((s) => getComputedStyle(document.querySelector(s)).wordBreak));
    // Japanese with its own lang in a cell of an interface in English (#196).
    breaks.push(await page.evaluate(() => {
      const cell = document.querySelector('[data-table-demo="live"] .datum-table-cell-text');
      const text = cell.appendChild(Object.assign(document.createElement('span'), { lang: 'ja' }));
      const breaking = getComputedStyle(text).wordBreak;
      text.remove();
      return breaking;
    }));
    await page.getByRole('button', { name: 'Read-only', exact: true }).first().click();
    const latin = await page.evaluate(() => ['[data-testid="dialog-paragraphs"] p', '.datum-field-message:not(:lang(ja))', '.datum-popover-content[role="dialog"] > p', '[data-table-demo="live"] .datum-table-cell-text']
      .map((s) => getComputedStyle(document.querySelector(s)).wordBreak));
    await page.keyboard.press('Escape');
    // auto-phrase is Chromium's: an engine without it (Firefox, WebKit) drops the declaration and breaks Japanese as
    // it always has, which is the fallback DATUM accepts (#126, #63).
    const phrase = await page.evaluate(() => (CSS.supports('word-break', 'auto-phrase') ? 'auto-phrase' : 'normal'));
    check(`dialog, field message, popover and table (${density}): Japanese breaks between phrases where the engine can, and other text as before`,
      breaks.every((b) => b === phrase) && latin.every((b) => b === 'normal'), `${phrase}: ${breaks.join(' ')} ${latin.join(' ')}`);
    // #203: a wide table in a narrow dialog scrolls by itself.
    const wide = await page.evaluate(() => {
      const dialog = document.querySelector('[data-testid="dialog-table"]');
      const scroller = dialog.querySelector('.datum-table').parentElement;
      return { dialog: dialog.scrollWidth - dialog.clientWidth, table: scroller.scrollWidth - scroller.clientWidth };
    });
    check(`dialog (${density}): a table wider than it scrolls in its own scroller, not the dialog`, wide.dialog === 0 && wide.table > 0, JSON.stringify(wide));
    await page.context().close();
  }

  // --- In the Studio: a toggletip on each start position label, and an Undo for a dropped selection ---
  {
    const page = await open(studio);
    const s = page.getByRole('button', { name: 'More information: s along road', exact: true }).first();
    await s.scrollIntoViewIfNeeded();
    const hit = await s.evaluate((el) => {
      const row = el.closest('.datum-property-row');
      const field = row.querySelector('input, .datum-quantity-value').getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return !document.elementFromPoint(field.left + 1, r.top + r.height / 2)?.closest('.datum-toggletip');
    });
    check('studio: the start position marks stop short of their values', hit);
    await s.click();
    check('studio: s says what it is measured from', (await s.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')).textContent)).includes('road_0412'));
    await page.keyboard.press('Escape');
    const toggle = page.getByRole('checkbox', { name: 'Show hidden entities' });
    await toggle.click();
    await page.getByRole('treeitem', { name: /^Parked car/ }).click();
    await toggle.click();
    await page.waitForTimeout(50);
    const said = await page.evaluate(() => document.querySelector('.datum-consequence[data-open]')?.textContent ?? '');
    check('studio: unticking drops a hidden selection, and says so beside the checkbox', said.includes('Parked car') && said.includes('Undo'), said);
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    const back = await page.getByRole('treeitem', { name: /^Parked car/ }).getAttribute('aria-selected');
    check('studio: Undo shows hidden entities again, and selects it again', back === 'true' && await toggle.isChecked(), back);
    const undoneSaid = await page.evaluate(() => document.querySelector('[data-announce="notice"]').textContent);
    check("studio: the view's Undo is said in the project's polite region", undoneSaid.startsWith('Undone.'), undoneSaid);
    await page.context().close();
    // With ego selected, as at the start, its observed values show.
    const fresh = await open(studio);
    const marks = await fresh.evaluate(() => ['s along road', 't lateral', 'Heading'].map((n) => document.querySelectorAll(`[aria-label="More information: ${n}"]`).length));
    check('studio: the observed s, t and heading have the same marks as the start position', marks.every((n) => n === 2), marks.join());
    await fresh.context().close();
  }

  // --- Toggletip and consequence: the design review and the accessibility audit, kept fixed ---------
  /** The glyph and the chip, from the mark's pseudo-elements, and its hit area, in client pixels. */
  const markGeometry = `(mark) => {
    const b = mark.getBoundingClientRect();
    const part = (pseudo) => {
      const cs = getComputedStyle(mark, pseudo);
      const w = parseFloat(cs.width);
      const x = b.left + parseFloat(cs.left);
      const y = b.top + b.height / 2 - w / 2;
      return { left: x, right: x + w, top: y, bottom: y + w };
    };
    return { hit: { left: b.left, right: b.right, top: b.top, bottom: b.bottom }, glyph: part('::after'), chip: part('::before') };
  }`;
  {
    // D1: a checkbox's mark is 8px after the text at every density, its hit area starts at the text's end,
    // and nothing wraps for it.
    for (const density of ['compact', 'comfortable', 'touch']) {
      const page = await open(hash({ page: 'components', density }));
      const cb = await page.evaluate((geometry) => {
        const measure = eval(geometry);
        const group = document.querySelector('[data-help-demo="live"] .datum-checkbox-group');
        const mark = group.querySelector('.datum-toggletip');
        const text = group.querySelector('.datum-checkbox span:last-child, .datum-checkbox > span').getBoundingClientRect();
        const g = measure(mark);
        const y = g.glyph.top + 8;
        return { gap: Math.round((g.glyph.left - text.right) * 10) / 10, onLabel: !!document.elementFromPoint(text.right - 1, y)?.closest('.datum-toggletip'), hitStart: Math.round((g.hit.left - text.right) * 10) / 10 };
      }, markGeometry);
      check(`toggletip: at ${density} a checkbox's mark is 8px after its text, and its hit area starts there`, Math.abs(cb.gap - 8) <= 0.5 && !cb.onLabel && cb.hitStart >= -0.5, JSON.stringify(cb));

      // D3: a field's mark keeps off its label and its input, chip and ring included.
      const field = await page.evaluate((geometry) => {
        const measure = eval(geometry);
        const row = document.querySelector('[data-help-demo="live"] .datum-field-label-row');
        const mark = row.querySelector('.datum-toggletip');
        const label = row.querySelector('label').getBoundingClientRect();
        const input = row.parentElement.querySelector('input').getBoundingClientRect();
        const g = measure(mark);
        const ring = parseFloat(getComputedStyle(mark, '::before').outlineOffset) + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--datum-focus-width') || '2');
        return { hitToInput: Math.round((input.top - g.hit.bottom) * 10) / 10, chipToInput: Math.round((input.top - g.chip.bottom) * 10) / 10, ringToInput: Math.round((input.top - g.chip.bottom - Math.max(ring, 0)) * 10) / 10,
          offLabel: g.hit.left >= label.right - 0.5, inputTop: !document.elementFromPoint((g.hit.left + g.hit.right) / 2, input.top + 0.5)?.closest('.datum-toggletip') };
      }, markGeometry);
      check(`toggletip: at ${density} a field's mark keeps off its label and its input, chip and ring included`,
        field.hitToInput >= 0 && field.chipToInput > 0 && field.ringToInput > 0 && field.offLabel && field.inputTop, JSON.stringify(field));
      await page.context().close();
    }

    // D1, D2: in the Studio, the checkbox's label stays on one line, and a stacked row's marks keep off
    // the field under them.
    for (const [width, density, locale] of [[1600, 'touch', 'en'], [1600, 'touch', 'ja'], [1024, 'touch', 'ja'], [720, 'touch', 'en'], [720, 'touch', 'ja'], [320, 'touch', 'en'], [320, 'touch', 'ja'], [320, 'compact', 'en'], [320, 'comfortable', 'en']]) {
      const page = await open(hash({ density, locale }), { viewport: { width, height: 900 } });
      const st = await page.evaluate((geometry) => {
        const measure = eval(geometry);
        const group = document.querySelector('.datum-checkbox-group');
        const text = group?.querySelector('.datum-checkbox > span:last-child')?.getBoundingClientRect();
        const lh = group ? parseFloat(getComputedStyle(group).lineHeight) || 20 : 0;
        const rows = [...document.querySelectorAll('.datum-property-row .datum-toggletip')].map((mark) => {
          const row = mark.closest('.datum-property-row');
          const field = row.querySelector('dd').getBoundingClientRect();
          const g = measure(mark);
          const stacked = field.top >= g.glyph.bottom;
          if (!stacked) return { stacked, ok: g.hit.right <= field.left + 0.5 };
          return { stacked, ok: g.hit.bottom <= field.top + 0.5 && g.chip.bottom < field.top
            && !document.elementFromPoint((g.glyph.left + g.glyph.right) / 2, field.top + 1)?.closest('.datum-toggletip') };
        });
        return { checkboxLine: text ? text.height <= lh * 1.5 : null, rows };
      }, markGeometry);
      // Below the wide tier the outliner, and its checkbox, is behind its rail.
      check(`studio at ${width}px, ${density}, ${locale}: the checkbox's label stays on one line, and no mark reaches its field`,
        (width < 1600 ? st.checkboxLine !== false : st.checkboxLine === true) && st.rows.length >= 3 && st.rows.every((r) => r.ok), JSON.stringify(st));
      await page.context().close();
    }

    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-help-demo="live"]');
    await live.scrollIntoViewIfNeeded();

    // D8: a scroll the opening click caused does not close what it opened; the next one does.
    const snap = live.getByRole('button', { name: 'More information: Snap to grid' });
    const scrolled = await snap.evaluate(async (mark) => {
      let scroller = mark.parentElement;
      while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
      scroller ??= document.scrollingElement;
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      mark.click();
      // As focus() scrolling the page into view does: in the frame after the click.
      scroller.scrollBy(0, 1);
      await frame();
      await frame();
      await frame();
      const kept = mark.getAttribute('aria-expanded');
      scroller.scrollBy(0, -1);
      // Closed within ten frames: WebKit dispatches the scroll in the next frame as Chromium does, and draws the
      // closed state a few frames after it (#63).
      for (let i = 0; i < 10 && mark.getAttribute('aria-expanded') === 'true'; i++) await frame();
      return { kept, after: mark.getAttribute('aria-expanded') };
    });
    check('toggletip: a scroll its opening caused leaves it open; the next scroll closes it', scrolled.kept === 'true' && scrolled.after === 'false', JSON.stringify(scrolled));

    // A2, A7: Tab from Undo goes back to the checkbox and closes; Undo is said.
    const cbx = live.getByRole('checkbox', { name: 'Show hidden nodes' });
    const inform = page.locator('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
    for (const key of ['Tab', 'Shift+Tab']) {
      await cbx.click();
      await page.keyboard.press('F6');
      await page.keyboard.press(key);
      const left = { focus: await cbx.evaluate((el) => el === document.activeElement), open: await inform.evaluate((el) => el.hasAttribute('data-open')) };
      check(`consequence: ${key} from Undo goes back to the checkbox, and closes it`, left.focus && !left.open, JSON.stringify(left));
      await cbx.click();
    }
    await cbx.click();
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    const said = await live.evaluate((host) => host.querySelector('.wb-help-demo-panel > .datum-meta [role="status"]')?.textContent ?? null);
    check('consequence: Undo is said in a polite region', said?.endsWith('undone'), said);

    // D6: an item without help keeps the help column, so shortcuts end in one place.
    const wall = live.getByRole('button', { name: 'Wall 3' });
    await wall.click();
    const column = await page.evaluate(() => {
      const menu = document.querySelector('.datum-popover:not(.wb-static-overlay) .datum-menu');
      const rename = [...menu.querySelectorAll('.datum-menu-item')].find((i) => i.textContent.includes('Rename'));
      const detach = [...menu.querySelectorAll('.datum-menu-item')].find((i) => i.querySelector('.datum-menu-item-help'));
      const shortcutEnd = rename.querySelector('.datum-menu-shortcut').getBoundingClientRect().right;
      const markStart = detach.querySelector('.datum-menu-item-help').getBoundingClientRect().left;
      return { shortcutEnd, markStart, gap: Math.round((markStart - shortcutEnd) * 10) / 10 };
    });
    check("menu: with help on one item, the others keep its column, so shortcuts end in one place", Math.abs(column.gap - 8) <= 0.5, JSON.stringify(column));

    // A5: a click outside that comes without a press is Cancel, so a dialog never opens over a question.
    await page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' }).click();
    await page.getByRole('dialog', { name: /Detach Wall 3 from its template/ }).waitFor();
    await page.waitForTimeout(100);
    await page.evaluate(() => {
      window.wentTo = [];
      document.addEventListener('focusin', (event) => { window.wentTo.push(event.target.textContent.trim().slice(0, 15)); }, true);
    });
    await live.getByRole('button', { name: /Export settings/ }).evaluate((el) => el.click());
    await page.waitForTimeout(100);
    const after = await page.evaluate(() => ({
      question: !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'),
      said: document.querySelector('[data-help-demo="live"] .wb-help-demo-panel > .datum-meta').textContent,
    }));
    check('consequence: a click outside without a press is Cancel', !after.question && after.said.endsWith('cancelled'), JSON.stringify(after));
    // #94: the modal that click opened takes focus, and Escape, pressed once focus is in it, closes it.
    const exportDialog = page.getByRole('dialog', { name: 'Export settings', exact: true });
    const opened = await exportDialog.elementHandle({ timeout: 2000 }).catch(() => null);
    const focused = !!opened && await page.waitForFunction((dialog) => dialog.contains(document.activeElement), opened, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
    check('consequence: the dialog a click without a press opened, as it cancelled a question, takes focus (#94)', focused, opened ? '' : 'no Export settings dialog opened');
    await page.keyboard.press('Escape');
    const closed = !!opened && await exportDialog.waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false);
    check('consequence: Escape then closes that dialog (#94)', closed);
    // #102: the click put focus on what was clicked, as a press does, so the dialog gives it back there.
    const home = closed && await page.waitForFunction(() => document.activeElement?.textContent.startsWith('Export settings') && document.activeElement.matches('.datum-button'), null, { timeout: 2000, polling: 'raf' }).then(() => true, () => false);
    const went = await page.evaluate(() => window.wentTo);
    check('consequence: focus goes to what was clicked, never back to the question\'s control, and returns there (#102)',
      home && went[0] === 'Export settings' && !went.includes('Wall 3'), JSON.stringify(went));
    // And focus moving out.
    await wall.click();
    await page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' }).click();
    await page.getByRole('dialog', { name: /Detach Wall 3 from its template/ }).waitFor();
    await page.waitForTimeout(100);
    await cbx.evaluate((el) => el.focus());
    await page.waitForTimeout(50);
    const out = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'));
    check('consequence: focus moving out of a question is Cancel', !out);
    await page.context().close();

    // A3: at 320px neither side of the menu has room for its help: it goes under (or over) the menu,
    // never across it.
    const narrow = await open(hash({ page: 'components' }), { viewport: { width: 320, height: 700 } });
    const nlive = narrow.locator('[data-help-demo="live"]');
    await nlive.scrollIntoViewIfNeeded();
    await nlive.getByRole('button', { name: 'Wall 3' }).focus();
    await narrow.keyboard.press('Enter');
    for (let i = 0; i < 3 && !(await narrow.evaluate(() => document.activeElement?.textContent?.includes('Detach'))); i++) await narrow.keyboard.press('ArrowDown');
    await narrow.waitForTimeout(600);
    const clear = await narrow.evaluate(() => {
      const menu = document.querySelector('.datum-popover:not(.wb-static-overlay)').getBoundingClientRect();
      const tip = [...document.querySelectorAll('.datum-tooltip')].find((t) => t.textContent.includes('template'));
      if (!tip) return { tip: null };
      const t = tip.getBoundingClientRect();
      const overlaps = t.left < menu.right && t.right > menu.left && t.top < menu.bottom && t.bottom > menu.top;
      return { tip: true, overlaps, inside: t.left >= 0 && t.right <= innerWidth, side: t.top >= menu.bottom ? 'below' : t.bottom <= menu.top ? 'above' : 'beside' };
    });
    check('menu: at 320px an item\'s help goes under or over the menu, never across it', clear.tip && !clear.overlaps && clear.inside, JSON.stringify(clear));
    await narrow.context().close();
  }

  // Diagram: a selected node's outline is doubled, a second 1px line 1px inside, so it is not colour alone (#256)
  /** Brings the diagram's state matrix into view and lets it draw: WebKit sizes and draws a canvas out of view only once it is in view (#63). */
  async function diagramMatrixInView(page) {
    await page.locator('.wb-diagram-matrix').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.wb-diagram-matrix canvas')].every((c) => c.width !== 300 || c.height !== 150), null, { timeout: 5000 }).catch(() => {});
  }
  {
    const page = await open(hash({ page: 'components' }));
    await diagramMatrixInView(page);
    const bands = await page.evaluate(() => {
      // The colours met along the middle row of a cell's canvas, from the ground through the node's left edge.
      const read = (head) => {
        const cell = [...document.querySelectorAll('.wb-diagram-matrix .wb-diagram-cell')].find((c) => c.querySelector('.wb-matrix-head')?.textContent === head);
        const canvas = cell.querySelector('canvas');
        const g = canvas.getContext('2d');
        const y = Math.round(canvas.height / 2);
        const row = g.getImageData(0, y, canvas.width, 1).data;
        const at = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
        const differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30;
        const ground = at(1);
        let edge = 1;
        while (edge < canvas.width && !differ(at(edge), ground)) edge++;
        const dpr = window.devicePixelRatio;
        const runs = [];
        for (let x = edge; x < edge + Math.round(6 * dpr); x++) {
          const c = at(x);
          if (!runs.length || differ(c, runs[runs.length - 1].c)) runs.push({ c, n: 1 });
          else runs[runs.length - 1].n++;
        }
        return { ground, runs: runs.map((r) => ({ c: r.c.join(','), n: r.n })) };
      };
      return { plain: read('default'), selected: read('selected') };
    });
    const same = (a, b) => a.split(',').map(Number).reduce((t, v, i) => t + Math.abs(v - b.split(',').map(Number)[i]), 0) <= 30;
    const sel = bands.selected.runs;
    // Selected: the outline, the fill between, and the same line again; unselected: one line, then the node's fill.
    const doubled = sel.length >= 3 && same(sel[0].c, sel[2].c) && !same(sel[0].c, sel[1].c);
    const single = bands.plain.runs.length === 2;
    check('diagram: a selected node\'s outline is doubled, two 1px lines 1px apart, and an unselected node\'s is one (#256)', doubled && single, JSON.stringify(bands));
    // Far out, a selected shape too small to hold a line inside keeps one, and drawing it throws nothing: a
    // rounded node's inset radius went negative below 1/6 zoom.
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const live = page.locator('.wb-block:has(canvas) [role="tree"]').last();
    await live.scrollIntoViewIfNeeded();
    await live.focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    const chosen = await live.evaluate((el) => el.querySelector('[aria-selected="true"]')?.getAttribute('aria-label') ?? '');
    for (let i = 0; i < 40; i++) await page.keyboard.press('-');
    await page.waitForTimeout(300);
    const zoom = await live.evaluate((el) => el.closest('.wb-block').querySelector('input')?.value);
    check('diagram: a selected rounded node drawn at 10% throws nothing (#256)', chosen.includes('C1') && zoom === '10' && errors.length === 0, JSON.stringify({ chosen, zoom, errors }));
    await page.context().close();
  }

  // Diagram in forced colours: focus is one 2px CanvasText ring, the selection a doubled Highlight line, and a
  // selected shape too small for the inner line, with no fill to say so, a 2px outline (#290)
  {
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    await diagramMatrixInView(page);
    const bands = await page.evaluate(() => {
      // The runs of colour along the middle row of a cell's canvas, from the first mark off the ground.
      const read = (head) => {
        const cell = [...document.querySelectorAll('.wb-diagram-matrix .wb-diagram-cell')].find((c) => c.querySelector('.wb-matrix-head')?.textContent === head);
        const canvas = cell.querySelector('canvas');
        const y = Math.round(canvas.height / 2);
        const row = canvas.getContext('2d').getImageData(0, y, canvas.width, 1).data;
        const at = (x) => [row[x * 4], row[x * 4 + 1], row[x * 4 + 2]];
        const differ = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30;
        const ground = at(1);
        let edge = 1;
        while (edge < canvas.width && !differ(at(edge), ground)) edge++;
        const runs = [];
        for (let x = edge; x < edge + Math.round(9 * window.devicePixelRatio); x++) {
          const c = at(x);
          if (!runs.length || differ(c, runs[runs.length - 1].c)) runs.push({ c, n: 1 });
          else runs[runs.length - 1].n++;
        }
        return { ground: ground.join(','), dpr: window.devicePixelRatio, runs: runs.map((r) => ({ c: r.c.join(','), n: r.n })) };
      };
      return { focused: read('focused'), both: read('selected + focused') };
    });
    const near = (a, b) => a.split(',').map(Number).reduce((t, v, i) => t + Math.abs(v - b.split(',').map(Number)[i]), 0) <= 30;
    const { focused, both } = bands;
    const d = focused.dpr;
    // Focused: the 2px ring, 3px of ground, the outline. Selected and focused: the ring, the ground, then Highlight,
    // the fill (Canvas) and Highlight again, a colour that is not the ring's.
    const ring = (b) => b.runs[0].n === 2 * d && near(b.runs[1].c, b.ground) && b.runs[1].n === 3 * d;
    const doubled = both.runs.length >= 5 && near(both.runs[2].c, both.runs[4].c) && !near(both.runs[2].c, both.runs[0].c) && near(both.runs[3].c, both.ground);
    check('diagram: in forced colours focus is one 2px ring, 3px clear, and a selection inside it stays doubled in another colour (#290)',
      ring(focused) && ring(both) && doubled, JSON.stringify(bands));

    // Far out, the live diagram's selected root is under 8px tall: too small for the inner line, and forced
    // colours draw no selection fill, so its outline is 2px.
    const live = page.getByRole('tree', { name: 'Assurance diagram' });
    await live.scrollIntoViewIfNeeded();
    await live.focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < 40; i++) await page.keyboard.press('-');
    await page.waitForTimeout(300);
    const edge = await live.evaluate((el) => {
      const item = document.getElementById(el.getAttribute('aria-activedescendant'));
      const canvas = el.querySelector('canvas');
      const host = canvas.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      const dpr = window.devicePixelRatio;
      // A column through the node's top edge, clear of the connector that leaves its centre.
      const x = Math.round((r.left + r.width * 0.3 - host.left) * dpr);
      const y0 = Math.round((r.top - host.top - 9) * dpr);
      const g = canvas.getContext('2d');
      const ground = [...g.getImageData(2, 2, 1, 1).data].slice(0, 3);
      const col = g.getImageData(x, y0, 1, Math.round(12 * dpr)).data;
      const off = [];
      for (let i = 0; i < col.length / 4; i++) off.push(Math.abs(col[i * 4] - ground[0]) + Math.abs(col[i * 4 + 1] - ground[1]) + Math.abs(col[i * 4 + 2] - ground[2]) > 30);
      // Runs from above: the focus ring, its space, then the outline.
      const runs = [];
      for (let i = 0; i < off.length; i++) {
        if (!runs.length || runs.at(-1).on !== off[i]) runs.push({ on: off[i], n: 0 });
        runs.at(-1).n++;
      }
      const on = runs.filter((run) => run.on);
      const space = runs.find((run, i) => !run.on && i > runs.indexOf(on[0]));
      return { height: r.height, dpr, ring: on[0]?.n, space: space?.n, n: on[1]?.n, column: off.map((o) => (o ? 1 : 0)).join('') };
    });
    check('diagram: in forced colours a selected node too small for the inner line has a 2px outline, and its focus ring keeps 3px of space (#290)',
      edge.height <= 8 && edge.n === 2 * edge.dpr && edge.ring === 2 * edge.dpr && edge.space === 3 * edge.dpr, JSON.stringify(edge));
    await page.context().close();
  }
}
