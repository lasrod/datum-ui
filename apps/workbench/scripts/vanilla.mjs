// Drives the framework-free example in a real browser: plain HTML, the CSS bundle, and
// the two committed ES modules, with no React and no bundler. This is the geodata
// viewer's situation, so what it checks is the route that product depends on.
//
//   node apps/workbench/scripts/vanilla.mjs [--out dir] [--engine chromium|firefox|webkit] [--report file.json]
//
// --engine runs it in Firefox or WebKit (the geodata viewer's Linux WebView is WebKitGTK). A check of Chromium's own
// accessibility tree, read through CDP, prints `skip` with why there.
// It serves packages/ itself, and exits 1 if any check fails. The checks are in vanilla-*.mjs, by behaviour; --report
// writes each family's time and results (#390).
import { annotateFailure } from './browser-failure.mjs';
import { chromium, firefox, webkit } from 'playwright';
import { recorder } from './families.mjs';
import { rowActionChecks, valueChecks, choiceAndDisclosureChecks } from './vanilla-values.mjs';
import { suggestionChecks, selectChecks, toggletipChecks, reasonChecks } from './vanilla-popups.mjs';
import { consequencePopoverChecks, noticeChecks, statusBarChecks, heldNoticeChecks, shortWindowNoticeChecks, boundedPopoverChecks } from './vanilla-notices.mjs';
import { fontChecks, workspaceChecks, sectionChecks, multiLineChecks } from './vanilla-layout.mjs';
import overlayChecks from './vanilla-overlays.mjs';
import findChecks from './vanilla-find.mjs';
import tableGroupsChecks from './vanilla-table-groups.mjs';
import tableColumnsChecks from './vanilla-table-columns.mjs';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = createServer((request, response) => {
  const file = resolve(root, `.${new URL(request.url, 'http://x').pathname}`);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/css/examples/vanilla.html`;

const engine = args.engine ?? 'chromium';
const browser = await { chromium, firefox, webkit }[engine].launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
let failed = 0;
const record = recorder({ script: 'vanilla', engine });
const check = (name, ok, detail = '') => {
  record.result(name, ok ? 'pass' : 'FAIL');
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) {
    annotateFailure(`${engine}: ${name} ${detail}`);
    failed += 1;
  }
};
let skipped = 0;
/** A check of Chromium's own accessibility tree: in another engine it is listed as skipped, with why. */
const axCheck = engine === 'chromium' ? check : (name) => {
  record.result(name, 'skip');
  console.log(`skip  ${name}  (reads Chromium's own accessibility tree through CDP; Firefox and WebKit give Playwright no access to theirs)`);
  skipped += 1;
};

/** How the accessibility tree has an element: its role, and whether it is left out. */
const cdp = engine === 'chromium' ? await page.context().newCDPSession(page) : null;
async function axOf(selector) {
  if (!cdp) return {};
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  return { role: nodes[0]?.role?.value, ignored: !!nodes[0]?.ignored };
}

await page.goto(url);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(400);

// In this order: most use the one page, as the family before left it.
const FAMILIES = [
  rowActionChecks, valueChecks, suggestionChecks, selectChecks, toggletipChecks, consequencePopoverChecks,
  noticeChecks, fontChecks, workspaceChecks, statusBarChecks, reasonChecks, sectionChecks, multiLineChecks,
  heldNoticeChecks, shortWindowNoticeChecks, boundedPopoverChecks, choiceAndDisclosureChecks,
];
const run = async (family, helpers) => {
  record.begin(family.name);
  await family(helpers);
  record.end();
};
for (const family of FAMILIES) await run(family, { url, page, browser, errors, check, axCheck, axOf, cdp, engine, args });

if (args.out) await page.screenshot({ path: resolve(args.out, 'vanilla.png') });
await run(overlayChecks, { url: url.replace('vanilla.html', 'overlays.html'), check, browser, errors });
await run(findChecks, { url: url.replace('vanilla.html', 'find.html'), check, browser, errors });
await run(tableGroupsChecks, { url: url.replace('vanilla.html', 'table-groups.html'), check, browser, errors });
await run(tableColumnsChecks, { url: url.replace('vanilla.html', 'table-columns.html'), check, browser, errors });

check('no console errors', errors.length === 0, errors.join('; '));

await browser.close();
server.close();
record.print();
if (args.report) record.save(args.report);
const skips = skipped ? `, ${skipped} skipped in ${engine} (each says why)` : '';
console.log(failed ? `\n${failed} failed in ${engine}${skips}` : `\nall passed in ${engine}${skips}`);
process.exit(failed ? 1 : 0);
