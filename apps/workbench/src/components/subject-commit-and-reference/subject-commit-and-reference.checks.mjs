// The Subject, commit and reference checks in a real browser, run by apps/workbench/scripts/interact.mjs against a
// running dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function subjectCommitAndReferenceChecks({ hash, check, open }) {
  // --- A reference in running text (#147, decisions/0059) -------------------
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const inline = await page.locator('[data-testid="reference-inline"]').evaluate((el) => {
      // The same words with no reference in them: the text must not be taller or sit differently.
      const heights = (box) => [...box.children].map((child) => child.getBoundingClientRect().height);
      const plain = el.cloneNode(true);
      el.after(plain);
      const heading = plain.querySelector('h4');
      heading.textContent = heading.textContent; // eslint-disable-line no-self-assign -- flattens the heading's elements to its text
      const said = heights(plain)[0];
      plain.remove();
      const [h4, p] = el.children;
      const lines = p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight);
      const of = (button) => { const s = getComputedStyle(button); return { size: s.fontSize, weight: s.fontWeight, color: s.color }; };
      const own = (box) => { const s = getComputedStyle(box); return { size: s.fontSize, weight: s.fontWeight, color: s.color }; };
      // No gap of the button's own: its box is its text's, and the words around it are a space away.
      const button = h4.querySelector('button');
      const text = document.createRange();
      text.selectNodeContents(button);
      const style = getComputedStyle(button);
      const spare = button.getBoundingClientRect().width - text.getBoundingClientRect().width + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
      const chosen = getSelection();
      chosen.selectAllChildren(h4);
      const copied = chosen.toString();
      chosen.removeAllRanges();
      return { spare, line: style.textDecorationLine, copied, grown: heights(el)[0] - said, lines, same: JSON.stringify(of(h4.querySelector('button'))) === JSON.stringify(own(h4)) };
    });
    check(`inline reference (${density}): underlined, the text's size, weight and colour, no line taller, no gap round it, and copied with its sentence`,
      Math.abs(inline.spare) < 0.1 && inline.line === 'underline' && inline.copied === 'Details of Ego vehicle' && Math.abs(inline.grown) < 0.1 && Math.abs(inline.lines - Math.round(inline.lines)) < 0.02 && inline.same, JSON.stringify(inline));
    await page.context().close();
  }
}
