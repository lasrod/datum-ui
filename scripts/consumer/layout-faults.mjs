// What is cut off, or scrolls for nothing, in the page as it is drawn now. Runs in the browser: page.evaluate(layoutFaults).
// Each fault says what kind it is and which element: "corner: button “Overview” is cut by .datum-workspace-centre".
export function layoutFaults() {
  const faults = new Set();
  const styleOf = (element) => getComputedStyle(element);
  // DATUM hides text by class; React Aria hides a dialog's dismiss buttons in a box of 1px.
  const hidden = (element) => element.closest('.datum-visually-hidden, [hidden], template, script, style, [style*="clip-path: inset(50%)"]') !== null
    || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const name = (element) => {
    const text = (element.getAttribute('aria-label') ?? element.labels?.[0]?.textContent ?? element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const kind = [...element.classList].find((c) => c.startsWith('datum-') || c.startsWith('product-'));
    return `${kind ? `.${kind}` : element.localName}${text ? ` “${text}”` : ''}`;
  };
  const all = [...document.body.querySelectorAll('*')];

  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth) faults.add(`sideways: the page is ${page.scrollWidth}px wide in a window of ${page.clientWidth}px`);

  for (const element of all) {
    if (hidden(element) || element.matches('input, textarea, svg, svg *')) continue;
    const style = styleOf(element);
    if (style.display.startsWith('inline') && style.display === 'inline') continue;
    const past = element.scrollWidth - element.clientWidth;
    if (past > 1 && style.overflowX !== 'visible') faults.add(`sideways: ${name(element)} has ${past}px past its edge`);
    // It scrolls, and nothing that can be seen is past its end: a line and a Tab stop for an empty area (#377).
    if (/auto|scroll/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 1) {
      const top = element.getBoundingClientRect().top + element.clientTop - element.scrollTop;
      let end = 0;
      for (const inner of element.querySelectorAll('*')) {
        if (hidden(inner)) continue;
        // What an inner scroller holds ends where that scroller does.
        let box = inner;
        for (let up = inner.parentElement; up && up !== element; up = up.parentElement) if (styleOf(up).overflowY !== 'visible') box = up;
        end = Math.max(end, box.getBoundingClientRect().bottom - top);
      }
      if (end <= element.clientHeight + 1) faults.add(`empty scroll: ${name(element)} scrolls ${element.scrollHeight - element.clientHeight}px with nothing more to see`);
    }
  }

  // A control's box, and its focus ring where it has one, against every block round it that clips.
  const painted = new Set();
  for (const control of document.querySelectorAll('button, input, select, textarea, a[href], .datum-segmented, .datum-input-group')) {
    const box = control.getBoundingClientRect();
    if (control.closest('.datum-segmented') && control.matches('input')) painted.add(control.closest('.datum-segmented'));
    else if (box.width > 1 && !hidden(control)) painted.add(control);
  }
  for (const element of all) {
    const style = styleOf(element);
    if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0 && !hidden(element)) painted.add(element);
  }
  for (const control of painted) {
    const own = styleOf(control);
    const ring = own.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(own.outlineOffset) + parseFloat(own.outlineWidth));
    const box = control.getBoundingClientRect();
    for (let block = control.parentElement; block && block !== document.body; block = block.parentElement) {
      const style = styleOf(block);
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      // Scrolled out of view is not cut off, neither by the scroller nor by what is round it.
      if (/auto|scroll/.test(style.overflowY) && block.scrollHeight > block.clientHeight + 1) break;
      const outer = block.getBoundingClientRect();
      const clip = { left: outer.left + block.clientLeft, top: outer.top + block.clientTop };
      clip.right = clip.left + block.clientWidth;
      clip.bottom = clip.top + block.clientHeight;
      const cut = Math.max(clip.left - (box.left - ring), clip.top - (box.top - ring), box.right + ring - clip.right, box.bottom + ring - clip.bottom);
      if (cut > 0.5) { faults.add(`edge: ${name(control)}${ring ? ' and its focus ring' : ''} is cut ${cut.toFixed(1)}px by ${name(block).split(' “')[0]}`); continue; }
      const corners = [['TopLeft', -1, -1], ['TopRight', 1, -1], ['BottomLeft', -1, 1], ['BottomRight', 1, 1]];
      for (const [corner, x, y] of corners) {
        const round = Math.max(0, parseFloat(style[`border${corner}Radius`]) - block.clientLeft);
        const mine = (parseFloat(own[`border${corner}Radius`]) || 0) + ring;
        // The control's outermost point on the corner's diagonal, and the centre of the block's own corner.
        const at = [
          (x < 0 ? box.left - ring + mine : box.right + ring - mine) + x * mine * Math.SQRT1_2,
          (y < 0 ? box.top - ring + mine : box.bottom + ring - mine) + y * mine * Math.SQRT1_2,
        ];
        const centre = [x < 0 ? clip.left + round : clip.right - round, y < 0 ? clip.top + round : clip.bottom - round];
        const out = [(at[0] - centre[0]) * x, (at[1] - centre[1]) * y];
        if (out[0] > 0 && out[1] > 0 && Math.hypot(...out) > round + 0.25) faults.add(`corner: ${name(control)}${ring ? ' and its focus ring' : ''} is cut by the round ${corner} of ${name(block).split(' “')[0]}`);
      }
    }
  }
  return [...faults];
}
