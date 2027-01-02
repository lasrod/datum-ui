/** Counts how often the mark starts from here on. */
function watch(mark) {
  window.arrivals = 0;
  mark.addEventListener('animationstart', () => { window.arrivals += 1; });
}
/** Presses the button and reads what runs, in one call into the page: a slow machine could miss a fade between two. */
async function runs(mark) {
  mark.parentElement.querySelector('button').click();
  await new Promise((done) => setTimeout(done));
  // As painted bytes: the engines write a mixed colour and an animated one in different forms.
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const bytes = (colour) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = colour; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
  const probe = document.createElement('i');
  probe.style.color = 'color-mix(in srgb, var(--datum-text-primary) 16%, transparent)';
  mark.parentElement.append(probe);
  const tint = bytes(getComputedStyle(probe).color);
  probe.remove();
  const isTint = (colour) => bytes(colour).every((byte, i) => Math.abs(byte - tint[i]) <= (i === 3 ? 1 : 8));
  return mark.getAnimations().map((animation) => {
    const { duration, iterations } = animation.effect.getComputedTiming();
    const size = () => { const r = mark.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); };
    animation.pause();
    animation.currentTime = 0;
    const style = getComputedStyle(mark);
    const [starts, ring, from] = [isTint(style.backgroundColor), /(?:^|\s)0px 0px 0px 2px/.test(style.boxShadow), size()];
    animation.currentTime = duration - 1;
    const to = size();
    animation.play();
    return { duration, iterations, starts, ring, still: from === to };
  });
}

/** How far the text moves, and how many more lines it takes, for having the mark's class. */
function moved(mark) {
  const text = () => { const range = document.createRange(); range.selectNodeContents(mark); return { left: range.getBoundingClientRect().left, lines: range.getClientRects().length }; };
  const marked = text();
  mark.classList.remove('datum-arrival');
  const plain = text();
  mark.classList.add('datum-arrival');
  return { by: Math.abs(marked.left - plain.left), lines: marked.lines - plain.lines };
}

/** Something has just arrived (decisions/0099): once for a change, never at first, and none where motion or colour is taken away. */
export default async function arrivalMarkChecks({ hash, check, open, engine }) {
  for (const [theme, density, locale, options] of [
    ['light', 'compact', 'en', {}], ['dark', 'comfortable', 'en', {}], ['dark', 'touch', 'ja', {}],
    ['light', 'compact', 'en', { reducedMotion: 'reduce' }],
    ...(engine === 'webkit' ? [] : [['light', 'compact', 'en', { forcedColors: 'active' }]]),
  ]) {
    const none = options.reducedMotion ? 'reduced motion' : options.forcedColors ? 'forced colours' : undefined;
    const mode = none ?? `${theme}, ${density}, ${locale}`;
    const page = await open(hash({ page: 'components', view: 'frame', example: 'arrival-mark', theme, density, locale }), { viewport: { width: 360, height: 800 }, ...options });
    try {
      const block = page.getByTestId('arrival-mark');
      const mark = block.locator('.datum-arrival');
      const add = block.getByRole('button');
      check(`arrival mark: nothing runs when it is first shown (${mode})`, await mark.evaluate((el) => el.getAnimations().length === 0 && !el.hasAttribute('data-arrived')));
      // In a row's end, as wide as its words: with padding and a negative margin, Firefox broke the count over two lines.
      const rows = await page.locator('[data-arrival-matrix] .datum-list-item-meta > .datum-arrival').evaluateAll((all, source) => all.map(new Function(`return ${source}`)()), moved.toString());
      check(`arrival mark: a count in a row stands where it would without the mark (${mode})`, rows.length === 4 && rows.every((r) => r.by < 0.05 && r.lines === 0), JSON.stringify(rows));
      await mark.evaluate(watch);
      const before = await mark.textContent();
      const ran = await mark.evaluate(runs);
      if (none) {
        check(`arrival mark: a change is in the words alone (${mode})`, ran.length === 0 && await mark.textContent() !== before, JSON.stringify(ran));
        continue;
      }
      check(`arrival mark: a change fades a tint of the text, 2px past it, once in 480 ms, and moves nothing (${mode})`,
        ran.length === 1 && ran[0].duration === 480 && ran[0].iterations === 1 && ran[0].starts && ran[0].ring && ran[0].still, JSON.stringify(ran));
      await page.waitForFunction((el) => !el.hasAttribute('data-arrived'), await mark.elementHandle());
      const started = await page.evaluate(() => window.arrivals);
      await add.evaluate((button) => { button.click(); setTimeout(() => button.click(), 200); });
      await page.waitForFunction(([el, was]) => el.textContent !== was && !el.hasAttribute('data-arrived'), [await mark.elementHandle(), await mark.textContent()]);
      const more = await page.evaluate(() => window.arrivals) - started;
      check(`arrival mark: a second change within a second does not start it again (${mode})`, more === 1, `${more}`);
    } finally {
      await page.context().close();
    }
  }
}
