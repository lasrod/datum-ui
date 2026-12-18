// The Segmented control's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a
// running dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function segmentedControlChecks({ hash, check, open }) {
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
}
