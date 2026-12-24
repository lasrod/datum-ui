// Right to left and forced colours, as far as a machine can judge them (#63), run by interact.mjs in each engine.
// It does not judge how either looks: read the screenshots shoot.mjs takes with --dir rtl and --forced-colors active.
//
// Right to left: the Components page and the screens with dir="rtl" on the root (the workbench's dir=rtl), no page
// overflowing sideways, and a representative set of components mirrored: every box inside them at the mirrored
// place, the borders and positioned marks on the other side, inset shadows turned and chevrons pointing the other
// way. Forced colours: every state in the Components page's matrices that a person must see (focus, selection,
// checked, chosen, invalid, unavailable, disabled) still differs from the state at rest in a system colour, and
// real keyboard focus draws a ring in one, on a sample of Tab stops through the page.

import { inflateSync } from 'node:zlib';

/** The pages checked right to left: the Components page and the main screens. */
const PAGES = ['components', 'compositions', 'screen-studio', 'screen-geo', 'screen-translation'];

/** Components whose every box should mirror right to left: start-aligned labels, lists, chevrons, bars, marks. */
const MIRRORED = [
  '.datum-field', '.datum-list:not(.datum-tree)', '.datum-tree', '.datum-table', '.datum-tabs', '.datum-segmented',
  '.datum-checkbox', '.datum-radio', '.datum-select', '.datum-menu', '.datum-menubar', '.datum-toolbar',
  '.datum-section', '.datum-steps', '.datum-notice', '.datum-statusbar', '.datum-quantity', '.datum-property-grid',
];
/** At most this many of each on the page: the first ones, which include the state matrices. */
const PER_COMPONENT = 8;

/** Columns of a state matrix whose look must survive forced colours, and the column each is compared with. */
const AT_REST = ['default', 'rest', 'unchecked', 'unchosen', 'none chosen', 'nothing selected', 'available'];
const MUST_SHOW = /^(focus|focused|disabled|selected|selection|checked|chosen|mixed|invalid|unavailable|selected \+ focused|selected and focused|item selected|item selected \+ focused|unavailable, focus|unavailable, chosen)$/;

/** The page's horizontal overflow: the document, the workbench's main region and each stage. */
const overflow = (page) => page.evaluate(() => [document.documentElement, document.querySelector('.wb-main'), ...document.querySelectorAll('.wb-stage')]
  .filter(Boolean)
  .map((el) => ({ el: el.className || el.tagName.toLowerCase(), over: el.scrollWidth - el.clientWidth }))
  .filter((o) => o.over > 1));

/**
 * The boxes inside each instance of `selectors`, relative to the instance: the start of each box from both edges,
 * its top and size, its side borders and inset shadow, and its ::before and ::after (positioned offsets, side
 * borders and which way a chevron drawn there points). Run in the page.
 */
function layoutOf([selectors, most, chevron]) {
  const points = new Function(`return (${chevron})`)();
  const px = (v) => Math.round(parseFloat(v) * 2) / 2 || 0;
  const shadow = (s) => (s === 'none' ? [] : s.split(/,(?![^(]*\))/).map((one) => {
    const numbers = one.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? [];
    return { x: px(numbers[0]), inset: one.includes('inset') };
  }));
  const sides = (s) => ({ l: px(s.borderLeftWidth) * (s.borderLeftStyle === 'none' ? 0 : 1), r: px(s.borderRightWidth) * (s.borderRightStyle === 'none' ? 0 : 1) });
  const pseudo = (el, which) => {
    const s = getComputedStyle(el, which);
    if (s.content === 'none' || s.display === 'none' || s.visibility === 'hidden') return null;
    const positioned = s.position === 'absolute' || s.position === 'fixed';
    return {
      left: positioned ? px(s.left) : null, right: positioned ? px(s.right) : null, ...sides(s),
      shadow: shadow(s.boxShadow), points: points(el, which),
    };
  };
  const result = {};
  for (const selector of selectors) {
    const roots = [...document.querySelectorAll(selector)].filter((el) => el.getClientRects().length > 0).slice(0, most);
    result[selector] = roots.map((root) => {
      const R = root.getBoundingClientRect();
      return [root, ...root.querySelectorAll('*')].map((el) => {
        const r = el.getBoundingClientRect();
        // Not compared: nothing, or a visually hidden 1px box.
        if (r.width <= 1 && r.height <= 1) return null;
        const s = getComputedStyle(el);
        // Not compared: an icon's drawing, whose shapes are the glyph's, and an inline box in running text, which
        // the bidi algorithm places by the text's own direction: English text stays left to right in a right-to-left
        // paragraph, so "Error:" in it is not at the right. Real right-to-left text is the owner's to check.
        if (el.closest('svg') !== el && el.closest('svg')) return null;
        if (s.display === 'inline' && el !== root) return null;
        return {
          name: `${el.tagName.toLowerCase()}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}`,
          start: px(r.left - R.left), end: px(R.right - r.right), top: px(r.top - R.top), width: px(r.width), height: px(r.height),
          ...sides(s), shadow: shadow(s.boxShadow), before: pseudo(el, '::before'), after: pseudo(el, '::after'),
        };
      });
    });
  }
  return result;
}

