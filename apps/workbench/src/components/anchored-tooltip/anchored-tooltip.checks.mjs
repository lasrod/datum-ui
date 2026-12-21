// The AnchoredTooltip's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function anchoredTooltipChecks({ hash, check, open, timeAfterMove }) {
  // A definition on a canvas: a tooltip at a rectangle, its timing, and what closes it
  {
    const page = await open(hash({ page: 'compositions' }));
    const frame = page.locator('.wb-diagram-workspace');
    await frame.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const canvas = frame.locator('.wb-diagram[role=tree]');
    const node = (ident) => canvas.locator(`[role=treeitem][aria-label*=" ${ident}"]`).first();
    const term = () => canvas.getAttribute('data-term');
    const tip = () => page.evaluate(() => {
      const el = document.querySelector('[role=tooltip]');
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, text: el.textContent, theme: el.getAttribute('data-datum-theme') };
    });
    // The terms on a node's first statement line, found as the pointer finds them: where the canvas
    // says a term is under it. The line is the identifier's line plus half a line down, at the zoom.
    const termsOn = async (ident) => {
      const b = await node(ident).boundingBox();
      const zoom = b.width / 240;
      const y = b.y + (8 + 16 + 10) * zoom;
      const found = [];
      for (let x = b.x + 4; x < b.x + b.width - 4; x += 1) {
        await page.mouse.move(x, y);
        // Read after a frame: WebKit can mark the term under the pointer a frame after the move, so a read at once
        // gives the term one move late, and its edge 1px off (#63).
        const id = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())))
          .then(() => term());
        const last = found[found.length - 1];
        if (id && last?.id === id) last.right = x;
        else if (id) found.push({ id, left: x, right: x, y, lineBottom: b.y + (8 + 16 + 20) * zoom, lineTop: b.y + (8 + 16) * zoom });
      }
      await page.mouse.move(b.x + b.width + 40, y);
      return { found, zoom };
    };
    const { found: g3 } = await termsOn('G3');
    check('definitions: G3\'s first line has its terms under the pointer, as the line boxes of the text', g3.length >= 2 && g3[0].id === 'g3:0', JSON.stringify(g3.map((t) => [t.id, Math.round(t.left), Math.round(t.right)])));
    const [hazard, unintended] = g3;
    await page.waitForTimeout(400);

    // Opens after the delay the product set (300 ms), below the term, start-aligned, 4px clear.
    await page.mouse.move(hazard.left + 6, hazard.y);
    await page.waitForTimeout(200);
    const early = await tip();
    await page.waitForTimeout(250);
    let t = await tip();
    check('definitions: none before the delay, then the definition, after 300 ms', early === null && t?.text?.startsWith('A potential source of harm'), JSON.stringify({ early, t }));
    check('definitions: below the term\'s line box, start-aligned with the term, 4px clear',
      t && Math.abs(t.left - hazard.left) <= 1.5 && Math.abs(t.top - (hazard.lineBottom + 4)) <= 1.5, JSON.stringify({ t, hazard }));
    check('definitions: plain text on the tooltip surface, through the overlay root', await page.evaluate(() => document.querySelector('[role=tooltip]')?.matches('.datum-tooltip[data-datum]')) === true);
    const hovered = await canvas.evaluate((el) => el.dataset.term);
    check('definitions: the term under the pointer is drawn hovered', hovered === 'g3:0', hovered);

    // It does not follow the pointer, and it stays while the pointer crosses to it and rests on it.
    await page.mouse.move(hazard.right - 2, hazard.y);
    const same = await tip();
    await page.mouse.move(t.left + 20, (t.top + t.bottom) / 2, { steps: 4 });
    await page.waitForTimeout(600);
    const kept = await tip();
    // The way down to it crosses the statement's next line, and a term there does not take over.
    check('definitions: it does not follow the pointer along the term, and stays while the pointer crosses to it and rests on it (WCAG 1.4.13)',
      same && Math.abs(same.left - t.left) < 0.5 && kept?.text === t.text && Math.abs(kept.top - t.top) < 0.5, JSON.stringify({ same, kept }));
    const left = await timeAfterMove(page, '[role=tooltip]', false, t.right + 300, t.bottom + 200);
    check('definitions: it closes 200 ms after the pointer leaves it', left !== null && left >= 190 && left < 2000, `${left} ms`);

    // Within 300 ms of one closing, the next opens at once.
    await page.mouse.move(unintended.left + 6, unintended.y);
    await page.waitForTimeout(60);
    t = await tip();
    check('definitions: within 300 ms of one closing, the next term\'s opens at once', t?.text?.startsWith('Braking that the driver'), JSON.stringify(t));
    // While one is open, another term takes over when it closes, 200 ms later.
    await page.mouse.move(hazard.left + 6, hazard.y);
    await page.waitForTimeout(100);
    const still = await tip();
    await page.waitForTimeout(160);
    t = await tip();
    check('definitions: while one is open, another term takes over after the close delay', still?.text?.startsWith('Braking that') && t?.text?.startsWith('A potential source of harm'), JSON.stringify({ still: still?.text, t: t?.text }));

    // Escape dismisses it without moving focus, and the canvas keeps its own Escape for later.
    await canvas.focus();
    const before = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    await page.evaluate(() => document.addEventListener('keydown', () => { document.body.dataset.heard = 'yes'; }, { once: true }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(50);
    const after = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    check('definitions: that Escape goes no further, so a dialog that held the term would stay', await page.evaluate(() => document.body.dataset.heard) === undefined);
    check('definitions: Escape dismisses it, and focus stays where it was', (await tip()) === null && before === after && after === 'Assurance diagram', `${before} → ${after}`);
    await page.mouse.move(hazard.left + 9, hazard.y);
    await page.waitForTimeout(500);
    check('definitions: dismissed, it stays closed while the pointer stays on that term', (await tip()) === null);

    // A press, a wheel, a window blur close it.
    const reopen = async () => {
      await page.mouse.move(hazard.left - 30, hazard.y + 200);
      await page.waitForTimeout(400);
      await page.mouse.move(hazard.left + 6, hazard.y);
      await page.waitForTimeout(400);
      return (await tip()) !== null;
    };
    let opened = await reopen();
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(50);
    check('definitions: a pointer press closes it', opened && (await tip()) === null);
    opened = await reopen();
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(50);
    check('definitions: a window blur closes it', opened && (await tip()) === null);
    opened = await reopen();
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(50);
    check('definitions: a wheel closes it', opened && (await tip()) === null);

    // The same text is in a panel: the details list the terms the selected node uses.
    const listed = await frame.locator('.wb-diagram-terms dt').allTextContents();
    check('definitions: never the only route: the node\'s details list its terms with their definitions',
      listed.includes('Hazard') && listed.includes('Mitigated') && (await frame.locator('.wb-diagram-terms dd').first().textContent()).length > 20, listed.join(', '));

    // Near the bottom of the viewport it goes above the term.
    const { found: again } = await termsOn('G3');
    const first = again[0];
    const viewport = page.viewportSize();
    await page.evaluate((dy) => document.querySelector('main').scrollBy(0, dy), first.lineBottom - (viewport.height - 24));
    const { found: low } = await termsOn('G3');
    await page.waitForTimeout(400);
    await page.mouse.move(low[0].left + 6, low[0].y);
    await page.waitForTimeout(400);
    t = await tip();
    check('definitions: where it does not fit below, it goes above the term, inside the viewport',
      t && t.bottom <= low[0].lineTop - 3 && t.top >= 0, JSON.stringify({ t, term: low[0] }));
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);

    // Far out, where only identifiers are drawn, there is no underline and no hit.
    await canvas.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('-');
    await page.waitForTimeout(200);
    const far = await node('G3').boundingBox();
    let any = null;
    for (let x = far.x; x < far.x + far.width; x += 2) {
      for (let y = far.y; y < far.y + far.height; y += 2) {
        await page.mouse.move(x, y);
        any = any ?? (await term());
      }
    }
    check('definitions: far out, where only identifiers are drawn, a term is not hit', any === null, `${any}, zoom ${(far.width / 240).toFixed(2)}`);
    await page.context().close();
  }
}
