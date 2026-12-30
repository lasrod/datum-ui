import { AxeBuilder } from '@axe-core/playwright';

/**
 * The search field in a real browser (decisions/0093): what each key calls, an input method's text and keys, the × and
 * the (?) as targets beside each other, and forced colours. Its use over a list is checked in list/results.checks.mjs.
 * The example is opened alone, since the whole Components page takes Firefox 5 to 24 s to open (#390).
 */
export default async function searchFieldChecks({ open, hash, check, engine, chromiumOnly }) {
  {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'search-field' }));
    const demo = page.getByTestId('search-field-demo');
    const field = demo.getByRole('searchbox', { name: 'Find' });
    const line = demo.locator('[data-said]');
    const said = () => line.textContent();
    const searches = async () => JSON.parse(await line.getAttribute('data-searches'));
    const clear = demo.getByRole('button', { name: 'Clear' });

    check('search field: with no text there is no × to press', await clear.count() === 0);
    await field.click();
    await page.keyboard.type('sen');
    check('search field: every change of the text is searched', JSON.stringify(await searches()) === '["s","se","sen"]', JSON.stringify(await searches()));
    await page.keyboard.press('Enter');
    const entered = await said();
    await page.keyboard.press('ArrowDown');
    const moved = await said();
    await page.keyboard.press('Escape');
    check('search field: Enter, ↓ and Escape each call what they are for, and leave the text',
      entered === 'Enter: sen' && moved === '↓: to the results' && (await said()) === 'Escape: left the field' && (await field.inputValue()) === 'sen', `${entered} | ${moved} | ${await said()}`);

    await clear.click();
    const emptied = await field.evaluate((el) => el === document.activeElement && el.value === '');
    check('search field: × empties the field, searches for nothing and keeps the focus', emptied && (await searches()).at(-1) === '' && await clear.count() === 0);
    // WebKit's undo in a page is not reached by a key in Playwright on every system: the text is typed in either way.
    if (engine !== 'webkit') {
      await page.keyboard.press('ControlOrMeta+z');
      check('search field: undo brings back what × took away', (await field.inputValue()) === 'sen', await field.inputValue());
    }
    await field.fill('sen');
    await field.focus();
    await page.keyboard.press('Tab');
    check('search field: Tab goes past the × to the (?)', await page.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'About Find');

    await field.fill('much too long a text');
    await demo.locator('[aria-invalid="true"]').waitFor();
    const error = await field.evaluate((el) => ({ invalid: el.getAttribute('aria-invalid'), text: (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' ') }));
    check('search field: a text with something wrong is invalid and described by what', error.invalid === 'true' && error.text.includes('Too long'), JSON.stringify(error));

    // WebKit ends a composition before the Enter that ended it, and marks that Enter with key code 229 alone.
    await field.fill('sensor');
    const before = await said();
    const kept = await field.evaluate((el) => ['Enter', 'ArrowDown', 'Escape'].every((key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, keyCode: 229, bubbles: true, cancelable: true }))));
    check('search field: a key with key code 229 is the input method\'s', kept && (await said()) === before, await said());
    await page.context().close();
  }
  {
    const composes = chromiumOnly('an input method\'s text is composed through CDP; Firefox and WebKit give Playwright no way to');
    if (engine !== 'chromium') {
      composes('search field: text being composed is shown and not searched');
      composes('search field: Enter, ↓ and Escape while composing do nothing here');
      composes('search field: the end of a composition searches once');
    } else {
      const page = await open(hash({ page: 'components', view: 'frame', example: 'search-field' }));
      const line = page.getByTestId('search-field-demo').locator('[data-said]');
      const field = page.getByTestId('search-field-demo').getByRole('searchbox');
      await field.click();
      const cdp = await page.context().newCDPSession(page);
      for (const text of ['せ', 'せん', 'センサー']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
      composes('search field: text being composed is shown and not searched', (await field.inputValue()) === 'センサー' && (await line.getAttribute('data-searches')) === '[]', await line.getAttribute('data-searches'));
      // The keys as Chromium has them while the text is being composed: real ones, with isComposing.
      await field.evaluate((el) => {
        window.__composing = [];
        el.addEventListener('keydown', (event) => window.__composing.push(`${event.key} ${event.isComposing}`), true);
      });
      for (const key of ['ArrowDown', 'Escape', 'Enter']) await page.keyboard.press(key);
      const keys = await page.evaluate(() => window.__composing.join());
      composes('search field: Enter, ↓ and Escape while composing do nothing here', keys === 'ArrowDown true,Escape true,Enter true' && (await line.textContent()) === 'Nothing done yet.', `${keys} | ${await line.textContent()}`);
      await cdp.send('Input.insertText', { text: 'センサー' });
      composes('search field: the end of a composition searches once', (await field.inputValue()) === 'センサー' && (await line.getAttribute('data-searches')) === '["センサー"]', `${await field.inputValue()} ${await line.getAttribute('data-searches')}`);
      await page.context().close();
    }
  }
  // Every density, and a product's own 24px controls (Assurance Forge's).
  for (const [theme, density, locale, dir, own] of [
    ['light', 'compact', 'en', 'ltr'], ['light', 'comfortable', 'en', 'ltr'], ['dark', 'touch', 'ja', 'ltr'], ['light', 'touch', 'en', 'rtl'], ['light', 'compact', 'en', 'ltr', '24px'],
  ]) {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'search-field', theme, density, locale }), { viewport: { width: 360, height: 800 } });
    const where = `${theme}, ${own ? `${own} controls` : density}, ${locale}, ${dir}`;
    if (dir === 'rtl') await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const demo = page.getByTestId('search-field-demo');
    if (own) await demo.evaluate((el, height) => el.style.setProperty('--datum-control-height', height), own);
    await demo.getByRole('searchbox').fill('sen');
    await demo.locator('.datum-search-field-clear').waitFor();
    await demo.scrollIntoViewIfNeeded();
    // Every point of the × and the (?), a pixel at a time across the row: which of the two would take a press there.
    const row = await demo.evaluate((el) => {
      const field = el.querySelector('.datum-input').getBoundingClientRect();
      const group = el.querySelector('.datum-input-group').getBoundingClientRect();
      const y = group.top + group.height / 2;
      const hits = [];
      for (let x = Math.min(group.left, el.getBoundingClientRect().left) - 30; x < group.right + 60; x += 1) {
        const at = document.elementFromPoint(x, y);
        hits.push(at?.closest('.datum-search-field-clear') ? 'clear' : at?.closest('.datum-toggletip') ? 'help' : at?.closest('.datum-input') ? 'input' : '-');
      }
      const count = (what) => hits.filter((h) => h === what).length;
      const clear = el.querySelector('.datum-search-field-clear').getBoundingClientRect();
      const rtl = getComputedStyle(el).direction === 'rtl';
      // And down the middle of the ×, for its height as a press finds it.
      let clearHeight = 0;
      for (let at = group.top - 10; at < group.bottom + 10; at += 0.5) if (document.elementFromPoint(clear.left + clear.width / 2, at)?.closest('.datum-search-field-clear')) clearHeight += 0.5;
      return { clear: count('clear'), help: count('help'), clearHeight, box: [clear.width, clear.height], height: group.height,
        atEnd: rtl ? clear.right <= field.left + 1.5 : clear.left >= field.right - 1.5, within: el.scrollWidth <= el.clientWidth };
    });
    check(`search field: the × and the (?) are each a target of their own (${where})`,
      row.clear >= 24 && row.clearHeight >= 24 && row.clearHeight >= row.height - 1 && row.box.every((side) => side >= 24) && row.help >= 24 && row.atEnd && row.within, JSON.stringify(row));
    if (dir === 'ltr' && !own) {
      const { violations } = await new AxeBuilder({ page }).include('[data-testid="search-field-states"]').include('[data-testid="search-field-demo"]').analyze();
      check(`search field: passes axe (${where})`, violations.length === 0, violations.map((v) => `${v.id} ${v.nodes[0]?.target}`).join(', '));
    }
    await page.context().close();
  }
  if (engine !== 'webkit') {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'search-field' }), { forcedColors: 'active' });
    const look = await page.getByTestId('search-field-demo').evaluate(async (el) => {
      const input = el.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'a');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const probe = document.createElement('i');
      probe.style.cssText = 'color: CanvasText; background: Canvas';
      el.append(probe);
      const { color, backgroundColor } = getComputedStyle(probe);
      probe.remove();
      return { text: color, canvas: backgroundColor,
        magnifier: getComputedStyle(el.querySelector('.datum-input-group'), '::before').backgroundColor,
        clear: getComputedStyle(el.querySelector('.datum-search-field-clear'), '::after').backgroundColor };
    });
    check('search field: in forced colours the magnifier and the × are drawn in the text colour',
      look.magnifier === look.text && look.clear === look.text && look.text !== look.canvas, JSON.stringify(look));
    await page.context().close();
  }
}
