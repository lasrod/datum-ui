// The Toolbar's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function toolbarChecks({ open, studio, check, active }) {
  // --- Toolbar entry, before any arrow key -----------------------------------------
  {
    const page = await open(studio);
    const bar = page.locator('.scr-studio-project');
    const buttons = bar.locator('.datum-button:not(:disabled)');
    const stops = await buttons.evaluateAll((items) => items.filter((b) => b.tabIndex === 0).length);
    check('project bar: one tab stop among its buttons, before any arrow key', stops === 1, `${stops}`);

    await buttons.first().focus();
    const first = await active(page);
    await page.keyboard.press('ArrowRight');
    const second = await active(page);
    check('project bar: an arrow moves between buttons', first !== second, `${first} -> ${second}`);
    await page.keyboard.press('Tab');
    const after = await page.evaluate(() => document.activeElement?.closest('.datum-segmented') !== null);
    check('project bar: Tab leaves the buttons for the mode control', after, await active(page));
    await page.context().close();
  }
}
