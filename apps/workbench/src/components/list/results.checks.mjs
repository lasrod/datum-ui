import { AxeBuilder } from '@axe-core/playwright';

/**
 * A search's results (decisions/0093, 0094), in the composition with its field: manual activation, the way between the
 * two, a group's `more`, an excerpt, and a list of a thousand rows. The field alone is in search-field.checks.mjs.
 */
export default async function resultsChecks({ open, hash, check, engine }) {
  const focused = (page) => page.evaluate(() => {
    const el = document.activeElement;
    return el.getAttribute('role') === 'option' ? el.querySelector('.datum-list-item-label').textContent.trim() : el.getAttribute('role') ?? el.getAttribute('aria-label') ?? el.tagName;
  });
  {
    const page = await open(hash({ page: 'compositions' }));
    const demo = page.locator('[data-find-demo]').first();
    const field = demo.getByRole('searchbox');
    const note = demo.locator('[data-find-opened]');
    const opened = async () => `${await note.getAttribute('data-find-opened')} ${(await note.textContent()).split(' ')[1]}`;
    const chosen = () => demo.locator('[aria-selected="true"] .datum-list-item-label').allTextContents();
    const row = (id) => demo.getByRole('option', { name: new RegExp(`^${id} `) });

    await field.click();
    await page.keyboard.press('ArrowDown');
    const first = await focused(page);
    check('results: ↓ in the field goes to the first result, and opens nothing', first.startsWith('G7') && (await opened()).startsWith('0'), `${first} ${await opened()}`);
    await page.keyboard.press('ArrowUp');
    check('results: ↑ on the first result goes back to the field', (await focused(page)) === 'searchbox', await focused(page));
    await page.keyboard.press('Enter');
    check('results: Enter in the field opens the first result and keeps the focus', (await opened()) === '1 G7' && (await focused(page)) === 'searchbox', `${await opened()} ${await focused(page)}`);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const at = await focused(page);
    check('results: the arrows move the focus alone, and the opened row stays marked', !at.startsWith('G7') && (await opened()) === '1 G7' && (await chosen()).join().startsWith('G7'), `${at} ${await opened()} ${await chosen()}`);
    const looks = await demo.evaluate((el) => {
      const on = getComputedStyle(document.activeElement);
      const opened = getComputedStyle(el.querySelector('[aria-selected="true"]'));
      return { ring: on.outlineStyle, sameSurface: on.backgroundColor === opened.backgroundColor, edge: opened.boxShadow !== 'none' };
    });
    check('results: the focused row has the ring and the opened one the selection', looks.ring === 'solid' && !looks.sameSurface && looks.edge, JSON.stringify(looks));
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    check('results: Enter opens the focused row, and again when it is open already', (await opened()) === `3 ${at.split(' ')[0]}` && (await chosen()).join().startsWith(at.split(' ')[0]), `${await opened()} ${at}`);
    await page.keyboard.press('Space');
    check('results: Space opens too', (await opened()).startsWith('4 '), await opened());
    await row('G7').click();
    await row('G7').click();
    check('results: a click opens, and opens the opened row again', (await opened()) === '6 G7', await opened());

    // The row's ⋯: next in the Tab order, its menu for the opened row, and the focus back.
    await page.keyboard.press('Tab');
    const action = await focused(page);
    await page.keyboard.press('Enter');
    const menu = await page.getByRole('menuitem', { name: 'Show its connections' }).count();
    await page.keyboard.press('Escape');
    check('results: the opened row keeps its ⋯ and its menu', action.startsWith('Actions for G7') && menu === 1, `${action} ${menu}`);

    // More of a group: at its end, a press gives its rows and the focus to the first new one.
    const more = demo.getByRole('option', { name: /^Show \d more$/ }).first();
    const shown = await demo.getByRole('group').last().getByRole('option').allTextContents();
    const count = await demo.getByRole('option').count();
    await more.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction((n) => document.querySelector('[data-find-demo]').querySelectorAll('[role="option"]').length > n, count);
    const now = await demo.getByRole('group').last().getByRole('option').allTextContents();
    check('results: Show more gives the focus to the first new row, and opens nothing',
      now[shown.length - 1].startsWith((await focused(page)).slice(0, 2)) && !shown.includes(now[shown.length - 1]) && (await opened()) === '6 G7', `${await focused(page)} ${now.length} of ${shown.length}`);
    await page.context().close();
  }
  for (const [theme, density, locale, forcedColors] of [
    ['light', 'compact', 'en', 'none'], ['dark', 'touch', 'ja', 'none'], ...(engine === 'webkit' ? [] : [['light', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'compositions', theme, density, locale }), { viewport: { width: 360, height: 800 }, forcedColors });
    const mode = forcedColors === 'active' ? 'forced colours' : `${theme}, ${density}, ${locale}`;
    const demo = page.locator('[data-find-demo]').first();
    await demo.getByRole('option').first().click();
    const drawn = await demo.evaluate((el) => {
      const lines = (node) => Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight));
      const inside = (node) => node.scrollWidth <= node.clientWidth + 1;
      return {
        excerpt: Math.max(...[...el.querySelectorAll('.datum-list-item-description')].map(lines)),
        details: [...el.querySelectorAll('.datum-list-item-detail')].every((node) => inside(node) && getComputedStyle(node).webkitLineClamp === 'none' && getComputedStyle(node).textOverflow !== 'ellipsis'),
        width: Math.round(el.querySelector('.wb-find').getBoundingClientRect().width), list: inside(el.querySelector('.datum-list')),
        counts: [...el.querySelectorAll('.datum-list-heading')].every((h) => {
          const count = h.querySelector('.datum-list-heading-count').getBoundingClientRect();
          return Math.abs(count.right - (h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight))) < 1;
        }),
        row: Math.min(...[...el.querySelectorAll('[role="option"]')].map((o) => o.getBoundingClientRect().height)),
      };
    });
    check(`results: at 280px an excerpt has two lines at most, a detail all its text, and nothing is wider than the panel (${mode})`,
      drawn.width === 280 && drawn.excerpt === 2 && drawn.details && drawn.list && drawn.counts && drawn.row >= (density === 'touch' ? 40 : 24), JSON.stringify(drawn));
    if (forcedColors === 'active') {
      const bar = (which) => demo.locator(`[role="option"][aria-selected="${which}"]`).first().evaluate((el) => { const s = getComputedStyle(el, '::before'); return s.content === 'none' ? 0 : parseFloat(s.inlineSize); });
      const bars = [await bar('true'), await bar('false')];
      check('results: in forced colours the opened row has its bar, and no other row', bars[0] === 4 && bars[1] === 0, bars.join(' '));
    } else {
      // axe reads a name with a description beside it as a label that is not in the name (docs/components/list.md).
      const { violations } = await new AxeBuilder({ page }).include('[data-find-demo]').disableRules(['label-content-name-mismatch']).analyze();
      check(`results: pass axe (${mode})`, violations.length === 0, violations.map((v) => `${v.id} ${v.nodes[0]?.target}`).join(', '));
    }
    await page.context().close();
  }
  {
    // Commands on some rows only (`when`): no button and no Tab stop on the others, whose text ends where the rest does.
    const page = await open(hash({ page: 'components', view: 'frame', example: 'list' }));
    const demo = page.locator('[data-list-row-action-when]');
    const drawn = () => demo.locator('.datum-list-row-action').evaluateAll((els) => els.filter((el) => el.offsetParent).map((el) => el.getAttribute('aria-label')));
    const ends = () => demo.locator('.datum-list-item-meta').evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().right)))]);
    const before = await ends();
    await demo.getByRole('option', { selected: true }).hover();
    const none = await drawn();
    await demo.getByRole('option').first().click();
    const one = await drawn();
    check('list row action: a row with no commands has no ⋯, and the texts end on one line all the same',
      none.length === 0 && one.join() === 'Actions for G7: No hazard named' && before.length === 1 && (await ends()).join() === before.join(), JSON.stringify({ none, one, before }));
    await page.context().close();
  }
  {
    // A thousand rows, every one drawn: the keys reach both ends and the focus stays in view.
    const page = await open(hash({ page: 'components', view: 'frame', example: 'list', fixture: 'stress' }));
    const list = page.locator('[data-list-thousand]').getByRole('listbox');
    await list.getByRole('option').first().focus();
    const state = () => list.evaluate((el) => {
      const row = document.activeElement.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      return { at: document.activeElement.querySelector('.datum-list-item-label')?.textContent.split(' ')[0], in: row.top >= box.top - 0.5 && row.bottom <= box.bottom + 0.5, rows: el.querySelectorAll('[role="option"]').length };
    });
    await page.keyboard.press('End');
    const end = await state();
    await page.keyboard.press('ArrowUp');
    const up = await state();
    await page.keyboard.press('Home');
    const home = await state();
    check('results: End, ↑ and Home in a thousand rows keep the focus in view',
      end.rows === 1000 && end.at === 'R1000' && end.in && up.at === 'R999' && up.in && home.at === 'R1' && home.in, JSON.stringify({ end, up, home }));
    await page.context().close();
  }
}
