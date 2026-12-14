// Field's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev
// server. Its helpers come from there, so every check prints and counts as the others do.
export default async function fieldChecks({ hash, check, open }) {
  // Field in a language: the name a browser computes, lang, and a status that drops when there is no room.
  {
    const page = await open(hash({ page: 'components' }));
    const matrix = page.getByTestId('language-field-states');
    await matrix.scrollIntoViewIfNeeded();
    const english = matrix.getByRole('textbox', { name: 'Description EN, English', exact: true }).first();
    check('language field: the name has the code seen, then the language', await english.count() === 1 && await english.getAttribute('lang') === 'en');
    const shown = matrix.getByRole('textbox', { name: 'Description JA, Japanese', exact: true }).first();
    const said = await shown.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '));
    check('language field: the status is the description, not the name', said === 'Shown', said);
    check('language field: a value with no language is named so, and is lang=""',
      await matrix.getByRole('textbox', { name: 'Description no language', exact: true }).first().getAttribute('lang') === '');
    const readOnly = matrix.getByRole('group', { name: 'Description DE, German', exact: true }).first();
    check('language field: read-only is a group named by its label, its text in its language',
      await readOnly.count() === 1 && await readOnly.evaluate((el) => el.querySelector('.datum-field-value').lang === 'de'));
    // Its lines start and end where the text of an editable field does (#185, decisions/0060).
    const edges = await matrix.evaluate((el) => {
      const text = el.querySelector('.datum-field-value');
      const area = el.querySelector('textarea.datum-input');
      const inner = (e) => { const s = getComputedStyle(e); return [parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), parseFloat(s.borderRightWidth) + parseFloat(s.paddingRight)]; };
      const from = (e) => { const r = e.getBoundingClientRect(); const f = e.closest('.datum-field').getBoundingClientRect(); return [r.left - f.left + inner(e)[0], f.right - r.right + inner(e)[1]]; };
      return { text: from(text), area: from(area) };
    });
    check('language field: a read-only text starts and ends where an editable one does', edges.text[0] > 0 && edges.text.every((v, i) => Math.abs(v - edges.area[i]) < 0.1), JSON.stringify(edges));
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
    // A code is in the monospace face, in the control and read-only; its label is not (#214).
    const faces = await page.evaluate(() => [...document.querySelectorAll('.datum-field:has(.datum-mono)')].map((el) =>
      ['.datum-mono', '.datum-field-label'].map((part) => getComputedStyle(el.querySelector(part)).fontFamily.includes('Mono'))));
    check('field: a code is in mono, editable and read-only, and its label is not', faces.length > 1 && faces.every(([value, label]) => value && !label), JSON.stringify(faces));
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
