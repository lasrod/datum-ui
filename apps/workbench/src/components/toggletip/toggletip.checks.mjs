// The Toggletip's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
import { AxeBuilder } from '@axe-core/playwright';

/** How Chromium's accessibility tree names an element. */
async function nameOf(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  if (!nodeId) return null;
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  return nodes[0]?.name?.value ?? null;
}

/**
 * Each mark over a control in the states matrix (a field's label, a quantity field's, a segmented control's legend),
 * at rest: its hit area's height, where it ends against the control under the label, where the glyph's centre is
 * against the label's line, and whether a point on the control's top row opens the mark.
 */
const overControl = (page) => page.evaluate(() => [...document.querySelectorAll('[data-testid="toggletip-states"] .datum-field-label-row > .datum-toggletip:not([data-force], [aria-expanded="true"])')]
  .map((mark) => {
    const row = mark.parentElement;
    const control = row.nextElementSibling;
    const b = mark.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    const c = control.getBoundingClientRect();
    const glyph = getComputedStyle(mark, '::after');
    const x = b.left + parseFloat(glyph.left) + parseFloat(glyph.width) / 2;
    const y = b.top + parseFloat(glyph.top) + parseFloat(glyph.height) / 2;
    const line = parseFloat(getComputedStyle(row).lineHeight);
    return {
      host: row.matches('legend') ? 'segmented legend' : row.closest('.datum-quantity-cell') ? 'quantity field' : 'field',
      line, hit: Math.round(b.height * 100) / 100,
      toControl: Math.round((c.top - b.bottom) * 100) / 100,
      off: Math.round((y - (r.bottom - line / 2)) * 100) / 100,
      onControl: !!document.elementFromPoint(x, c.top + 0.5)?.closest('.datum-toggletip'),
    };
  }));
