// The checks of the status bar's button, its progress and its message slot (decisions/0037) in a real browser, run by
// apps/workbench/scripts/interact.mjs against a running dev server. They are one sequence, on one bar. Its helpers
// come from there, so every check prints and counts as the others do.
export default async function statusBarChecks({ hash, check, open }) {
  {
    const page = await open(hash({ page: 'components', theme: 'light' }));
    const live = page.locator('[data-statusbar-live]');
    await live.scrollIntoViewIfNeeded();
    const review = live.locator('.datum-statusbar-button').first();
    const next = live.locator('.datum-statusbar-button').nth(1);
    const more = live.getByRole('button', { name: 'Check one more' });
    const region = live.locator('.datum-statusbar-message [role="status"]');
    check('status message: its live region is in the page, empty, with no action, before anything is said',
      (await region.count()) === 1 && (await region.textContent()) === '' && (await live.getByRole('button', { name: 'Undo' }).count()) === 0);

    // 8, 9, 10, 11 and 12 of 12: one digit more at ten, and nothing moves.
    const measure = async () => ({ width: (await review.boundingBox()).width, next: (await next.boundingBox()).x, text: await review.locator('.datum-statusbar-button-count > :last-child').textContent() });
    const sizes = [await measure()];
    for (let i = 0; i < 4; i++) {
      await more.click();
      sizes.push(await measure());
    }
    const spreadOf = (values) => Math.max(...values) - Math.min(...values);
    check('status-bar button: its width and its neighbour are the same at every count',
      spreadOf(sizes.map((m) => m.width)) <= 0.01 && spreadOf(sizes.map((m) => m.next)) <= 0.01 && sizes[0].text === '8 of 12 checked' && sizes[4].text === '12 of 12 checked',
      JSON.stringify(sizes));
    check('status-bar button: the count is in its accessible name', (await live.getByRole('button', { name: 'Review R2 12 of 12 checked', exact: true }).count()) === 1);
    const inside = await review.evaluate((el) => ({
      roles: el.querySelectorAll('[role]').length,
      blocks: [...el.querySelectorAll('*')].filter((child) => child.tagName !== 'SPAN').length,
      track: el.querySelector('.datum-progress-track').getAttribute('aria-hidden'),
      trackWidth: el.querySelector('.datum-progress-track').getBoundingClientRect().width,
      rail: getComputedStyle(el.querySelector('.datum-progress-track')).backgroundImage.includes('gradient'),
      height: el.getBoundingClientRect().height,
    }));
    check('status-bar button: only spans inside it, no role, a 48px track hidden from assistive technology, on a rail',
      inside.roles === 0 && inside.blocks === 0 && inside.track === 'true' && inside.trackWidth === 48 && inside.rail && inside.height === 24, JSON.stringify(inside));

    // At rest the line is under the label only, in the control-boundary colour; hover gives it the text's.
    const look = () => review.evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--datum-line-control)';
      el.parentElement.append(probe);
      const control = getComputedStyle(probe).color;
      probe.remove();
      const label = getComputedStyle(el.querySelector('.datum-statusbar-button-label'));
      const edge = getComputedStyle(el, '::after');
      return {
        control, line: label.textDecorationLine, colour: label.textDecorationColor, text: label.color,
        count: getComputedStyle(el.querySelector('.datum-statusbar-button-count')).textDecorationLine,
        edge: edge.content === 'none' ? null : { width: edge.borderBottomWidth, bottom: edge.bottom, shadow: edge.boxShadow },
        expanded: el.getAttribute('aria-expanded'), focused: document.activeElement === el,
      };
    });
    await page.mouse.move(0, 0);
    const rest = await look();
    check('status-bar button: at rest a line in the control-boundary colour is under the label only, and there is no edge',
      rest.line === 'underline' && rest.colour === rest.control && rest.count === 'none' && rest.edge === null && rest.expanded === 'false', JSON.stringify(rest));
    await review.hover();
    const hovered = await look();
    check('status-bar button: hover does not rest on its surface, the line takes the text colour', hovered.colour === hovered.text && hovered.colour !== hovered.control, JSON.stringify(hovered));
    await page.mouse.move(0, 0);

    // Open by keyboard: expanded, the edge in place of the line, inside the ring while focus is on it.
    await more.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const reached = await look();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const dialog = page.getByRole('dialog', { name: 'Review R2' });
    check('status-bar button: Tab reaches it and Enter opens its popover', reached.focused && (await dialog.count()) === 1, JSON.stringify(reached));
    // Focus is in the popover now, so the edge is on the block end.
    const opened = await look();
    check('status-bar button: open is expanded, with a 1px border on the block end in place of the line',
      opened.expanded === 'true' && opened.line === 'none' && opened.edge?.width === '1px' && opened.edge.bottom === '0px' && opened.edge.shadow === 'none', JSON.stringify(opened));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const closed = await look();
    check('status-bar button: Escape closes it and returns focus', closed.expanded === 'false' && closed.focused && closed.line === 'underline', JSON.stringify(closed));
    await page.context().close();

    // Open and focused, as a button that opens a panel is: the edge moves in, to show inside the ring.
    const comp = await open(hash({ page: 'compositions', theme: 'light' }));
    const problems = comp.locator('.wb-diagram-workspace .datum-statusbar .datum-statusbar-button').first();
    await problems.scrollIntoViewIfNeeded();
    await problems.focus();
    await comp.keyboard.press('Shift');
    const both = await problems.evaluate((el) => ({ expanded: el.getAttribute('aria-expanded'), ring: getComputedStyle(el).outlineWidth, bottom: getComputedStyle(el, '::after').bottom, visible: el.matches(':focus-visible') }));
    check('status-bar button: open and focused keeps its edge, 2px in, inside the ring', both.expanded === 'true' && both.visible && both.ring === '2px' && both.bottom === '2px', JSON.stringify(both));
    // It closes its panel and says so, with Undo; Undo puts the panel back and focus goes to the message.
    await comp.keyboard.press('Enter');
    await comp.waitForTimeout(300);
    const bar = comp.locator('.wb-diagram-workspace .datum-statusbar');
    const said = await bar.locator('[role="status"]').textContent();
    const undo = bar.getByRole('button', { name: 'Undo' });
    const placed = await bar.evaluate((el) => {
      const status = el.querySelector('[role="status"]');
      const action = el.querySelector('.datum-statusbar-message > .datum-statusbar-button');
      return { outside: !!action && !status.contains(action), expanded: el.querySelector('.datum-statusbar-button').getAttribute('aria-expanded') };
    });
    check('status message: the bar says what its button did, and offers Undo outside the live region',
      said === 'Hid Problems' && (await undo.count()) === 1 && placed.outside && placed.expanded === 'false', `${said} ${JSON.stringify(placed)}`);
    await undo.focus();
    await comp.keyboard.press('Enter');
    await comp.waitForTimeout(300);
    const after = await bar.evaluate((el) => ({
      said: el.querySelector('[role="status"]').textContent, undo: !!el.querySelector('.datum-statusbar-message > .datum-statusbar-button'),
      focus: document.activeElement === el.querySelector('[role="status"]'), expanded: el.querySelector('.datum-statusbar-button').getAttribute('aria-expanded'),
    }));
    check('status message: Undo is replaced by the next message, and focus moves to it, not to the body',
      after.said === 'Undone' && !after.undo && after.focus && after.expanded === 'true', JSON.stringify(after));
    await comp.context().close();

    // A long message is never cut: it takes a row and wraps. Its action is whole and inside the bar.
    // The same at touch density, where a row is still 24px.
    const touch = await open(hash({ page: 'components', theme: 'dark', density: 'touch' }), { viewport: { width: 1024, height: 900 } });
    const rows = (page) => page.evaluate(() => {
      const read = (bar) => {
        const text = bar.querySelector('.datum-statusbar-message-text');
        const action = bar.querySelector('.datum-statusbar-message > .datum-statusbar-button');
        const b = bar.getBoundingClientRect();
        const a = action.getBoundingClientRect();
        return {
          height: b.height, lines: text.getBoundingClientRect().height / 24, cut: text.scrollWidth > text.clientWidth || getComputedStyle(text).textOverflow === 'ellipsis',
          whole: action.scrollWidth <= action.clientWidth && a.height === 24, inside: [...bar.children].every((c) => c.getBoundingClientRect().right <= b.right + 0.5 && c.getBoundingClientRect().left >= b.left - 0.5),
          items: [...new Set([...bar.children].map((c) => c.getBoundingClientRect().height % 24))],
        };
      };
      return {
        long: read(document.querySelector('[data-statusbar-long]')), narrow: read(document.querySelector('[data-statusbar-narrow] .datum-statusbar')),
        heights: [...new Set([...document.querySelectorAll('.datum-statusbar-button:not(.datum-menubar-end *)')].map((b) => b.getBoundingClientRect().height))],
      };
    });
    const cut = await rows(touch);
    check('status message: a long message wraps and is not cut, and its action is whole, inside the bar', !cut.long.cut && cut.long.lines > 1 && cut.long.whole && cut.long.inside, JSON.stringify(cut.long));
    check('status bar: wrapped, every item and the bar are multiples of 24px, with nothing outside it',
      cut.narrow.height > 24 && cut.narrow.height % 24 === 0 && cut.narrow.items.join() === '0' && cut.narrow.inside && !cut.narrow.cut && cut.narrow.whole
      && cut.long.height % 24 === 0 && cut.long.items.join() === '0', JSON.stringify(cut));
    // A tone's shape is in the first line's middle, and every line of the words is clear of it (#98).
    const toned = await touch.evaluate(() => {
      const text = document.querySelector('[data-statusbar-tone] .datum-statusbar-message-text');
      const shape = getComputedStyle(text, '::before');
      const box = text.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents(text);
      const lines = [...words.getClientRects()];
      const end = box.left + parseFloat(shape.insetInlineStart) + parseFloat(shape.width);
      return { lines: box.height / 24, clear: Math.min(...lines.map((l) => l.left)) - end, middle: parseFloat(shape.top) + parseFloat(shape.height) / 2,
        same: shape.backgroundColor === getComputedStyle(text).color, cut: text.scrollWidth > text.clientWidth };
    });
    check('status message: a tone has its shape on the first line, and a long message wraps clear of it',
      toned.lines > 1 && Math.abs(toned.clear - 4) <= 0.5 && toned.middle === 12 && toned.same && !toned.cut, JSON.stringify(toned));
    check('status-bar button: 24px at touch density too', cut.heights.length === 1 && cut.heights[0] === 24, JSON.stringify(cut.heights));

    // The reserved value: "9 of 12 checked" and "10 of 12 checked" end their tracks at the same place.
    const ends = await touch.evaluate(() => [...document.querySelectorAll('[data-inline-progress] .datum-progress')]
      .filter((el) => el.querySelector('.datum-progress-value-sizer')?.textContent === '12 of 12 checked')
      .map((el) => ({ track: el.querySelector('.datum-progress-track').getBoundingClientRect().right - el.getBoundingClientRect().left, width: el.querySelector('.datum-progress-value').getBoundingClientRect().width })));
    check('inline progress: a reserved value has one width at 9 and at 10, and the track ends in one place',
      ends.length === 2 && Math.abs(ends[0].track - ends[1].track) <= 0.01 && Math.abs(ends[0].width - ends[1].width) <= 0.01, JSON.stringify(ends));
    // Unavailable: announced, in the Tab order when the page leaves it there, and its rail is the decorative line.
    const off = await touch.evaluate(() => {
      const button = [...document.querySelectorAll('[data-statusbar-matrix] .datum-statusbar-button[aria-disabled="true"]')].find((b) => b.querySelector('.datum-progress-track'));
      const probe = document.createElement('span');
      probe.style.color = 'var(--datum-line-divider)';
      button.parentElement.append(probe);
      const divider = getComputedStyle(probe).color;
      probe.remove();
      return { rail: getComputedStyle(button.querySelector('.datum-progress-track')).backgroundImage.includes(divider), disabled: button.disabled, divider };
    });
    check('status-bar button: unavailable keeps it enabled for focus, and its rail is the decorative line', off.rail && off.disabled === false, JSON.stringify(off));
    await touch.context().close();

    // At 320px (1280 at 400%) the bars reflow: nothing is cut and nothing is wider than its bar.
    const small = await open(hash({ page: 'components', theme: 'light' }), { viewport: { width: 320, height: 700 } });
    const reflow = await rows(small);
    check('status bar: at 320px a long message wraps on its own row, whole, in 24px rows',
      !reflow.long.cut && reflow.long.whole && reflow.long.inside && reflow.long.height % 24 === 0 && !reflow.narrow.cut && reflow.narrow.inside && reflow.narrow.height % 24 === 0, JSON.stringify(reflow));
    await small.context().close();
  }
}
