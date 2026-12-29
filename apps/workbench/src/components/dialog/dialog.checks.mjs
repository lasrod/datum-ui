// The Dialog's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function dialogChecks({ hash, check, open, active, enginesToCompare }) {
  // --- Option+Tab, which reaches every control in Safari, stays in a dialog and closes a menu (#418) ---
  {
    const page = await open(hash({ page: 'components' }));
    await page.getByRole('button', { name: 'Open dialog', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export scenario' });
    await dialog.waitFor();
    for (const key of ['Alt+Tab', 'Alt+Shift+Tab']) {
      const at = [];
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press(key);
        at.push(await dialog.evaluate((el) => (el.contains(document.activeElement) ? [...el.querySelectorAll('*')].indexOf(document.activeElement) : 'outside')));
      }
      check(`dialog: ${key} goes round the dialog and never out of it (#418)`, !at.includes('outside') && new Set(at).size > 1 && new Set(at).size < at.length, JSON.stringify(at));
    }
    await page.context().close();
  }
  {
    const page = await open(hash({ page: 'compositions' }));
    const title = page.locator('.wb-diagram-workspace .datum-menubar-item').first();
    await title.scrollIntoViewIfNeeded();
    await title.focus();
    await page.keyboard.press('Enter');
    await page.locator('.datum-popover:not(.wb-static-overlay) [role=menu]').waitFor();
    await page.keyboard.press('Alt+Tab');
    await page.waitForTimeout(300);
    const after = { open: await page.locator('.datum-popover:not(.wb-static-overlay) [role=menu]').count(), inMenu: await page.evaluate(() => !!document.activeElement?.closest('[role=menu]')), at: await active(page) };
    check('menu: Alt+Tab closes it, and the focus goes on (#418)', after.open === 0 && !after.inMenu, JSON.stringify(after));
    await page.context().close();
  }

  // --- A dialog's body: its paragraphs, and what follows them, are apart ---------------------------
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const body = page.locator('[data-testid="dialog-paragraphs"] .datum-dialog-body');
    await body.scrollIntoViewIfNeeded();
    const spacing = await body.evaluate((el) => {
      const kids = [...el.children].map((child) => child.getBoundingClientRect());
      const gaps = kids.slice(1).map((r, i) => Math.round(r.top - kids[i].bottom));
      return { gaps, checkbox: Math.round(kids.at(-1).width), body: Math.round(el.getBoundingClientRect().width) };
    });
    check(`dialog body (${density}): 8px between paragraphs and before the checkbox`, spacing.gaps.length === 3 && spacing.gaps.every((g) => g === 8), JSON.stringify(spacing.gaps));
    check(`dialog body (${density}): a checkbox keeps its own width`, spacing.checkbox < spacing.body, `${spacing.checkbox} of ${spacing.body}`);
    await page.context().close();
  }

  // --- A dialog scrolls for what is hidden past its edge, and for nothing else (#377) ---------------
  // Put into a live dialog, whose body is measured again when what it holds changes.
  for (const engine of enginesToCompare) {
    const page = await open(hash({ page: 'components' }), { engine });
    await page.getByRole('button', { name: 'Open dialog', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export scenario' });
    await dialog.waitFor();
    const holding = (kind) => dialog.evaluate(async (el, what) => {
      const body = el.querySelector('.datum-dialog-body');
      const holder = document.createElement('template');
      const choices = Array.from({ length: 60 }, (_, i) => `<div class="datum-radio"><input type="radio" name="g377" id="g377-${i}">
        <span class="datum-radio-label"><label for="g377-${i}">Choice ${i + 1}</label></span></div>`).join('');
      holder.innerHTML = {
        list: `<div class="datum-radio-list" role="radiogroup" aria-label="Guideline" style="block-size: 15rem"><div class="datum-radio-list-frame">
          <div class="datum-radio-list-body datum-scroll-area" tabindex="-1"><fieldset class="datum-radio-list-group"><legend>Structure</legend>${choices}</fieldset>
          <span role="status" class="datum-visually-hidden">Nothing matches.</span></div></div></div>`,
        status: '<span role="status" class="datum-visually-hidden">Saved.</span>',
        text: '<p>One of many lines.</p>'.repeat(80),
      }[what];
      const added = [...holder.content.children];
      body.append(...added);
      // Until the body has been measured again: a Tab stop where it scrolls, and none where it does not.
      for (let i = 0; i < 40; i += 1) {
        await new Promise((done) => setTimeout(done, 50));
        if (i > 2 && (body.scrollHeight > body.clientHeight + 1) === body.hasAttribute('tabindex')) break;
      }
      const list = body.querySelector('.datum-radio-list-body');
      const got = { client: body.clientHeight, scroll: body.scrollHeight, stop: body.getAttribute('tabindex'), role: body.getAttribute('role'),
        listScrolls: list ? list.scrollHeight > list.clientHeight : null };
      added.forEach((child) => child.remove());
      await new Promise((done) => setTimeout(done, 150));
      return got;
    }, kind);
    const still = (got) => got.scroll <= got.client && got.stop === null && got.role === null;
    const list = await holding('list');
    check(`dialog body (${engine}): a long radio list scrolls, and the body round it does not and is no Tab stop (#377)`, list.listScrolls && still(list), JSON.stringify(list));
    const status = await holding('status');
    check(`dialog body (${engine}): hidden text at its end does not make it scroll or a Tab stop (#377)`, still(status), JSON.stringify(status));
    const text = await holding('text');
    check(`dialog body (${engine}): one that is too long scrolls, and is a Tab stop`, text.scroll > text.client && text.stop === '0' && text.role === 'group', JSON.stringify(text));
    await page.context().close();
  }

  // --- An open dialog in forced colours ----------------------------------------------------------
  {
    // An open dialog takes the system's colours in forced colours, whatever its scrim does.
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    await page.getByRole('button', { name: 'Open dialog with a code' }).click();
    const colours = await page.getByRole('dialog', { name: 'Connect an agent' }).evaluate((el) => {
      const probe = el.appendChild(Object.assign(document.createElement('span'), { style: 'color: CanvasText; background: Canvas' }));
      const system = getComputedStyle(probe);
      const want = [system.color, system.backgroundColor];
      probe.remove();
      const title = getComputedStyle(el.querySelector('.datum-dialog-title'));
      const box = getComputedStyle(el.closest('.datum-dialog'));
      return { want, got: [title.color, box.backgroundColor] };
    });
    check('dialog: in forced colours an open one takes the system\'s colours', colours.got.every((c, i) => c === colours.want[i]), JSON.stringify(colours));
    await page.context().close();
  }

  // --- Where a dialog's focus starts, and returns when what opened it has gone (#125, #174) --------
  {
    const page = await open(hash({ page: 'components' }));
    const settle = () => page.evaluate(() => new Promise((done) => { let n = 6; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }));
    const demo = page.locator('[data-views-demo]');
    const ring = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none' && document.activeElement.matches(':focus-visible') && !('quietFocus' in document.activeElement.dataset));
    await demo.getByRole('button', { name: 'Rename views…' }).click();
    const rename = page.getByRole('dialog', { name: 'Rename Overview' });
    await rename.waitFor();
    await settle();
    check('dialog focus: starts on the field it names', await rename.getByRole('textbox', { name: 'Name' }).evaluate((el) => el === document.activeElement), await active(page));
    await rename.getByRole('button', { name: 'Next view' }).click();
    const next = page.getByRole('dialog', { name: 'Rename Side' });
    await next.waitFor();
    await settle();
    check('dialog focus: a dialog that takes another\'s place starts on its own field', await next.getByRole('textbox', { name: 'Name' }).evaluate((el) => el === document.activeElement), await active(page));
    await page.keyboard.press('Escape');
    await settle();
    check('dialog focus: and returns to what opened the first', (await active(page)) === 'Rename views…', await active(page));

    await demo.getByRole('button', { name: 'Remove Overview…' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('alertdialog', { name: 'Remove Overview?' }).waitFor();
    await settle();
    check('dialog focus: a destructive one starts on the safe choice by itself', (await active(page)) === 'Cancel', await active(page));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await settle();
    check('dialog focus: when the control has gone, focus goes where the product says, with a ring after a key', (await active(page)) === 'Remove Side…' && await ring(), await active(page));
    await demo.getByRole('button', { name: 'Remove Side…' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await settle();
    check('dialog focus: and without a ring after a press', (await active(page)) === 'Remove Cockpit…' && !(await ring()), await active(page));
    await page.context().close();
  }
}
