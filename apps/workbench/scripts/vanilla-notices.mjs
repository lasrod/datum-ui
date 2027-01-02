// Plain-HTML checks of the notice, the consequence popover and the status bar, run by vanilla.mjs in its order (#390).
import { resolve } from 'node:path';

// The consequence popover in plain HTML. Informing: under the checkbox, no focus taken, F6 to Undo and
// back ahead of the notice, closed by the next key; Undo puts the change back.
export async function consequencePopoverChecks({ page, check, axCheck, axOf, engine, args }) {
  await page.waitForSelector('#notice[data-open]');
  const box = page.locator('#buildings');
  const before = await axOf('#informing-said');
  axCheck("an informing consequence's live region is in the accessibility tree before it opens", before.role === 'status' && !before.ignored, JSON.stringify(before));
  // WebKit focuses no checkbox on a click, as Safari on macOS does not (#63): there it is turned over by Space,
  // with the focus on it, so F6, Tab and the next key start from it in every engine.
  const click = async () => {
    if (engine === 'webkit') { await box.focus(); await page.keyboard.press('Space'); } else await box.click();
  };
  await click();
  await page.waitForFunction(() => document.getElementById('informing-said').textContent !== '');
  const shown = await page.evaluate(() => {
    const pop = document.getElementById('informing').getBoundingClientRect();
    const label = document.getElementById('buildings').closest('label').getBoundingClientRect();
    const panel = document.querySelector('.overlay.datum-panel').getBoundingClientRect();
    return { focus: document.activeElement.id, gap: pop.top - label.bottom, start: pop.left - label.left,
      inStart: pop.left - panel.left, inEnd: panel.right - pop.right, width: pop.width };
  });
  // Start-aligned where its own width fits inside its region, the panel; where it does not, moved back
  // inside it, 8px from its end (decisions/0036, D15).
  check('an informing consequence opens under the checkbox, 4px clear, without taking focus, start-aligned or moved back 8px inside its panel',
    shown.focus === 'buildings' && Math.abs(shown.gap - 4) <= 1 && shown.inStart >= 7.5 && shown.inEnd >= 7.5
      && (Math.abs(shown.start) <= 1 || Math.abs(shown.inEnd - 8) <= 1), JSON.stringify(shown));
  await page.keyboard.press('F6');
  check('F6 goes to its Undo before the notice', await page.evaluate(() => document.activeElement.textContent === 'Undo'));
  await page.keyboard.press('F6');
  const back = await page.evaluate(() => ({ focus: document.activeElement.id, open: document.getElementById('informing').hasAttribute('data-open') }));
  check('F6 again goes back, and it stays open', back.focus === 'buildings' && back.open, JSON.stringify(back));
  await page.keyboard.press('Shift');
  const held = await page.evaluate(() => document.getElementById('informing').hasAttribute('data-open'));
  await page.keyboard.press('a');
  const gone = await page.evaluate(() => document.getElementById('informing').hasAttribute('data-open'));
  check('a modifier alone does not close it; the next key does', held && !gone, `${held} ${gone}`);
  await click();
  await click();
  await page.waitForSelector('#informing[data-open]');
  await page.keyboard.press('F6');
  await page.keyboard.press('Enter');
  const undone = await page.evaluate(() => ({ checked: document.getElementById('buildings').checked, open: document.getElementById('informing').hasAttribute('data-open'), focus: document.activeElement.id }));
  check('Undo puts it back, closes, and returns focus', undone.checked && !undone.open && undone.focus === 'buildings', JSON.stringify(undone));
  // Tab and Shift+Tab from Undo go back where F6 came from, and close it.
  for (const key of ['Tab', 'Shift+Tab']) {
    await click();
    await page.waitForSelector('#informing[data-open]');
    await page.keyboard.press('F6');
    await page.keyboard.press(key);
    const left = await page.evaluate(() => ({ focus: document.activeElement.id, open: document.getElementById('informing').hasAttribute('data-open') }));
    check(`${key} from Undo goes back to the checkbox, and closes it`, left.focus === 'buildings' && !left.open, JSON.stringify(left));
    await click();
  }
  // Closed, the region keeps the message a moment, then lets it go.
  await click();
  await page.waitForFunction(() => document.getElementById('informing-said').textContent !== '');
  await page.keyboard.press('Escape');
  const kept = await page.locator('#informing-said').textContent();
  await page.waitForTimeout(5200);
  const cleared = await page.locator('#informing-said').textContent();
  check('a closed message stays in its region a moment, then is cleared', kept !== '' && cleared === '', `${kept} | ${cleared}`);
  await click();
  await page.keyboard.press('Escape');

  // The menu by keyboard: one Tab stop, focus on its first item, arrows move, Space turns a checkbox
  // item over, Enter chooses.
  const options = page.getByRole('button', { name: 'Options' });
  await options.focus();
  // The popover's toggle event, which puts focus on the first item, comes a task later.
  const openMenu = async () => {
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('layers-menu').contains(document.activeElement));
  };
  await openMenu();
  // A menu button from its attributes alone (decisions/0070): the chevron after the label, and the open press.
  await page.waitForTimeout(200); // the background's transition
  const menuButton = await options.evaluate((el) => {
    const chevron = getComputedStyle(el, '::before');
    return { expanded: el.getAttribute('aria-expanded'), chevron: chevron.content, order: chevron.order,
      open: getComputedStyle(el).backgroundColor, pressed: getComputedStyle(el).getPropertyValue('--datum-surface-pressed').trim() };
  });
  const pressedColour = await page.evaluate((value) => { const probe = document.createElement('i'); probe.style.color = value; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, menuButton.pressed);
  check('plain HTML menu button: aria-expanded follows the menu, the chevron is drawn last, and the open button is pressed',
    menuButton.expanded === 'true' && menuButton.chevron === '""' && menuButton.order === '1' && menuButton.open === pressedColour, JSON.stringify({ ...menuButton, pressedColour }));
  const first = await page.evaluate(() => ({ focus: document.activeElement.textContent, stops: [...document.querySelectorAll('#layers-menu [tabindex="0"]')].length }));
  await page.keyboard.press('ArrowDown');
  const moved = await page.evaluate(() => ({ focus: document.activeElement.textContent, stops: [...document.querySelectorAll('#layers-menu [tabindex="0"]')].map((el) => el.textContent) }));
  check('a menu opens on its first item, and the arrows move its one Tab stop', first.focus === 'Show labels' && first.stops === 1 && moved.focus === 'Show grid' && moved.stops.join() === 'Show grid', JSON.stringify({ first, moved }));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  const end = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Home');
  await page.keyboard.press(' ');
  await page.waitForTimeout(50);
  const turned = await page.evaluate(() => ({ checked: document.querySelector('#layers-menu [role="menuitemcheckbox"]').getAttribute('aria-checked'), open: document.getElementById('layers-menu').matches(':popover-open'), focus: document.activeElement.textContent }));
  check('End and Home reach the ends; Space turns a checkbox item over and closes the menu', end === 'Clear layers…' && turned.checked === 'false' && !turned.open && turned.focus === 'Options', JSON.stringify({ end, turned }));
  await openMenu();
  await page.keyboard.press(' ');
  await page.waitForTimeout(50);

  // Confirming: a non-modal dialog under the menu's trigger, starting on the action; Tab stays between
  // its two buttons; Escape is Cancel and returns focus to the trigger.
  await openMenu();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const asked = await page.evaluate(() => {
    const d = document.getElementById('confirming');
    const r = d.getBoundingClientRect();
    const o = document.querySelector('[popovertarget="layers-menu"]').getBoundingClientRect();
    const p = document.querySelector('.overlay.datum-panel').getBoundingClientRect();
    return { open: d.open, modal: d.matches(':modal'), focus: document.activeElement.textContent, gap: r.top - o.bottom,
      width: r.width, room: p.width - 16, inStart: r.left - p.left, inEnd: p.right - r.right };
  });
  // Options is at the end of its region, the panel, which is narrower than the question: it moves back
  // inside and narrows to the panel, 8px in on each side (decisions/0036, D15).
  check('Enter on a menu item asks: a non-modal dialog under the trigger, inside its panel and narrowed to it, starting on its action',
    asked.open && !asked.modal && asked.focus === 'Reset' && Math.abs(asked.gap - 4) <= 1 && Math.abs(asked.inEnd - 8) <= 1 && asked.inStart >= 7.5
      && asked.width <= asked.room + 0.5, JSON.stringify(asked));
  await page.keyboard.press('Tab');
  const one = await page.evaluate(() => document.activeElement.textContent);
  await page.keyboard.press('Tab');
  const two = await page.evaluate(() => document.activeElement.textContent);
  check('Tab stays between its two buttons', one === 'Cancel' && two === 'Reset', `${one} ${two}`);
  if (args.out) await page.screenshot({ path: resolve(args.out, 'vanilla-confirming.png') });
  await page.keyboard.press('Escape');
  const cancelled = await page.evaluate(() => ({ open: document.getElementById('confirming').open, focus: document.activeElement.textContent }));
  check('Escape is Cancel, and focus goes back to the trigger', !cancelled.open && cancelled.focus === 'Options', JSON.stringify(cancelled));
  // A click outside that comes without a press, and focus moving out, are Cancel too.
  for (const [how, act] of [['a click without a press', 'click'], ['focus moving out', 'focus']]) {
    await openMenu();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(50);
    await page.evaluate((a) => document.getElementById('alt')[a](), act);
    const out = await page.evaluate(() => document.getElementById('confirming').open);
    check(`${how} outside is Cancel`, !out);
    await options.focus();
  }
}

