// The plain-HTML table whose columns do not always fit (#426, decisions/0096), run by vanilla.mjs in its engine.
import { AxeBuilder } from '@axe-core/playwright';

export default async function tableColumnsChecks({ url, check, browser, errors }) {
  // No script: what leaves, leaves by the CSS alone.
  const still = await (await browser.newContext({ viewport: { width: 1000, height: 600 }, javaScriptEnabled: false })).newPage();
  await still.goto(url);
  const seen = async (page) => ({
    headings: await page.locator('.datum-table-heading:visible').allTextContents(),
    values: (await page.locator('tbody > tr:first-child .datum-table-value:visible').allTextContents()).map((text) => text.trim()),
    cells: await page.locator('tbody > tr:first-child .datum-table-cell:visible').count(),
  });
  const at = {};
  for (const width of [1000, 700, 600, 480]) {
    await still.setViewportSize({ width, height: 600 });
    at[width] = await seen(still);
  }
  check('plain table columns: by CSS alone, wide shows every column and no second line', at[1000].headings.length === 6 && at[1000].values.length === 0, JSON.stringify(at[1000]));
  check('plain table columns: by CSS alone, narrower the date, the kind and the size leave in turn for the second line, each value once',
    at[700].values.join() === 'Updated: 2026-12-03' && at[600].values.join() === 'Kind: Test report,Updated: 2026-12-03' && at[480].values.length === 3
    && Object.values(at).every((each) => each.cells === each.headings.length && each.cells + each.values.length === 6), JSON.stringify(at));
  await still.context().close();

  const page = await (await browser.newContext({ viewport: { width: 360, height: 600 } })).newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const state = () => page.evaluate(() => {
    const region = document.querySelector('.region');
    const name = region.querySelector('tbody [data-pin]').getBoundingClientRect();
    return { more: document.getElementById('evidence').getAttribute('data-more'), name: Math.round(name.left - region.getBoundingClientRect().left - region.clientLeft), scrolled: Math.round(region.scrollLeft),
      sign: getComputedStyle(region.querySelector('thead'), '::after').content !== 'none' };
  });
  const rest = await state();
  await page.evaluate(() => { document.querySelector('.region').scrollLeft = 1000; });
  await page.waitForTimeout(80);
  const end = await state();
  check('plain table columns: what still does not fit scrolls sideways, with a chevron while more lies that way, and the name stays',
    rest.more === 'end' && rest.sign && end.more === 'start' && !end.sign && end.scrolled > 20 && end.name === 0, JSON.stringify({ rest, end }));
  const { violations } = await new AxeBuilder({ page }).include('body').disableRules(['region', 'landmark-one-main']).analyze();
  check('plain table columns: passes axe', violations.length === 0, violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 80)}`).join(', '));
  await page.context().close();
}
