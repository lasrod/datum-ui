/** Counts how often the mark starts from here on. */
function watch(mark) {
  window.arrivals = 0;
  mark.addEventListener('animationstart', () => { window.arrivals += 1; });
}
/** Presses the button and reads what runs, in one call into the page: a slow machine could miss a fade between two. */
async function runs(mark) {
  mark.parentElement.querySelector('button').click();
  await new Promise((done) => setTimeout(done));
  const probe = document.createElement('i');
  probe.style.color = 'var(--datum-surface-pressed)';
  mark.parentElement.append(probe);
  const pressed = getComputedStyle(probe).color;
  probe.remove();
  return mark.getAnimations().map((animation) => {
    const { duration, iterations } = animation.effect.getComputedTiming();
    const size = () => { const r = mark.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); };
    animation.pause();
    animation.currentTime = 0;
    const [first, from] = [getComputedStyle(mark).backgroundColor, size()];
    animation.currentTime = duration - 1;
    const to = size();
    animation.play();
    return { duration, iterations, starts: first === pressed, still: from === to };
  });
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
      await mark.evaluate(watch);
      const before = await mark.textContent();
      const ran = await mark.evaluate(runs);
      if (none) {
        check(`arrival mark: a change is in the words alone (${mode})`, ran.length === 0 && await mark.textContent() !== before, JSON.stringify(ran));
        continue;
      }
      check(`arrival mark: a change fades the pressed surface once, in 480 ms, and moves nothing (${mode})`,
        ran.length === 1 && ran[0].duration === 480 && ran[0].iterations === 1 && ran[0].starts && ran[0].still, JSON.stringify(ran));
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
