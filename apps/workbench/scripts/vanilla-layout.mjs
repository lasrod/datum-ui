// Plain-HTML checks of fonts, the workspace, sections and the multi-line field, run by vanilla.mjs in its order (#390).
import { resolve } from 'node:path';

export async function fontChecks({ page, check }) {
  const faces = await page.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`))]);
  check('the fonts load with no build step, including the semibold title', faces.includes('IBM Plex Sans 600') && faces.includes('IBM Plex Sans 400'), faces.join(', '));
}

// The workspace in plain HTML: placement, the centre's minimum and both spans come from CSS alone.
export async function workspaceChecks({ url, browser, errors, check, args }) {
  const plain = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  plain.on('pageerror', (e) => errors.push(String(e)));
  await plain.goto(url.replace('vanilla.html', 'workspace.html'));
  await plain.waitForLoadState('networkidle');
  const boxes = () => plain.evaluate(() => Object.fromEntries(['#ws-start', '.datum-workspace-centre', '.datum-workspace-surface', '.datum-rail[data-dock="end"]', '#ws-bottom']
    .map((s) => [s, document.querySelector(s).getBoundingClientRect().toJSON()])));
  let b = await boxes();
  check('workspace: the start dock asks for its default, and gets it', Math.round(b['#ws-start'].width) === 224, `${b['#ws-start'].width}`);
  check('workspace: a closed dock leaves its rail at the edge', b['.datum-rail[data-dock="end"]'].left > b['.datum-workspace-centre'].right);
  check('workspace: the bottom dock runs between the side docks', Math.abs(b['#ws-bottom'].left - b['.datum-workspace-centre'].left) < 1 && b['#ws-bottom'].top >= b['.datum-workspace-centre'].bottom + 7);
  await plain.evaluate(() => { document.querySelector('#workspace').dataset.bottomSpan = 'full'; });
  b = await boxes();
  check('workspace: full runs it under the side docks', b['#ws-bottom'].left <= b['#ws-start'].left + 1 && b['#ws-start'].bottom <= b['#ws-bottom'].top);
  await plain.evaluate(() => document.querySelector('#workspace').style.setProperty('--datum-workspace-start-size', '60rem'));
  b = await boxes();
  check('workspace: a size that would squeeze the centre stops at its minimum', b['.datum-workspace-surface'].width >= 575, `${b['.datum-workspace-surface'].width}`);
  // A stacked dock and a menu bar, from CSS alone.
  await plain.evaluate(() => document.querySelector('#workspace').style.removeProperty('--datum-workspace-start-size'));
  const stack = await plain.evaluate(() => Object.fromEntries(['#ws-layers', '#ws-start .datum-splitter', '#ws-sources', '#ws-legend-rail', '#ws-start']
    .map((s) => [s, document.querySelector(s).getBoundingClientRect().toJSON()])));
  check('workspace: a stacked view someone sized gets that size', Math.round(stack['#ws-layers'].height) === 192, `${stack['#ws-layers'].height}`);
  check('workspace: stacked blocks are 8px apart, with the splitter on the seam',
    Math.abs(stack['#ws-sources'].top - stack['#ws-layers'].bottom - 8) < 0.6 && Math.abs(stack['#ws-start .datum-splitter'].top - stack['#ws-layers'].bottom) < 0.6
    && Math.abs(stack['#ws-legend-rail'].top - stack['#ws-sources'].bottom - 8) < 0.6, `${stack['#ws-sources'].top - stack['#ws-layers'].bottom}`);
  check('workspace: the last view takes the rest, and the stack fills the dock', Math.abs(stack['#ws-legend-rail'].bottom - stack['#ws-start'].bottom) < 0.6 && stack['#ws-sources'].height > 128);
  const title = await plain.evaluate(() => {
    const item = document.querySelector('.datum-menubar-item');
    return item.getBoundingClientRect().left + parseFloat(getComputedStyle(item).paddingLeft);
  });
  check('menu bar: the text of a title sits on the 12px inset of the frame', Math.abs(title - 12) < 0.6, `${title}`);
  await plain.locator('.datum-menubar-item').first().click();
  check('menu bar: a native popover opens its menu, and a submenu item draws its mark', await plain.locator('#file-menu').evaluate((el) =>
    el.matches(':popover-open') && getComputedStyle(el.querySelector('[aria-haspopup]'), '::after').content !== 'none'));
  if (args.out) await plain.screenshot({ path: resolve(args.out, 'workspace-menu.png') });
  await plain.keyboard.press('Escape');
  if (args.out) await plain.screenshot({ path: resolve(args.out, 'workspace.png') });
  await plain.context().close();
}

// A section in each form (decisions/0041): the button form with a toggletip after its title, and <details>,
// with the page's own script.
export async function sectionChecks({ url, browser, errors, check, axCheck, engine }) {
  const plainPage = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  plainPage.on('pageerror', (e) => errors.push(String(e)));
  await plainPage.goto(url);
  await plainPage.evaluate(() => document.fonts.ready);
  const header = plainPage.locator('button.datum-section-header[aria-controls="views-body"]');
  // A press at the row's end: in this narrow panel the mark is at the header's centre, and takes a press there.
  const pressHeader = async () => { const b = await header.boundingBox(); await plainPage.mouse.click(b.x + b.width - 8, b.y + b.height / 2); };
  const mark = plainPage.getByRole('button', { name: 'More information: Saved views' });
  let nodes = [];
  if (engine === 'chromium') {
    const session = await plainPage.context().newCDPSession(plainPage);
    const { root } = await session.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'button.datum-section-header[aria-controls="views-body"]' });
    ({ nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: true }));
  }
  const button = nodes.find((n) => n.role?.value === 'button');
  const heading = nodes.find((n) => n.nodeId === button?.parentId);
  axCheck('a button-form section: a level 3 heading holding a button named by the title alone, expanded',
    button?.name?.value === 'Saved views' && heading?.role?.value === 'heading' && heading?.name?.value === 'Saved views'
      && button?.properties?.find((p) => p.name === 'expanded')?.value.value === true, JSON.stringify({ button: button?.name?.value, heading: heading?.name?.value }));
  const same = await plainPage.evaluate(() => {
    const text = (node, row) => { const r = document.createRange(); r.selectNodeContents(node); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top - row.getBoundingClientRect().top }; };
    const label = text(document.getElementById('views-title'), document.querySelector('.overlay.start .datum-section-header-row'));
    const summary = text(document.querySelector('.overlay.start summary'), document.querySelector('.overlay.start summary'));
    const rows = [document.querySelector('.overlay.start .datum-section-header-row'), document.querySelector('.overlay.start summary')].map((r) => r.getBoundingClientRect().height);
    return { label, summary, rows };
  });
  check('both forms put the title at one x, as high in their row, and are as tall',
    same.label.x === same.summary.x && same.label.y === same.summary.y && same.rows[0] === same.rows[1], JSON.stringify(same));
  await mark.click();
  await plainPage.waitForSelector('#views-help[data-open]');
  check('a click on the mark opens its text and leaves the section open',
    await mark.getAttribute('aria-expanded') === 'true' && await header.getAttribute('aria-expanded') === 'true'
      && (await plainPage.locator('[data-said-for="views-help"]').textContent()).startsWith('A saved view'));
  await plainPage.keyboard.press('Escape');
  await pressHeader();
  check('a click on the header closes it, with its body hidden until found',
    await header.getAttribute('aria-expanded') === 'false' && await plainPage.locator('#views-body').getAttribute('hidden') === 'until-found');
  await header.focus();
  await plainPage.keyboard.press('Tab');
  const first = await plainPage.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await plainPage.keyboard.press('Tab');
  const second = await plainPage.evaluate(() => document.activeElement.tagName);
  check('closed, Tab goes header, mark, then the next section\'s summary', first === 'More information: Saved views' && second === 'SUMMARY', `${first}, ${second}`);
  await header.focus();
  await plainPage.keyboard.press('Enter');
  check('Enter on the header opens it again', await header.getAttribute('aria-expanded') === 'true' && await plainPage.locator('#views-body').getAttribute('hidden') === null);
  await pressHeader();
  const closed = await header.getAttribute('aria-expanded');
  await plainPage.locator('#views-body').evaluate((body) => body.dispatchEvent(new Event('beforematch')));
  check('find in page opens a closed one (its beforematch)', closed === 'false' && await header.getAttribute('aria-expanded') === 'true' && await plainPage.locator('#views-body').getAttribute('hidden') === null);
  await plainPage.context().close();
}

// A multi-line field in plain HTML (decisions/0042): a text area with its own box and no grip, growing a
// line at a time from 3 lines to 10 and then scrolling, its first line where an input's text sits, and its
// label's mark ending on the box's top edge (#50).
export async function multiLineChecks({ url, browser, errors, check, axCheck, engine }) {
  const prose = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  prose.on('pageerror', (e) => errors.push(String(e)));
  await prose.goto(url);
  await prose.evaluate(() => document.fonts.ready);
  const area = prose.getByRole('textbox', { name: 'Note' });
  const shape = await area.evaluate((el) => {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight);
    const control = parseFloat(cs.getPropertyValue('--datum-control-height'));
    const heights = [];
    for (let lines = 1; lines <= 12; lines += 1) {
      el.value = Array.from({ length: lines }, (_, i) => `Line ${i + 1}`).join('\n');
      heights.push(el.getBoundingClientRect().height);
    }
    const scrolls = el.scrollHeight > el.clientHeight;
    el.value = '';
    el.style.setProperty('--datum-textarea-rows', '1');
    const one = el.getBoundingClientRect().height;
    el.style.removeProperty('--datum-textarea-rows');
    return { lh, control, resize: cs.resize, heights: heights.map(Math.round), scrolls, one, empty: el.getBoundingClientRect().height,
      description: document.getElementById(el.getAttribute('aria-describedby')).textContent };
  });
  const rise = shape.heights.slice(3, 10).map((h, i) => h - shape.heights[i + 2]);
  check('a text area keeps 3 lines empty, grows a line at a time to 10, then scrolls, with no resize grip',
    shape.resize === 'none' && Math.round(shape.empty) === shape.control + 2 * shape.lh && rise.every((d) => d === shape.lh)
      && shape.heights[9] === shape.heights[11] && shape.heights[9] === shape.control + 9 * shape.lh && shape.scrolls, JSON.stringify(shape));
  check('one line of it is exactly one control tall', shape.one === shape.control, `${shape.one} ${shape.control}`);
  check('its hint is its description', shape.description.startsWith('Plain text'), shape.description);
  const mark = await prose.evaluate(() => {
    const button = document.querySelector('[aria-controls="note-help"]');
    const b = button.getBoundingClientRect();
    const box = document.getElementById('place-note').getBoundingClientRect();
    const label = document.querySelector('label[for="place-note"]').getBoundingClientRect();
    return { hitToBox: Math.round((box.top - b.bottom) * 100) / 100, offLabel: b.left >= label.right - 0.5 };
  });
  check("the label's mark ends on the box's top edge, and starts at the label's end", mark.hitToBox >= 0 && mark.hitToBox <= 0.5 && mark.offLabel, JSON.stringify(mark));
  // A segmented control's shown legend with a mark (#247): hung over the choice as over a field, and the group is
  // named by the legend's text alone, in Chromium's own accessibility tree.
  const legend = await prose.evaluate(() => {
    const button = document.querySelector('[aria-controls="quality-help"]');
    const b = button.getBoundingClientRect();
    const box = button.closest('fieldset').querySelector('.datum-segmented').getBoundingClientRect();
    return { hitToBox: Math.round((box.top - b.bottom) * 100) / 100, hit: b.height };
  });
  let groupName = null;
  if (engine === 'chromium') {
    const session = await prose.context().newCDPSession(prose);
    await session.send('DOM.enable');
    const { root } = await session.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'fieldset[aria-labelledby="quality-label"]' });
    groupName = nodeId ? (await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).nodes[0]?.name?.value : null;
  }
  check("a segmented control's legend mark ends on the choice's top edge", legend.hitToBox >= 0 && legend.hitToBox <= 0.5 && legend.hit === 24, JSON.stringify(legend));
  axCheck("a segmented control's group is named by the legend's text", groupName === 'Quality', String(groupName));
  await prose.context().close();
}
