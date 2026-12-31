// The plain-HTML table whose rows stand in groups (#425, decisions/0095), run by vanilla.mjs in its engine.
import { AxeBuilder } from '@axe-core/playwright';

export default async function tableGroupsChecks({ url, check, browser, errors }) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 800 } })).newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const state = () => page.evaluate(() => {
    const region = document.querySelector('.region');
    // From the top of what the region shows, inside its border.
    const top = region.getBoundingClientRect().top + region.clientTop;
    const head = region.querySelector('.datum-table-head').getBoundingClientRect();
    const at = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round((r.top - top) * 10) / 10, bottom: Math.round((r.bottom - top) * 10) / 10 }; };
    const active = document.activeElement.closest('[role="row"]');
    return {
      scrollTop: region.scrollTop, height: region.clientHeight, headBottom: Math.round((head.bottom - top) * 10) / 10,
      groups: [...region.querySelectorAll('.datum-table-group')].map(at),
      focus: active ? { ...at(active), text: active.querySelector('.datum-table-cell-text, .datum-table-group-text').textContent.slice(0, 9), group: active.classList.contains('datum-table-group') } : null,
      selected: [...region.querySelectorAll('[aria-selected="true"]')].map((row) => row.querySelector('.datum-table-cell-text').textContent),
      stops: region.querySelectorAll('[role="row"][tabindex="0"]').length,
    };
  });

  const drawn = await page.evaluate(() => {
    const table = document.getElementById('units');
    const first = [...table.querySelector('tbody [role="row"][aria-selected]').children].map((cell) => cell.getBoundingClientRect());
    return [...table.querySelectorAll('tbody')].map((body) => {
      const row = body.firstElementChild;
      const cell = row.firstElementChild.getBoundingClientRect();
      const count = row.querySelector('.datum-table-group-count').getBoundingClientRect();
      const style = getComputedStyle(row);
      return { named: body.getAttribute('aria-labelledby') === row.firstElementChild.id, position: style.position, top: style.borderTopWidth, bottom: style.borderBottomWidth,
        start: Math.abs(cell.left - first[0].left), end: Math.abs(count.right - first.at(-1).right), text: row.textContent.replace(/\s+/g, ' ').trim() };
    });
  });
  check('plain table groups: a body per group, named by its row, which spans the columns from the first one\'s start to the last one\'s end',
    drawn.length === 3 && drawn.every((g) => g.named && g.position === 'sticky' && g.start <= 0.5 && g.end <= 0.5), JSON.stringify(drawn));
  check('plain table groups: a row reads as its heading, a space and its count; one rule between rows, and none under an empty group',
    drawn[0].text === 'ATE_COV.2 Analysis of coverage 2 of 4 decided' && drawn.map((g) => `${g.top}/${g.bottom}`).join(' ') === '0px/1px 1px/0px 1px/1px', JSON.stringify(drawn));
  const { violations } = await new AxeBuilder({ page }).include('body').disableRules(['region', 'landmark-one-main']).analyze();
  check('plain table groups: passes axe', violations.length === 0, violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 80)}`).join(', '));

  // Tab reaches the scrolling region itself first in Firefox, as it does any scroller there, and then the row.
  await page.keyboard.press('Tab');
  if (await page.evaluate(() => document.activeElement.matches('.region'))) await page.keyboard.press('Tab');
  const entered = await state();
  check('plain table groups: one Tab stop, the selected record', entered.stops === 1 && entered.focus?.text === 'COV.2-2', JSON.stringify(entered));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const onEmpty = await state();
  await page.keyboard.press(' ');
  await page.keyboard.press('Enter');
  const still = await state();
  check('plain table groups: ↓ reaches an empty group\'s row, which is not selected; Space and Enter do nothing there',
    onEmpty.focus?.group && onEmpty.focus.text === 'ATE_IND.2' && still.selected.join() === 'COV.2-4' && still.stops === 1 && still.scrollTop === onEmpty.scrollTop, JSON.stringify([onEmpty, still]));
  await page.keyboard.press('End');
  const end = await state();
  check('plain table groups: End selects the last record, in view below the heading row and its group\'s row',
    end.selected.join() === 'FUN.1-3' && end.focus.bottom <= end.height + 0.5 && end.focus.top >= end.groups[2].bottom - 0.5, JSON.stringify(end));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  const under = await state();
  check('plain table groups: ↑ brings a record out from under its group\'s row, which is stuck under the heading row with one rule between them',
    under.focus.text === 'FUN.1-1' && under.focus.top >= under.groups[2].bottom - 0.5 && Math.abs(under.groups[2].top - (under.headBottom - 1)) <= 0.5, JSON.stringify(under));
  await page.keyboard.press('Home');
  const home = await state();
  check('plain table groups: Home goes to the first group\'s row, at the start, and the selection stays',
    home.focus?.group && home.scrollTop === 0 && home.selected.join() === 'FUN.1-1', JSON.stringify(home));
  await page.context().close();
}