// The notice in plain HTML: in the page before its text, no focus taken, F6 in and back, Escape.
export async function noticeChecks({ url, page, check }) {
  // A fresh load, before the notice's second is up.
  const fresh = await page.context().newPage();
  await fresh.goto(url, { waitUntil: 'domcontentloaded' });
  const empty = await fresh.evaluate(() => {
    const n = document.getElementById('notice');
    return n.hasAttribute('data-open') ? 'already open' : n.querySelector('[role="status"]').textContent;
  });
  await fresh.close();
  check("a notice's live region is in the page, empty, before it opens", empty === '', empty);
  const field = page.locator('#alt');
  await field.focus();
  await page.waitForSelector('#notice[data-open]');
  const arrived = await page.evaluate(() => {
    const n = document.getElementById('notice');
    const r = n.getBoundingClientRect();
    const sources = document.querySelector('.overlay.sources').getBoundingClientRect();
    return { focus: document.activeElement.id, shadow: getComputedStyle(n).boxShadow, border: getComputedStyle(n).borderTopStyle,
      inside: r.right <= innerWidth && r.bottom <= innerHeight, clear: r.bottom <= sources.top };
  });
  check('a notice arrives without taking focus, above the sources, with a boundary and a shadow',
    arrived.focus === 'alt' && arrived.shadow.includes('16px') && arrived.border === 'solid' && arrived.inside && arrived.clear, JSON.stringify(arrived));
  await page.keyboard.press('F6');
  check('F6 moves to the notice', await page.evaluate(() => document.activeElement.textContent === 'Not now'));
  await page.keyboard.press('F6');
  check('F6 again goes back', await page.evaluate(() => document.activeElement.id === 'alt'));
  await page.keyboard.press('F6');
  await page.keyboard.press('Escape');
  const closed = await page.evaluate(() => ({ open: document.getElementById('notice').hasAttribute('data-open'), focus: document.activeElement.id }));
  check('Escape closes the notice and returns focus', !closed.open && closed.focus === 'alt', JSON.stringify(closed));
}

