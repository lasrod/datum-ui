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
      // A move sends out and over before move itself, and what is timed starts at those: a machine that pauses between
      // them would otherwise read a delay as shorter than it was (188 ms of 200, in Firefox on GitHub).
      const start = () => { moved ??= performance.now(); };
      for (const type of ['pointerout', 'pointerover', 'pointermove']) window.addEventListener(type, start, { capture: true, once: true });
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
