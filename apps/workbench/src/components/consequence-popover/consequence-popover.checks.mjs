// The ConsequencePopover's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function consequencePopoverChecks({ hash, check, open, active }) {
  // Consequence popover: informing with Undo, confirming after a menu command, and the menu's help
  {
    const page = await open(hash({ page: 'components' }));
    const live = page.locator('[data-help-demo="live"]');
    await live.scrollIntoViewIfNeeded();
    const box = live.getByRole('checkbox', { name: 'Show hidden nodes' });
    const inform = page.locator('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
    const isOpen = (loc) => loc.evaluate((el) => el.hasAttribute('data-open'));
    // Space on the focused box, not a click: WebKit focuses no checkbox on a click, as Safari does not, and what is
    // checked here is that the popover leaves the focus on its control, and F6 between them (#63).
    const toggle = async () => {
      await box.focus();
      await page.keyboard.press('Space');
    };
    await toggle();
    const shown = await page.evaluate(() => {
      const pop = document.querySelector('.datum-consequence[data-mode="inform"]:not(.wb-static-consequence)');
      const row = document.querySelector('[data-help-demo="live"] .wb-help-demo-row');
      const p = pop.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      return { open: pop.hasAttribute('data-open'), said: pop.querySelector('[role="status"]').textContent, gap: Math.round(p.top - r.bottom), start: Math.round(p.left - r.left),
        focus: document.activeElement?.getAttribute('type'), border: getComputedStyle(pop).borderTopStyle, shadow: getComputedStyle(pop).boxShadow };
    });
    check('consequence: informing opens under its control, start-aligned, 4px clear, without taking focus',
      shown.open && shown.said === 'Hidden nodes are no longer exported.' && shown.gap === 4 && shown.start === 0 && shown.focus === 'checkbox' && shown.border === 'solid' && shown.shadow === 'none', JSON.stringify(shown));
    await page.keyboard.press('F6');
    check('consequence: F6 moves to its Undo', (await active(page)) === 'Undo', await active(page));
    await page.keyboard.press('F6');
    check('consequence: F6 again goes back, and it stays open', await box.evaluate((el) => el === document.activeElement) && await isOpen(inform));
    await page.keyboard.press('Shift');
    const held = await isOpen(inform);
    await page.keyboard.press('ArrowDown');
    check('consequence: a modifier alone leaves it; the next key closes it', held && !(await isOpen(inform)));
    await toggle();
    await toggle();
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(50);
    check('consequence: a wheel closes it', !(await isOpen(inform)));
    await toggle();
    await toggle();
    await page.keyboard.press('F6');
    await page.keyboard.press('Enter');
    const undone = await live.evaluate((host) => ({ checked: host.querySelector('input[type="checkbox"]').checked, said: host.querySelector('.wb-help-demo-panel > .datum-meta').textContent }));
    check('consequence: Undo puts it back, closes, and focus returns to the checkbox',
      undone.checked && undone.said.endsWith('undone') && !(await isOpen(inform)) && await box.evaluate((el) => el === document.activeElement), JSON.stringify(undone));

    // A menu item's help: a mark at the item's end, its text in a tooltip beside the menu.
    const wall = live.getByRole('button', { name: 'Wall 3' });
    await wall.click();
    const item = page.locator('.datum-popover').getByRole('menuitem', { name: 'Detach from template' });
    await item.hover();
    // Up to 2 s, as timeAfterMove allows: WebKit's timers and frames run slower headless, and showed it at 510 ms
    // for a 300 ms delay that Chromium meets at 330 ms (#63).
    await page.waitForFunction(() => [...document.querySelectorAll('.datum-tooltip')].some((t) => t.textContent.includes('template')), null, { timeout: 2000 }).catch(() => {});
    const help = await page.evaluate(() => {
      const tip = [...document.querySelectorAll('.datum-tooltip')].find((t) => t.textContent.includes('template'));
      const live = '.datum-popover:not(.wb-static-overlay)';
      const menu = document.querySelector(`${live} .datum-menu`).getBoundingClientRect();
      const mark = document.querySelector(`${live} .datum-menu-item-help`).getBoundingClientRect();
      const row = document.querySelector(`${live} .datum-menu-item-help`).closest('.datum-menu-item').getBoundingClientRect();
      return { tip: tip ? tip.textContent : null, beside: tip ? Math.round(tip.getBoundingClientRect().left - menu.right) : null, markEnd: Math.round(row.right - mark.right) };
    });
    check("menu: an item's help shows beside the menu after 300 ms, its mark at the item's end", /^Warning:\u00a0Later changes/.test(help.tip ?? '') && help.beside >= 0 && help.beside <= 8 && help.markEnd <= 16, JSON.stringify(help));
    check("menu: the item's help is its description", (await item.getAttribute('aria-describedby')) !== null
      && (await item.evaluate((el) => el.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent).join(' '))).includes('Later changes'));

    // Confirming: under the menu's trigger once the menu has gone, on its action, Tab between two.
    await item.click();
    const confirm = page.getByRole('dialog', { name: /Detach Wall 3 from its template/ });
    await confirm.waitFor();
    await page.waitForTimeout(50);
    const asked = await page.evaluate(() => {
      const d = document.querySelector('.datum-consequence[data-mode="confirm"]:not(.wb-static-consequence)').getBoundingClientRect();
      const t = [...document.querySelectorAll('[data-help-demo="live"] .datum-button')].find((b) => b.textContent === 'Wall 3').getBoundingClientRect();
      return { gap: Math.round(d.top - t.bottom), start: Math.round(d.left - t.left), focus: document.activeElement?.textContent };
    });
    check('consequence: confirming opens under the menu trigger, on its action', asked.gap === 4 && asked.start === 0 && asked.focus === 'Detach', JSON.stringify(asked));
    await page.keyboard.press('Tab');
    const one = await active(page);
    await page.keyboard.press('Tab');
    check('consequence: Tab stays between its two buttons', one === 'Cancel' && (await active(page)) === 'Detach', `${one} ${await active(page)}`);
    // It follows its control when the page scrolls, and does not close.
    const before = await confirm.boundingBox();
    // On the page, not on the popover: it is in a portal, outside what scrolls.
    const onPage = await live.locator('.datum-property-grid').boundingBox();
    await page.mouse.move(onPage.x + 10, onPage.y + 10);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(200);
    const after = await confirm.boundingBox();
    const moved = await wall.boundingBox();
    check('consequence: confirming follows its control on a scroll, and stays open', Math.abs((before.y - after.y) - 120) <= 2 && Math.abs(after.y - (moved.y + moved.height + 4)) <= 1, `${before.y} -> ${after.y}`);
    await page.keyboard.press('Escape');
    const cancelled = await live.evaluate((host) => host.querySelector('.wb-help-demo-panel > .datum-meta').textContent);
    check('consequence: Escape is Cancel, and focus returns to the trigger', cancelled.endsWith('cancelled') && await wall.evaluate((el) => el === document.activeElement), cancelled);

    // After a context menu command, at the point it was asked for.
    const board = live.locator('.wb-help-demo-board');
    const bb = await board.boundingBox();
    await page.mouse.click(bb.x + 40, bb.y + 10, { button: 'right' });
    await page.locator('.datum-popover').getByRole('menuitem', { name: 'Hide G3' }).click();
    await page.waitForTimeout(50);
    const point = await inform.evaluate((el) => ({ open: el.hasAttribute('data-open'), said: el.textContent, ...el.getBoundingClientRect().toJSON() }));
    check('consequence: after a context menu command it opens at the point it was asked for',
      point.open && point.said.includes('G3 is hidden') && Math.abs(point.left - (bb.x + 40)) <= 1 && Math.abs(point.top - (bb.y + 14)) <= 1, JSON.stringify(point));
    await page.context().close();
  }

  // Consequence popover inside its anchor's region (#53, decisions/0036 D15)
  /** The open, live confirming popover, its anchor's region, its buttons and focus, in client pixels. */
  // Waits until the open popover has kept its box for five frames, or 2s. It moves when a ResizeObserver
  // reports its region's new size, which WebKit delivers later than Chromium does (#63): a fixed wait read it
  // mid-way there.
  const popoverStill = (page) => page.evaluate(() => new Promise((done) => {
    const until = performance.now() + 2000;
    let last = '';
    let same = 0;
    const look = () => {
      const pop = document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)');
      const box = pop ? JSON.stringify(pop.getBoundingClientRect()) : '';
      same = box === last ? same + 1 : 0;
      last = box;
      if (same >= 5 || performance.now() > until) done();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }));
  const regionGeometry = `(regionSelector) => {
    const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width }; };
    const pop = document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)');
    const region = document.querySelector(regionSelector);
    if (!pop || !region) return null;
    const buttons = [...pop.querySelectorAll('.datum-button')].map((b) => {
      const box = r(b);
      const hit = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
      return { label: b.textContent, inside: box.left >= r(pop).left && box.right <= r(pop).right && box.bottom <= r(pop).bottom && box.bottom <= innerHeight, reachable: !!hit && b.contains(hit) };
    });
    return { pop: r(pop), region: r(region), buttons, focus: document.activeElement?.textContent, vh: innerHeight };
  }`;
  {
    for (const settings of [{}, { density: 'touch', locale: 'ja' }]) {
      const tag = settings.density ? ' (touch, Japanese)' : '';
      const page = await open(hash({ page: 'components', ...settings }));
      for (const at of ['end', 'narrow', 'foot', 'short']) {
        const frame = page.locator(`[data-region-demo="${at}"]`);
        // In the middle of the window, so the window has room below and above: what bounds it is the region.
        await frame.evaluate((f) => f.scrollIntoView({ block: 'center' }));
        const drawn = await frame.evaluate((f) => f.querySelector('.wb-region-consequence').getBoundingClientRect().toJSON());
        const anchor = frame.locator('.wb-region-anchored :is(.datum-panel-actions, .datum-panel-footer) > .datum-button');
        // Pressed by keyboard: WebKit focuses no button on a click, as Safari does not, so the focus would stay on the
        // last region's control, which the popover then keeps clear of and gives the focus back to (#63).
        await anchor.focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(100);
        const g = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
        const a = await anchor.boundingBox();
        const inside = g.pop.left >= g.region.left + 7.5 && g.pop.right <= g.region.right - 7.5;
        // Down, inside the region too (D16): 8px from its top and foot.
        const insideDown = g.pop.top >= g.region.top + 7.5 && g.pop.bottom <= g.region.bottom - 7.5;
        const gap = Math.round(g.pop.top - (a.y + a.height));
        const gapAbove = Math.round(a.y - g.pop.bottom);
        const same = Math.abs(g.pop.left - drawn.left) <= 1 && Math.abs(g.pop.top - drawn.top) <= 1 && Math.abs(g.pop.width - drawn.width) <= 1;
        // Room below in the window, which the rule before D16 would have used.
        const windowRoomBelow = g.vh - 12 - (a.y + a.height + 4) >= g.pop.bottom - g.pop.top;
        if (at === 'end') {
          check(`consequence region${tag}: at its region's end edge it moves back inside, 8px from the end, 4px under its control, where the specimen draws it`,
            inside && insideDown && Math.abs(g.region.right - 8 - g.pop.right) <= 1 && gap === 4 && same, JSON.stringify({ ...g, gap, drawn }));
        } else if (at === 'narrow') {
          check(`consequence region${tag}: in a 14rem region it is no wider than the region less 8px each side, and its buttons are inside it and reachable`,
            inside && insideDown && g.pop.width <= g.region.width - 16 + 0.5 && g.buttons.every((b) => b.inside && b.reachable) && same, JSON.stringify({ ...g, drawn }));
        } else if (at === 'foot') {
          check(`consequence region${tag}: its control in a bar at its region's foot, it goes above it, 4px clear, inside the region, though the window has room below, where the specimen draws it`,
            inside && insideDown && gapAbove === 4 && windowRoomBelow && g.buttons.every((b) => b.reachable) && same, JSON.stringify({ ...g, gapAbove, windowRoomBelow, drawn }));
        } else {
          check(`consequence region${tag}: in a region too short for it on either side, the window decides: below, 4px clear, across the region's foot, where the specimen draws it`,
            inside && gap === 4 && g.pop.bottom > g.region.bottom && g.pop.bottom <= g.vh - 12 + 0.5 && g.buttons.every((b) => b.reachable) && same, JSON.stringify({ ...g, gap, drawn }));
        }
        if (at === 'foot') {
          // Above, inside the region. The region shrinks under it, too short for it on either side of its
          // control, while the window has room on both: the window decides, and its step starts below, so it
          // does not keep the side the region chose and cross the region's top over what is above it.
          await page.evaluate(() => {
            const style = document.createElement('style');
            style.id = 'wb-check-shrink';
            style.textContent = '[data-region-demo="foot"] .wb-region-anchored .datum-panel-body { min-block-size: 0 !important; block-size: 0; padding-block: 0; overflow: hidden; }';
            document.head.append(style);
          });
          await popoverStill(page);
          const k = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
          const ka = await anchor.boundingBox();
          const height = k.pop.bottom - k.pop.top;
          const regionTooShort = ka.y - 4 - height < k.region.top + 8 && ka.y + ka.height + 4 + height > k.region.bottom - 8;
          const windowBoth = ka.y - 4 - height >= 12 && ka.y + ka.height + 4 + height <= k.vh - 12;
          check(`consequence region${tag}: above inside its region, which then shrinks too short for it on either side while the window has room on both, the window decides from below: below, 4px clear, across the region's foot`,
            regionTooShort && windowBoth && Math.round(k.pop.top - (ka.y + ka.height)) === 4 && k.pop.bottom > k.region.bottom && k.focus === g.focus,
            JSON.stringify({ ...k, anchor: ka, regionTooShort, windowBoth }));
          await page.evaluate(() => document.getElementById('wb-check-shrink')?.remove());
          await popoverStill(page);
          const kb = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
          const kba = await anchor.boundingBox();
          check(`consequence region${tag}: the region tall enough again, it is above its control inside the region again, 4px clear`,
            Math.round(kba.y - kb.pop.bottom) === 4 && kb.pop.top >= kb.region.top + 7.5 && kb.pop.bottom <= kb.region.bottom - 7.5, JSON.stringify({ ...kb, anchor: kba.y }));
          // It follows its control through a scroll, still above it inside the region; scrolled so that the
          // region's part in view is too short above the control, the window decides, below.
          const panel = await frame.locator('.wb-region-anchored').boundingBox();
          const body = await frame.locator('.wb-region-anchored .datum-panel-body').boundingBox();
          await page.mouse.move(body.x + 10, body.y + 10);
          await page.mouse.wheel(0, 40);
          await page.waitForTimeout(200);
          const s1 = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
          const a1 = await anchor.boundingBox();
          check(`consequence region${tag}: scrolled, it stays open, above its control, 4px clear, inside the region`,
            !!s1 && Math.round(a1.y - s1.pop.bottom) === 4 && s1.pop.top >= Math.max(12, s1.region.top + 8) - 0.5, JSON.stringify({ ...s1, anchor: a1.y }));
          // Scroll until the control is just under the window's top: the region's part in view is short.
          await page.mouse.wheel(0, Math.round(a1.y - 40));
          await page.waitForTimeout(200);
          const s2 = await page.evaluate(`(${regionGeometry})('[data-region-demo="${at}"] .wb-region-anchored')`);
          const a2 = await anchor.boundingBox();
          check(`consequence region${tag}: scrolled until the region's part in view is too short above its control, the window decides: below, 4px clear, across the region's foot`,
            !!s2 && Math.round(s2.pop.top - (a2.y + a2.height)) === 4 && s2.pop.bottom > s2.region.bottom && s2.focus === g.focus, JSON.stringify({ ...s2, anchor: a2.y, panel: panel.y }));
          await frame.evaluate((f) => f.scrollIntoView({ block: 'center' }));
          await page.waitForTimeout(100);
        }
        // Focus and keys are unchanged: on the action, Tab between the two, Escape is Cancel and returns focus.
        const start = g.focus;
        await page.keyboard.press('Tab');
        const one = await active(page);
        await page.keyboard.press('Tab');
        const two = await active(page);
        await page.keyboard.press('Escape');
        const back = await anchor.evaluate((el) => el === document.activeElement);
        const open = await page.evaluate(() => !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]:not(.wb-static-consequence)'));
        const said = await frame.locator('[role="status"]').textContent();
        check(`consequence region${tag} (${at}): it starts on its action, Tab stays between the two, Escape is Cancel and focus returns`,
          start === two && one !== two && back && !open && said.length > 0, JSON.stringify({ start, one, two, back, open, said }));
      }
      await page.context().close();
    }

    // The composition: Cancel review at the end of the diagram's bar asks inside the diagram, not over Details.
    for (const width of [1600, 1024]) {
      const page = await open(hash({ page: 'compositions' }), { viewport: { width, height: 1000 } });
      const ws = page.locator('.wb-diagram-workspace');
      await ws.scrollIntoViewIfNeeded();
      const cancel = ws.locator('.wb-diagram-bar-end .datum-button');
      await cancel.click();
      await page.waitForTimeout(100);
      const g = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
      const details = await ws.locator('.datum-workspace-dock[data-dock="end"]').boundingBox();
      const a = await cancel.boundingBox();
      const problems = await ws.locator('.datum-workspace-dock[data-dock="bottom"]').boundingBox();
      check(`consequence region: in the Diagram workspace at ${width}px, Cancel review asks inside the diagram, 8px from its end, clear of Details and of Problems below`,
        g && g.pop.left >= g.region.left + 7.5 && Math.abs(g.region.right - 8 - g.pop.right) <= 1 && g.pop.right < details.x && Math.round(g.pop.top - (a.y + a.height)) === 4
          && g.pop.bottom <= g.region.bottom - 7.5 && g.pop.bottom < problems.y && g.focus === 'Cancel review',
        JSON.stringify({ ...g, details: details.x, problems: problems.y }));
      // It follows its control through a resize, still inside.
      await page.setViewportSize({ width: width - 200, height: 1000 });
      await page.waitForTimeout(200);
      const after = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
      const moved = await cancel.boundingBox();
      check(`consequence region: at ${width - 200}px after a resize it stays open, under its control and inside the diagram`,
        after && after.pop.right <= after.region.right - 7.5 && after.pop.left >= after.region.left + 7.5 && Math.abs(after.pop.top - (moved.y + moved.height + 4)) <= 1,
        JSON.stringify(after));
      await page.keyboard.press('Enter');
      const done = await page.evaluate(() => ({ open: !!document.querySelector('.datum-consequence[data-mode="confirm"][data-open]'), said: document.querySelector('.wb-diagram-workspace .datum-statusbar')?.textContent ?? '' }));
      check('consequence region: Enter answers it, focus returns to Cancel review, and the status bar says nothing is behind it',
        !done.open && done.said.includes('Cancel review') && await cancel.evaluate((el) => el === document.activeElement), JSON.stringify(done));
      await page.context().close();
    }

    // Down (D16), in the Diagram workspace: with Problems at its largest, the diagram is at its shortest and
    // the question still fits under Cancel review inside it. Then, with the window made so short that little
    // of the diagram is in it under the bar, it follows its control and the window decides: above, across the
    // diagram's top.
    {
      const page = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
      const ws = page.locator('.wb-diagram-workspace');
      await ws.locator('[role="separator"][data-dock="bottom"]').focus();
      await page.keyboard.press('End');
      const cancel = ws.locator('.wb-diagram-bar-end .datum-button');
      await cancel.click();
      // Firefox can move the page by 1px a moment after Problems has grown, and the question follows a frame later: it is
      // read once it stands where it should, or as it is after a second.
      let g, problems, a;
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(100);
        g = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
        problems = await ws.locator('.datum-workspace-dock[data-dock="bottom"]').boundingBox();
        a = await cancel.boundingBox();
        if (g && Math.round(g.pop.top - (a.y + a.height)) === 4) break;
      }
      check('consequence region: with Problems at its largest, Cancel review still asks under its control inside the diagram, clear of Problems',
        g && Math.round(g.pop.top - (a.y + a.height)) === 4 && g.pop.bottom <= g.region.bottom - 7.5 && g.pop.bottom < problems.y, JSON.stringify({ ...g, problems: problems.y }));
      // Asked again with the workspace lower in the window, then the window shortened under it.
      await page.keyboard.press('Escape');
      // The workspace 260px down the window, whatever scrolls the page.
      await ws.evaluate((w) => {
        w.scrollIntoView({ block: 'start' });
        let n = w.parentElement;
        while (n && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement;
        (n ?? document.scrollingElement).scrollTop -= 260 - w.getBoundingClientRect().top;
      });
      await page.waitForTimeout(100);
      const wsTop = (await ws.boundingBox()).y;
      check('consequence region: set-up, the Diagram workspace is 260px down the window, with room above it for the question',
        Math.abs(wsTop - 260) <= 1, `${wsTop}`);
      await cancel.evaluate((el) => el.click());
      await page.waitForTimeout(150);
      const low = await cancel.boundingBox();
      await page.setViewportSize({ width: 1600, height: Math.round(low.y + low.height + 60) });
      await page.waitForTimeout(250);
      const s = await page.evaluate(`(${regionGeometry})('.wb-diagram-workspace .datum-workspace-centre')`);
      const moved = await cancel.boundingBox();
      check("consequence region: in a window too short for it under Cancel review, it stays open, and the window decides: above, 4px clear, across the diagram's top",
        !!s && Math.round(moved.y - s.pop.bottom) === 4 && s.pop.top < s.region.top && s.pop.top >= 12 - 0.5 && s.focus === 'Cancel review',
        JSON.stringify({ ...s, anchor: moved.y, before: low.y }));
      await page.keyboard.press('Escape');
      await page.context().close();
    }
  }
}