// --- The status bar: buttons, progress and the message slot, with the page's own script ---
export async function statusBarChecks({ url, page, check, axCheck, axOf }) {
  const fresh = await page.context().newPage();
  await fresh.goto(url, { waitUntil: 'domcontentloaded' });
  const empty = await fresh.evaluate(() => ({ text: document.getElementById('status-message').textContent, action: !!document.querySelector('.datum-statusbar-message > .datum-statusbar-button') }));
  await fresh.close();
  const region = await axOf('#status-message');
  check("a status bar's message region is empty, with no action, before anything is said", empty.text === '' && !empty.action, JSON.stringify(empty));
  axCheck("a status bar's message region is in the accessibility tree before anything is said", region.role === 'status' && !region.ignored, JSON.stringify(region));
  const bar = () => page.evaluate(() => {
    const el = document.getElementById('statusbar');
    const tilesButton = document.getElementById('tiles-button');
    const text = document.getElementById('status-message');
    const action = el.querySelector('.datum-statusbar-message > .datum-statusbar-button');
    const warning = document.getElementById('offline-button');
    return {
      height: el.getBoundingClientRect().height, bottom: innerHeight - el.getBoundingClientRect().bottom,
      clear: Math.min(...[...document.querySelectorAll('.overlay.sources, .overlay.bottom')].map((o) => el.getBoundingClientRect().top - o.getBoundingClientRect().bottom)),
      buttons: [...el.querySelectorAll('.datum-statusbar-button')].map((b) => b.getBoundingClientRect().height),
      width: tilesButton.getBoundingClientRect().width, count: document.getElementById('tiles-count').textContent,
      track: tilesButton.querySelector('.datum-progress-track').getAttribute('aria-hidden'), roles: tilesButton.querySelectorAll('[role]').length,
      expanded: tilesButton.getAttribute('aria-expanded'), said: text.textContent, nodes: text.children.length,
      action: action ? { text: action.textContent, outside: !text.contains(action) } : null,
      glyph: getComputedStyle(warning, '::before').content !== 'none', focus: document.activeElement.id || document.activeElement.textContent.trim(),
    };
  });
  const rest = await bar();
  check('a status bar is 24px on the bottom edge, its buttons 24px, and the overlays stand 12px clear of it',
    rest.height === 24 && rest.bottom === 0 && rest.buttons.every((h) => h === 24) && rest.clear === 12, JSON.stringify(rest));
  check("a status-bar button's count is in its name, its track is hidden with no role, and a tone draws its glyph inside",
    (await page.getByRole('button', { name: 'Tiles 182 of 240 loaded', exact: true }).count()) === 1 && rest.track === 'true' && rest.roles === 0 && rest.glyph
    && (await page.getByRole('button', { name: '1 source offline', exact: true }).count()) === 1, JSON.stringify(rest));
  await page.locator('#tiles-button').focus();
  await page.keyboard.press('Enter');
  // The popover's toggle event, which sets aria-expanded, is queued after the change.
  await page.waitForTimeout(100);
  const opened = await bar();
  const arrived = await page.evaluate(async () => {
    const count = document.getElementById('tiles-count');
    const at = () => count.getAnimations().map((a) => a.effect.getComputedTiming().duration).join();
    const first = at();
    document.getElementById('tiles-more').click();
    return { first, then: at() };
  });
  check('a count that changes has the arrival mark, and had none at first (decisions/0099)', arrived.first === '' && arrived.then === '480', JSON.stringify(arrived));
  await page.waitForTimeout(100);
  const loaded = await bar();
  check('a status-bar button is expanded while its popover is open, and takes focus back', opened.expanded === 'true' && loaded.expanded === 'false' && loaded.focus === 'tiles-button', JSON.stringify({ opened: opened.expanded, loaded }));
  check('the count changes and the button keeps its width', loaded.count === '202 of 240 loaded' && Math.abs(loaded.width - rest.width) <= 0.01, `${rest.width} ${loaded.width}`);
  check('the message is said as one new element, with Undo outside the live region',
    loaded.said === 'Loaded 20 tiles' && loaded.nodes === 1 && loaded.action?.text === 'Undo' && loaded.action.outside, JSON.stringify(loaded));
  await page.locator('.datum-statusbar-message > .datum-statusbar-button').focus();
  await page.keyboard.press('Enter');
  const undone = await bar();
  check('Undo puts the count back, is replaced by the next message, and focus moves to the message',
    undone.count === '182 of 240 loaded' && undone.said === 'Undone' && undone.action === null && undone.focus === 'status-message', JSON.stringify(undone));
  const quiet = await page.evaluate(() => document.getElementById('status-message').getAttribute('aria-live'));
  await page.locator('#tiles-button').click();
  await page.locator('#tiles-more').click();
  const live = await page.evaluate(() => document.getElementById('status-message').getAttribute('aria-live'));
  check('the message focus moves to is not said by the region as well (aria-live off), and the next one is',
    quiet === 'off' && live === null, JSON.stringify({ quiet, live }));
}

