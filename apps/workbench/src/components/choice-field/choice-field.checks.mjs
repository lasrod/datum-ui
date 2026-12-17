// The Choice field's checks, and the language-tagged field's and the label row's status (decisions/0051),
// in a real browser, run by apps/workbench/scripts/interact.mjs against a running dev server. Its helpers
// come from there, so every check prints and counts as the others do.
export default async function choiceFieldChecks({ hash, check, open }) {
  // Choice field: names, order, one draft, one commit, Escape, wrapping
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-choice-demo="live"] > .datum-field').first();
    await live.scrollIntoViewIfNeeded();
    const english = live.getByRole('radio', { name: 'EN English', exact: true });
    const japanese = live.getByRole('radio', { name: 'JA Japanese', exact: true });
    const text = live.getByRole('textbox', { name: 'Name', exact: true });
    const stored = page.getByTestId('choice-stored');
    check('choice field: the choice is a group named by its legend, each option by its code and its language', await live.getByRole('radiogroup', { name: 'Name language' }).count() === 1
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

    // A refused draft is sent and said once: Enter again, or leaving the field, is no new decision (#255).
    await text.focus();
    await text.fill('');
    await live.locator('[role="status"]').evaluate((el) => {
      window.__choiceSaid = 0;
      new MutationObserver((records) => { window.__choiceSaid += records.reduce((n, r) => n + r.addedNodes.length, 0); })
        .observe(el, { childList: true });
    });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const refusal = { said: await page.evaluate(() => window.__choiceSaid), invalid: await text.getAttribute('aria-invalid'),
      left: !await live.evaluate((el) => el.contains(document.activeElement)), stored: await stored.textContent() };
    check('choice field: a refused draft is said once, though Enter is pressed again and the field is left (#255)',
      refusal.said === 1 && refusal.invalid === 'true' && refusal.left && refusal.stored === after, JSON.stringify(refusal));
    await page.context().close();
  }

  // Escape on the choice: the focus goes back to the option put back, the group's one Tab stop (#183)
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-choice-demo="live"] > .datum-field').first();
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('value') ?? document.activeElement?.tagName);
    await live.getByRole('textbox', { name: 'Name', exact: true }).focus();
    await page.keyboard.press('Shift+Tab');
    const start = await focused();
    await page.keyboard.press('ArrowRight');
    const moved = await focused();
    await page.keyboard.press('Escape');
    const back = await focused();
    const checked = await live.locator('input[type="radio"]:checked').getAttribute('value');
    check('choice field: Escape on the choice takes the focus back with it', moved !== start && back === start && checked === start, `${start} ${moved} ${back} ${checked}`);
    await page.keyboard.press('Shift+Tab');
    check('choice field: then one Shift+Tab leaves the choice', !await live.evaluate((el) => el.contains(document.activeElement)));
    await page.context().close();
  }

  // Escape is one step of the browser's own undo, as typing is: Ctrl+Z takes it back and mixes nothing (#187)
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-choice-demo="live"] > .datum-field').first();
    const text = live.getByRole('textbox', { name: 'Name', exact: true });
    const before = await text.inputValue();
    for (const from of ['the text', 'the choice']) {
      await text.focus();
      await page.keyboard.press('Control+a');
      await page.keyboard.type('Not kept');
      if (from === 'the choice') await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Escape');
      const reverted = await text.inputValue();
      const at = await page.evaluate(() => document.activeElement?.getAttribute('type'));
      if (from === 'the choice') await page.keyboard.press('Tab');
      await page.keyboard.press('End');
      await page.keyboard.type('x');
      await page.keyboard.press('Control+z');
      const one = await text.inputValue();
      await page.keyboard.press('Control+z');
      const two = await text.inputValue();
      check(`choice field: Ctrl+Z after Escape on ${from} gives the text it put back, then the text typed`,
        reverted === before && one === before && two === 'Not kept' && at === (from === 'the text' ? 'text' : 'radio'), JSON.stringify({ reverted, one, two, at }));
      await page.keyboard.press('Escape');
    }
    await page.context().close();
  }

  // Choice field: a refusal marks only the part it is about, by colour and aria-invalid alike (#255)
  {
    const page = await open(hash({ page: 'components' }));
    const parts = await page.evaluate(() => {
      const matrix = document.querySelector('[data-testid="choice-field-states"]');
      const heads = [...matrix.querySelectorAll(':scope > .wb-matrix-head')];
      const error = getComputedStyle(matrix).getPropertyValue('--datum-status-error').trim();
      const probe = document.createElement('span');
      probe.style.color = error;
      document.body.append(probe);
      const red = getComputedStyle(probe).color;
      probe.remove();
      const read = (row) => {
        const cell = heads.find((head) => head.textContent === row).nextElementSibling;
        const input = cell.querySelector('.datum-input');
        const group = cell.querySelector('.datum-segmented-group');
        const box = getComputedStyle(cell.querySelector('.datum-input-group'));
        const edge = getComputedStyle(cell.querySelector('.datum-segmented'), '::after');
        return {
          text: [box.borderTopColor === red, box.borderTopStyle, input.getAttribute('aria-invalid')],
          choice: [edge.borderTopColor === red, edge.borderTopStyle, group.getAttribute('aria-invalid')],
        };
      };
      return { text: read('refused, text'), choice: read('refused, choice'), pair: read('refused, pair') };
    });
    const marked = ([isRed, style, invalid]) => isRed && style === 'solid' && invalid === 'true';
    const left = ([isRed, style, invalid]) => !isRed && style === 'dashed' && invalid === null;
    check('choice field: a refused text is marked on the text only, and the choice keeps its dash (#255)', marked(parts.text.text) && left(parts.text.choice), JSON.stringify(parts.text));
    check('choice field: a refused choice is marked on the choice only, and the text keeps its dash (#255)', marked(parts.choice.choice) && left(parts.choice.text), JSON.stringify(parts.choice));
    check('choice field: a refused pair is marked on both (#255)', marked(parts.pair.text) && marked(parts.pair.choice), JSON.stringify(parts.pair));
    await page.context().close();
  }

  // Case languages: a changed language is one edit, said at the choice with Undo
  {
    const page = await open(hash({ page: 'screen-languages', view: 'specimen' }));
    const text = page.getByTestId('name');
    await page.getByRole('radio', { name: 'JA Japanese', exact: true }).click();
    await text.fill('ブレーキは十分に安全である');
    await page.getByTestId('description-en').click();
    const popover = page.locator('.datum-consequence');
    await popover.waitFor({ timeout: 2000 }).catch(() => {});
    const message = await popover.textContent().catch(() => null);
    check('case languages: a commit that changed the name\'s language says what it replaced, at the choice', !!message?.includes('The English name was replaced'), String(message));
    const clear = await page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const [a, b] = [document.querySelector('.datum-consequence'), document.activeElement].map((el) => el.getBoundingClientRect());
      return { popover: [a.top, a.bottom], focused: [b.top, b.bottom], clear: a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right };
    });
    check('case languages: it does not cover the field the focus went to (#184)', clear.clear, JSON.stringify(clear));
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    check('case languages: Undo puts back the English name and its language', await text.inputValue() === 'Braking is acceptably safe'
      && await page.getByRole('radio', { name: 'EN English', exact: true }).isChecked());
    // Ctrl+Enter applies a multi-line field's draft and keeps the focus; Enter is a new line (#161, decisions/0060).
    const english = page.getByTestId('description-en');
    await english.fill('Stops in time.');
    await page.keyboard.press('Enter');
    const line = await english.inputValue();
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Control+Enter');
    const applied = await page.getByTestId('diagram-node').textContent();
    const held = await english.evaluate((el) => el === document.activeElement);
    check('case languages: Ctrl+Enter applies a description with the focus kept, and Enter is a new line', line === 'Stops in time.\n' && applied.includes('Stops in time.') && held, JSON.stringify({ line, applied, held }));
    await page.context().close();
  }
}