export default async function toggletipChecks({ hash, check, open, active, timeAfterMove, engine, chromiumOnly, AX_TREE, enginesToCompare }) {
  await reviewChecks({ hash, check, open, engine });
  // Toggletip: keys, focus, what closes it, hover timing, its caret, the flip, its hit area
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-help-demo="live"]');
    await live.scrollIntoViewIfNeeded();
    const snap = live.getByRole('button', { name: 'More information: Snap to grid' });
    const lane = live.getByRole('button', { name: 'Warning: Lane width' });
    const regionOf = (button) => button.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')));
    const tipOf = (mark) => mark.evaluate((el) => {
      const tip = document.getElementById(el.getAttribute('aria-controls'));
      const b = el.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const caret = tip.querySelector('.datum-toggletip-caret')?.getBoundingClientRect();
      const glyph = { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      return { open: tip.hasAttribute('data-open'), expanded: el.getAttribute('aria-expanded'), text: tip.textContent, placement: tip.dataset.placement,
        focus: document.activeElement === el, top: t.top - glyph.y, bottom: glyph.y - t.bottom, start: t.left - glyph.x,
        caretX: caret ? caret.left + caret.width / 2 - glyph.x : null };
    });
    check('toggletip: its live region is in the page, empty, before it opens', (await regionOf(snap)) !== null
      && (await snap.evaluate((el) => document.getElementById(el.getAttribute('aria-controls')).textContent)) === '');

    await snap.focus();
    let tip = await tipOf(snap);
    check('toggletip: focus alone does not open it', !tip.open && tip.expanded === 'false', JSON.stringify(tip));
    await page.keyboard.press('Enter');
    tip = await tipOf(snap);
    check('toggletip: Enter opens it, fills the region, and focus stays on the mark', tip.open && tip.expanded === 'true' && tip.focus && tip.text.startsWith('Points snap'), JSON.stringify(tip));
    // The caret is under the glyph's centre; the surface 19px below it (12px chip, 2px clear, a 5px caret);
    // the caret's centre 14px from the surface's start.
    check('toggletip: below the mark, its caret under the glyph', tip.placement === 'bottom' && Math.abs(tip.caretX) <= 1 && Math.abs(tip.top - 19) <= 1 && Math.abs(tip.start + 14) <= 1, JSON.stringify(tip));
    await page.keyboard.press('Tab');
    check('toggletip: Tab from an open one reaches its link', (await active(page)) === 'Snapping guideline', await active(page));
    await page.keyboard.press('Shift+Tab');
    check('toggletip: Shift+Tab goes back to the mark', await snap.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    tip = await tipOf(snap);
    check('toggletip: Tab past its link goes on to what follows the mark, and it closes', !tip.open && await lane.evaluate((el) => el === document.activeElement), JSON.stringify(tip));
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    tip = await tipOf(lane);
    check('toggletip: Escape closes it, and focus stays on the mark', !tip.open && tip.focus && tip.text === '', JSON.stringify(tip));
    await page.keyboard.press('Enter');
    check('toggletip: a warning leads with its word, kept on a line with the first', /^Warning:\u00a0\S/.test((await tipOf(lane)).text), (await tipOf(lane)).text);
    await page.mouse.click(5, 500);
    check('toggletip: a press outside closes it', !(await tipOf(lane)).open);

    // Hover: 300 ms to open, stays while the pointer is on its text, 200 ms after it leaves both.
    const b = await snap.boundingBox();
    const shown = '.datum-toggletip-content[data-open][role="status"]';
    const opened = await timeAfterMove(page, shown, true, b.x + b.width / 2, b.y + b.height / 2);
    check('toggletip: hover opens it after 300 ms, not before', opened !== null && opened >= 290 && opened < 2000 && (await tipOf(snap)).open, `${opened} ms`);
    const text = await page.locator('.datum-toggletip-content[data-open][role="status"]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, text.y + 2, { steps: 4 });
    await page.mouse.move(text.x + text.width / 2, text.y + text.height / 2, { steps: 4 });
    await page.waitForTimeout(500);
    check('toggletip: it stays while the pointer is on its text', (await tipOf(snap)).open);
    const closed = await timeAfterMove(page, shown, false, 5, 500);
    check('toggletip: it closes 200 ms after the pointer leaves both', closed !== null && closed >= 190 && closed < 2000 && !(await tipOf(snap)).open, `${closed} ms`);

    // The hit area reaches into the column gap, never onto the value.
    const hits = await live.evaluate((host) => [...host.querySelectorAll('.datum-property-row')].map((row) => {
      const value = row.querySelector('dd').getBoundingClientRect();
      const mark = row.querySelector('.datum-toggletip').getBoundingClientRect();
      const onValue = document.elementFromPoint(value.left + 1, mark.top + mark.height / 2);
      return !onValue?.closest('.datum-toggletip');
    }));
    check('toggletip: its hit area stops short of the value', hits.every(Boolean), JSON.stringify(hits));

    // Near the bottom of the window, it opens above, its caret below it, still on the glyph.
    await snap.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await snap.click();
    tip = await tipOf(snap);
    check('toggletip: with no room below it opens above, its caret on the glyph', tip.placement === 'top' && Math.abs(tip.bottom - 19) <= 1 && Math.abs(tip.caretX) <= 1, JSON.stringify(tip));
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(100);
    check('toggletip: a scroll of the page closes it', !(await tipOf(snap)).open);
    await page.context().close();

    // At touch density a checkbox's mark has a 48px square on the glyph; a property label's is a row tall and
    // only as wide as the glyph and the column gap either side, so it ends where the value starts. The line
    // does not grow.
    const touch = await open(hash({ page: 'components', density: 'touch' }));
    const area = await touch.evaluate(() => {
      const live = document.querySelector('[data-help-demo="live"]');
      const mark = live.querySelector('.datum-property-row .datum-toggletip');
      const r = mark.getBoundingClientRect();
      const box = live.querySelector('.datum-checkbox-group .datum-toggletip').getBoundingClientRect();
      return { w: r.width, h: r.height, toValue: Math.round(mark.closest('.datum-property-row').querySelector('dd').getBoundingClientRect().left - r.right),
        labelLine: mark.parentElement.getBoundingClientRect().height, checkbox: [box.width, box.height] };
    });
    check('toggletip: at touch density the hit areas are 48px, or up to the value in a property label, and the line does not grow',
      area.w === 32 && area.h === 48 && area.toValue >= 0 && area.checkbox.join() === '48,48' && area.labelLine < 48, JSON.stringify(area));
    await touch.context().close();
  }

  // Over a control (#242, #247): a field's label, a quantity field's and a segmented control's shown legend hang the
  // mark the same way, from the line the label is on. The 24px hit area ends on the control's top edge and the glyph
  // is centred on the line, at the token's 16px line, at a product's tighter one (11px on 14px), and where the row's
  // line is 16px and the token 14px.
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    await page.locator('[data-testid="toggletip-states"]').scrollIntoViewIfNeeded();
    const lines = [
      ['the token\'s 16px line', null],
      ['a tight label line, 11px on 14px', '[data-testid="toggletip-states"] { --datum-type-metadata-size: 11px; --datum-type-metadata-line-height: 14px; }'],
      ['a 16px row line with a 14px token', '[data-testid="toggletip-states"] .datum-field-label-row { line-height: 16px; }'],
    ];
    for (const [at, css] of density === 'touch' ? lines.slice(0, 1) : lines) {
      if (css) await page.addStyleTag({ content: css });
      const marks = await overControl(page);
      const hosts = new Set(marks.map((m) => m.host));
      const line = at.includes('tight') ? 14 : 16;
      check(`toggletip over a control (${density}, ${at}): the 24px hit area ends on the control's top edge, and none of it is on the control`,
        hosts.size === 3 && marks.every((m) => m.hit === 24 && m.line === line && m.toControl >= 0 && m.toControl <= 0.5 && !m.onControl),
        JSON.stringify(marks.filter((m, i) => i % 2 === 0)));
      check(`toggletip over a control (${density}, ${at}): the glyph is centred on the label's line`,
        marks.every((m) => Math.abs(m.off) <= 0.5), JSON.stringify(marks.map((m) => m.off)));
    }
    await page.context().close();
  }

  // The same in WebKit and Firefox (#326): WebKit lays a fieldset's rendered legend out of the grid, so a segmented
  // control's rows are parted by margins, and a shown legend's mark must still end on the segments, not over them.
  for (const other of enginesToCompare.filter((e) => e !== 'chromium')) {
    const page = await open(hash({ page: 'components', density: 'compact' }), { engine: other });
    await page.locator('[data-testid="toggletip-states"]').scrollIntoViewIfNeeded();
    const marks = await overControl(page);
    check(`toggletip over a control (${other}): the 24px hit area ends on the control's top edge, and none of it is on the control`,
      new Set(marks.map((m) => m.host)).size === 3 && marks.every((m) => m.hit === 24 && m.toControl >= 0 && m.toControl <= 0.5 && !m.onControl),
      JSON.stringify(marks.filter((m, i) => i % 2 === 0)));
    await page.context().close();
  }

  // A quantity field and a segmented choice with a mark (#242, #247): one label each, named by its text alone.
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-help-demo="live"]');
    await live.scrollIntoViewIfNeeded();
    const input = live.locator('.datum-quantity-cell .datum-quantity-input');
    const labels = await input.evaluate((el) => [...el.labels].map((l) => l.textContent));
    check('toggletip on a quantity field: the input has one label', labels.length === 1 && labels[0] === 'Grid step', JSON.stringify(labels));
    const quantityName = engine === 'chromium' ? await nameOf(page, '[data-help-demo="live"] .datum-quantity-cell .datum-quantity-input') : null;
    const groupName = engine === 'chromium' ? await nameOf(page, '[data-help-demo="live"] .datum-segmented-group') : null;
    chromiumOnly(AX_TREE)('toggletip on a quantity field: the input\'s name is the label\'s text', quantityName === 'Grid step', String(quantityName));
    chromiumOnly(AX_TREE)('toggletip on a segmented legend: the group\'s name is the legend\'s text, without the mark\'s',
      groupName === 'Format', String(groupName));
    const axe = await new AxeBuilder({ page }).include('[data-help-demo="live"]').include('[data-testid="toggletip-states"]')
      .withRules(['form-field-multiple-labels', 'label', 'aria-allowed-attr', 'nested-interactive']).analyze();
    const found = [...axe.violations, ...axe.incomplete].map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    check('toggletip on a quantity field: axe finds no form-field-multiple-labels, and no other label problem', found.length === 0, found.join('; '));
    // The segmented control's mark is reached by Tab before the choice, opens on Enter, and keeps the focus.
    const mark = live.getByRole('button', { name: 'More information: Format' });
    await mark.focus();
    await page.keyboard.press('Enter');
    const opened = await mark.evaluate((el) => [el.getAttribute('aria-expanded'), document.getElementById(el.getAttribute('aria-controls')).textContent, el === document.activeElement]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => document.activeElement.closest('.datum-segmented') !== null && document.activeElement.type === 'radio');
    check('toggletip on a segmented legend: Enter opens it with the focus kept, and Tab goes on to the choice',
      opened[0] === 'true' && opened[1].startsWith('GSN keeps') && opened[2] && next, JSON.stringify({ opened, next }));
    await page.context().close();
  }

  // On a dialog's title and a select's label (decisions/0056, #95, #96): outside the names, in the Tab order
  // before what they are about, on the text's line, and with the title's last word where it wraps.
  for (const [locale, density, width] of [['en', 'compact', 1280], ['ja', 'touch', 300]]) {
    const at = `toggletip on a dialog (${locale}, ${density}, ${width}px)`;
    const page = await open(hash({ page: 'components', locale, density }), { viewport: { width, height: 800 } });
    await page.locator('[data-help-demo="live"] .wb-help-demo-row').last().locator('.datum-button').last().click();
    const dialog = page.locator('.datum-dialog[data-rac]');
    await dialog.waitFor();
    await page.waitForFunction(() => document.querySelector('.datum-dialog[data-rac]').contains(document.activeElement));
    check(`${at}: the focus does not start on the mark`, await page.evaluate(() => !document.activeElement.matches('.datum-toggletip')));
    const names = await dialog.evaluate((el) => {
      const inner = el.querySelector('[role="dialog"]');
      const by = inner.getAttribute('aria-labelledby').split(' ').map((id) => document.getElementById(id));
      const select = el.querySelector('.datum-select').getAttribute('aria-labelledby').split(' ').map((id) => document.getElementById(id));
      return { title: by.map((n) => n.textContent).join(' '), described: inner.getAttribute('aria-describedby'), marks: [...by, ...select].some((n) => n.querySelector('.datum-toggletip')) };
    });
    check(`${at}: the mark is in no name and no description`, !names.marks && names.described === null && names.title === (locale === 'ja' ? 'エクスポート設定' : 'Export settings'), JSON.stringify(names));
    if (width === 300) await dialog.locator('.datum-dialog-title').evaluate((el) => { el.textContent = '選択したケースのエクスポート設定を確認する'; });
    const line = await dialog.evaluate((el) => {
      const title = el.querySelector('.datum-dialog-title');
      const row = el.querySelector('.datum-dialog-title-row');
      const last = [...title.getClientRects()].at(-1);
      const mark = row.querySelector('.datum-toggletip').getBoundingClientRect();
      return { lines: title.getClientRects().length, off: mark.top + mark.height / 2 - (last.top + last.height / 2), after: mark.left + mark.width / 2 - 8 - last.right,
        toBody: el.querySelector('.datum-dialog-body').getBoundingClientRect().top - mark.bottom,
        row: row.getBoundingClientRect().height / parseFloat(getComputedStyle(row).lineHeight), over: el.scrollWidth - el.clientWidth };
    });
    check(`${at}: the mark is 8px after the title's last word, on its line, and the line does not grow`,
      Math.abs(line.off) <= 2.5 && Math.abs(line.after - 8) <= 1 && Math.abs(line.row - line.lines) < 0.02 && line.over <= 0 && (width !== 300 || line.lines > 1), JSON.stringify(line));
    check(`${at}: the mark's hit area ends above the body`, line.toBody >= 0, String(line.toBody));
    const order = [];
    await dialog.locator('.datum-dialog-title-row .datum-toggletip').focus();
    for (let i = 0; i < 5; i++) {
      order.push(await page.evaluate(() => (document.activeElement.matches('.datum-toggletip') ? 'mark' : document.activeElement.matches('.datum-select') ? 'select' : document.activeElement.tagName.toLowerCase())));
      await page.keyboard.press('Tab');
    }
    check(`${at}: Tab goes from each mark to what it is about`, order.join() === 'mark,mark,input,mark,select', order.join());
    const tip = dialog.locator('.datum-field:has(.datum-select) .datum-toggletip');
    await tip.focus();
    await page.keyboard.press('Enter');
    const shown = await page.evaluate(() => [...document.querySelectorAll('.datum-toggletip-content[role="status"]')].filter((e) => e.textContent !== '').length);
    check(`${at}: a select's toggletip is drawn once, and its list stays closed`, shown === 1 && await page.locator('[role="listbox"][data-rac]').count() === 0, String(shown));
    await page.keyboard.press('Escape');
    check(`${at}: Escape closes the toggletip and keeps the dialog`, await tip.getAttribute('aria-expanded') === 'false' && await dialog.isVisible());
    // Opened by the pointer alone, with the focus elsewhere in the dialog: the first Escape is still the text's (#222).
    await dialog.locator('input').first().focus();
    await tip.hover();
    await page.waitForFunction((el) => el.getAttribute('aria-expanded') === 'true', await tip.elementHandle());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const kept = await dialog.count() === 1 && await dialog.isVisible();
    check(`${at}: Escape closes a toggletip opened by hovering and keeps the dialog`, kept && await tip.getAttribute('aria-expanded') === 'false');
    if (kept) await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.context().close();
  }
}