/** What is not mirrored between a box drawn left to right (`a`) and the same box right to left (`b`). */
function unmirrored(a, b) {
  const near = (x, y) => Math.abs(x - y) <= 1;
  const out = [];
  if (!near(a.start, b.end) || !near(a.width, b.width) || !near(a.top, b.top)) out.push(`box ${a.start}|${a.width} → ${b.end}|${b.width}`);
  if (a.l !== b.r || a.r !== b.l) out.push(`borders ${a.l}/${a.r} → ${b.l}/${b.r}`);
  const turned = (x, y) => x.length === y.length && x.every((s, i) => s.inset !== y[i].inset || !s.inset || near(s.x, -y[i].x));
  if (!turned(a.shadow, b.shadow)) out.push(`inset shadow x ${a.shadow.map((s) => s.x)} → ${b.shadow.map((s) => s.x)}`);
  for (const which of ['before', 'after']) {
    const p = a[which];
    const q = b[which];
    if (!p || !q) continue;
    if (p.left !== null && q.left !== null && (!near(p.left, q.right) || !near(p.right, q.left))) out.push(`::${which} at ${p.left}/${p.right} → ${q.left}/${q.right}`);
    if (p.l !== q.r || p.r !== q.l) out.push(`::${which} borders ${p.l}/${p.r} → ${q.l}/${q.r}`);
    if (!turned(p.shadow, q.shadow)) out.push(`::${which} inset shadow`);
    const mirror = { left: 'right', right: 'left' }[p.points] ?? p.points;
    if (q.points !== mirror) out.push(`::${which} points ${p.points} → ${q.points}`);
  }
  return out;
}

/**
 * A PNG as Playwright writes a screenshot (8 bits a channel, RGB or RGBA, not interlaced), as RGBA pixels. Decoded
 * here, not in the page under test, which hundreds of images made run out of memory.
 */
function decodePng(buffer) {
  let at = 8;
  let width = 0;
  let height = 0;
  let channels = 4;
  const data = [];
  while (at < buffer.length) {
    const length = buffer.readUInt32BE(at);
    const type = buffer.toString('latin1', at + 4, at + 8);
    const body = buffer.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0 || ![2, 6].includes(body[9])) throw new Error('decodePng reads 8-bit RGB or RGBA, not interlaced');
      channels = body[9] === 6 ? 4 : 3;
    } else if (type === 'IDAT') data.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const out = Buffer.alloc(width * height * 4);
  const line = Buffer.alloc(stride);
  const previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    raw.copy(line, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? line[x - channels] : 0;
      const b = previous[x];
      const c = x >= channels ? previous[x - channels] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      line[x] = (line[x] + [0, a, b, (a + b) >> 1, paeth][filter]) & 255;
    }
    line.copy(previous);
    for (let x = 0; x < width; x++) {
      for (let k = 0; k < 3; k++) out[(y * width + x) * 4 + k] = line[x * channels + k];
      out[(y * width + x) * 4 + 3] = channels === 4 ? line[x * channels + 3] : 255;
    }
  }
  return { w: width, h: height, data: out };
}

/** A part of a decoded image, by a rectangle in its pixels. */
function crop(image, { x, y, width, height }) {
  const [left, top] = [Math.max(0, Math.round(x)), Math.max(0, Math.round(y))];
  const w = Math.max(0, Math.min(Math.round(width), image.w - left));
  const h = Math.max(0, Math.min(Math.round(height), image.h - top));
  const data = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) image.data.copy(data, row * w * 4, ((top + row) * image.w + left) * 4, ((top + row) * image.w + left + w) * 4);
  return { w, h, data };
}

