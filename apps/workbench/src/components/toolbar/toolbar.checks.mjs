// The Toolbar's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
import { mkdirSync, writeFileSync } from 'node:fs';

const CROPS = new URL('../../../screenshots/corners/', import.meta.url);

export default async function toolbarChecks({ open, studio, check, active, hash, zoomed, engine }) {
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

  // --- A control at a block's rounded corner (#378, #395) ---------------------------
  // The block round the bars clips. Each control, with 4px round it for its focus ring, has to be the very pixels it is
  // where nothing clips. Without the bars' padding, as in #378, the same comparison has to find the cut corners.
  // Screenshots of both are left in apps/workbench/screenshots/corners/, as drawn and eight times as large.
  // The clip is moved 8px out rather than taken away: Chromium smooths edges otherwise in a round block that clips.
  const unclipped = `.wb-placement .datum-workspace-centre { overflow-clip-margin: 8px !important; }
    @supports not (overflow-clip-margin: 8px) { .wb-placement .datum-workspace-centre { overflow: visible !important; } }`;
  const still = '*, ::before, ::after { transition: none !important; animation: none !important; caret-color: transparent !important; }';
  const bare = '.wb-placement :is(.datum-toolbar, .wb-placement-bar) { padding: 0 !important; }';
  // The example alone (#397), so it always starts on a whole pixel. On half a device pixel, WebKit's rounding takes up to
  // one from the ring's outer edge, which is the block's own; an example added above it moved it there.
  const alone = { page: 'compositions', view: 'frame', example: 'controls-at-a-blocks-corners', density: 'compact' };
  const blockOf = async (page) => {
    await page.addStyleTag({ content: still });
    const block = page.locator('[data-example-id="controls-at-a-blocks-corners"] .wb-placements');
    await block.scrollIntoViewIfNeeded();
    return block;
  };
  for (const theme of ['dark', 'light']) {
    for (const scale of [1, 1.25, 1.5, 2]) {
      const page = await open(hash({ ...alone, theme }), { deviceScaleFactor: scale, viewport: { width: 1280, height: 900 } });
      const block = await blockOf(page);
      const cut = await differences(page, block, unclipped, ['', 'hover', 'hover active', 'focus']);
      check(`a control at a block's corner (${theme}, ${scale}x): the same pixels as unclipped, at rest, hovered, pressed and focused`,
        cut.controls === 16 && cut.differ.length === 0, JSON.stringify(cut));
      if (scale < 1.5) {
        await crop(page, block, `${engine}-${theme}-${scale}x-padded`);
        await page.addStyleTag({ content: bare });
        await crop(page, block, `${engine}-${theme}-${scale}x-cut`);
        const found = await differences(page, block, unclipped, ['', 'focus']);
        check(`a control at a block's corner (${theme}, ${scale}x): with no padding its corners are cut, and the comparison finds it`,
          ['one', 'two', 'wrapped', 'rtl'].every((name) => ['rest', 'focus'].every((state) => found.differ.some((d) => d.at.startsWith(name) && d.state === state))), JSON.stringify(found));
      }
      await page.context().close();
    }
  }

  // The browser's own zoom, which also narrows the page, so more of the bars wrap. Chromium alone has a way to set it here.
  if (engine === 'chromium') {
    for (const zoom of [1.25, 1.5, 2]) {
      const { page, close } = await zoomed(hash(alone), zoom);
      const block = await blockOf(page);
      const ratio = await page.evaluate(() => devicePixelRatio);
      const cut = await differences(page, block, unclipped, ['', 'hover', 'hover active', 'focus']);
      check(`a control at a block's corner: the same pixels as unclipped at ${zoom * 100}% browser zoom`,
        ratio === zoom && cut.controls === 16 && cut.differ.length === 0, JSON.stringify({ ratio, ...cut }));
      await close();
    }
  }
}

/** Saves the segmented control at the start of the page's own bar, as in #378, focused and not, as drawn and eight times as large. */
async function crop(page, block, name) {
  for (const state of ['rest', 'focus']) {
    const placement = block.locator('[data-placement="two"]');
    await placement.evaluate((el, force) => { el.dataset.force = force; }, state === 'rest' ? '' : state);
    const box = await placement.locator('.datum-workspace-centre').boundingBox();
    const shot = await page.screenshot({ clip: { x: box.x - 4, y: box.y + box.height - 36, width: 64, height: 40 } });
    const large = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width * 8, height: image.height * 8 });
      const context = canvas.getContext('2d');
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/png').split(',')[1];
    }, shot.toString('base64'));
    mkdirSync(CROPS, { recursive: true });
    writeFileSync(new URL(`${name}-${state}.png`, CROPS), shot);
    writeFileSync(new URL(`${name}-${state}-8x.png`, CROPS), Buffer.from(large, 'base64'));
  }
}

/**
 * How far a pixel has to change, of 255, to be cut and not smoothed. Measured in the three engines, both themes, at four
 * scales (#395): padded, at most 7, and 52 in a focus ring at a fractional scale, whose edge is the block's own; cut, a
 * corner's worst pixel is 89 or more, and 199 in a ring.
 */
const CUT = { line: 40, ring: 100 };

/** The outer controls with a pixel that `css` changes past CUT, in each forced state: their place, and its change. */
async function differences(page, block, css, states) {
  const found = { controls: 0, differ: [] };
  for (const state of states) {
    await block.evaluate((el, force) => el.querySelectorAll('.wb-placement').forEach((each) => { each.dataset.force = force; }), state);
    const clipped = await block.screenshot();
    const style = await page.addStyleTag({ content: css });
    const whole = await block.screenshot();
    await style.evaluate((el) => el.remove());
    const { controls, differ } = await block.evaluate(async (el, [a, b, limit]) => {
      const read = async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        return { context, scale: image.width / el.getBoundingClientRect().width };
      };
      const [one, two] = [await read(a), await read(b)];
      const from = el.getBoundingClientRect();
      // The outer controls of each bar: its first, and its last.
      const ends = [...el.querySelectorAll('.datum-toolbar, .wb-placement-bar')].flatMap((bar) => [bar.firstElementChild, bar.lastElementChild]);
      const out = [];
      for (const end of ends) {
        const control = end.matches('.datum-segmented-group') ? end.querySelector('.datum-segmented') : end;
        const box = control.getBoundingClientRect();
        const at = [box.left - from.left - 4, box.top - from.top - 4, box.width + 8, box.height + 8].map((v) => Math.round(v * one.scale));
        const [p, q] = [one, two].map(({ context }) => context.getImageData(...at).data);
        let most = 0;
        for (let i = 0; i < p.length; i += 1) most = Math.max(most, Math.abs(p[i] - q[i]));
        if (most > limit) out.push([`${end.closest('.wb-placement').dataset.placement} ${end.parentElement.matches('.datum-toolbar') ? 'top' : 'foot'} ${end === end.parentElement.firstElementChild ? 'start' : 'end'}`, most]);
      }
      return { controls: ends.length, differ: out };
    }, [clipped.toString('base64'), whole.toString('base64'), state === 'focus' ? CUT.ring : CUT.line]);
    found.controls = controls;
    for (const [at, most] of differ) found.differ.push({ at, state: state || 'rest', most });
  }
  return found;
}
