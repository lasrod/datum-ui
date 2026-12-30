// The plain-HTML search field over its results (#422), run by vanilla.mjs in its engine.
import { AxeBuilder } from '@axe-core/playwright';

export default async function findChecks({ url, check, browser, errors }) {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  const field = page.getByRole('searchbox', { name: 'Find' });
  const state = () => page.evaluate(() => {
    const el = document.activeElement;
    return { focus: el.dataset.name ?? (el.hasAttribute('data-more') ? 'more' : el.id), open: document.querySelector('[aria-selected="true"]')?.dataset.name ?? null,
      stops: document.querySelectorAll('[role="option"][tabindex="0"]').length, rows: document.querySelectorAll('[role="option"]').length, marks: document.querySelectorAll('mark').length };
  });

  await field.fill('station');
  const drawn = await state();
  check('plain find: the results have marks, one Tab stop and an option for more', drawn.rows === 4 && drawn.stops === 1 && drawn.marks >= 3 && drawn.open === null, JSON.stringify(drawn));
  const { violations } = await new AxeBuilder({ page }).include('body').disableRules(['label-content-name-mismatch', 'region', 'landmark-one-main']).analyze();
  check('plain find: passes axe', violations.length === 0, violations.map((v) => v.id).join(', '));

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const moved = await state();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  const after = await state();
  check('plain find: the arrows move the focus, and Enter opens the row, which stays marked', moved.open === null && moved.focus === 'Yoyogi Park' && after.open === 'Yoyogi Park' && after.focus === 'Shibuya station area', JSON.stringify([moved, after]));
  await page.keyboard.press('ArrowUp');
  const back = await state();
  await page.keyboard.press('ArrowDown');
  check('plain find: ↑ on the first row goes back to the field, and ↓ returns to the opened row', back.focus === 'find' && (await state()).focus === 'Yoyogi Park', JSON.stringify(back));
  await page.keyboard.press('End');
  const end = await state();
  await page.keyboard.press('Enter');
  const more = await state();
  check('plain find: Show more gives the focus to the first new row', end.focus === 'more' && more.focus === 'Shinjuku west exit' && more.rows === 6 && more.open === 'Yoyogi Park', JSON.stringify([end, more]));

  await field.focus();
  const kept = await field.evaluate((el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true })));
  check('plain find: the Enter that ends a composition opens nothing', kept && (await state()).open === 'Yoyogi Park');
  await page.getByRole('button', { name: 'Clear' }).click();
  check('plain find: × empties the field and keeps the focus', (await field.inputValue()) === '' && (await state()).focus === 'find' && (await state()).rows === 0);
  await page.context().close();
}