/** The system colours as a page in forced colours computes them, and its Canvas: run in the page. */
function systemColours() {
  const probe = document.body.appendChild(document.createElement('i'));
  const rgb = (name) => { probe.style.color = name; return getComputedStyle(probe).color.match(/\d+/g).slice(0, 3).map(Number); };
  const system = ['CanvasText', 'LinkText', 'VisitedText', 'ActiveText', 'ButtonText', 'ButtonBorder', 'ButtonFace', 'Field', 'FieldText',
    'Highlight', 'HighlightText', 'SelectedItem', 'SelectedItemText', 'Mark', 'MarkText', 'GrayText', 'AccentColor', 'AccentColorText'].map(rgb);
  const canvas = rgb('Canvas');
  probe.remove();
  return { system, canvas };
}

/**
 * How a screenshot of a state differs from one of the state at rest: the pixels that differ, and those of them
 * drawn in a system colour other than the page's own Canvas (text smoothed into the Canvas counts).
 */
function shownInSystemColours(a, b, { system, canvas }, tolerance = 24) {
  const close = (c, s, within = tolerance) => Math.abs(c[0] - s[0]) + Math.abs(c[1] - s[1]) + Math.abs(c[2] - s[2]) <= within;
  // A system colour, or text in one smoothed into the Canvas behind it, at least half of the way to it.
  const onLine = (c, s) => {
    const d = [s[0] - canvas[0], s[1] - canvas[1], s[2] - canvas[2]];
    const length = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    if (!length) return false;
    const t = ((c[0] - canvas[0]) * d[0] + (c[1] - canvas[1]) * d[1] + (c[2] - canvas[2]) * d[2]) / length;
    return t >= 0.5 && t <= 1.05 && close(c, canvas.map((v, i) => v + t * d[i]));
  };
  const w = Math.min(a.w, b.w);
  const h = Math.min(a.h, b.h);
  let differ = 0;
  let shown = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * a.w + x) * 4;
      const j = (y * b.w + x) * 4;
      const p = [a.data[i], a.data[i + 1], a.data[i + 2]];
      const q = [b.data[j], b.data[j + 1], b.data[j + 2]];
      if (close(p, q, 0)) continue;
      differ++;
      if (!close(q, canvas) && system.some((s) => onLine(q, s))) shown++;
    }
  }
  return { w, h, differ, shown };
}