// The notice and a press (#54): a press holds back only what the pointer causes. Keyboard focus during
// a press still lifts it; a modifier alone measures nothing; a press whose release never reaches the
// page ends when the window loses focus.
export async function heldNoticeChecks({ url, browser, errors, check }) {
  const held = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  held.on('pageerror', (e) => errors.push(String(e)));
  await held.goto(url);
  await held.waitForSelector('#notice[data-open]');
  await held.evaluate(() => document.fonts.ready);
  const lifted = () => held.evaluate(() => document.getElementById('notice').hasAttribute('data-lift'));
  await held.evaluate(() => {
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.querySelector('[aria-controls="ground-help"]').focus();
  });
  await held.keyboard.press('Tab');
  const during = { focus: await held.evaluate(() => document.activeElement.id), lifted: await lifted() };
  check('during a press, Tab to the field the notice covers still lifts it', during.focus === 'alt' && during.lifted, JSON.stringify(during));
  await held.evaluate(() => document.getElementById('alt').blur());
  const kept = await lifted();
  await held.keyboard.press('Shift');
  const shifted = await lifted();
  check('and the press holds it while focus leaves by script, and Shift alone measures nothing', kept && shifted, JSON.stringify({ kept, shifted }));
  await held.evaluate(() => dispatchEvent(new Event('blur')));
  await held.waitForTimeout(50);
  check('a press lost without a release ends when the window loses focus, and it rests', !(await lifted()));
  await held.context().close();
}

