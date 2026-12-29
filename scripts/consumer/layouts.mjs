// The product layouts a release is tried in, and the faults it must be able to find (decisions/0091).
import { layoutFaults } from './layout-faults.mjs';

/** `broken`: styles that make the layout wrong as a product, or an older DATUM, once had it, and the fault they must cause. */
export const LAYOUTS = [
  {
    id: 'af-header', ready: '.product-header', windows: [[1000, 400], [360, 400]], palette: 'blue',
    broken: { why: 'the header has no padding (#378)', css: '.product-header { padding: 0; }', finds: /^corner: \.datum-segmented/ },
  },
  {
    id: 'af-picker', ready: '.datum-dialog', windows: [[1000, 800], [390, 800]], palette: 'blue',
    broken: { why: 'hidden text is placed against the dialog’s body (#377)', css: '.datum-radio-list-body { position: static !important; }', finds: /^empty scroll: \.datum-dialog-body/ },
  },
  // Longer than the window: its body does scroll, and that is no fault.
  { id: 'af-picker-long', ready: '.datum-dialog', windows: [[1000, 800]], palette: 'blue', scrolls: '.datum-dialog-body' },
  {
    id: 'studio-inspector', ready: '[aria-invalid="true"]', windows: [[1000, 600], [300, 600]], message: /Error:.*2\.50 m/,
    broken: { why: 'the fields reach the panel’s edge', css: '.datum-section-body { padding: 0 !important; }', finds: /^edge: \.datum-quantity.* and its focus ring/ },
  },
  {
    id: 'translation-editor', ready: 'textarea[lang="ja"]', windows: [[1000, 700], [390, 800]], message: /not the term agreed/, languages: ['ja', 'de'],
    broken: { why: 'a column keeps its width', css: '.product-languages { grid-template-columns: repeat(2, 24rem) !important; }', finds: /^sideways: /, window: 1 },
  },
];

/** Every fault at rest, and with the keyboard's focus on each control in turn. */
async function faultsOf(page) {
  const found = new Map((await page.evaluate(layoutFaults)).map((fault) => [fault, 'at rest']));
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    for (const fault of await page.evaluate(layoutFaults)) if (!found.has(fault)) found.set(fault, `focus ${i + 1}`);
  }
  return [...found].map(([fault, state]) => ({ fault, state }));
}

/** Opens each layout at each window in `browser`; `url(id)` is where the consumer shows it, `revision` what is under
 * review. DATUM_LAYOUT_SHOTS=<folder> keeps a picture of each. */
export async function checkLayouts({ browser, consumer, url, revision, check: report }) {
  const check = (name, ok, detail) => report(name, ok, ok ? '' : detail);
  for (const layout of LAYOUTS) {
    for (const [index, [width, height]] of layout.windows.entries()) {
      const page = await browser.newPage({ viewport: { width, height } });
      const label = `${consumer}: ${layout.id} at ${width} × ${height}`;
      const fails = (state, what) => `${revision}, example ${layout.id}, ${state}: ${what}`;
      const errors = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      try {
        await page.goto(url(layout.id));
        await page.locator(layout.ready).first().waitFor({ timeout: 10000 });
        await page.evaluate(() => document.fonts.ready);
        if (process.env.DATUM_LAYOUT_SHOTS) await page.screenshot({ path: `${process.env.DATUM_LAYOUT_SHOTS}/${consumer}-${layout.id}-${width}.png` });
        const found = await faultsOf(page);
        check(`${label}: nothing is cut off or scrolls for nothing`, found.length === 0 && errors.length === 0,
          [...found.map(({ fault, state }) => fails(state, fault)), ...errors.map((error) => fails('loading', error))].join('; '));

        const seen = await page.evaluate(({ scrolls }) => {
          const root = document.querySelector('[data-datum]');
          const body = scrolls ? document.querySelector(scrolls) : null;
          return {
            palette: root.dataset.datumPalette ?? null,
            control: Math.round(document.querySelector('.datum-button')?.getBoundingClientRect().height ?? 0),
            messages: [...document.querySelectorAll('[aria-invalid="true"]')].map((field) => (field.getAttribute('aria-describedby') ?? '').split(' ')
              .map((id) => document.getElementById(id)?.innerText ?? '').join(' ')),
            languages: [...document.querySelectorAll('textarea[lang]')].map((field) => field.lang),
            scrolled: body ? body.scrollHeight - body.clientHeight : null,
          };
        }, { scrolls: layout.scrolls });
        if (layout.palette) check(`${label}: the product's palette and its 28px controls`, seen.palette === layout.palette && seen.control === 28, fails('at rest', `palette ${seen.palette}, ${seen.control}px`));
        if (layout.message) check(`${label}: the refused value says why`, seen.messages.some((text) => layout.message.test(text)), fails('error', seen.messages.join(' | ') || 'no field is invalid'));
        if (layout.languages) check(`${label}: each translation is in its language`, layout.languages.every((lang) => seen.languages.includes(lang)), fails('at rest', seen.languages.join(', ')));
        if (layout.scrolls) check(`${label}: a long body scrolls`, seen.scrolled > 100, fails('at rest', `${seen.scrolled}px`));

        // The check itself: the layout broken on purpose is found, and the same page repaired is clean.
        if (layout.broken && index === (layout.broken.window ?? 0)) {
          const style = await page.addStyleTag({ content: layout.broken.css });
          const wrong = await faultsOf(page);
          check(`${label}: broken on purpose, it is found: ${layout.broken.why}`, wrong.some(({ fault }) => layout.broken.finds.test(fault)),
            fails('broken on purpose', wrong.map(({ fault }) => fault).join(' | ') || 'nothing was found'));
          await style.evaluate((element) => element.remove());
          const after = await faultsOf(page);
          check(`${label}: repaired, it is clean`, after.length === 0, after.map(({ fault, state }) => fails(state, fault)).join('; '));
        }
      } catch (error) {
        check(`${label}: opens`, false, fails('loading', [String(error).split('\n')[0], ...errors].join('; ')));
      } finally {
        await page.close();
      }
    }
  }
}
