// The Disclosure list's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function disclosureListChecks({ hash, check, open, active }) {
  for (const [density, dir] of [['compact', 'ltr'], ['touch', 'ltr'], ['compact', 'rtl']]) {
    const page = await open(hash({ page: 'components', density, dir }));
    const at = dir === 'rtl' ? `${density}, right to left` : density;
    const panel = page.getByTestId('disclosure-list');
    await panel.scrollIntoViewIfNeeded();
    const row = await panel.evaluate((el) => {
      const header = el.querySelector('.datum-disclosure-header');
      const box = header.getBoundingClientRect();
      const label = header.querySelector('.datum-disclosure-label').getBoundingClientRect();
      const meta = header.querySelector('.datum-disclosure-meta').getBoundingClientRect();
      const section = el.querySelector('.datum-section-header-label').getBoundingClientRect();
      const rtl = getComputedStyle(el).direction === 'rtl';
      return { height: box.height, weight: getComputedStyle(header).fontWeight, title: getComputedStyle(el.querySelector('.datum-section-header')).fontWeight,
        line: rtl ? label.right - section.right : label.left - section.left, order: rtl ? meta.right <= label.right : meta.left >= label.left };
    });
    check(`disclosure list: a row is a list row tall, in regular weight, its name under the section's title (${at})`,
      Math.abs(row.height - { compact: 24, touch: 48 }[density]) < 0.6 && row.weight === '400' && Number(row.title) > 400 && Math.abs(row.line) < 1 && row.order, JSON.stringify(row));
    const first = panel.locator('.datum-disclosure').first();
    await panel.locator('.datum-section-header').focus();
    await page.keyboard.press('Tab');
    check(`disclosure list: Tab reaches the first row (${at})`, await first.locator('summary').evaluate((el) => el === document.activeElement), await active(page));
    await page.keyboard.press('Enter');
    const opened = await first.evaluate((el) => el.open);
    await page.keyboard.press('Tab');
    const inside = await first.evaluate((el) => document.activeElement.matches('.datum-document-block') && el.contains(document.activeElement));
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Space');
    check(`disclosure list: Enter opens it, Tab goes into it, and Space closes it (${at})`, opened && inside && !(await first.evaluate((el) => el.open)), JSON.stringify({ opened, inside }));
    await page.context().close();
  }

  // The About dialog: all three of #339 together, at the usual size and in a low and a narrow window.
  for (const [width, height, locale, name] of [[1280, 800, 'en', 'About this workbench'], [1280, 400, 'en', 'About this workbench'], [320, 640, 'ja', 'このワークベンチについて']]) {
    const page = await open(hash({ page: 'compositions', locale }), { viewport: { width, height } });
    const at = `${width} by ${height}, ${locale}`;
    const file = page.locator('.wb-diagram-workspace .datum-menubar-item').first();
    await file.scrollIntoViewIfNeeded();
    await file.click();
    await page.getByRole('menuitem', { name: `${name}…` }).click();
    const dialog = page.getByRole('dialog', { name });
    await dialog.waitFor();
    // Focus starts on the dialog; Tab then reaches its body where that scrolls.
    await page.keyboard.press('Tab');
    const look = () => dialog.evaluate((el) => {
      const body = el.querySelector('.datum-dialog-body');
      const seen = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
      const style = getComputedStyle(body);
      return { title: seen(el.querySelector('.datum-dialog-title')), actions: seen(el.querySelector('.datum-dialog-actions')), scrolls: body.scrollHeight > body.clientHeight + 1,
        focused: document.activeElement === body, role: body.getAttribute('role'), top: style.borderBlockStartColor, bottom: style.borderBlockEndColor, at: body.scrollTop,
        // What scrolls: the body, or the whole dialog in a low window.
        over: (/auto/.test(style.overflowX) ? [body] : [el.closest('.datum-dialog')]).map((s) => s.scrollWidth - s.clientWidth)[0] };
    });
    const clear = 'rgba(0, 0, 0, 0)';
    const lines = await page.evaluate(() => CSS.supports('animation-timeline: scroll()'));
    const start = await look();
    check(`about dialog: nothing in it scrolls it sideways (${at})`, start.over <= 0, JSON.stringify(start));
    if (height === 400) {
      check(`about dialog: in a low window the whole dialog scrolls, and its body is no Tab stop (${at})`,
        !start.scrolls && start.role === null && await dialog.evaluate((el) => { const box = el.closest('.datum-dialog'); return box.scrollHeight > box.clientHeight; }), JSON.stringify(start));
    } else {
      check(`about dialog: its body scrolls between the title and the actions, and Tab reaches it, named (${at})`, start.scrolls && start.focused && start.role === 'group' && start.title && start.actions, JSON.stringify(start));
      if (lines) check(`about dialog: at its start a line shows at the bottom only (${at})`, start.top === clear && start.bottom !== clear, JSON.stringify(start));
      await page.keyboard.press('PageDown');
      await page.waitForTimeout(500);
      const middle = await look();
      check(`about dialog: a key scrolls it, with the title and the actions in view (${at})`, middle.at > start.at && middle.title && middle.actions, JSON.stringify(middle));
      if (lines) check(`about dialog: between its ends a line shows at both (${at})`, middle.top !== clear && middle.bottom !== clear, JSON.stringify(middle));
      await page.keyboard.press('End');
      await page.waitForTimeout(700);
      const end = await look();
      check(`about dialog: End reaches its end, with the title and the actions in view (${at})`, end.at > middle.at && end.title && end.actions, JSON.stringify(end));
      if (lines) check(`about dialog: at its end a line shows at the top only (${at})`, end.top !== clear && end.bottom === clear, JSON.stringify(end));
      // Focus goes back up through the rows, each whole in the body's view.
      const cut = [];
      await dialog.locator('.datum-dialog-actions button').focus();
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Shift+Tab');
        const box = await dialog.evaluate((el) => {
          const view = el.querySelector('.datum-dialog-body').getBoundingClientRect();
          const r = document.activeElement.getBoundingClientRect();
          return { top: r.top - view.top, bottom: view.bottom - r.bottom, name: document.activeElement.textContent.slice(0, 20) };
        });
        if (box.top < -0.5 || box.bottom < -0.5) cut.push(box);
      }
      check(`about dialog: each row that Tab reaches is whole in view (${at})`, cut.length === 0, JSON.stringify(cut.slice(0, 3)));
      // Filtered short, nothing scrolls, and no line stays (as #350).
      await dialog.getByRole('textbox').fill('component-007');
      await page.waitForTimeout(200);
      const short = await look();
      if (height === 800) check(`about dialog: filtered short, its body is no Tab stop and no line stays (${at})`, !short.scrolls && short.role === null && short.top === clear && short.bottom === clear, JSON.stringify(short));
    }
    await page.keyboard.press('Escape');
    await page.context().close();
  }
}
