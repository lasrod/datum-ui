// The Notice's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function noticeChecks({ hash, check, open, active }) {
  // Notice: arrives without focus, F6 in and back, Escape, and inside its corner
  {
    const page = await open(hash({ page: 'components', theme: 'light', density: 'touch' }));
    const live = page.locator('[data-notice-demo="live"]');
    await live.scrollIntoViewIfNeeded();
    const status = live.locator('.datum-notice [role="status"]');
    check('notice: its live region is in the page before it opens, and empty', (await status.count()) === 1 && (await status.textContent()) === '');
    await live.getByRole('button', { name: 'Arrive in 2 seconds' }).click();
    const name = live.getByRole('textbox', { name: 'Name' });
    await name.click();
    await page.keyboard.type(' renamed');
    await page.waitForSelector('[data-notice-demo="live"] .datum-notice[data-open]', { timeout: 4000 });
    await page.keyboard.type(' again');
    check('notice: typing goes on in the field as it arrives', (await name.inputValue()) === 'Target 2 renamed again' && await name.evaluate((el) => el === document.activeElement), await name.inputValue());
    check('notice: its message fills the region that was there', ((await status.textContent()) ?? '').startsWith('Route checker proposed P1'));
    const placed = await live.evaluate((host) => {
      const h = host.getBoundingClientRect();
      const n = host.querySelector('.datum-notice').getBoundingClientRect();
      return { end: Math.round(h.right - n.right), bottom: Math.round(h.bottom - n.bottom), shadow: getComputedStyle(host.querySelector('.datum-notice')).boxShadow };
    });
    check('notice: at the end corner of its host, 8px in, with its shadow', placed.end === 8 && placed.bottom === 8 && placed.shadow.includes('16px'), JSON.stringify(placed));
    await page.keyboard.press('F6');
    check('notice: F6 moves to its first action', (await active(page)) === 'Not now', await active(page));
    await page.keyboard.press('F6');
    check('notice: F6 again returns to the field', await name.evaluate((el) => el === document.activeElement), await active(page));
    await page.keyboard.press('F6');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    const after = await live.evaluate((host) => ({ open: host.querySelector('.datum-notice').hasAttribute('data-open'), said: host.querySelector('.datum-meta[role="status"]').textContent }));
    check('notice: Escape inside dismisses it and focus returns to the field', !after.open && await name.evaluate((el) => el === document.activeElement), JSON.stringify(after));
    await page.context().close();

    // F6 back to a control the page scrolled away from on the way in (#74): at 360px the page scrolls
    // sideways to the notice, and focus coming back must bring its control into view.
    {
      const narrow = await open(hash({ page: 'components' }), { viewport: { width: 360, height: 700 } });
      const host = narrow.locator('[data-notice-demo="live"]');
      await host.scrollIntoViewIfNeeded();
      const arrive = host.getByRole('button', { name: 'Arrive in 2 seconds' });
      await arrive.focus();
      await narrow.keyboard.press('Enter');
      await narrow.waitForSelector('[data-notice-demo="live"] .datum-notice[data-open]', { timeout: 4000 });
      await narrow.keyboard.press('F6');
      await narrow.keyboard.press('F6');
      const seen = await arrive.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { focused: el === document.activeElement, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
      });
      check('notice: F6 back at 360px brings the control it returns to into view (#74)',
        seen.focused && seen.left >= 0 && seen.right <= 360 && seen.top >= 0 && seen.bottom <= 700, JSON.stringify(seen));
      await narrow.context().close();
    }

    // In the Diagram workspace: inside the workspace above its status bar, at full width and narrow.
    for (const width of [1600, 720]) {
      const comp = await open(hash({ page: 'compositions' }), { viewport: { width, height: 1000 } });
      const ws = comp.locator('.wb-diagram-workspace');
      await ws.scrollIntoViewIfNeeded();
      await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
      const fit = await ws.evaluate((el) => {
        const w = el.getBoundingClientRect();
        const n = el.querySelector('.datum-notice').getBoundingClientRect();
        const bar = el.querySelector('.datum-statusbar').getBoundingClientRect();
        return { inside: n.left >= w.left && n.right <= w.right, aboveBar: Math.round(bar.top - n.bottom), width: Math.round(n.width) };
      });
      check(`notice (${width}px): inside the workspace, 8px above its status bar`, fit.inside && fit.aboveBar === 8, JSON.stringify(fit));
      if (width === 1600) {
        await comp.keyboard.press('F6');
        await comp.keyboard.press('Tab');
        await comp.keyboard.press('Enter');
        const viewed = await ws.evaluate((el) => ({ open: el.querySelector('.datum-notice').hasAttribute('data-open'), said: el.querySelector('.datum-statusbar').textContent }));
        check('notice: View in the workspace selects G2 and closes it', !viewed.open && viewed.said.includes('G2'), JSON.stringify(viewed));
      }
      await comp.context().close();
    }
  }

  // Notice: rests above a status bar that wraps to two rows (#72)
  {
    // At 640px, in Japanese at touch density, hiding Problems from the status bar puts a message with
    // Undo in it, and the bar wraps to a second row: the notice rests 8px above both.
    const comp = await open(hash({ page: 'compositions', locale: 'ja', density: 'touch' }), { viewport: { width: 640, height: 900 } });
    const ws = comp.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
    await ws.locator('.datum-statusbar button').first().click();
    await comp.waitForSelector('.wb-diagram-workspace .datum-statusbar-message button');
    const fit = await ws.evaluate((el) => {
      const n = el.querySelector('.datum-notice').getBoundingClientRect();
      const bar = el.querySelector('.datum-statusbar').getBoundingClientRect();
      return { bar: Math.round(bar.height), aboveBar: Math.round(bar.top - n.bottom) };
    });
    check('notice: rests 8px above a status bar that wraps to two rows (#72)', fit.bar === 48 && fit.aboveBar === 8, JSON.stringify(fit));
    await comp.context().close();
  }

  // Notice: rises clear of keyboard focus it covers, and rests again (#54, WCAG 2.4.11)
  {
    // In the Diagram workspace at 1600 by 1000, the Problems dock's Hide button is under the notice at
    // rest, and the dock's header does not scroll.
    const comp = await open(hash({ page: 'compositions' }), { viewport: { width: 1600, height: 1000 } });
    const ws = comp.locator('.wb-diagram-workspace');
    await ws.scrollIntoViewIfNeeded();
    await comp.waitForSelector('.wb-diagram-workspace .datum-notice[data-open]');
    const HIDE = '.wb-diagram-workspace .datum-workspace-tabs .datum-tabs-bar button[aria-label^="Hide"]';
    // How much of the focused element the notice covers, sampled on a 7 by 7 grid; and where the notice is.
    const cover = () => comp.evaluate(() => {
      const el = document.activeElement;
      const notice = document.querySelector('.wb-diagram-workspace .datum-notice');
      const r = el.getBoundingClientRect();
      const n = notice.getBoundingClientRect();
      const bar = document.querySelector('.wb-diagram-workspace > .datum-statusbar').getBoundingClientRect();
      let under = 0;
      for (let i = 0; i < 7; i += 1) for (let j = 0; j < 7; j += 1) {
        const top = document.elementFromPoint(r.left + (r.width * (i + 0.5)) / 7, r.top + (r.height * (j + 0.5)) / 7);
        if (top && notice.contains(top)) under += 1;
      }
      return {
        focused: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30), under: under / 49,
        lifted: notice.hasAttribute('data-lift'), gap: Math.round(r.top - n.bottom), aboveBar: Math.round(bar.top - n.bottom),
      };
    });
    // The Tab stop before it, then Tab: real keyboard focus.
    await comp.evaluate((selector) => {
      const target = document.querySelector(selector);
      const all = [...document.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
        .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
      all[all.indexOf(target) - 1].focus();
    }, HIDE);
    const before = await cover();
    check('notice rise: at rest while focus is on the Tab stop before Hide Problems', !before.lifted && before.aboveBar === 8, JSON.stringify(before));
    const atRest = await comp.evaluate((selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      const n = document.querySelector('.wb-diagram-workspace .datum-notice').getBoundingClientRect();
      return r.top < n.bottom && r.bottom > n.top && r.left < n.right && r.right > n.left;
    }, HIDE);
    check('notice rise: at rest it covers Hide Problems (the case of #54)', atRest);
    await comp.keyboard.press('Tab');
    const risen = await cover();
    check('notice rise: Tab to Hide Problems, and none of it is under the notice', risen.focused.startsWith('Hide') && risen.under === 0 && risen.lifted, JSON.stringify(risen));
    check('notice rise: its foot 8px above the focused control', risen.gap === 8, JSON.stringify(risen));
    const risenLift = await comp.evaluate(() => document.querySelector('.wb-diagram-workspace .datum-notice').style.getPropertyValue('--datum-notice-lift'));
    await comp.keyboard.press('F6');
    const inside = await comp.evaluate(() => ({ focused: document.activeElement.textContent.trim(), lifted: document.querySelector('.wb-diagram-workspace .datum-notice').hasAttribute('data-lift') }));
    check('notice rise: F6 into it keeps it risen', inside.lifted && inside.focused === 'Not now', JSON.stringify(inside));
    await comp.keyboard.press('F6');
    const back = await cover();
    check('notice rise: F6 back to Hide Problems, still risen and clear of it', back.focused.startsWith('Hide') && back.lifted && back.under === 0 && back.gap === 8, JSON.stringify(back));
    // The Problems list is under it at rest too, but already clear of it where it is: it does not move.
    await comp.keyboard.press('Tab');
    const next = await cover();
    const lift = () => comp.evaluate(() => document.querySelector('.wb-diagram-workspace .datum-notice').style.getPropertyValue('--datum-notice-lift'));
    const kept = await lift();
    check('notice rise: Tab on to the Problems list, covered at rest but already clear, and it stays where it is', next.lifted && next.under === 0 && next.gap >= 8 && kept === risenLift, `${kept} ${JSON.stringify(next)}`);
    await comp.keyboard.press('Shift+Tab');
    check('notice rise: and Shift+Tab back to Hide Problems does not move it either', (await lift()) === risenLift && (await cover()).gap === 8, await lift());
    await comp.keyboard.press('Shift+Tab');
    const rest = await cover();
    check('notice rise: Shift+Tab back, and it rests 8px above the status bar', !rest.lifted && rest.aboveBar === 8, JSON.stringify(rest));
    // A press on a control the risen notice uncovered lands there: it does not move under the pointer.
    // Risen for the Problems dock's separator, a click on Hide Problems hides the dock.
    const SEP = '.wb-diagram-workspace [role="separator"][aria-label="Resize Problems"]';
    await comp.evaluate((selector) => {
      const target = document.querySelector(selector);
      const all = [...document.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex]')]
        .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
      all[all.indexOf(target) - 1].focus();
    }, SEP);
    await comp.keyboard.press('Tab');
    const forSeparator = await lift();
    const problemsButton = comp.locator('.wb-diagram-workspace > .datum-statusbar button[aria-expanded]').first();
    const shown = await problemsButton.getAttribute('aria-expanded');
    await comp.locator(HIDE).click();
    const pressed = { lift: forSeparator, before: shown, after: await problemsButton.getAttribute('aria-expanded') };
    check('notice rise: risen for the separator, a click on Hide Problems reaches it and hides the dock', forSeparator !== '' && pressed.before === 'true' && pressed.after === 'false', JSON.stringify(pressed));
    await comp.context().close();
  }
}
