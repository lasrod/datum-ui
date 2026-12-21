// The Panel and section checks in a real browser, run by apps/workbench/scripts/interact.mjs against a
// running dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function panelAndSectionChecks({ hash, studio, check, open, chevronPoints, engine, chromiumOnly, AX_TREE }) {
  // --- Subheadings (#162, decisions/0059) -------------------
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const parts = await page.evaluate(() => ['subheadings', 'dialog-subheadings'].map((id) => {
      const heads = [...document.querySelectorAll(`[data-testid="${id}"] .datum-subheading`)];
      return heads.map((h) => {
        const r = h.getBoundingClientRect();
        const before = h.previousElementSibling ?? (h.parentElement.matches('section') ? h.parentElement.previousElementSibling : null);
        return { rule: getComputedStyle(h).borderBlockStartWidth, above: before ? Math.round(r.top - before.getBoundingClientRect().bottom) : 0, below: Math.round(h.nextElementSibling.getBoundingClientRect().top - r.bottom) };
      });
    }));
    check(`subheadings (${density}): a rule 16px under the part before, none above the first, and 4px to the text, in a dialog and in a section element too`,
      parts[0].length === 3 && parts[1].length === 2 && parts.every((heads) => heads.every((h, i) => h.below === 4 && h.rule === (i ? '1px' : '0px') && h.above === (i ? 16 : 0))), JSON.stringify(parts));
    await page.context().close();
  }

  // --- Section: a toggletip after its title, and the button form it needs (decisions/0041, #56) -------
  {
    const page = await open(studio);
    const section = page.locator('.scr-studio-inspector .datum-section', { hasText: 'Requested behaviour' }).first();
    const header = page.getByRole('button', { name: 'Requested behaviour', exact: true });
    const mark = page.getByRole('button', { name: 'More information: Requested behaviour', exact: true });
    await header.scrollIntoViewIfNeeded();

    // What Chromium itself exposes: the accessibility tree, not a library's reading of the DOM.
    const cdp = engine === 'chromium' ? await page.context().newCDPSession(page) : null;
    await cdp?.send('Accessibility.enable');
    const axOf = async (locator) => {
      if (!cdp) return [];
      await locator.evaluate((el) => el.setAttribute('data-ax-probe', ''));
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ax-probe]' });
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: true });
      await locator.evaluate((el) => el.removeAttribute('data-ax-probe'));
      return nodes;
    };
    const tree = await axOf(header);
    const node = tree.find((n) => n.role?.value === 'button');
    const parent = tree.find((n) => n.nodeId === node?.parentId);
    const expanded = node?.properties?.find((p) => p.name === 'expanded')?.value.value;
    chromiumOnly(AX_TREE)('section: Chromium names the header button by the title alone, expanded, inside a level 3 heading',
      node?.name?.value === 'Requested behaviour' && expanded === true && parent?.role?.value === 'heading'
        && parent?.properties?.find((p) => p.name === 'level')?.value.value === 3 && parent?.name?.value === 'Requested behaviour',
      JSON.stringify({ name: node?.name?.value, expanded, parent: parent?.role?.value, heading: parent?.name?.value }));
    const markNode = (await axOf(mark)).find((n) => n.role?.value === 'button');
    chromiumOnly(AX_TREE)('section: Chromium names the mark by its label, as a collapsed disclosure',
      markNode?.name?.value === 'More information: Requested behaviour' && markNode?.properties?.find((p) => p.name === 'expanded')?.value.value === false,
      markNode?.name?.value);
    check('section: the mark is not in the heading or the header button',
      await mark.evaluate((el) => !el.closest('h1, h2, h3, h4, h5, h6, button.datum-section-header, summary')));

    // Tab order: from the last control before the section, header, mark, then the body.
    await section.evaluate((el) => {
      const before = [...el.previousElementSibling.querySelectorAll('input, button, [tabindex="0"]')].filter((c) => !c.disabled && c.tabIndex >= 0).pop();
      before.setAttribute('data-tab-start', '');
    });
    await page.locator('[data-tab-start]').focus();
    const order = [];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => {
        const el = document.activeElement;
        return el.matches('button.datum-section-header') ? 'header' : el.matches('.datum-toggletip') ? 'mark' : el.closest('.datum-section-body') ? 'body' : el.outerHTML.slice(0, 60);
      }));
    }
    check('section: Tab goes header, mark, body', order.join() === 'header,mark,body', order.join());

    // The mark never toggles the section, and the header's own keys do.
    await mark.click();
    const markOpen = await mark.getAttribute('aria-expanded');
    check('section: a click on the mark opens its text and leaves the section open',
      markOpen === 'true' && await header.getAttribute('aria-expanded') === 'true', `${markOpen}`);
    await page.keyboard.press('Escape');
    await mark.focus();
    await page.keyboard.press('Enter');
    check('section: Enter on the mark opens its text and does not toggle the section',
      await mark.getAttribute('aria-expanded') === 'true' && await header.getAttribute('aria-expanded') === 'true');
    await page.keyboard.press('Escape');
    await header.focus();
    await page.keyboard.press('Enter');
    const shut = await section.evaluate((el) => ({ expanded: el.querySelector('button.datum-section-header').getAttribute('aria-expanded'), hidden: el.querySelector('.datum-section-body').getAttribute('hidden') }));
    check('section: Enter on the header closes it, and its body is hidden until found', shut.expanded === 'false' && shut.hidden === 'until-found', JSON.stringify(shut));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const nextOne = await page.evaluate(() => document.activeElement.closest('.datum-section')?.querySelector('.datum-section-header-label, summary')?.textContent);
    check('section: closed, Tab goes header, mark, then the next section', nextOne === 'Observed at simulation time', nextOne);
    await header.focus();
    await page.keyboard.press('Space');
    check('section: Space on the header opens it again', await header.getAttribute('aria-expanded') === 'true');

    // A press on the title text, or at the row's empty end, is the header's.
    const title = await section.locator('.datum-section-header-label').boundingBox();
    await page.mouse.click(title.x + 4, title.y + title.height / 2);
    const afterTitle = await header.getAttribute('aria-expanded');
    const row = await section.locator('.datum-section-header-row').boundingBox();
    await page.mouse.click(row.x + row.width - 6, row.y + row.height / 2);
    check('section: a press on the title or at the row\'s end toggles it', afterTitle === 'false' && await header.getAttribute('aria-expanded') === 'true', afterTitle);

    // The mark's hit area starts at the title's end; hovering it is not hovering the header.
    const geometry = await section.evaluate((el) => {
      const label = el.querySelector('.datum-section-header-label');
      const range = document.createRange();
      range.selectNodeContents(label);
      const lines = [...range.getClientRects()];
      const last = lines[lines.length - 1];
      const m = el.querySelector('.datum-toggletip').getBoundingClientRect();
      return { textEnd: last.right, hitStart: m.left, markMiddle: m.top + m.height / 2, lineMiddle: last.top + last.height / 2 };
    });
    check('section: the mark\'s hit area starts at the title\'s end, on its line',
      Math.abs(geometry.hitStart - geometry.textEnd) <= 1 && Math.abs(geometry.markMiddle - geometry.lineMiddle) <= 2, JSON.stringify(geometry));
    await mark.hover();
    const markHover = await section.locator('button.datum-section-header').evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.mouse.move(row.x + row.width - 6, row.y + row.height / 2);
    const headerHover = await section.locator('button.datum-section-header').evaluate((el) => getComputedStyle(el).backgroundColor);
    check('section: hovering the mark does not light the header; hovering the row does',
      markHover === 'rgba(0, 0, 0, 0)' && headerHover !== 'rgba(0, 0, 0, 0)', `${markHover} | ${headerHover}`);

    // Right to left, open points down and closed points to the inline end, the left (#300).
    await section.evaluate((el) => el.setAttribute('dir', 'rtl'));
    await page.waitForTimeout(300);
    const rtlOpen = await header.evaluate(chevronPoints, '::before');
    await header.click();
    await page.waitForTimeout(300);
    const rtlClosed = await header.evaluate(chevronPoints, '::before');
    await header.click();
    await section.evaluate((el) => el.removeAttribute('dir'));
    check('section, right to left: the open chevron points down, the closed one to the left', rtlOpen === 'down' && rtlClosed === 'left', `${rtlOpen} | ${rtlClosed}`);
    await cdp?.detach();
    await page.context().close();

    // Without a mark, a section looks as a <details> one does: the same title coordinates, at every density.
    for (const density of ['compact', 'touch']) {
      const p = await open(hash({ density }));
      const same = await p.evaluate(() => {
        const section = [...document.querySelectorAll('.scr-studio-inspector .datum-section')][0];
        const text = (node) => { const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); return [b.left, b.top, b.height].map((v) => Math.round(v * 100) / 100); };
        const label = section.querySelector('.datum-section-header-label');
        const row = section.querySelector('.datum-section-header-row').getBoundingClientRect();
        const now = { text: text(label), row: [row.left, row.top, row.width, row.height] };
        const details = document.createElement('details');
        details.className = 'datum-section';
        details.open = true;
        details.innerHTML = `<summary class="datum-section-header">${label.textContent}</summary>`;
        section.before(details);
        section.style.display = 'none';
        const summary = details.querySelector('summary');
        const sb = summary.getBoundingClientRect();
        const then = { text: text(summary), row: [sb.left, sb.top, sb.width, sb.height] };
        return { now, then };
      });
      check(`section: the button form puts the title where a summary does (${density})`, JSON.stringify(same.now) === JSON.stringify(same.then), JSON.stringify(same));
      await p.context().close();
    }

    // Japanese, a long title in a narrow section: the mark stays after the last word.
    const ja = await open(hash({ page: 'components', locale: 'ja' }));
    const wrapped = await ja.evaluate(() => [...document.querySelectorAll('[data-testid="section-help-states"] .datum-section-header-text')]
      .filter((line) => line.querySelector('.datum-toggletip'))
      .map((line) => {
        const range = document.createRange();
        range.selectNodeContents(line.querySelector('.datum-section-header-label'));
        const lines = [...range.getClientRects()];
        const last = lines[lines.length - 1];
        const m = line.querySelector('.datum-toggletip').getBoundingClientRect();
        return { lines: new Set(lines.map((l) => Math.round(l.top))).size, after: m.left >= last.right - 1 && Math.abs(m.top + m.height / 2 - (last.top + last.height / 2)) <= 2 };
      }));
    check('section, Japanese: the mark is after the last word on its line, also when the title wraps',
      wrapped.some((w) => w.lines > 1) && wrapped.every((w) => w.after), JSON.stringify(wrapped));
    await ja.context().close();
  }
}
