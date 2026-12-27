import { expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

export default async function caretChecks({ open, hash, check, engine }) {
  for (const [theme, density, locale, forcedColors] of [
    ['light', 'compact', 'en', 'none'],
    ['dark', 'touch', 'ja', 'none'],
    ...(engine === 'webkit' ? [] : [['light', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'compositions', theme, density, locale }), {
      viewport: { width: 360, height: 800 }, forcedColors,
    });
    try {
      const area = page.locator('[data-caret-demo] textarea');
      const list = page.locator('[data-caret]');
      await area.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center' }));
      await area.fill('1\n2\n3\n4\n5\n6');
      await area.evaluate(el => {
        el.setSelectionRange(5, 5);
        el.scrollTop = 0;
      });
      await page.keyboard.type('[');
      await expect(list).toBeVisible();
      const before = await list.boundingBox();
      const delta = await area.evaluate(el => {
        const previous = el.scrollTop;
        el.scrollTop += 12;
        return el.scrollTop - previous;
      });
      await expect.poll(async () => Math.abs((await list.boundingBox()).y - before.y + delta)).toBeLessThan(2);
      check('caret suggestions follow a scrolling line inside the window',
        delta > 0 && before.x >= 0 && before.x + before.width <= 360 && before.y >= 0 && before.y + before.height <= 800);
      const { violations } = await new AxeBuilder({ page }).include('[data-caret-demo]').include('[data-caret]').analyze();
      check('caret suggestions pass axe', !violations.length, violations.map(v => v.id).join(', '));
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Tab');
      check('caret suggestions keep focus and replace only the reference',
        await area.evaluate(el => el === document.activeElement && el.value === '1\n2\n3[P2]\n4\n5\n6'));
      await page.keyboard.type('[');
      await page.keyboard.insertText(locale === 'ja' ? '橋' : 'Br');
      await expect(list.getByRole('option')).toHaveCount(1);
      await list.getByRole('option').click();
      check('caret suggestions accept a click', (await area.inputValue()).includes('[P2][P2]'));
    } finally {
      await page.close();
    }
  }
}
