// The Status's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function statusChecks({ hash, check, open }) {
  // --- What a button in a dialog did, beside it (#156, decisions/0060) -----------------------------
  for (const [density, width] of [['compact', 1280], ['touch', 1280], ['touch', 320]]) {
    const page = await open(hash({ page: 'components', density }), { viewport: { width, height: 800 } });
    await page.getByRole('button', { name: 'Open dialog with a code' }).click();
    const dialog = page.getByRole('dialog', { name: 'Connect an agent' });
    const button = dialog.getByRole('button', { name: 'Copy code' });
    const region = dialog.getByRole('status');
    const there = await region.count() === 1 && (await region.textContent()) === '';
    const where = () => dialog.evaluate((el) => [el, ...el.querySelectorAll('button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }));
    const answer = (fine) => page.evaluate((ok) => { navigator.clipboard.writeText = () => ok ? Promise.resolve() : Promise.reject(new Error('no')); }, fine);
    const before = await where();
    await answer(true);
    await button.click();
    await region.getByText('Code copied.').waitFor({ timeout: 2000 });
    const after = await where();
    const moved = Math.max(...after.flatMap(([x, y], i) => [Math.abs(x - before[i][0]), Math.abs(y - before[i][1])]));
    check(`dialog result (${density}, ${width}px): the region is there from the start, and a result of one line moves nothing`, there && moved < 0.1, JSON.stringify({ there, moved }));
    await region.locator('.datum-status').evaluate((el) => { el.dataset.seen = ''; });
    await button.click();
    await region.locator('.datum-status:not([data-seen])').waitFor({ timeout: 2000 }).catch(() => {});
    check(`dialog result (${density}, ${width}px): the same result twice is a new element`, await region.locator('.datum-status:not([data-seen])').count() === 1);
    await answer(false);
    await button.click();
    await region.getByText(/Could not copy/).waitFor({ timeout: 2000 });
    const failed = await dialog.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const text = el.querySelector('.datum-action-result').getBoundingClientRect();
      return { wide: el.scrollWidth - el.clientWidth, inside: text.left >= box.left && text.right <= box.right, width: text.width, em: parseFloat(getComputedStyle(el).fontSize) };
    });
    check(`dialog result (${density}, ${width}px): a long one wraps inside the dialog, at least 8em wide`, failed.wide === 0 && failed.inside && failed.width >= 8 * failed.em - 0.1, JSON.stringify(failed));
    await page.context().close();
  }

  for (const density of ['compact', 'touch']) {
    // In a dialog's actions: the buttons stay together at the end, and a result of one line adds no height, on its own line above them.
    const page = await open(hash({ page: 'components', density }));
    const at = await page.getByTestId('dialog-results').evaluate((dialog) => {
      const region = dialog.querySelector('.datum-dialog-actions > .datum-action-result');
      const result = region.firstElementChild;
      const buttons = [...dialog.querySelectorAll('.datum-dialog-actions .datum-button')];
      const look = () => ({ height: dialog.getBoundingClientRect().height, tops: buttons.map((b) => Math.round(b.getBoundingClientRect().top - dialog.getBoundingClientRect().top)) });
      return ['28rem', '24rem'].map((size) => {
        dialog.style.inlineSize = size;
        const filled = look();
        result.remove();
        const empty = look();
        region.append(result);
        return { size, filled, empty };
      });
    });
    check(`dialog result in the actions (${density}): the buttons are on one line, with and without a result, and the dialog keeps its height`,
      at.every(({ filled, empty }) => new Set(empty.tops).size === 1 && Math.abs(filled.height - empty.height) < 0.1 && JSON.stringify(filled.tops) === JSON.stringify(empty.tops)), JSON.stringify(at));
    await page.context().close();
  }

  // --- A status that wraps keeps its glyph on its first line (#155) ---
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const at = await page.evaluate(() => [...document.querySelectorAll('[data-status-wrapped] .datum-status')].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const lines = [...range.getClientRects()];
      const glyph = getComputedStyle(el, '::before');
      const middle = el.getBoundingClientRect().top + parseFloat(glyph.marginBlockStart) + parseFloat(glyph.blockSize) / 2;
      const over = Math.max(...lines.map((line) => line.right)) - el.parentElement.getBoundingClientRect().right;
      return { tone: el.dataset.tone ?? 'neutral', lines: lines.length, over: Math.round(over), off: middle - (lines[0].top + lines[0].height / 2) };
    }));
    check(`status (${density}): wrapped, its glyph is on its first line in every tone, and no line is wider than its room`, at.length === 10 && at.every((s) => s.lines >= 2 && Math.abs(s.off) <= 1 && s.over <= 0), JSON.stringify(at));
    await page.context().close();
  }

  // --- An error's mark: a circle with a cross cut out, the same in the three components (#433, decisions/0097) ---
  // The path's numbers, since each engine spaces its text in its own way: the circle, then the cross.
  const drawn = '5 0 5 5 0 1 1 5 10 5 5 0 1 1 5 0 6.91 2.1 7.9 3.09 5.99 5 7.9 6.91 6.91 7.9 5 5.99 3.09 7.9 2.1 6.91 4.01 5 2.1 3.09 3.09 2.1 5 4.01';
  for (const forcedColors of ['none', 'active']) {
    const page = await open(hash({ page: 'components' }), { forcedColors });
    const marks = await page.evaluate(() => ['.datum-status', '.datum-statusbar-button', '.datum-statusbar-message-text'].map((name) => {
      const el = document.querySelector(`${name}[data-tone="error"]:not(:empty)`);
      if (!el) return { name };
      const mark = getComputedStyle(el, '::before');
      return { name, size: `${mark.inlineSize} ${mark.blockSize}`, turned: mark.rotate, shape: mark.clipPath, filled: mark.backgroundColor !== 'rgba(0, 0, 0, 0)' };
    }));
    check(`status${forcedColors === 'active' ? ' (forced colours)' : ''}: an error's mark is one 10px circle with a cross cut out, in a status, a button and a message`,
      marks.every((m) => m.size === '10px 10px' && m.turned === 'none' && m.filled && m.shape.startsWith('path(evenodd') && m.shape.match(/[\d.]+/g).join(' ') === drawn), JSON.stringify(marks));
    await page.context().close();
  }

  // --- Beside other text a status stands on its words, in every tone (#433) ---
  {
    const page = await open(hash({ page: 'components' }));
    const off = await page.evaluate(() => ['12px/16px', '14px/20px', '16px/24px'].flatMap((size) => ['', 'success', 'warning', 'error', 'info'].map((tone) => {
      const line = document.createElement('div');
      line.style.font = `${size} "IBM Plex Sans"`;
      line.innerHTML = `<span>Hx</span> <span class="datum-status"${tone && ` data-tone="${tone}"`}>Hx</span>`;
      document.querySelector('[data-datum]').append(line);
      const [text, status] = [...line.children].map((el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().top; });
      const got = { size, tone: tone || 'neutral', off: status - text, height: line.getBoundingClientRect().height };
      line.remove();
      return got;
    })));
    check('status: beside other text its words are on the same line in every tone, and the line is no taller', off.every((each) => Math.abs(each.off) < 0.1 && Math.abs(each.height - parseFloat(each.size.split('/')[1])) < 0.1), JSON.stringify(off.filter((each) => Math.abs(each.off) >= 0.1)));
    const icon = await page.evaluate(() => {
      const status = document.createElement('div');
      status.style.font = '12px/16px "IBM Plex Sans"';
      status.innerHTML = '<span class="datum-status" data-tone="success"><svg width="16" height="16" aria-hidden="true"></svg><span>Hx</span></span>';
      document.querySelector('[data-datum]').append(status);
      const box = status.firstElementChild.getBoundingClientRect();
      const words = status.querySelector('span span').getBoundingClientRect();
      const got = { height: box.height, down: words.top - box.top };
      status.remove();
      return got;
    });
    check('status: an icon before the words leaves them level with the glyph', Math.abs(icon.height - 16) < 0.1 && Math.abs(icon.down) < 0.6, JSON.stringify(icon));
    await page.context().close();
  }
}