// The notice in a short window (#54). A Tab walk through the page at 640 by 400 and at 320 by 256 meets
// no control the notice hides entirely: there it sits low, with room to rise clear. Each point of a 9 by
// 9 grid over the focused control that is in the window is tested for the notice on top.
export async function shortWindowNoticeChecks({ url, browser, errors, check }) {
  const short = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  short.on('pageerror', (e) => errors.push(String(e)));
  const coverage = () => short.evaluate(() => {
    const el = document.activeElement;
    const notice = document.getElementById('notice');
    const r = el.getBoundingClientRect();
    let under = 0;
    let shown = 0;
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) {
      const x = r.left + (r.width * (i + 0.5)) / 9;
      const y = r.top + (r.height * (j + 0.5)) / 9;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      shown += 1;
      const top = document.elementFromPoint(x, y);
      if (top && notice.contains(top)) under += 1;
    }
    const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40);
    return { name, under, shown, body: el === document.body, inside: notice.contains(el), lift: notice.style.getPropertyValue('--datum-notice-lift') || '0' };
  });
  const walk = async () => {
    // From the top: Firefox starts the next Tab where the focus last was, blurred or not, so the selection is put
    // at the page's start, which every engine starts from (#63).
    await short.evaluate(() => {
      for (const e of document.querySelectorAll('[data-walked]')) e.removeAttribute('data-walked');
      document.activeElement?.blur?.();
      getSelection().collapse(document.body, 0);
    });
    const hidden = [];
    let stops = 0;
    for (let k = 0; k < 80; k += 1) {
      await short.keyboard.press('Tab');
      // WebKit scrolls the focused control into view a frame or more after the key (#63), and the notice follows
      // it: measured once the control has kept its box for three frames, or 1s.
      await short.evaluate(() => new Promise((done) => {
        const until = performance.now() + 1000;
        let last = '';
        let same = 0;
        const look = () => {
          const box = JSON.stringify(document.activeElement.getBoundingClientRect());
          same = box === last ? same + 1 : 0;
          last = box;
          if (same >= 3 || performance.now() > until) done();
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }));
      const again = await short.evaluate(() => { const e = document.activeElement; if (e.hasAttribute('data-walked')) return true; e.setAttribute('data-walked', ''); return false; });
      if (again) break;
      const c = await coverage();
      if (c.body || c.inside) continue;
      stops += 1;
      if (c.under > 0 && c.under === c.shown) hidden.push(c);
    }
    return { stops, hidden };
  };
  await short.goto(url);
  await short.waitForSelector('#notice[data-open]');
  await short.evaluate(() => document.fonts.ready);
  const at640 = await walk();
  check('at 640 by 400 a Tab walk meets no control the notice hides entirely', at640.stops > 15 && at640.hidden.length === 0, JSON.stringify(at640));
  await short.setViewportSize({ width: 320, height: 256 });
  const at320 = await walk();
  check('at 320 by 256 a Tab walk meets no control the notice hides entirely', at320.stops > 15 && at320.hidden.length === 0, JSON.stringify(at320));
  await short.evaluate(() => document.activeElement?.blur?.());
  const fits = await short.evaluate(() => { const n = document.getElementById('notice').getBoundingClientRect(); return { top: Math.round(n.top), bottom: Math.round(n.bottom) }; });
  check('at 320 by 256 all of the notice is in the window', fits.top >= 0 && fits.bottom <= 256, JSON.stringify(fits));

  // The cap: with the notice held high, at its offset before the short-window rule, it covers 1px of
  // Options at rest, and the lift that fits would cover all of it, so Tab there leaves it at rest.
  await short.setViewportSize({ width: 640, height: 400 });
  await short.evaluate(() => {
    document.getElementById('notice').style.setProperty('--datum-notice-offset', 'calc(12rem + 48px)');
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Options').id = 'short-options';
  });
  // A press on the empty map, then Tab: Options is the page's first Tab stop.
  await short.mouse.click(5, 300);
  await short.keyboard.press('Tab');
  // The 1px it covers is measured from the two boxes: the 9 by 9 grid samples no point in so thin a strip, and
  // Chromium and WebKit hit the notice a pixel above its box where Firefox does not (#63).
  const seen = { ...(await coverage()), ...(await short.evaluate(() => {
    const n = document.getElementById('notice').getBoundingClientRect();
    const o = document.activeElement.getBoundingClientRect();
    return { focused: document.activeElement.id === 'short-options', overlap: Math.min(n.bottom, o.bottom) - Math.max(n.top, o.top), height: o.height };
  })) };
  check('in a short window, Tab to a control the capped lift would hide leaves the notice where it covers less', seen.focused && seen.overlap > 0 && seen.overlap < seen.height && seen.under < 81 && !(await short.evaluate(() => document.getElementById('notice').hasAttribute('data-lift'))), JSON.stringify(seen));
  await short.context().close();
}

