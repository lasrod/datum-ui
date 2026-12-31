// A bounded matrix, chosen for what this work changed: not page × theme × density ×
// locale, which would be hundreds of images nobody reads. Every capture is deterministic:
// the clock is paused at 00:32.40, playback never starts, fonts are loaded, and text
// carets and motion are off. Names say viewport, fixture, theme, density, locale, scale.
import { expect, test, type Locator, type Page } from '@playwright/test';

interface View {
  page: string;
  width?: number;
  height?: number;
  fixture?: string;
  theme?: 'dark' | 'light';
  /** Moss unless given (decisions/0063). */
  palette?: 'blue';
  density?: 'compact' | 'comfortable' | 'touch';
  locale?: 'en' | 'ja';
  scale?: number;
  /** Root font size, for enlarged text. */
  text?: number;
}

const nameOf = ({ page, width = 1600, height = 1000, fixture = 'reference', theme = 'dark', palette, density = 'compact', locale = 'en', scale = 1, text }: View, state?: string) =>
  `${page}/${width}x${height}/${fixture}${state ? `-${state}` : ''}/${palette ? `${palette}-` : ''}${theme}-${density}-${locale}-${scale}x${text ? `-text${text}` : ''}.png`.split('/');

async function open(page: Page, view: View) {
  const { page: id, width = 1600, height = 1000, fixture, theme = 'dark', palette, density = 'compact', locale = 'en', text } = view;
  await page.setViewportSize({ width, height });
  const params = new URLSearchParams({ page: id, theme, density, locale, ...(fixture ? { fixture } : {}), ...(palette ? { palette } : {}) });
  await page.goto(`/#${params}`);
  await page.waitForLoadState('networkidle');
  if (text) await page.addStyleTag({ content: `html { font-size: ${text}%; }` });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(['IBM Plex Sans', 'IBM Plex Mono', 'IBM Plex Sans JP'].map((family) => document.fonts.load(`14px "${family}"`, 'A0車')));
  });
  // Layout, the chart's observer and its first frame.
  await page.waitForTimeout(300);
}

async function block(page: Page, title: string): Promise<Locator> {
  const found = page.locator('.wb-block').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).first();
  await found.scrollIntoViewIfNeeded();
  return found;
}

const screens: View[] = [
  // Reference state: both themes, and each language, density and width that moves layout.
  { page: 'screen-studio' },
  { page: 'screen-studio', theme: 'light' },
  { page: 'screen-studio', locale: 'ja' },
  { page: 'screen-studio', density: 'touch' },
  { page: 'screen-studio', theme: 'light', density: 'touch', locale: 'ja' },
  { page: 'screen-studio', width: 1024, height: 768 },
  { page: 'screen-studio', width: 640, height: 800 },
  { page: 'screen-studio', width: 1280, height: 640 },
  { page: 'screen-studio', text: 200 },
  // Stress and error fixtures are resilience evidence, not references.
  { page: 'screen-studio', fixture: 'validation' },
  { page: 'screen-studio', fixture: 'stress' },
  // The second product surface.
  { page: 'screen-geo' },
  { page: 'screen-geo', theme: 'light' },
  // Assurance Forge's element properties for a case in two languages (decisions/0051): English and Japanese,
  // English only with the Japanese interface (the Shown mark), and the stress case's 200px dock.
  { page: 'screen-languages' },
  { page: 'screen-languages', fixture: 'english', theme: 'light', locale: 'ja' },
  { page: 'screen-languages', fixture: 'stress', density: 'touch', locale: 'ja' },
];

for (const view of screens) {
  test(`screen ${nameOf(view).join(' ')}`, async ({ page }) => {
    await open(page, view);
    await expect(page).toHaveScreenshot(nameOf(view), { fullPage: false });
  });
}

