// The Choice field's checks, and the language-tagged field's and the label row's status (decisions/0051),
// in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev server. Its helpers
// come from there, so every check prints and counts as the others do.
export default async function choiceFieldChecks({ hash, check, open }) {
  // Choice field: names, order, one draft, one commit, Escape, wrapping
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-choice-demo="live"] > .datum-field').first();
    await live.scrollIntoViewIfNeeded();
    const english = live.getByRole('radio', { name: 'English', exact: true });
    const japanese = live.getByRole('radio', { name: 'Japanese', exact: true });
    const text = live.getByRole('textbox', { name: 'Name', exact: true });
    const stored = page.getByTestId('choice-stored');
    check('choice field: the choice is a group named by its legend, each option by its language', await live.getByRole('radiogroup', { name: 'Name language' }).count() === 1
      && await english.isChecked() && await japanese.count() === 1);
    check('choice field: the text takes the chosen option\'s lang', await text.getAttribute('lang') === 'en');

    // Geometry: side by side, the choice and the text are one control tall, on one line.
    const boxes = async (scope) => scope.evaluate((el) => {
      const g = el.querySelector('.datum-segmented').getBoundingClientRect();
      const t = el.querySelector('.datum-input-group').getBoundingClientRect();
      return { gTop: g.top, gBottom: g.bottom, gStart: g.left, tTop: t.top, tBottom: t.bottom, tStart: t.left, h: parseFloat(getComputedStyle(el).getPropertyValue('--datum-control-height')) };
    });
    const wide = await boxes(live);
    check('choice field: the choice comes first, level with the text and as tall', wide.gStart < wide.tStart && Math.abs(wide.gTop - wide.tTop) <= 0.5
      && Math.abs((wide.gBottom - wide.gTop) - (wide.tBottom - wide.tTop)) <= 0.5, JSON.stringify(wide));
    const narrow = await boxes(page.locator('[data-choice-demo="narrow"] .datum-field'));
    check('choice field: in a narrow field the choice wraps above the text, at the start, 4px over it', narrow.gBottom <= narrow.tTop && Math.abs(narrow.gStart - narrow.tStart) <= 0.5
      && Math.abs(narrow.tTop - narrow.gBottom - 4) <= 0.5, JSON.stringify(narrow));

    // Keyboard: the choice is one stop with arrows, then the text.
    await english.focus();
    await page.keyboard.press('ArrowRight');
    check('choice field: an arrow key moves the choice', await japanese.isChecked() && await japanese.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Tab');
    check('choice field: Tab goes from the choice to the text', await text.evaluate((el) => el === document.activeElement));
    check('choice field: the text\'s lang follows the choice before it is applied', await text.getAttribute('lang') === 'ja');
    await page.keyboard.type(' (draft)');
    const dashed = await live.evaluate((el) => [getComputedStyle(el.querySelector('.datum-input-group')).borderTopStyle,
      getComputedStyle(el.querySelector('.datum-segmented'), '::after').borderTopStyle]);
    check('choice field: a draft dashes both boundaries', dashed.every((s) => s === 'dashed'), dashed.join(', '));
    const description = await text.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '));
    check('choice field: a draft is described "Not applied"', description.startsWith('Not applied'), description);

    // Escape puts back both, and keeps the focus.
    await page.keyboard.press('Escape');
    check('choice field: Escape puts back the text and the choice, and the text keeps the focus', await text.inputValue() === 'Braking is acceptably safe'
      && await english.isChecked() && await text.evaluate((el) => el === document.activeElement));

    // One commit for both, when focus leaves the whole field.
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Tab');
    // Tab into a text selects it; type after it.
    await page.keyboard.press('End');
    await page.keyboard.type(', as tested');
    const before = await stored.textContent();
    await page.keyboard.press('Shift+Tab');
    check('choice field: moving from the text to the choice commits nothing', await stored.textContent() === before, String(await stored.textContent()));
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const after = await stored.textContent();
    check('choice field: leaving it commits the text and the choice once, together', after === 'JA: Braking is acceptably safe, as tested · 1', String(after));
    await page.context().close();
  }

  // Field in a language: the name a browser computes, lang, and a status that drops when there is no room.
  // Chromium puts a space before the visually hidden words, as it does round any element that is not
  // inline: "Description , English". Read aloud it is the same.
  const spoken = (label) => new RegExp(`^${label.replace(', ', ' ?, ')}$`);
  {
    const page = await open(hash({ page: 'components' }));
    const matrix = page.getByTestId('language-field-states');
    await matrix.scrollIntoViewIfNeeded();
    const english = matrix.getByRole('textbox', { name: spoken('Description, English') }).first();
    check('language field: the name says the language, and the code is not read', await english.count() === 1 && await english.getAttribute('lang') === 'en');
    const shown = matrix.getByRole('textbox', { name: spoken('Description, Japanese') }).first();
    const said = await shown.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '));
    check('language field: the status is the description, not the name', said === 'Shown', said);
    check('language field: a value with no language is named so, and is lang=""',
      await matrix.getByRole('textbox', { name: spoken('Description, no language') }).first().getAttribute('lang') === '');
    check('language field: read-only is a group named by its label, not a Tab stop',
      await matrix.getByRole('group', { name: spoken('Description, German') }).first().evaluate((el) => el.querySelector('p').lang === 'de' && el.querySelector('p').tabIndex < 0));
    const grid = page.getByTestId('language-label-grid');
    const rows = await grid.evaluate((el) => [...el.querySelectorAll('.datum-field-label-row')].map((row) => {
      const label = row.querySelector('label').getBoundingClientRect();
      const status = row.querySelector('.datum-field-label-status')?.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      return { labelTop: label.top, statusTop: status?.top, statusEnd: status?.right, rowEnd: r.right, over: row.scrollWidth > row.clientWidth };
    }));
    const dropped = rows[1];
    check('label row: a status with no room beside the label takes a line of its own at the row\'s end, inside it',
      dropped.statusTop > dropped.labelTop + 8 && Math.abs(dropped.statusEnd - dropped.rowEnd) <= 0.5 && !dropped.over, JSON.stringify(dropped));
    await page.context().close();
  }

  // Case languages: a changed language is one edit, said at the choice with Undo
  {
    const page = await open(hash({ page: 'screen-languages', view: 'specimen' }));
    const text = page.getByTestId('name');
    await page.getByRole('radio', { name: 'Japanese', exact: true }).click();
    await text.fill('ブレーキは十分に安全である');
    await page.getByTestId('description-en').click();
    const popover = page.locator('.datum-consequence');
    await popover.waitFor({ timeout: 2000 }).catch(() => {});
    const message = await popover.textContent().catch(() => null);
    check('case languages: a commit that changed the name\'s language says what it replaced, at the choice', !!message?.includes('The English name was replaced'), String(message));
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    check('case languages: Undo puts back the English name and its language', await text.inputValue() === 'Braking is acceptably safe'
      && await page.getByRole('radio', { name: 'English', exact: true }).isChecked());
    await page.context().close();
  }
}
