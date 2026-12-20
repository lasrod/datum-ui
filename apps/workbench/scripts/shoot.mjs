// Screenshot workbench pages and run axe-core on each, against a running dev
// server. Used by people and by the datum-ui-experts agents for visual and
// accessibility review.
//
//   node apps/workbench/scripts/shoot.mjs [--url http://localhost:5180] [--out dir]
//        [--pages components,screen-studio] [--themes dark,light] [--density compact]
//        [--locale en] [--width 1600] [--height 1000] [--query 'fixture=stress&view=specimen']
//        [--scale 3] [--crop '.wb-states']
//
// --query adds workbench hash settings, such as a fixture or the specimen view. Use
// a separate --out per width or query: file names carry page, theme, density and
// locale only, so a second run in one directory overwrites the first.
//
// Judge small things from --crop at --scale 2 or more, not from a full page: focus
// rings and active edges are 1px or 2px, and a tall page is shown to a reviewer scaled down.
//
// Prints one line per shot plus axe violations, and exits 1 if any page logged a
// console error or axe found a serious/critical violation.
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const url = args.url ?? 'http://localhost:5180';
const out = resolve(args.out ?? 'apps/workbench/screenshots');
const pages = (args.pages ?? 'foundations,components,compositions,screen-studio,screen-geo,screen-translation').split(',');
const themes = (args.themes ?? 'dark,light').split(',');
const density = args.density ?? 'compact';
const locale = args.locale ?? 'en';
const width = Number(args.width ?? 1600);
const height = Number(args.height ?? 1000);
const query = args.query ? `&${args.query}` : '';
const scale = Number(args.scale ?? 1);

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
let failed = false;

for (const page of pages) {
  for (const theme of themes) {
    const tab = await context.newPage();
    const errors = [];
    tab.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    tab.on('pageerror', (e) => errors.push(String(e)));
    await tab.goto(`${url}/#page=${page}&theme=${theme}&density=${density}&locale=${locale}${query}`);
    await tab.waitForLoadState('networkidle');
    await tab.evaluate(() => document.fonts.ready);
    const file = resolve(out, `${page}-${theme}-${density}-${locale}.png`);
    // Pages scroll inside <main>, and so do stacked theme comparisons of a screen:
    // expand <main> so everything is captured, at each stage's on-screen height.
    const stacked = await tab.evaluate(() => {
      const [first, second] = document.querySelectorAll('.wb-stage');
      return second ? second.getBoundingClientRect().top > first.getBoundingClientRect().top : false;
    });
    const fullPage = !page.startsWith('screen-') || stacked;
    if (fullPage) {
      const stage = await tab.evaluate(() => document.querySelector('.wb-main').clientHeight);
      await tab.addStyleTag({ content: `body,#root,.wb{height:auto!important;overflow:visible!important} .wb-main{overflow:visible!important;--wb-stage-height:${stage}px} .wb-main[data-specimen] .wb-compare{block-size:auto!important}` });
    }
    await tab.screenshot({ path: file, fullPage });
    if (args.crop) await tab.locator(args.crop).first().screenshot({ path: file.replace('.png', '-crop.png') });
    const axe = await new AxeBuilder({ page: tab }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    // An unavailable radio's description is an inactive control's text, exempt from 1.4.3 as its label is
    // (decisions/0072, 0038). axe exempts a disabled control's label but cannot tell that a description is one's:
    // that node alone is left out of color-contrast, and every other node stays.
    for (const v of axe.violations.filter((x) => x.id === 'color-contrast')) {
      const kept = [];
      for (const node of v.nodes) {
        const exempt = await tab.evaluate((selector) => !!document.querySelector(selector)
          ?.matches('.datum-radio:has(> input[aria-disabled="true"]) > .datum-radio-description'), node.target.join(' ')).catch(() => false);
        if (!exempt) kept.push(node);
      }
      v.nodes = kept;
    }
    axe.violations = axe.violations.filter((v) => v.nodes.length > 0);
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    console.log(`${page} ${theme}: ${file}`);
    for (const v of axe.violations) {
      console.log(`  axe ${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`);
    }
    for (const e of errors) console.log(`  console error: ${e}`);
    if (errors.length || serious.length) failed = true;
    await tab.close();
  }
}

await browser.close();
process.exit(failed ? 1 : 0);
