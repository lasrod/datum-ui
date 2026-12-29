// Screenshot workbench pages and run axe-core on each, against a running dev
// server. Used by people and by the datum-ui-experts agents for visual and
// accessibility review.
//
//   node apps/workbench/scripts/shoot.mjs [--url http://localhost:5180] [--out dir]
//        [--pages components,screen-studio] [--themes dark,light] [--density compact]
//        [--locale en] [--width 1600] [--height 1000] [--query 'fixture=stress&view=specimen']
//        [--example centre-header,long-dialog] [--scale 3] [--crop '.wb-states'] [--engine chromium|firefox|webkit] [--dir rtl] [--forced-colors active]
//
// --example draws those examples of the page alone, one shot each, however far down the page they are: --width and
// --height are then the example's own window, and --query can hold its settings, as in 'content=long&state=focus' (#397).
// --engine runs it in Firefox or WebKit instead of Chromium: axe-core runs in all three. --dir rtl lays the
// workbench out right to left, and --forced-colors active emulates forced colours (Chromium and Firefox apply
// them; WebKit matches the media query and forces nothing, as Safari has no such mode). File names carry neither,
// so give each its own --out.
// --query adds workbench hash settings, such as a fixture or the specimen view. Use
// a separate --out per width or query: file names carry page, theme, density and
// locale only, so a second run in one directory overwrites the first.
//
// Judge small things from --crop at --scale 2 or more, not from a full page: focus
// rings and active edges are 1px or 2px, and a tall page is shown to a reviewer scaled down.
//
// Prints one line per shot plus axe violations, and exits 1 if any page logged a
// console error or axe found a serious/critical violation.
import { annotateFailure } from './browser-failure.mjs';
import { chromium, firefox, webkit } from 'playwright';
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
const examples = args.example ? args.example.split(',') : [null];
const engine = args.engine ?? 'chromium';
const dir = args.dir === 'rtl' ? '&dir=rtl' : '';
const forcedColors = args['forced-colors'] ?? 'none';

mkdirSync(out, { recursive: true });
const browser = await { chromium, firefox, webkit }[engine].launch();
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, forcedColors });
// As in interact.mjs: Firefox can take over 30 s for the Components page on a busy machine (#390).
context.setDefaultNavigationTimeout(60000);
let failed = false;

for (const [page, example] of pages.flatMap((each) => examples.map((id) => [each, id]))) {
  for (const theme of themes) {
    const tab = await context.newPage();
    const errors = [];
    tab.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    tab.on('pageerror', (e) => errors.push(String(e)));
    await tab.goto(`${url}/#page=${page}&theme=${theme}&density=${density}&locale=${locale}${dir}${query}${example ? `&view=frame&example=${example}` : ''}`);
    // WebKit's network-idle does not come against the dev server, with nothing pending: there, the first render.
    if (engine === 'chromium') await tab.waitForLoadState('networkidle');
    else await tab.waitForFunction(() => document.querySelector('#root')?.childElementCount > 0, null, { timeout: 60000 });
    await tab.evaluate(() => document.fonts.ready);
    const file = resolve(out, `${page}${example ? `-${example}` : ''}-${theme}-${density}-${locale}.png`);
    // Pages scroll inside <main>, and so do stacked theme comparisons of a screen:
    // expand <main> so everything is captured, at each stage's on-screen height.
    const stacked = await tab.evaluate(() => {
      const [first, second] = document.querySelectorAll('.wb-stage');
      return second ? second.getBoundingClientRect().top > first.getBoundingClientRect().top : false;
    });
    if (example && !await tab.locator(`[data-example-id="${example}"]`).count()) errors.push(`${page} has no example ${example}`);
    const fullPage = !page.startsWith('screen-') || stacked;
    if (example) await tab.addStyleTag({ content: 'html,body,#root,.wb-alone-stage{height:auto!important;overflow:visible!important}' });
    else if (fullPage) {
      const stage = await tab.evaluate(() => document.querySelector('.wb-main').clientHeight);
      await tab.addStyleTag({ content: `body,#root,.wb{height:auto!important;overflow:visible!important} .wb-main{overflow:visible!important;--wb-stage-height:${stage}px} .wb-main[data-specimen] .wb-compare{block-size:auto!important}` });
    }
    // WebKit takes no screenshot over 32767 device pixels on a side, and the Components page is taller: there the
    // image is the page's top 32767 pixels, and says so. axe below reads the whole page either way.
    const tall = fullPage && engine !== 'chromium'
      ? await tab.evaluate(() => document.documentElement.scrollHeight) * scale > 32767 : false;
    if (tall) {
      const viewWidth = await tab.evaluate(() => document.documentElement.scrollWidth);
      await tab.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width: viewWidth, height: Math.floor(32767 / scale) } });
    } else await tab.screenshot({ path: file, fullPage });
    if (args.crop) await tab.locator(args.crop).first().screenshot({ path: file.replace('.png', '-crop.png') });
    // In forced colours the user's system colours set the contrast, not the page's, so color-contrast is not asked
    // (#63): Chromium's emulation also leaves -webkit-text-fill-color, which axe reads for the text, at the colour the
    // page would have drawn, and axe then measures a colour never painted. Every other rule runs, and interact.mjs
    // checks that each state is drawn in a system colour.
    const axe = await new AxeBuilder({ page: tab }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .disableRules(forcedColors === 'active' ? ['color-contrast'] : []).analyze();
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
    console.log(`${page}${example ? ` ${example}` : ''} ${theme} (${engine}${dir ? ', rtl' : ''}${forcedColors === 'active' ? ', forced colours' : ''}): ${file}${tall ? ` (its top ${Math.floor(32767 / scale)}px: ${engine} takes no taller image)` : ''}`);
    for (const v of axe.violations) {
      console.log(`  axe ${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`);
    }
    for (const e of errors) console.log(`  console error: ${e}`);
    if (errors.length || serious.length) {
      const findings = serious.map(v => `${v.id} ${v.nodes[0]?.target.join(' ')}`);
      annotateFailure(`${engine} ${page}${example ? ` ${example}` : ''} ${theme}: ${[...findings, ...errors].join(', ')}`);
      failed = true;
    }
    await tab.close();
  }
}

await browser.close();
process.exit(failed ? 1 : 0);
