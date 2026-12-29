// The workbench's index of examples and the links to them (#383), run by interact.mjs against a running dev server.
export default async function exampleIndexChecks({ hash, check, open }) {
  const at = (page) => page.evaluate(() => {
    const focused = document.activeElement;
    const main = document.querySelector('.wb-main').getBoundingClientRect();
    return {
      example: new URLSearchParams(location.hash.slice(1)).get('example'),
      focused: focused?.closest('[data-example-id]')?.dataset.exampleId ?? focused?.getAttribute('role') ?? focused?.tagName,
      heading: focused?.tagName === 'H2',
      below: Math.round(focused.getBoundingClientRect().top - main.top),
      scroll: Math.round(document.querySelector('.wb-main').scrollTop),
    };
  });
  const isAt = (got, id) => got.example === id && got.focused === id && got.heading && got.below >= 0 && got.below < 120;
  const reached = (page, id) => page.waitForFunction((want) => document.activeElement?.tagName === 'H2' && document.activeElement.closest('[data-example-id]')?.dataset.exampleId === want, id, { timeout: 15000 });

  const settings = { page: 'components', theme: 'light', density: 'touch', locale: 'ja', dir: 'rtl', fixture: 'stress' };
  const page = await open(hash(settings), { viewport: { width: 1600, height: 1000 } });
  const index = page.getByRole('listbox', { name: 'Examples' });
  await index.waitFor();
  const listed = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll('.wb-stage [data-example-id]')];
    return { blocks: blocks.length, ids: new Set(blocks.map((b) => b.dataset.exampleId)).size, options: document.querySelectorAll('.wb-index [role="option"]').length };
  });
  check('example index: lists every example of the page once, all of them in the page for Find', listed.options === listed.blocks && listed.ids === listed.blocks && listed.blocks > 50, JSON.stringify(listed));

  await page.locator('.wb-main').evaluate((main) => { main.scrollTop = 500; });
  const find = page.getByRole('textbox', { name: 'Find an example' });
  await find.focus();
  await page.keyboard.type('table cell');
  const few = await index.getByRole('option').allTextContents();
  check('example index: typing leaves the examples that match, and says how many', few.length === 2 && (await page.locator('.wb-index-find > [role="status"]').textContent()).startsWith('2 of'), few.join('; '));
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  const moved = await at(page);
  check('example index: an arrow moves in the list and opens nothing', moved.example === null && moved.focused === 'option', JSON.stringify(moved));
  await page.keyboard.press('Enter');
  await reached(page, 'table-list');
  const opened = await at(page);
  check('example index: Enter opens the example, with the focus on its heading', isAt(opened, 'table-list'), JSON.stringify(opened));
  const kept = await page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
  check('example index: the address keeps theme, density, copy, direction and fixture', Object.entries(settings).every(([key, value]) => kept[key] === value), JSON.stringify(kept));

  await index.getByRole('option').first().click();
  await reached(page, 'table-links');
  await page.goBack();
  await reached(page, 'table-list');
  check('example index: Back returns to the example before', isAt(await at(page), 'table-list'), JSON.stringify(await at(page)));
  await page.goBack();
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'option', null, { timeout: 15000 });
  const back = await at(page);
  check('example index: Back from the first returns to the index and the place on the page', back.example === null && Math.abs(back.scroll - 500) <= 1, JSON.stringify(back));
  await page.goForward();
  await reached(page, 'table-list');
  await page.reload();
  await reached(page, 'table-list');
  await page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 500))));
  check('example index: a refresh opens the same example', isAt(await at(page), 'table-list'), JSON.stringify(await at(page)));

  await page.getByRole('listbox', { name: 'Pages' }).getByRole('option', { name: 'Compositions' }).click();
  await page.locator('[data-example-id="playback-strip"]').waitFor();
  const other = await page.evaluate(() => ({ address: location.hash, first: document.querySelector('.wb-index [role="option"]')?.textContent, typed: document.querySelector('.wb-index input').value }));
  check('example index: another page has its own index, and drops the example from the address', !other.address.includes('example=') && other.first === 'Controls at a block\'s corners' && other.typed === '', JSON.stringify(other));
  await page.context().close();

  // On Compositions: Components twice over is some 23,000 elements, which Firefox on GitHub did not draw in 30 s.
  const both = await open(hash({ page: 'compositions', theme: 'both', example: 'diagram-workspace' }), { viewport: { width: 1600, height: 1000 } });
  await reached(both, 'diagram-workspace');
  const twice = await both.evaluate(() => {
    const stages = [...document.querySelectorAll('.wb-stage')];
    return { stage: stages.findIndex((s) => s.contains(document.activeElement)), blocks: stages.map((s) => s.querySelectorAll('[data-example-id]').length), options: document.querySelectorAll('.wb-index [role="option"]').length };
  });
  check('example index: a link with both themes opens the first, and the index lists each once',
    twice.stage === 0 && twice.blocks.length === 2 && twice.options > 1 && twice.blocks.every((n) => n === twice.options), JSON.stringify(twice));
  await both.context().close();
}