// The consequence popover bounded down by its region too (decisions/0036, D16), with CSS anchor positioning
// alone. A test style moves the panel: its checkbox to its foot, the panel no taller than its header, and
// the panel to the window's foot. The page's own placement is unchanged.
export async function boundedPopoverChecks({ url, browser, errors, check }) {
  const moved = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  // Its console errors count with the first page's, in the last check.
  moved.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  moved.on('pageerror', (e) => errors.push(String(e)));
  const at = (style) => moved.evaluate(async (css) => {
    document.getElementById('d16-test')?.remove();
    const tag = Object.assign(document.createElement('style'), { id: 'd16-test', textContent: css });
    document.head.append(tag);
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, style);
  const geometry = (id, anchor) => moved.evaluate(([i, a]) => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
    return { pop: r(document.getElementById(i)), anchor: r(document.querySelector(a)), panel: r(document.querySelector('.overlay.datum-panel')), vh: innerHeight };
  }, [id, anchor]);
  await moved.goto(url);
  await moved.waitForLoadState('networkidle');
  // The checkbox at the panel's foot, with the window's foot far below: above it, inside the panel.
  await at('.overlay.datum-panel > .datum-panel-body { padding-block-start: 240px !important } .overlay.datum-panel { block-size: 400px !important; inset-block-end: auto !important }');
  await moved.locator('#buildings').evaluate((el) => el.click());
  await moved.waitForSelector('#informing[data-open]');
  const foot = await geometry('informing', 'label:has(#buildings)');
  check('plain HTML: a consequence whose control is at its region\'s foot goes above it, 4px clear, inside the region, though the window has room below',
    Math.abs(foot.anchor.top - 4 - foot.pop.bottom) <= 1 && foot.pop.top >= foot.panel.top + 7.5 && foot.vh - 12 - (foot.anchor.bottom + 4) > foot.pop.bottom - foot.pop.top, JSON.stringify(foot));
  // Its control moved up, open, to where below fits again. Which side is the browser's choice (it may keep
  // the position that last fitted, or go back below), so only what DATUM sets is asserted: inside the
  // region, 4px clear of its control, on either side (D16).
  await at('.overlay.datum-panel > .datum-panel-body { padding-block-start: 140px !important } .overlay.datum-panel { block-size: 400px !important; inset-block-end: auto !important }');
  await moved.waitForTimeout(100);
  const kept = await geometry('informing', 'label:has(#buildings)');
  const keptAbove = Math.abs(kept.anchor.top - 4 - kept.pop.bottom) <= 1;
  const keptBelow = Math.abs(kept.pop.top - kept.anchor.bottom - 4) <= 1;
  check('plain HTML: its control moved to where below fits again, it is inside the region, 4px clear of its control, on either side',
    (keptAbove || keptBelow) && kept.pop.top >= kept.panel.top + 7.5 && kept.pop.bottom <= kept.panel.bottom - 7.5, JSON.stringify({ ...kept, side: keptAbove ? 'above' : keptBelow ? 'below' : 'neither' }));
  await moved.keyboard.press('Escape');
  // A panel no taller than its header: the question fits on neither side inside it, so the window decides,
  // below, across the panel's foot; at the window's foot, above, across its top. The panel clips what no longer
  // fits in it, as a short region does, so that the page never scrolls and moves the region from where it is put.
  const ask = async () => {
    await moved.getByRole('button', { name: 'Options' }).focus();
    await moved.keyboard.press('Enter');
    await moved.waitForFunction(() => document.getElementById('layers-menu').contains(document.activeElement));
    const menu = await geometry('layers-menu', '[popovertarget="layers-menu"]');
    await moved.keyboard.press('ArrowDown');
    await moved.keyboard.press('ArrowDown');
    await moved.keyboard.press('Enter');
    await moved.waitForFunction(() => document.getElementById('confirming').open);
    return { menu, ...(await geometry('confirming', '[popovertarget="layers-menu"]')) };
  };
  // The menu itself: 4px from its trigger, ending at the trigger's end, and inside the window.
  const menuAt = ({ menu: m }, side) => (side === 'below' ? Math.abs(m.pop.top - m.anchor.bottom - 4) : Math.abs(m.anchor.top - 4 - m.pop.bottom)) <= 1
    && Math.abs(m.pop.right - m.anchor.right) <= 1 && m.pop.top >= 0 && m.pop.bottom <= m.vh;
  await at('.overlay.datum-panel { block-size: 100px !important; overflow: hidden !important; inset-block-end: auto !important }');
  const below = await ask();
  await moved.keyboard.press('Escape');
  check('plain HTML: the options menu opens 4px under its trigger', menuAt(below, 'below'), JSON.stringify(below.menu));
  check('plain HTML: in a region too short for it, the window decides: below, 4px clear, across the region\'s foot',
    Math.abs(below.pop.top - below.anchor.bottom - 4) <= 1 && below.pop.bottom > below.panel.bottom && below.pop.bottom <= below.vh - 12 + 0.5 && below.pop.right <= below.panel.right - 7.5, JSON.stringify({ ...below, menu: undefined }));
  await at('.overlay.datum-panel { block-size: 100px !important; overflow: hidden !important; inset-block: auto 12px !important }');
  const above = await ask();
  await moved.keyboard.press('Escape');
  check('plain HTML: at the window\'s foot, the options menu opens 4px above its trigger', menuAt(above, 'above'), JSON.stringify(above.menu));
  check('plain HTML: in a short region at the window\'s foot, above, 4px clear, across the region\'s top',
    Math.abs(above.anchor.top - 4 - above.pop.bottom) <= 1 && above.pop.top < above.panel.top && above.pop.top >= 12 - 0.5 && above.pop.right <= above.panel.right - 7.5, JSON.stringify({ ...above, menu: undefined }));
  await moved.context().close();
}
