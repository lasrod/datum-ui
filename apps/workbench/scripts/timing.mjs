/**
 * How long after the pointer arrives at a point something opens or closes there, in ms, or null if it does
 * not within 3 s. Timed in the page, from the one move to the change on screen, so a busy machine between
 * two messages from a script cannot fail it (#106). Check it from both sides: not before the delay, and within 2 s, which leaves room for
 * a page that is slow to draw and still fails a delay that is far too long. `selector` is what the page has while it is open.
 */
export async function timeAfterMove(page, selector, shown, x, y) {
  await page.evaluate(([what, want]) => {
    window.datumChange = new Promise((done) => {
      let moved = null;
      window.addEventListener('pointermove', () => { moved = performance.now(); }, { capture: true, once: true });
      const armed = performance.now();
      const look = () => {
        const now = performance.now();
        if (moved !== null && !!document.querySelector(what) === want) done(now - moved);
        else if (now - armed > 3000) done(null);
        else requestAnimationFrame(look);
      };
      look();
    });
  }, [selector, shown]);
  await page.mouse.move(x, y);
  return page.evaluate(() => window.datumChange);
}