export default async function rtlAndForcedColoursChecks({ hash, check, open, chevronPoints, engine }) {
  // --- Right to left: nothing overflows sideways ----------------------------------------------------------------
  for (const page of PAGES) {
    const ltr = await open(hash({ page }));
    const before = await overflow(ltr);
    await ltr.context().close();
    const rtl = await open(hash({ page, dir: 'rtl' }));
    const dir = await rtl.evaluate(() => document.documentElement.dir);
    const after = await overflow(rtl);
    check(`right to left, ${page}: the root is dir="rtl", and nothing overflows sideways that does not left to right`,
      dir === 'rtl' && after.length === 0, JSON.stringify({ dir, ltr: before, rtl: after }));
    await rtl.context().close();
  }

  // --- Right to left: a representative set of components mirrors ------------------------------------------------
  {
    const layouts = [];
    for (const dir of ['ltr', 'rtl']) {
      const page = await open(hash({ page: 'components', dir }));
      // A transition still running (a chevron's rotate) is read where it ends: Firefox does not run one out of view.
      await page.evaluate(() => document.getAnimations().forEach((a) => { if (a instanceof CSSTransition) a.finish(); }));
      layouts.push(await page.evaluate(layoutOf, [MIRRORED, PER_COMPONENT, chevronPoints.toString()]));
      await page.context().close();
    }
    const [ltr, rtl] = layouts;
    for (const selector of MIRRORED) {
      const found = [];
      let boxes = 0;
      (ltr[selector] ?? []).forEach((instance, n) => instance.forEach((a, i) => {
        const b = rtl[selector]?.[n]?.[i];
        if (!a) return;
        boxes++;
        if (!b || b.name !== a.name) found.push(`#${n} ${a.name}: not drawn the same right to left`);
        else for (const what of unmirrored(a, b)) found.push(`#${n} ${a.name}: ${what}`);
      }));
      check(`right to left, ${selector}: every box, border, positioned mark and chevron mirrors`,
        boxes > 0 && found.length === 0, boxes ? `${boxes} boxes in ${ltr[selector].length}; ${found.slice(0, 4).join('; ')}${found.length > 4 ? `; and ${found.length - 4} more` : ''}` : 'none on the page');
    }
  }

  // --- Right to left: a number keeps its characters' order (decisions/0074) -------------------------------------
  {
    const seen = { values: 0, cells: 0, inputs: 0 };
    const out = [];
    const loose = [];
    for (const name of PAGES) {
      const page = await open(hash({ page: name, dir: 'rtl' }));
      const numbers = await page.evaluate(() => {
        // A value with a sign or a group space is what the bidi algorithm reorders in a right-to-left paragraph.
        const reorderable = /^[−-]|\d[\s\u2009\u202f]\d/;
        const drawn = [...document.querySelectorAll('.datum-quantity-value, .datum-chart-value, .datum-table-cell[data-align="end"]')]
          .filter((el) => reorderable.test(el.textContent.trim()) && el.getClientRects().length)
          .map((el) => {
            // Its text, also where it is inside a reference's button.
            const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) }).nextNode();
            if (!text) return { text: el.textContent.trim(), inOrder: false };
            const at = (i) => { const r = document.createRange(); r.setStart(text, i); r.setEnd(text, i + 1); return r.getBoundingClientRect().left; };
            const value = text.textContent;
            const first = value.search(/\S/);
            const last = value.length - 1 - [...value].reverse().join('').search(/\S/);
            return { text: value.trim(), cell: el.matches('.datum-table-cell'), inOrder: at(first) < at(last) };
          });
        const inputs = [...document.querySelectorAll('.datum-quantity-input')].map((el) => {
          const style = getComputedStyle(el);
          return { value: el.value, isolated: style.direction === 'ltr' && style.unicodeBidi === 'isolate' };
        });
        return { drawn, inputs };
      });
      seen.values += numbers.drawn.filter((n) => !n.cell).length;
      seen.cells += numbers.drawn.filter((n) => n.cell).length;
      seen.inputs += numbers.inputs.length;
      out.push(...numbers.drawn.filter((n) => !n.inOrder).map((n) => `${name}: ${n.text}`));
      loose.push(...numbers.inputs.filter((n) => !n.isolated).map((n) => `${name}: ${n.value}`));
      await page.context().close();
    }
    check('right to left, every page: a signed or grouped number is drawn in its characters\' order, its sign first, in a table too',
      seen.values >= 3 && seen.cells >= 3 && out.length === 0, `${seen.values} values, ${seen.cells} cells; out of order: ${out.join(', ')}`);
    check('right to left, every page: every quantity input is a left-to-right isolate',
      seen.inputs > 0 && loose.length === 0, `${seen.inputs} inputs; not isolated: ${loose.join(', ')}`);
  }

  // --- Forced colours: what a state shows survives, in a system colour -------------------------------------------
  const STATES = 'forced colours: focus, selection, checked, chosen, invalid and unavailable each differ from rest, in a system colour, in every state matrix';
  const RINGS = 'forced colours: keyboard focus draws a ring in a system colour, on a sample of Tab stops through the Components page';
  // WebKit forces no colour (interact.mjs's NOT_IN says so for every check named for forced colours): not run there.
  if (engine === 'webkit') {
    check(STATES, false);
    check(RINGS, false);
    return;
  }
  {
    // The pairs a matrix shows: a state's cell and the cell at rest in its row. Each is shot without forced colours
    // first: a pair that looks the same there (a row where the column's state does not apply) proves nothing.
    const shoot = async (page) => {
      await page.mouse.move(0, 0);
      const matrices = page.locator('.wb-matrix');
      const count = await matrices.count();
      const pairs = [];
      for (let m = 0; m < count; m++) {
        const matrix = matrices.nth(m);
        const plan = await matrix.evaluate((el, [rest, show]) => {
          const columns = Number(getComputedStyle(el).getPropertyValue('--cols')) || 0;
          const kids = [...el.children];
          // With row labels, an empty corner comes first and each row starts with its label.
          const labelled = kids[0]?.matches('span:empty');
          const first = labelled ? 1 : 0;
          const width = columns + first;
          const heads = kids.slice(first, first + columns);
          if (!columns || heads.some((k) => !k.classList.contains('wb-matrix-head'))) return null;
          const names = heads.map((k) => k.textContent.trim());
          const base = names.findIndex((h) => rest.includes(h));
          if (base < 0) return null;
          const pattern = new RegExp(show);
          const box = el.getBoundingClientRect();
          const rect = (k) => { const r = k.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, width: r.width, height: r.height }; };
          const rows = [];
          for (let start = first + columns; start + width <= kids.length; start += width) {
            const label = labelled ? kids[start].textContent.trim() : '';
            const at = (c) => kids[start + first + c];
            names.forEach((h, c) => {
              if (c !== base && pattern.test(h)) rows.push({ cell: start + first + c, head: h, label, rest: rect(at(base)), state: rect(at(c)) });
            });
          }
          return rows;
        }, [AT_REST, MUST_SHOW.source]);
        if (!plan?.length) continue;
        // One shot of the whole matrix, cut into its cells here: a shot per cell, hundreds on this long page, crashed
        // Chromium's renderer now and then.
        const image = decodePng(await matrix.screenshot({ animations: 'disabled' }));
        for (const pair of plan) pairs.push({ m, cell: pair.cell, head: pair.head, label: pair.label, rest: crop(image, pair.rest), state: crop(image, pair.state) });
      }
      return pairs;
    };
    const plainPage = await open(hash({ page: 'components' }));
    const plain = await shoot(plainPage);
    const colours = await plainPage.evaluate(systemColours);
    const shows = new Set();
    for (const pair of plain) {
      const seen = shownInSystemColours(pair.rest, pair.state, colours);
      if (seen.differ > 0) shows.add(`${pair.m}:${pair.cell}`);
    }
    await plainPage.context().close();

    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const forced = await shoot(page);
    const forcedColours = await page.evaluate(systemColours);
    const lost = [];
    let compared = 0;
    for (const { m, cell, head, label, rest, state } of forced) {
      if (!shows.has(`${m}:${cell}`)) continue;
      const seen = shownInSystemColours(rest, state, forcedColours);
      compared++;
      // A 1px edge along a 16px row is 16 pixels: fewer, in a system colour, is a state a person cannot see.
      if (seen.shown < 16) lost.push(`${label || `matrix ${m}`} / ${head}: ${seen.shown} of ${seen.differ} changed pixels in a system colour`);
    }
    check(STATES, compared > 20 && lost.length === 0,
      `${compared} compared of ${shows.size} that differ without forced colours; ${lost.slice(0, 6).join('; ')}${lost.length > 6 ? `; and ${lost.length - 6} more` : ''}`);

    // Real keyboard focus, on a sample of Tab stops spread through the page: each draws a ring in a system colour.
    const stops = await page.evaluate(() => {
      // Not the pictures of a state: a forced one, and the notice drawn over a control to show that it covers it.
      const all = [...document.querySelectorAll('.wb-stage a[href], .wb-stage button, .wb-stage input, .wb-stage select, .wb-stage textarea, .wb-stage [tabindex="0"]')]
        .filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0 && !el.closest('[data-force], .wb-notice-over, [inert], [aria-hidden="true"]'));
      const step = Math.max(1, Math.floor(all.length / 40));
      return all.filter((_, i) => i % step === 0).slice(0, 40).map((el, i) => { el.setAttribute('data-ring-probe', String(i)); return i; });
    });
    const unringed = [];
    let ringed = 0;
    for (const i of stops) {
      const target = page.locator(`[data-ring-probe="${i}"]`);
      await target.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
      await target.focus();
      // A key that moves nothing makes the focus visible, as Tab would, without leaving the element.
      await page.keyboard.press('Shift');
      const focused = await page.evaluate((n) => document.activeElement?.getAttribute('data-ring-probe') === String(n) && document.activeElement.matches(':focus-visible'), i);
      if (!focused) continue;
      ringed++;
      const r = await target.boundingBox();
      const clip = { x: Math.max(0, r.x - 4), y: Math.max(0, r.y - 4), width: r.width + 8, height: r.height + 8 };
      const ring = await page.screenshot({ clip, animations: 'disabled' });
      await target.evaluate((el) => el.blur());
      const rest = await page.screenshot({ clip, animations: 'disabled' });
      const seen = shownInSystemColours(decodePng(rest), decodePng(ring), forcedColours);
      // Half a 1px line round the element at least: a ring that is there, not a speck. A control with an active item
      // (the diagram) draws its ring on that item, so the item's size is what counts.
      const on = await target.evaluate((el) => {
        const active = document.getElementById(el.getAttribute('aria-activedescendant') ?? '');
        const { width, height } = (active ?? el).getBoundingClientRect();
        return { width, height };
      });
      if (seen.shown < on.width + on.height) unringed.push(`${await target.evaluate((el) => el.getAttribute('aria-label') || el.textContent.trim().slice(0, 24) || el.tagName)}: ${seen.shown} px`);
    }
    check(RINGS, ringed >= 20 && unringed.length === 0, `${ringed} of ${stops.length} sampled took visible focus; ${unringed.join('; ')}`);
    await page.context().close();
  }
}
