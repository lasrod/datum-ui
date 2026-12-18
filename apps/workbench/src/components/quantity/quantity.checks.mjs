// The Quantity's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function quantityChecks({ hash, check, open }) {
  // A count: whole, with no unit column, and its Escape in a dialog (#171, #172)
  {
    const page = await open(hash({ page: 'components' }));
    await page.locator('[data-count-demo] button').click();
    const dialog = page.getByRole('dialog', { name: 'Review settings' });
    const field = dialog.getByRole('spinbutton', { name: 'Findings before I am asked' });
    await field.click();
    const edges = await field.evaluate((el) => {
      const box = el.closest('.datum-quantity');
      const style = getComputedStyle(box);
      const inner = box.getBoundingClientRect().right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      return { columns: style.gridTemplateColumns.split(' ').length, off: inner - el.getBoundingClientRect().right, align: getComputedStyle(el).textAlign };
    });
    check('count: with no unit the digits end at the field\'s inner edge', edges.columns === 1 && Math.abs(edges.off) <= 0.5 && edges.align === 'end', JSON.stringify(edges));
    await field.fill('12.5');
    check('count: a fraction is refused as it is typed', (await field.getAttribute('aria-invalid')) === 'true' && (await dialog.locator('.datum-field-message').textContent()).includes('whole number'));
    await page.keyboard.press('Escape');
    check('count: the first Escape puts the text back, and the dialog stays', (await dialog.count()) === 1 && (await field.inputValue()) === '20', `${await dialog.count()}`);
    await page.keyboard.press('Alt+ArrowUp');
    check('count: Alt steps by one, not a tenth', (await field.inputValue()) === '21', await field.inputValue());
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
    check('count: an Escape with nothing to put back closes the dialog', (await dialog.count()) === 0);
    await page.context().close();
  }
}
