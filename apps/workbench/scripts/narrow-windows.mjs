// The workbench's pages in narrow and low windows, with larger text and at 400% zoom (#382), run by interact.mjs
// against a running dev server: the page never scrolls sideways, and what is wide scrolls by itself, named, and by key.
const PAGES = ['foundations', 'components', 'compositions'];
const SCREENS = ['screen-studio', 'screen-geo', 'screen-translation', 'screen-startup', 'screen-languages'];
/** The windows, small to large. The low one is 1280 by 1024 at 400% zoom. */
const WINDOWS = [
  { name: '320px', width: 320, height: 800 },
  { name: '1280px at 400% zoom', width: 320, height: 256 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1440px', width: 1440, height: 900 },
  { name: '640px with 200% text', width: 640, height: 800, text: 200 },
];

export default async function narrowWindowChecks({ hash, check, open }) {
  const settled = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 100)))));
  // One load for all of them: the workbench follows its address, and loading it is the slow part.
  const each = await open(hash({ page: SCREENS.at(-1) }));
  let title = await each.evaluate(() => document.querySelector('.wb-main h1').textContent);
  for (const locale of ['en', 'ja']) {
    for (const pageId of [...PAGES, ...SCREENS]) {
      await each.evaluate((to) => { location.hash = to; }, new URL(hash({ page: pageId, locale })).hash);
      // The page asked for, and not the one before it: each has a heading of its own.
      await each.waitForFunction(([lang, before]) => document.documentElement.lang === lang && document.querySelector('.wb-main h1')?.textContent !== before,
        [locale, title], { timeout: 15000 });
      title = await each.evaluate(() => document.querySelector('.wb-main h1').textContent);
      const wide = [];
      for (const { name, width, height, text } of WINDOWS) {
        await each.setViewportSize({ width, height });
        await each.evaluate((size) => { document.documentElement.style.fontSize = size ? `${size}%` : ''; }, text);
        await settled(each);
        const got = await each.evaluate(() => {
          const over = (el) => el.scrollWidth - el.clientWidth;
          return { page: over(document.documentElement), main: over(document.querySelector('.wb-main')), bar: over(document.querySelector('.wb-bar')) };
        });
        if (Object.values(got).some((by) => by > 0)) wide.push(`${name}: ${JSON.stringify(got)}`);
      }
      check(`narrow windows (${pageId}, ${locale}): the page does not scroll sideways from 320 to 1440px, with 200% text or at 400% zoom`, wide.length === 0, wide.join('; ') || title);
    }
  }
  await each.context().close();

  const page = await open(hash({ page: 'components' }), { viewport: { width: 360, height: 800 } });
  await settled(page);
  const areas = await page.locator('[data-wide]').evaluateAll((all) => all.map((el) => ({ name: el.getAttribute('aria-label'), role: el.getAttribute('role'), stop: el.tabIndex,
    scrolls: el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX) })));
  check('narrow windows: each example wider than its room scrolls by itself, a named group and a Tab stop', areas.length > 10 && areas.every((a) => a.scrolls && a.name && a.role === 'group' && a.stop === 0),
    `${areas.length} of them; ${JSON.stringify(areas.filter((a) => !(a.scrolls && a.name && a.role === 'group' && a.stop === 0)))}`);
  const first = page.locator('[data-wide]').first();
  await first.evaluate((el) => { const before = document.createElement('button'); before.id = 'narrow-before'; before.textContent = 'Before'; el.before(before); before.focus(); });
  await page.keyboard.press('Tab');
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const keyed = await first.evaluate((el) => ({ focused: document.activeElement === el, at: el.scrollLeft, ring: getComputedStyle(el).outlineStyle, page: document.querySelector('.wb-main').scrollLeft }));
  check('narrow windows: Tab reaches one, with a focus ring, and an arrow key scrolls it and not the page', keyed.focused && keyed.at > 0 && keyed.ring !== 'none' && keyed.page === 0, JSON.stringify(keyed));
  await page.setViewportSize({ width: 1600, height: 1000 });
  await settled(page);
  const left = await page.locator('[role="group"][aria-label$=": examples"]').evaluateAll((all) => all.filter((el) => el.scrollWidth <= el.clientWidth).length);
  check('narrow windows: with room again, an example that fits is no Tab stop and has no role', left === 0, String(left));

  await page.setViewportSize({ width: 320, height: 256 });
  await settled(page);
  await page.evaluate(() => scrollTo(0, 400));
  await settled(page);
  const low = await page.evaluate(() => ({ at: scrollY, bar: Math.round(document.querySelector('.wb-bar').getBoundingClientRect().bottom) }));
  check('narrow windows: in a low window the bar scrolls away with the page', low.at > 0 && low.bar < 0, JSON.stringify(low));
  await page.context().close();

  const listed = await open(hash({ page: 'compositions', nav: 'open' }), { viewport: { width: 360, height: 800 } });
  const at = await listed.evaluate(() => { const [nav, main] = ['.wb-nav', '.wb-main'].map((s) => document.querySelector(s).getBoundingClientRect()); return { over: nav.bottom <= main.top, nav: Math.round(nav.width), main: Math.round(main.width) }; });
  check('narrow windows: the open page list is over the page, which keeps the window\'s width', at.over && at.main === 360, JSON.stringify(at));
  await listed.context().close();
}
