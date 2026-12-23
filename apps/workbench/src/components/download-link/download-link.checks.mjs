// The Download link's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function downloadLinkChecks({ hash, check, open }) {
  for (const density of ['compact', 'touch']) {
    const page = await open(hash({ page: 'components', density }));
    const looks = await page.evaluate(() => {
      const look = (el) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopColor, s.height, s.paddingLeft, s.fontWeight, s.fontSize, s.textDecorationLine, s.cursor].join(' | ');
      };
      return [null, 'primary', 'ghost', 'danger'].map((variant) => {
        const link = document.querySelector(`.wb-matrix .datum-download-link${variant ? `[data-variant="${variant}"]` : ':not([data-variant])'}`);
        const button = document.createElement('button');
        button.className = 'datum-button';
        button.textContent = link.textContent;
        if (variant) button.dataset.variant = variant;
        link.after(button);
        const pair = { variant, link: look(link), button: look(button) };
        button.remove();
        return pair;
      });
    });
    check(`download link at ${density}: each variant looks as the button does`, looks.every((l) => l.link === l.button), JSON.stringify(looks.filter((l) => l.link !== l.button)));
    await page.context().close();
  }

  const page = await open(hash({ page: 'components' }));
  const demo = page.locator('[data-download-link-demo]');
  await demo.scrollIntoViewIfNeeded();
  const link = demo.getByRole('link', { name: 'Download the file', exact: true });
  await link.focus();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.keyboard.press('Enter')]);
  check('download link: Enter downloads the file under its name, and opens no tab',
    download.suggestedFilename() === 'datum-demonstration.txt' && page.context().pages().length === 1, download.suggestedFilename());

  const unavailable = demo.getByRole('link', { name: 'Download for Linux', exact: true });
  let started = false;
  page.on('download', () => { started = true; });
  await demo.getByRole('link', { name: 'Download datum-demonstration.txt', exact: true }).focus();
  await page.keyboard.press('Tab');
  const reached = await unavailable.evaluate((el) => document.activeElement === el);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const said = await demo.locator('[role="status"]').textContent();
  const tips = await page.locator('.datum-tooltip[data-reason]').allTextContents();
  check('download link: unavailable, Tab reaches it, and Enter says why and downloads nothing',
    reached && !started && said === 'No file for this system' && tips.join() === 'No file for this system', JSON.stringify({ reached, started, said, tips }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  check('download link: Escape closes the reason and focus stays',
    (await page.locator('.datum-tooltip[data-reason]').count()) === 0 && await unavailable.evaluate((el) => document.activeElement === el));
  await page.context().close();
}
