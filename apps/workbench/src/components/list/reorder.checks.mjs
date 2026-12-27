import { expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

export default async function reorderChecks({ open, hash, check, engine }) {
  for (const [theme, density, locale, forcedColors] of [
    ['light', 'compact', 'en', 'none'],
    ['dark', 'touch', 'ja', 'none'],
    ...(engine === 'webkit' ? [] : [['light', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'compositions', theme, density, locale }), {
      viewport: { width: 360, height: 800 }, forcedColors,
    });
    try {
      const demo = page.locator('[data-reorder-demo]');
      await demo.scrollIntoViewIfNeeded();
      const options = demo.getByRole('option');
      const selected = demo.getByRole('option', { selected: true });
      const name = await selected.innerText();
      const at = async (index) => (await options.nth(index).innerText()) === name;
      const status = demo.getByRole('status');
      await selected.focus();
      await page.keyboard.press('Alt+ArrowUp');
      check('reorder: Alt+Up keeps focus on the moved row and announces its position',
        await at(1) && await selected.evaluate((el) => el === document.activeElement)
          && (await status.textContent()) === (locale === 'ja' ? '4 件中 2 件目' : '2 of 4'));
      await page.keyboard.press('Alt+ArrowUp');
      check('reorder: the first row stays fixed', await at(1) && await demo.getByRole('button').first().isDisabled());
      await demo.getByRole('button').last().click();
      check('reorder: Move down returns the focus to the same selection', await at(2)
        && await selected.evaluate((el) => el === document.activeElement));

      const grip = await selected.locator('.datum-list-grip').boundingBox();
      const last = await options.last().boundingBox();
      const x = grip.x + grip.width / 2;
      const drag = async () => {
        await page.mouse.move(x, grip.y + grip.height / 2);
        await page.mouse.down();
        await page.mouse.move(x, last.y + last.height * 0.75, { steps: 6 });
      };
      await drag();
      const marker = await options.last().evaluate((el) => {
        const { height, bottom, backgroundColor } = getComputedStyle(el, '::after');
        return { height, bottom, backgroundColor };
      });
      check('reorder: the landing line appears before the order changes',
        await at(2) && parseFloat(marker.height) > 0 && marker.bottom === '0px' && marker.backgroundColor !== 'rgba(0, 0, 0, 0)');
      await page.keyboard.press('Escape');
      await page.mouse.up();
      check('reorder: Escape cancels a drag', await at(2) && !await demo.locator('[data-drop]').count());
      await drag();
      await page.mouse.up();
      check('reorder: drop moves the selected row to the end and clears the line', await at(3)
        && (await selected.innerText()) === name && !await demo.locator('[data-drop]').count());
      if (forcedColors === 'none') {
        const axe = await new AxeBuilder({ page }).include('[data-reorder-demo]').analyze();
        // A two-line option has a visible label and a separate description (docs/components/list.md).
        // Check the computed name and description of every row, including any axe flags on that exact pattern.
        const rendered = await options.all();
        for (const option of rendered) {
          const label = await option.locator('.datum-list-item-label').innerText();
          const meta = await option.locator('.datum-list-item-meta').innerText();
          const detail = await option.locator('.datum-list-item-description').innerText();
          await expect(option).toHaveAccessibleName(`${label} ${meta}`);
          await expect(option).toHaveAccessibleDescription(detail);
        }
        check('reorder: the option names contain the label and meta, and the second lines describe them', rendered.length === 4);
        const unexpected = [];
        for (const violation of axe.violations) {
          if (violation.impact !== 'critical' && violation.impact !== 'serious') continue;
          for (const node of violation.nodes) {
            if (violation.id === 'label-content-name-mismatch' && node.target.length === 1
              && await page.locator(node.target[0]).evaluate((el) => el.matches('[data-reorder-demo] [role="option"]:has(.datum-list-item-description)'))) {
              console.log('known  axe counts the second line as a label', node.target[0]);
            } else unexpected.push(violation.id);
          }
        }
        check('reorder: no other serious or critical axe findings', !unexpected.length, unexpected.join(', '));
      }
    } finally {
      await page.context().close();
    }
  }
}
