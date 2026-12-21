// The Code block's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function codeBlockChecks({ hash, check, open, engine }) {
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const states = page.getByTestId('code-block-states');
    await states.scrollIntoViewIfNeeded();
    const boxes = await states.evaluate((el) => [...el.querySelectorAll('.datum-code-block:not([data-force])')].map((pre) => {
      const style = getComputedStyle(pre);
      const code = pre.querySelector('code');
      return {
        // Without the scrollbar, which a headless browser hides and others do not.
        height: pre.clientHeight + 2,
        overflows: pre.scrollWidth > pre.clientWidth, mono: style.fontFamily.includes('Mono') && getComputedStyle(code).fontFamily === style.fontFamily,
        size: [style.fontSize, getComputedStyle(code).fontSize],
      };
    }));
    const [fits, long] = boxes;
    const oneControl = { compact: 32, touch: 48 }[density];
    check(`code block: one line is one control tall (${density})`, Math.abs(fits.height - oneControl) < 0.6, JSON.stringify(fits));
    check(`code block: a short text does not scroll, and a long line does (${density})`,
      !fits.overflows && long.overflows, JSON.stringify(boxes));
    check(`code block: block and code are in the one mono face and size, in Japanese too (${density})`,
      boxes.every((box) => box.mono && box.size[0] === '14px' && box.size[1] === '14px'), JSON.stringify(boxes.map((box) => box.size)));

    // In a holder as wide as its content, the long line asks for no width: the holder is its label's width.
    const held = await states.evaluate((el) => {
      const holder = el.appendChild(document.createElement('div'));
      holder.style.inlineSize = 'max-content';
      holder.append(el.querySelectorAll('.datum-code-block:not([data-force])')[1].parentElement.cloneNode(true));
      const widths = { holder: holder.offsetWidth, label: holder.querySelector('.datum-field-label').offsetWidth, line: holder.querySelector('code').offsetWidth };
      holder.remove();
      return widths;
    });
    check(`code block: a long line does not widen what holds it (${density})`, Math.abs(held.holder - held.label) <= 1 && held.line > 2 * held.holder, JSON.stringify(held));

    // Keyboard: Tab reaches it, with the ring; the arrow keys scroll it; Tab goes on to Copy.
    const block = page.getByTestId('code-block-copy').getByRole('group', { name: 'Command for Claude Code', exact: true });
    await block.scrollIntoViewIfNeeded();
    const copy = page.getByTestId('code-block-copy').getByRole('button', { name: 'Copy: Command for Claude Code' });
    await copy.focus();
    await page.keyboard.press('Shift+Tab');
    const ring = await block.evaluate((el) => ({ focused: document.activeElement === el, outline: getComputedStyle(el).outlineStyle }));
    check(`code block: Tab reaches it, with the focus ring (${density})`, ring.focused && ring.outline === 'solid', JSON.stringify(ring));
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(400);
    const scrolled = await block.evaluate((el) => el.scrollLeft);
    check(`code block: the arrow keys scroll it (${density})`, scrolled > 0, `${scrolled}px`);
    // At its end the last letter is clear of the edge by the padding.
    const end = await block.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      const range = document.createRange();
      range.selectNodeContents(el.querySelector('code'));
      return el.getBoundingClientRect().right - 1 - range.getBoundingClientRect().right;
    });
    check(`code block: scrolled to its end, the last letter has the padding after it (${density})`, Math.abs(end - 8) < 1, `${end}px`);
    await page.keyboard.press('Tab');
    check(`code block: Tab goes on to Copy (${density})`, await copy.evaluate((el) => document.activeElement === el));
    await page.context().close();
  }

  // In a dialog, where a long line must not widen it, at the usual width and at 320px.
  for (const [width, locale, item] of [[1280, 'en', 'Connect an agent…'], [320, 'ja', 'エージェントを接続…']]) {
    const page = await open(hash({ page: 'compositions', locale }), { viewport: { width, height: 800 } });
    // Chromium lets the page read what was copied. Playwright grants no clipboard in Firefox or WebKit: there the
    // page's writeText is recorded instead, which is what Copy hands the browser (#63).
    if (engine === 'chromium') await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    else await page.evaluate(() => { navigator.clipboard.writeText = (text) => { window.datumCopied = text; return Promise.resolve(); }; });
    const file = page.locator('.wb-diagram-workspace .datum-menubar-item').first();
    await file.scrollIntoViewIfNeeded();
    await file.click();
    await page.getByRole('menuitem', { name: item }).click();
    const dialog = page.getByRole('dialog');
    const fit = await dialog.evaluate((el) => {
      const box = el.closest('.datum-dialog').getBoundingClientRect();
      return { inside: [...el.querySelectorAll('.datum-code-block')].every((pre) => pre.getBoundingClientRect().right <= box.right && pre.scrollWidth > pre.clientWidth),
        over: el.scrollWidth > el.clientWidth, view: box.left >= 0 && box.right <= innerWidth, blocks: el.querySelectorAll('.datum-code-block').length };
    });
    check(`code block in a dialog: it scrolls and the dialog does not widen (${width}px, ${locale})`, fit.inside && !fit.over && fit.view && fit.blocks === 2, JSON.stringify(fit));
    await dialog.getByRole('button').nth(1).click();
    const status = dialog.getByRole('status').nth(1);
    await status.locator('.datum-status').waitFor();
    const pasted = await page.evaluate(() => window.datumCopied ?? navigator.clipboard.readText());
    check(`code block in a dialog: Copy copies the whole text with its line breaks, and says so beside it (${width}px, ${locale})`,
      pasted.replaceAll('\r\n', '\n').split('\n').length === 10 && pasted.trimEnd() === pasted && (await status.textContent()).length > 0, JSON.stringify({ lines: pasted.split('\n').length }));
    await page.context().close();
  }
}
