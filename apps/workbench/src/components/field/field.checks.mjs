// Field's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function fieldChecks({ hash, check, open }) {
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
    const readOnly = matrix.getByRole('group', { name: spoken('Description, German') }).first();
    check('language field: read-only is a group named by its label, its text in its language',
      await readOnly.count() === 1 && await readOnly.evaluate((el) => el.querySelector('.datum-field-value').lang === 'de'));
    // Tab from the last stop before it goes to the first stop after it: nothing in it takes focus.
    const before = await readOnly.evaluate((el) => {
      const stops = [...document.querySelectorAll('input, textarea, select, button, a[href], [tabindex]')]
        .filter((s) => s.tabIndex >= 0 && !s.disabled && s.getClientRects().length);
      const prior = stops.filter((s) => el.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_PRECEDING && !el.contains(s)).at(-1);
      prior?.focus();
      return !!prior && document.activeElement === prior;
    });
    await page.keyboard.press('Tab');
    const landed = await readOnly.evaluate((el) => {
      const now = document.activeElement;
      return { inside: el.contains(now), after: !!(el.compareDocumentPosition(now) & Node.DOCUMENT_POSITION_FOLLOWING), tag: now?.tagName };
    });
    check('language field: Tab passes over a read-only field, which is not a Tab stop', before && !landed.inside && landed.after, JSON.stringify(landed));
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
}
