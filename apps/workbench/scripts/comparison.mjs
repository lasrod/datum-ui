// Every workbench page with both themes beside each other (#384), run by interact.mjs against a running dev server:
// an id is there once, a name or description is found in its own stage, and each stage is named by its theme.
const PAGES = ['foundations', 'components', 'compositions', 'screen-startup', 'screen-studio', 'screen-geo', 'screen-translation', 'screen-languages'];

export default async function comparisonChecks({ hash, check, open }) {
  const page = await open(hash({ page: 'screen-languages', theme: 'both', locale: 'ja' }), { viewport: { width: 1600, height: 1000 } });
  let title = '';
  for (const id of PAGES) {
    await page.evaluate((to) => { location.hash = to; }, new URL(hash({ page: id, theme: 'both', locale: 'ja' })).hash);
    await page.waitForFunction((before) => { const now = document.querySelector('.wb-main h1')?.textContent; return now && now !== before; }, title, { timeout: 15000 });
    title = await page.evaluate(() => document.querySelector('.wb-main h1').textContent);
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => {
      const seen = new Map();
      for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) ?? 0) + 1);
      const stage = (el) => el.closest('.wb-stage');
      const astray = [];
      for (const name of ['aria-labelledby', 'aria-describedby', 'aria-details', 'aria-errormessage', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'for', 'list']) {
        for (const el of document.querySelectorAll(`[${name}]`)) {
          for (const id of el.getAttribute(name).split(/\s+/).filter(Boolean)) {
            const to = document.getElementById(id);
            // What a control opens may not be drawn yet; a name or a description always is.
            if (!to ? !['aria-controls', 'aria-owns', 'aria-details'].includes(name) : stage(el) && stage(to) && stage(el) !== stage(to)) astray.push(`${name}=${id} on ${el.tagName}.${el.className}`);
          }
        }
      }
      return {
        twice: [...seen].filter(([, n]) => n > 1).map(([id]) => id),
        astray,
        stages: [...document.querySelectorAll('.wb-stage')].map((el) => `${el.getAttribute('role')} ${el.getAttribute('aria-label')}`),
      };
    });
    check(`comparison (${id}): no id is there twice`, got.twice.length === 0, got.twice.join(', '));
    check(`comparison (${id}): each name and description is in the page, in its own stage`, got.astray.length === 0, got.astray.slice(0, 5).join('; '));
    check(`comparison (${id}): each stage is a region named by its theme`, got.stages.join() === 'region ダークテーマ,region ライトテーマ', got.stages.join());
  }

  await page.evaluate((to) => { location.hash = to; }, new URL(hash({ page: 'screen-translation', theme: 'both', locale: 'ja' })).hash);
  await page.locator('.scr-tl').first().waitFor();
  const spoken = await page.evaluate(() => {
    const lang = (el) => el?.closest('[lang]')?.lang;
    return [...document.querySelectorAll('.wb-stage')].map((stage) => ({
      source: lang(stage.querySelector('td:nth-child(2)')), target: lang(stage.querySelector('textarea')), state: lang(stage.querySelector('.datum-status')),
      heading: lang(stage.querySelector('th:nth-child(3)')), product: lang(stage.querySelector('.scr-tl-bar .datum-toolbar-label')), term: lang([...stage.querySelectorAll('.scr-tl-terms *')].find((el) => el.textContent === 'pedestrian' && el.childElementCount === 0)),
    }));
  });
  const right = { source: 'ja', target: 'en', state: 'ja', heading: 'ja', product: 'en', term: 'en' };
  check('comparison: the translation tool says what language its source, target, copy and English names are in', spoken.length === 2 && spoken.every((got) => Object.entries(right).every(([key, value]) => got[key] === value)), JSON.stringify(spoken));
  const names = await Promise.all([0, 1].map(async (at) => page.locator('.wb-stage').nth(at).getByRole('textbox', { name: '訳文 2', exact: true }).count()));
  const heading = await page.locator('.scr-tl th').nth(2).textContent();
  check('comparison: a target is named by its column and segment, in its own stage', names.every((n) => n === 1), `${names.join()}; ${heading}`);
  const chrome = await page.evaluate(() => ['.wb-bar', '.wb-nav', '.wb-main h1'].map((s) => document.querySelector(s).closest('[lang]').lang));
  check('comparison: the workbench\'s own words are English with Japanese copy', chrome.every((l) => l === 'en'), chrome.join());
  await page.context().close();
}
