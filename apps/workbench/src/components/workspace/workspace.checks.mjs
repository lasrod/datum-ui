// The Workspace's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function workspaceChecks({ hash, check, open }) {
  // Three stacked views: a seam moves only the end of its view
  {
    const page = await open(hash({ page: 'components' }));
    const example = page.locator('.wb-example', { hasText: 'three stacked views' });
    await example.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const edges = () => example.evaluate((el) => Object.fromEntries([...el.querySelectorAll('.datum-workspace-stack-view')].map((view) => [view.dataset.view, view.getBoundingClientRect().toJSON()])));
    const before = await edges();
    const seam = await example.locator('.datum-workspace-stack > .datum-splitter[data-view="nav"]').boundingBox();
    await page.mouse.move(seam.x + seam.width / 2, seam.y + seam.height / 2);
    await page.mouse.down();
    await page.mouse.move(seam.x + seam.width / 2, seam.y + seam.height / 2 + 40, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const after = await edges();
    check('stacked dock: with three views, the second seam follows the pointer, and the first seam stays',
      Math.abs(after.nav.bottom - before.nav.bottom - 40) < 2 && Math.abs(after.cases.bottom - before.cases.bottom) < 1,
      `seam moved ${after.nav.bottom - before.nav.bottom}, the one before it ${after.cases.bottom - before.cases.bottom}`);
    await page.context().close();
  }

  // Short and narrow (#154): in a host that is a size container and scrolls, the dock takes its content's
  // height and the surface takes what is left, down to its minimum. Before, the surface stayed at its
  // minimum and left empty frame below a closed or short dock.
  for (const density of ['compact', 'comfortable', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const short = async (caption) => {
      const example = page.locator('.wb-example', { hasText: caption });
      await example.scrollIntoViewIfNeeded();
      await example.locator('.datum-workspace[data-tier="narrow"]').waitFor();
      return example.locator('.wb-workspace-cell').evaluate((host) => {
        const style = getComputedStyle(host);
        const workspace = host.querySelector('.datum-workspace');
        const surface = workspace.querySelector('.datum-workspace-surface');
        const below = workspace.querySelector(':scope > [data-dock="bottom"]:is(.datum-rail, .datum-workspace-dock)');
        // The end of what the host scrolls, and that less its padding: where the frame below the dock ends.
        const scrollEnd = host.getBoundingClientRect().top + host.clientTop - host.scrollTop + host.scrollHeight;
        const end = scrollEnd - parseFloat(style.paddingBlockEnd);
        return {
          tier: workspace.dataset.tier,
          surface: surface.getBoundingClientRect().height,
          minimum: parseFloat(getComputedStyle(surface).minBlockSize),
          below: below.matches('.datum-rail') ? 'rail' : 'dock',
          frameBelow: Math.round((end - below.getBoundingClientRect().bottom) * 10) / 10,
          pastEnd: Math.round((below.getBoundingClientRect().bottom - scrollEnd) * 10) / 10,
          scrolls: host.scrollHeight - host.clientHeight,
          clipped: below.matches('.datum-rail') ? 0 : below.scrollHeight - below.clientHeight,
        };
      });
    };

    const closed = await short('short and narrow, dock closed');
    check(`short and narrow, ${density}, dock closed: the surface takes the rest, and no frame is left below the rail`,
      closed.tier === 'narrow' && closed.below === 'rail' && closed.surface > closed.minimum + 8 && Math.abs(closed.frameBelow) <= 1 && closed.scrolls <= 0,
      JSON.stringify(closed));

    const brief = await short('short and narrow, a short view');
    check(`short and narrow, ${density}, a short view: the surface takes the rest, and no frame is left below the dock`,
      brief.tier === 'narrow' && brief.below === 'dock' && brief.surface > brief.minimum + 8 && Math.abs(brief.frameBelow) <= 1 && brief.scrolls <= 0,
      JSON.stringify(brief));

    const tall = await short('short and narrow, a tall view');
    check(`short and narrow, ${density}, a tall view: the surface keeps its minimum, and the host scrolls to the end of the dock`,
      tall.tier === 'narrow' && tall.below === 'dock' && Math.abs(tall.surface - tall.minimum) <= 0.5 && tall.scrolls > 0 && tall.pastEnd <= 0.5 && tall.clipped <= 0,
      JSON.stringify(tall));

    // Plain HTML, with no bottom dock at all: no gap track either, so the surface reaches the host's end.
    const bare = await page.evaluate(() => {
      const host = document.createElement('div');
      host.className = 'wb-workspace-cell';
      host.dataset.host = 'scrolls';
      host.style.cssText = 'inline-size: 20rem; block-size: 24rem';
      host.innerHTML = '<div class="datum-workspace" data-tier="narrow"><section class="datum-workspace-centre" aria-label="Canvas"><div class="datum-workspace-surface"></div></section></div>';
      document.querySelector('.wb-workspace-grid').append(host);
      const surface = host.querySelector('.datum-workspace-surface').getBoundingClientRect();
      const box = host.getBoundingClientRect();
      const end = box.top + host.clientTop + host.clientHeight - parseFloat(getComputedStyle(host).paddingBlockEnd);
      const result = { rows: getComputedStyle(host.firstElementChild).gridTemplateRows, frameBelow: Math.round((end - surface.bottom) * 10) / 10, scrolls: host.scrollHeight - host.clientHeight };
      host.remove();
      return result;
    });
    check(`short and narrow, ${density}, plain HTML without a bottom dock: no gap below the surface, which reaches the host's end`,
      Math.abs(bare.frameBelow) <= 0.5 && bare.scrolls <= 0, JSON.stringify(bare));
    await page.context().close();
  }

  // The same in a product's frame, where the workspace is a row between the bars of a screen (the Studio):
  // a closed dock leaves the viewport the rest, and an open inspector keeps it at its minimum, the stage
  // scrolls, and the bars after the workspace start below the dock, never over it.
  for (const density of ['compact', 'comfortable']) {
    const page = await open(hash({ view: 'specimen', density }), { viewport: { width: 640, height: 620 } });
    await page.locator('.scr-studio-workspace[data-tier="narrow"]').waitFor();
    const studio = () => page.evaluate(() => {
      const workspace = document.querySelector('.scr-studio-workspace');
      const stage = workspace.closest('.wb-stage');
      const surface = workspace.querySelector('.datum-workspace-surface');
      const below = workspace.querySelector(':scope > [data-dock="bottom"]:is(.datum-rail, .datum-workspace-dock)');
      const next = workspace.nextElementSibling;
      return {
        tier: workspace.dataset.tier,
        surface: surface.getBoundingClientRect().height,
        minimum: parseFloat(getComputedStyle(surface).minBlockSize),
        below: below.matches('.datum-rail') ? 'rail' : 'dock',
        frameBelow: Math.round(workspace.getBoundingClientRect().bottom - below.getBoundingClientRect().bottom),
        nextStartsBelow: Math.round(next.getBoundingClientRect().top - below.getBoundingClientRect().bottom),
        scrolls: stage.scrollHeight - stage.clientHeight,
      };
    });
    const inspector = await studio();
    check(`studio, short and narrow, ${density}, the inspector open: the viewport keeps its minimum, the stage scrolls, and the bars start below the dock`,
      inspector.tier === 'narrow' && inspector.below === 'dock' && Math.abs(inspector.surface - inspector.minimum) <= 0.5 && inspector.scrolls > 0 && inspector.nextStartsBelow >= 0,
      JSON.stringify(inspector));
    await page.locator('[data-workspace-hide="bottom"]').evaluate((button) => button.click());
    await page.locator('.scr-studio-workspace > .datum-rail[data-dock="bottom"]').waitFor();
    const closed = await studio();
    check(`studio, short and narrow, ${density}, the dock closed: the viewport takes the rest, and no frame is left below the rail`,
      closed.tier === 'narrow' && closed.below === 'rail' && closed.surface > closed.minimum + 8 && Math.abs(closed.frameBelow) <= 1 && closed.nextStartsBelow >= 0,
      JSON.stringify(closed));
    await page.context().close();
  }

  // #353: a short narrow window gives the lower dock its content's height, so its steps say why they cannot be used
  // and store nothing; and the rows stay inside the dialog, apart from each other.
  for (const [density, viewport, fits] of [['compact', { width: 320, height: 640 }, true], ['touch', { width: 320, height: 640 }, true], ['compact', { width: 1600, height: 1000 }, false]]) {
    const page = await open(hash({ density }), { viewport });
    await page.getByRole('button', { name: 'View', exact: true }).or(page.getByRole('menuitem', { name: 'View', exact: true })).first().click();
    await page.getByRole('menuitem', { name: /Panel sizes/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Panel sizes' });
    const buttons = dialog.locator('.datum-workspace-stepper > button');
    await buttons.first().waitFor();
    const m = await dialog.evaluate((el) => {
      const grid = el.querySelector('.datum-workspace-sizes');
      const box = grid.parentElement.getBoundingClientRect();
      const rows = [...grid.children].map((row) => ({ row: row.getBoundingClientRect(), label: row.querySelector('dt').getBoundingClientRect(), step: row.querySelector('.datum-workspace-stepper').getBoundingClientRect() }));
      return { over: Math.max(...rows.map((r) => r.step.right - box.right)), gap: Math.min(99, ...rows.slice(1).map((r, i) => r.row.top - rows[i].row.bottom)),
        level: rows.every((r) => r.label.bottom <= r.step.top + 0.5 || Math.abs((r.label.top + r.label.bottom) / 2 - (r.step.top + r.step.bottom) / 2) <= 1), rows: rows.length };
    });
    check(`panel sizes at ${viewport.width}, ${density}: the steppers stay inside the dialog, level with their labels or under them, 8px apart (#353)`,
      m.over <= 0.5 && m.gap >= 8 && m.level, JSON.stringify(m));
    const larger = buttons.nth(1);
    const size = dialog.locator('.datum-workspace-stepper > output').first();
    const before = await size.textContent();
    const why = await larger.evaluate((b) => (b.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim());
    if (fits) {
      // Playwright takes aria-disabled for not clickable: the press is the point here.
      await larger.click({ force: true });
      check(`panel sizes at ${viewport.width}, ${density}: a dock that takes its content's height is not stepped, and says why (#353)`,
        why === 'Its height follows its content in a window this short' && await larger.getAttribute('aria-disabled') === 'true' && await size.textContent() === before, JSON.stringify({ why, before }));
    } else {
      check('panel sizes in a wide window: no dock is said to follow its content', !why.includes('follows its content'), why);
    }
    await page.context().close();
  }
  // Work in progress across the tiers, and the seams' reach at touch, left to right and right to left (#386).
  {
    const page = await open(hash({ page: 'screen-studio', view: 'specimen' }), { viewport: { width: 1500, height: 900 } });
    const tier = async (width, name) => {
      await page.setViewportSize({ width, height: 900 });
      await page.locator(`.datum-workspace[data-tier="${name}"]`).waitFor();
      await page.waitForTimeout(250);
    };
    const heading = page.getByRole('spinbutton', { name: 'Heading' });
    const sections = () => page.locator('.datum-workspace-dock .datum-section').evaluateAll((all) => all.map((el) => el.querySelector('.datum-section-header').getAttribute('aria-expanded')).join());
    const last = page.locator('.datum-workspace-dock .datum-section-header').last();
    await last.click();
    await heading.fill('267');
    await heading.evaluate((el) => el.setSelectionRange(1, 2));
    const now = async () => JSON.stringify({ sections: await sections(), ...await page.evaluate(() => { const el = document.activeElement; return { role: el.getAttribute('role'), value: el.value, from: el.selectionStart, to: el.selectionEnd }; }) });
    const before = await now();
    const after = [];
    for (const [width, name] of [[900, 'medium'], [600, 'narrow'], [900, 'medium'], [1500, 'wide']]) {
      await tier(width, name);
      after.push(await now());
    }
    check('tiers: the open sections, the text typed, its selection and the focus stay through every tier and back', after.every((each) => each === before), JSON.stringify({ before, after }));
    await page.context().close();
  }
  for (const dir of ['ltr', 'rtl']) {
    for (const [width, tier] of [[1500, 'wide'], [900, 'medium']]) {
      const page = await open(hash({ page: 'screen-studio', view: 'specimen', density: 'touch', dir }), { viewport: { width, height: 900 }, hasTouch: true });
      const got = await page.evaluate(() => {
        const tabs = [...document.querySelectorAll('.datum-workspace-tabs > .datum-tabs-bar [role="tab"], .datum-workspace-tabs > .datum-tabs-bar .datum-button')];
        const covered = tabs.filter((el) => {
          const box = el.getBoundingClientRect();
          return [[box.left + 1, box.top + box.height / 2], [box.right - 1, box.top + box.height / 2], [box.left + box.width / 2, box.top + 1], [box.left + box.width / 2, box.bottom - 1]]
            .some(([x, y]) => document.elementFromPoint(x, y)?.closest('.datum-splitter'));
        });
        return { tier: document.querySelector('.datum-workspace').dataset.tier, tabs: tabs.length, covered: covered.map((el) => el.getAttribute('aria-label') ?? el.textContent) };
      });
      check(`seams at touch (${tier}, ${dir}): no seam takes a press on an edge of a tab or a dock's button`, got.tier === tier && got.tabs > 0 && got.covered.length === 0, JSON.stringify(got));
      await page.context().close();
    }
  }
  {
    const page = await open(hash({ page: 'screen-studio', view: 'specimen' }), { viewport: { width: 900, height: 900 } });
    const plots = page.locator('.datum-tab-panel .datum-chart-plot');
    await plots.last().focus();
    // WebKit scrolls to it a moment later.
    await page.waitForTimeout(400);
    const cut = await plots.last().evaluate((plot) => {
      const pane = plot.closest('.datum-tab-panel').getBoundingClientRect();
      const reach = parseFloat(getComputedStyle(plot).outlineWidth) + parseFloat(getComputedStyle(plot).outlineOffset);
      return plot.getBoundingClientRect().bottom + reach - pane.bottom;
    });
    check('dock scroll: the last control\'s focus ring is whole at the end of the scroll', cut <= 0.5, `${cut.toFixed(1)}px cut`);
    await page.context().close();
  }
}
