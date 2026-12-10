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
}
