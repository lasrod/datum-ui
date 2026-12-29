// The Segmented control's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a
// running dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function segmentedControlChecks({ hash, check, open, enginesToCompare }) {
  // The seam beside the chosen segment (#378)
  // It stays the divider's grey. The active edge as an inset shadow left a hairline of the accent down it in Firefox, at some
  // positions of a fractional scale: so the control is moved a tenth of a pixel at a time and the 6px round the seam are read.
  for (const scale of [1.25, 1.5]) {
    const page = await open(hash({ page: 'compositions', view: 'frame', example: 'controls-at-a-blocks-corners', density: 'compact' }), { deviceScaleFactor: scale });
    const group = page.locator('.datum-segmented:has(> label:first-child > input:checked)').first();
    const accented = [];
    for (let tenth = 0; tenth < 10; tenth += 1) {
      await group.evaluate((el, by) => { el.style.marginInlineStart = `${by / 10}px`; }, tenth);
      const box = await group.locator('label').first().boundingBox();
      const shot = await page.screenshot({ clip: { x: box.x + box.width - 3, y: box.y + box.height / 2 - 3, width: 6, height: 4 } });
      const accent = await page.evaluate(async (png) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, image.width, image.height);
        // The accent is yellow-green, and the greys beside it are near neutral: green and blue tell them apart.
        let most = 0;
        for (let i = 0; i < data.length; i += 4) most = Math.max(most, data[i + 1] - data[i + 2]);
        return most;
      }, shot.toString('base64'));
      if (accent > 25) accented.push([tenth / 10, accent]);
    }
    check(`segmented control (${scale}x): the seam beside the chosen segment holds no line of the accent (#378)`, accented.length === 0, JSON.stringify(accented));
    await page.context().close();
  }

  // A segment's target is the control's full height, wrapped too (#246)
  // Each segment of a segmented choice is as tall as the control, so it meets WCAG 2.5.8 without the
  // spacing exception; when the choice wraps, its rows do not share a pixel. Measured on a copy of a
  // group in a narrow holder, at the compact density and at a product's tighter 24px control height.
  {
    const page = await open(hash({ page: 'components', density: 'compact' }));
    const rows = async (height) => page.evaluate((controlHeight) => {
      const source = [...document.querySelectorAll('.datum-segmented')].find((group) => group.querySelectorAll(':scope > label').length >= 3);
      const holder = document.createElement('div');
      holder.style.inlineSize = '4rem';
      if (controlHeight) holder.style.setProperty('--datum-control-height', controlHeight);
      const copy = source.cloneNode(true);
      copy.querySelectorAll('input').forEach((input) => { input.name = 'wrapped-246'; });
      holder.append(copy);
      (source.closest('fieldset') ?? source).parentElement.append(holder);
      const h = parseFloat(getComputedStyle(copy).getPropertyValue('--datum-control-height'));
      const labels = [...copy.querySelectorAll(':scope > label')].map((label) => label.getBoundingClientRect());
      const box = copy.getBoundingClientRect();
      holder.remove();
      const tops = [...new Set(labels.map((r) => Math.round(r.top * 100) / 100))];
      const clear = labels.every((a) => labels.every((b) => a === b || Math.abs(a.top - b.top) < 0.01 || a.bottom <= b.top + 0.01 || b.bottom <= a.top + 0.01));
      return { h, heights: labels.map((r) => Math.round(r.height * 100) / 100), rows: tops.length, box: Math.round(box.height * 100) / 100, clear };
    }, height);
    for (const [name, height] of [['compact', null], ['a 24px control height', '24px']]) {
      const m = await rows(height);
      check(`segmented, wrapped at ${name}: every segment is the control's height, rows do not overlap, and the box is a control per row (#246)`,
        m.rows > 1 && m.heights.every((x) => x >= m.h - 0.01) && m.clear && Math.abs(m.box - m.rows * m.h) <= 0.01, JSON.stringify(m));
    }
    await page.context().close();
  }

  // A segmented control as a row of a property grid (#348, decisions/0076). Engines lay a fieldset out in their own
  // ways, so each is measured, at both densities.
  for (const engine of enginesToCompare) {
    for (const density of ['compact', 'touch']) {
      const page = await open(hash({ page: 'components', density }), { engine });
      const rows = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-segmented-row]')].map((panel) => {
        const [row, next] = panel.querySelectorAll('.datum-property-row');
        row.scrollIntoView({ block: 'center' });
        const box = (element) => element.getBoundingClientRect();
        // The first text drawn in it: a segment's accessible name follows its code, hidden.
        const text = (element) => { const range = document.createRange(); range.selectNodeContents(document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()); return range.getBoundingClientRect(); };
        const label = text(row.querySelector('dt > span'));
        const segments = box(row.querySelector('.datum-segmented'));
        const segment = text(row.querySelector('.datum-segmented > label > span'));
        const mark = row.querySelector('.datum-toggletip');
        const message = row.querySelector('.datum-field-message');
        // What a press just inside the segments' start edge reaches: the segments, never the mark's hit area.
        const at = document.elementFromPoint(segments.left + 6, segments.top + 2);
        return [panel.dataset.segmentedRow, {
          start: segments.left - box(row.querySelector('dd')).left, column: box(row.querySelector('dd')).left - box(row).left, next: box(next.querySelector('dd')).left - box(next).left,
          middle: (label.top + label.bottom - segment.top - segment.bottom) / 2,
          above: segments.top - label.bottom,
          markSame: Math.abs(box(mark).top - label.top) < 24,
          segments: segments.width, cell: box(row.querySelector('dd')).width, message: message ? box(message).width : null,
          reach: !!at && !!at.closest('.datum-segmented'),
          fits: panel.scrollWidth <= panel.clientWidth,
        }];
      })));
      const beside = ['wide', 'invalid', 'disabled', 'ja'].map((name) => rows[name]);
      const where = `${engine}, ${density}`;
      check(`segmented row (${where}): beside its label, the segments start at the value column's edge, level with the label, no wider than they need (#348)`,
        beside.every((r) => Math.abs(r.start) <= 1 && r.column > 100 && Math.abs(r.middle) <= 1.5 && r.segments < r.cell - 20 && r.markSame && r.fits), JSON.stringify(rows));
      check(`segmented row (${where}): in a narrow panel the label is above the segments, at the row's edge, and the mark is off them (#348)`,
        rows.narrow.above >= -1 && Math.abs(rows.narrow.start) <= 1 && Math.abs(rows.narrow.column) <= 1 && rows.narrow.fits && Object.values(rows).every((r) => r.reach), JSON.stringify(rows.narrow));
      check(`segmented row (${where}): in a grid with data-narrow="beside" a narrow panel keeps every row beside its label (#361)`,
        rows.beside.column > 100 && rows.beside.next === rows.beside.column && Math.abs(rows.beside.middle) <= 1.5 && rows.beside.segments <= rows.beside.cell && rows.beside.fits, JSON.stringify(rows.beside));
      check(`segmented row (${where}): its message has the cell's width, not the segments' (#348)`, Math.abs(rows.invalid.message - rows.invalid.cell) <= 1, JSON.stringify(rows.invalid));
      // A shortcut after the segments (#372, decisions/0082).
      const keys = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-segmented-row]')].filter((panel) => panel.querySelector('.datum-segmented-shortcut')).map((panel) => {
        const box = (element) => element.getBoundingClientRect();
        const text = (element) => { const range = document.createRange(); range.selectNodeContents(document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()); return range.getBoundingClientRect(); };
        const segments = box(panel.querySelector('.datum-segmented'));
        const key = panel.querySelector('.datum-segmented-shortcut');
        const segment = text(panel.querySelector('.datum-segmented > label > span'));
        const message = panel.querySelector('.datum-field-message');
        return [panel.dataset.segmentedRow, {
          gap: text(key).left - segments.right, middle: (text(key).top + text(key).bottom - segment.top - segment.bottom) / 2,
          inside: box(key).right <= box(panel.querySelector('dd')).right + 1 && panel.scrollWidth <= panel.clientWidth,
          rows: new Set([...panel.querySelectorAll('.datum-segmented > label')].map((label) => Math.round(box(label).top))).size,
          below: message ? box(message).top - segments.bottom : null, message: message ? box(message).width - box(panel.querySelector('dd')).width : null,
        }];
      })));
      const all = Object.values(keys);
      check(`segmented shortcut (${where}): 8px after the segments, level with the first row, inside the cell; the segments wrap before it does (#372)`,
        all.length === 5 && all.every((k) => Math.abs(k.gap - 8) <= 1 && Math.abs(k.middle) <= 2 && k.inside) && keys['key-narrow'].rows > 1, JSON.stringify(keys));
      check(`segmented shortcut (${where}): a message is under the segments and has the cell's width (#372)`,
        Math.abs(keys['key-invalid'].below - 4) <= 1 && Math.abs(keys['key-invalid'].message) <= 1, JSON.stringify(keys['key-invalid']));
      await page.context().close();
    }
  }
}
