// One example by itself: its window, its settings and its link (#397), run by interact.mjs against a running dev server.
import { AxeBuilder } from '@axe-core/playwright';

export default async function exampleAloneChecks({ hash, check, open }) {
  const wide = { viewport: { width: 1440, height: 900 } };
  const address = (page) => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
  const frame = (page) => page.frameLocator('.wb-alone-window-frame').first();
  const title = (page, text) => page.getByRole('heading', { level: 1, name: text, exact: true }).waitFor({ timeout: 15000 });
  const press = (page, legend, name) => page.locator('.wb-alone-bar').getByRole('radiogroup', { name: legend }).getByRole('radio', { name, exact: true }).check({ force: true });

  // From the page to the example and back.
  const page = await open(hash({ page: 'compositions', theme: 'light', palette: 'blue', density: 'comfortable', example: 'centre-header' }), wide);
  await page.getByRole('button', { name: 'Example only' }).click();
  await title(page, 'Header over a block');
  await frame(page).getByRole('toolbar', { name: 'Diagram' }).waitFor();
  const drawn = await frame(page).locator('body').evaluate((body) => ({
    blocks: [...body.querySelectorAll('[data-example-id]')].map((block) => block.dataset.exampleId),
    root: { ...body.querySelector('.wb-stage').dataset },
  }));
  check('example alone: its window draws that example and no other, in the page\'s theme, palette and density',
    drawn.blocks.join() === 'centre-header' && drawn.root.datumTheme === 'light' && drawn.root.datumPalette === 'blue' && drawn.root.datumDensity === 'comfortable', JSON.stringify(drawn));

  const entries = await page.evaluate(() => history.length);
  await press(page, 'Chosen', 'Diagram');
  await press(page, 'State', 'Focus');
  await press(page, 'Labels', 'Long');
  await page.locator('.wb-alone-window button, button.wb-alone-window').first().click();
  await page.getByRole('option', { name: /^Phone/ }).click();
  const segment = frame(page).locator('.datum-segmented label:has(:checked)');
  await frame(page).locator('.datum-segmented label[data-force="focus"]').getByText('Diagram of the open case').waitFor();
  const set = { ...(await address(page)), entries: (await page.evaluate(() => history.length)) - entries };
  check('example alone: its settings are in the address, and changing them adds nothing to the history',
    set.chosen === 'diagram' && set.state === 'focus' && set.content === 'long' && set.window === 'phone' && set.entries === 0, JSON.stringify(set));
  const size = await frame(page).locator('body').evaluate(() => [innerWidth, innerHeight]);
  check('example alone: a window with a name is exactly that size to what is in it', size.join() === '390,844', size.join());

  await page.reload();
  await title(page, 'Header over a block');
  await frame(page).locator('.datum-segmented label[data-force="focus"]').waitFor();
  const again = { text: await segment.textContent(), ...(await address(page)) };
  check('example alone: a refresh shows the same example, settings and window',
    again.text === 'Diagram of the open case' && again.window === 'phone' && again.palette === 'blue', JSON.stringify(again));

  await page.getByRole('link', { name: 'Back to the page' }).click();
  await page.locator('.wb-stage [data-example-id="playback-strip"]').waitFor();
  const left = await address(page);
  check('example alone: Back to the page goes to its place there, without its settings', left.example === 'centre-header' && !left.view && !left.state && !left.window, JSON.stringify(left));
  await page.goBack();
  await title(page, 'Header over a block');
  await frame(page).locator('.datum-segmented label[data-force="focus"]').waitFor();
  check('example alone: Back returns to the example as it was set', (await address(page)).content === 'long');

  await page.getByRole('button', { name: 'Reset' }).click();
  await frame(page).locator('.datum-segmented label:has(:checked)').getByText('Overview', { exact: true }).waitFor();
  const reset = await address(page);
  check('example alone: Reset takes out its settings and window, and keeps the theme and palette',
    !reset.state && !reset.chosen && !reset.content && !reset.window && reset.theme === 'light' && reset.palette === 'blue', JSON.stringify(reset));

  await press(page, 'Chosen', 'Diagram');
  await press(page, 'Show', 'HTML');
  const html = await page.getByRole('region', { name: 'Plain HTML' }).or(page.locator('.wb-alone-code .datum-code-block')).first().textContent();
  await press(page, 'Show', 'React');
  await page.locator('.wb-alone-code').getByText('CentreHeader').waitFor();
  const react = await page.locator('.wb-alone-code').textContent();
  check('example alone: the code to copy is for what is set, in plain HTML and in React',
    html.includes('value="diagram" checked') && react.includes('useState(\'diagram\')') && react.includes('@assurance-forge/datum-react'));
  await page.context().close();

  // The keyboard alone: from the bar into the window and out of it.
  const keys = await open(hash({ page: 'compositions', view: 'example', example: 'centre-header' }), wide);
  await title(keys, 'Header over a block');
  await frame(keys).getByRole('toolbar', { name: 'Diagram' }).waitFor();
  await keys.getByRole('link', { name: 'Back to the page' }).focus();
  let steps = 0;
  const inside = () => keys.evaluate(() => document.activeElement?.localName === 'iframe' && document.activeElement.contentDocument.activeElement?.closest('.datum-toolbar') !== null);
  while (!(await inside()) && steps < 12) { await keys.keyboard.press('Tab'); steps += 1; }
  const entered = await inside();
  await keys.keyboard.press('Shift+Tab');
  let out = 1;
  while (await inside() && out < 6) { await keys.keyboard.press('Shift+Tab'); out += 1; }
  check('example alone: Tab goes from its bar into its window, and Shift+Tab out again', entered && !(await inside()), `${steps} in, ${out} out`);
  await keys.context().close();

  // The dialog has the window's size, and not the workbench's: its body scrolls in a phone's, all of it in a low one.
  for (const [name, words, scrolls] of [['phone', '390 by 844', '.datum-dialog-body'], ['low', '1280 by 420', '.datum-dialog']]) {
    const dialog = await open(hash({ page: 'compositions', view: 'example', example: 'long-dialog', window: name, theme: 'both' }), wide);
    await title(dialog, 'Dialog longer than its window');
    await frame(dialog).getByRole('dialog', { name: 'Save a copy of this case' }).waitFor();
    const got = await frame(dialog).locator(scrolls).first().evaluate((element) => ({ over: element.scrollHeight - element.clientHeight, inside: element.closest('.datum-dialog').getBoundingClientRect().bottom <= innerHeight }));
    check(`example alone: a long dialog keeps inside the window and scrolls (${words})`, got.over > 100 && got.inside, JSON.stringify(got));
    if (name === 'phone') {
      const themes = [];
      for (const each of await dialog.locator('.wb-alone-window-frame').all()) themes.push(await each.contentFrame().locator('.wb-stage').getAttribute('data-datum-theme'));
      check('example alone: both themes are a window each', themes.join() === 'dark,light', themes.join());
    }
    await dialog.context().close();
  }

  // Any example, one that is not there, and settings that are not.
  const other = await open(hash({ page: 'components', view: 'example', example: 'button', window: 'huge', show: 'html', state: 'focus' }), wide);
  await title(other, 'Button');
  const plain = { groups: await other.locator('.wb-alone-bar [role="radiogroup"]').count(), blocks: await frame(other).locator('[data-example-id]').count() };
  check('example alone: any example can be, with its window to choose, and words that are no setting change nothing', plain.groups === 0 && plain.blocks === 1, JSON.stringify(plain));
  await other.context().close();
  const none = await open(hash({ page: 'components', view: 'example', example: 'gone' }), wide);
  await none.getByText('This page has no example “gone”.').first().waitFor();
  check('example alone: a link to an example that is not there says so', (await none.locator('.wb-alone-windows').isHidden()));
  await none.context().close();

  // A narrow window: everything in reach, and nothing sideways.
  const narrow = await open(hash({ page: 'compositions', view: 'example', example: 'centre-header', locale: 'ja' }), { viewport: { width: 320, height: 640 } });
  await title(narrow, 'Header over a block');
  await frame(narrow).getByRole('toolbar', { name: '図' }).waitFor();
  const room = await narrow.evaluate(() => ({
    page: document.documentElement.scrollWidth, shown: document.querySelector('.wb-alone-window-frame').getBoundingClientRect().height,
    past: [...document.querySelectorAll('.wb-bar *, .wb-alone-bar *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).length,
  }));
  check('example alone: at 320px nothing goes past the window\'s side, and the example has a useful height', room.page <= 320 && room.past === 0 && room.shown >= 240, JSON.stringify(room));
  const { violations } = await new AxeBuilder({ page: narrow }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  check('example alone: passes axe', violations.length === 0, violations.map((v) => `${v.id} ${v.nodes[0]?.target}`).join('; '));
  await narrow.context().close();
}