const blocks: Array<View & { title: string }> = [
  { page: 'components', title: 'Quantity' },
  { page: 'components', title: 'Quantity', theme: 'light' },
  { page: 'components', title: 'Subject, commit and reference' },
  { page: 'components', title: 'Selection and focus' },
  { page: 'components', title: 'Table' },
  { page: 'components', title: 'Table', theme: 'light', density: 'touch' },
  // Rows in groups (#425): a group's row among the rows, a group with none, a heading that wraps, and its states.
  // Taller than the others: the whole block is in the window, so the image holds it.
  { page: 'components', title: 'Table, rows in groups', height: 2200 },
  { page: 'components', title: 'Table, rows in groups', theme: 'light', density: 'touch', locale: 'ja', height: 3200 },
  // Columns that do not fit (#426): one table at three widths and at 200 % zoom, and the sideways scroll at rest.
  { page: 'components', title: 'Table, columns that do not fit', height: 3000 },
  { page: 'components', title: 'Table, columns that do not fit', theme: 'light', density: 'touch', locale: 'ja', height: 4300 },
  // A multi-line field in every state, short, past its limit, with a mark and a hint, invalid, and a label |
  // field grid (#50). Taller than 1000px at touch density.
  { page: 'components', title: 'Multi-line field', height: 1600 },
  { page: 'components', title: 'Multi-line field', theme: 'light', density: 'touch', locale: 'ja', height: 1600 },
  { page: 'components', title: 'Choice field', height: 1200 },
  { page: 'components', title: 'Choice field', theme: 'light', density: 'touch', locale: 'ja', height: 1600 },
  { page: 'components', title: 'Field in a language', height: 1200 },
  { page: 'components', title: 'Field in a language', theme: 'light', density: 'touch', locale: 'ja', height: 1600 },
  { page: 'components', title: 'Select' },
  { page: 'components', title: 'Select', theme: 'light', density: 'touch' },
  // Taller than 1000px since it shows the notice rising clear of keyboard focus (#54).
  { page: 'components', title: 'Notice', height: 1400 },
  { page: 'components', title: 'Notice', theme: 'light', density: 'touch', height: 1400 },
  { page: 'components', title: 'Inline progress on the frame' },
  { page: 'components', title: 'Inline progress on the frame', theme: 'light' },
  { page: 'components', title: 'Status-bar button' },
  { page: 'components', title: 'Status-bar button', theme: 'light', density: 'touch' },
  { page: 'components', title: 'Status-bar message' },
  { page: 'components', title: 'Status-bar message', theme: 'light', density: 'touch' },
  // Taller than the others: at touch density the block is higher than 1000px, and an image holds what the window does.
  { page: 'components', title: 'Unavailable, with a reason', height: 1400 },
  { page: 'components', title: 'Unavailable, with a reason', theme: 'light', density: 'touch', height: 1400 },
  // A confirming consequence bounded by its anchor's region: moved back inside, narrowed in 14rem (#53), above
  // its control at its region's foot, and below in the window from a region too short for it (D16). Taller
  // than 2000px at touch, so the whole block, the short region included, is in view.
  { page: 'components', title: 'Consequence popover', height: 2200 },
  { page: 'components', title: 'Consequence popover', theme: 'light', density: 'touch', locale: 'ja', height: 2200 },
  { page: 'compositions', title: 'Quantity group' },
  { page: 'compositions', title: 'Quantity group', locale: 'ja' },
  { page: 'compositions', title: 'Telemetry at dock sizes' },
  { page: 'compositions', title: 'Telemetry at dock sizes', theme: 'light', density: 'touch' },
  { page: 'compositions', title: 'Choosing from a long list', locale: 'ja' },
  // The blue palette (decisions/0063), where most of its colours meet: a selection, a canvas, tabs, a leading action.
  { page: 'compositions', title: 'Diagram workspace', palette: 'blue' },
  { page: 'compositions', title: 'Diagram workspace', palette: 'blue', theme: 'light' },
  { page: 'components', title: 'Selection and focus', palette: 'blue' },
  { page: 'components', title: 'Selection and focus', palette: 'blue', theme: 'light' },
];

for (const view of blocks) {
  test(`block ${view.title} ${nameOf(view).join(' ')}`, async ({ page }) => {
    await open(page, view);
    await expect(await block(page, view.title)).toHaveScreenshot(nameOf({ ...view, page: `${view.page}-${view.title.toLowerCase().replace(/[^a-z]+/g, '-')}` }));
  });
}

test.describe('states a keyboard or pointer reaches', () => {
  // Real focus at 2× device pixels: rings and active edges are 2px, and a full page hides them.
  test.use({ deviceScaleFactor: 2 });

  test('selected and focused', async ({ page }) => {
    const view: View = { page: 'screen-studio', scale: 2 };
    await open(page, view);
    await page.locator('.scr-studio [role="treeitem"][aria-selected="true"]').first().focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.scr-studio-outliner')).toHaveScreenshot(nameOf({ ...view, page: 'studio-outliner' }, 'selected-focused'));
  });

  test('invalid and focused', async ({ page }) => {
    const view: View = { page: 'screen-studio', scale: 2 };
    await open(page, view);
    const field = page.getByRole('spinbutton', { name: 'Set speed' });
    await field.focus();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('550');
    await page.keyboard.press('Enter');
    await expect(page.locator('.scr-studio-inspector .datum-section').nth(1)).toHaveScreenshot(nameOf({ ...view, page: 'studio-field' }, 'invalid-focused'));
  });

  test('pending', async ({ page }) => {
    const view: View = { page: 'screen-studio', scale: 2 };
    await open(page, view);
    const field = page.getByRole('spinbutton', { name: 'Set speed' });
    await field.focus();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('55');
    await field.blur();
    await expect(page.locator('.scr-studio-inspector')).toHaveScreenshot(nameOf({ ...view, page: 'studio-inspector' }, 'pending'));
  });

  test('inspecting a chart', async ({ page }) => {
    const view: View = { page: 'screen-studio', scale: 2 };
    await open(page, view);
    const plot = page.locator('.scr-studio-dock .datum-chart-plot').first();
    const box = (await plot.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
    await page.waitForTimeout(150);
    await expect(page.locator('.scr-studio-dock')).toHaveScreenshot(nameOf({ ...view, page: 'studio-dock' }, 'inspecting'));
  });

  test('default and enlarged telemetry dock', async ({ page }) => {
    const view: View = { page: 'screen-studio', scale: 2 };
    await open(page, view);
    await expect(page.locator('.scr-studio-dock')).toHaveScreenshot(nameOf({ ...view, page: 'studio-dock' }, 'default'));
    const handle = (await page.locator('.datum-workspace > .datum-splitter[data-dock="bottom"]').boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2, handle.y - 200, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(800, 200);
    await page.waitForTimeout(300);
    await expect(page.locator('.scr-studio-dock')).toHaveScreenshot(nameOf({ ...view, page: 'studio-dock' }, 'enlarged'));
  });
});