// Compare each line with the same sentence as one text node, including a break inside the mark.
export async function reviewChecks({ hash, check, open, engine }) {
  for (const [theme, density, locale, forcedColors] of [
    ['dark', 'compact', 'en', 'none'],
    ['light', 'touch', 'ja', 'none'],
    ...(engine === 'webkit' ? [] : [['dark', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'components', theme, density, locale }), { forcedColors, viewport: { width: 360, height: 800 } });
    const demo = page.locator('[data-review-demo]');
    const button = demo.getByRole('button', { name: '42 km/h' });
    const result = await demo.evaluate((el) => {
      const probe = document.createElement('div');
      el.after(probe);
      // A range spanning the probe includes inline element boxes as well as text.
      // Compare the line occupied by each visible character, even across font changes.
      const lines = () => {
        const range = document.createRange();
        const walker = document.createTreeWalker(probe, NodeFilter.SHOW_TEXT);
        const box = probe.getBoundingClientRect();
        const lineHeight = parseFloat(getComputedStyle(probe).lineHeight);
        const positions = [box.height];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (let i = 0; i < node.length; i++) {
            if (/\s/.test(node.data[i])) continue;
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const rect = range.getBoundingClientRect();
            const line = Math.floor((rect.top + rect.height / 2 - box.top) / lineHeight);
            if (!Number.isFinite(line) || !rect.height) throw new Error('Cannot measure review text');
            positions.push(line);
          }
        }
        return positions.join();
      };
      let split = false;
      const differences = [];
      for (const sentence of el.children) {
        const mark = sentence.querySelector('.datum-review-mark');
        const style = getComputedStyle(mark).textDecorationStyle;
        if (style !== 'dotted') differences.push({ style });
        for (const width of [44, 80, 120, 200]) {
          probe.style.width = width + 'px';
          probe.replaceChildren(...Array.from(sentence.childNodes, (node) => node.cloneNode(true)));
          if (probe.querySelector('.datum-review-mark').getClientRects().length > 1) split = true;
          const marked = lines();
          probe.textContent = sentence.textContent;
          const plain = lines();
          if (plain !== marked) differences.push({ width, plain, marked });
        }
      }
      probe.remove();
      return { differences, split };
    });
    check('review mark: dots leave line heights and breaks alone', !result.differences.length && result.split,
      JSON.stringify({ locale, forcedColors, ...result }));
    await button.focus();
    await page.keyboard.press('Enter');
    const tip = page.locator(`[id="${await button.getAttribute('aria-controls')}"][data-open]`);
    await tip.waitFor();
    check('review mark: Enter opens the explanation at the word', (await tip.innerText()).includes(locale === 'ja' ? '速度' : 'speed')
      && await button.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Escape');
    check('review mark: Escape closes it and leaves focus on the word', await button.evaluate((el) =>
      el === document.activeElement && el.getAttribute('aria-expanded') === 'false'));
    await page.context().close();
  }
}
