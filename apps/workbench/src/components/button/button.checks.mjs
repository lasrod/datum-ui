// The Button's checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function buttonChecks({ hash, check, open, chevronPoints }) {
  // A primary button's hover and pressed fills are told apart, and its label only gets clearer (decisions/0088, #388).
  for (const palette of ['moss', 'blue']) {
    for (const theme of ['light', 'dark']) {
      const page = await open(hash({ page: 'components', palette, theme }));
      const button = page.locator('[data-example-id="button"] .datum-button[data-variant="primary"]:not([aria-disabled="true"], :disabled, [data-loading], [aria-haspopup])').first();
      await button.scrollIntoViewIfNeeded();
      await page.addStyleTag({ content: '.datum-button { transition: none !important; }' });
      const read = () => button.evaluate((el) => {
        const context = document.createElement('canvas').getContext('2d');
        const rgb = (colour) => { context.fillStyle = colour; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        return { fill: rgb(getComputedStyle(el).backgroundColor), text: rgb(getComputedStyle(el).color) };
      });
      await page.mouse.move(0, 0);
      const rest = await read();
      await button.hover();
      const hover = await read();
      await page.mouse.down();
      const pressed = await read();
      await page.mouse.move(0, 0);
      await page.mouse.up();
      const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const contrast = ({ fill, text }) => { const [a, b] = [light(fill), light(text)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };
      const step = (a, b) => Math.hypot(...a.fill.map((v, i) => v - b.fill[i]));
      const steps = [step(rest, hover), step(hover, pressed)];
      const ratios = [rest, hover, pressed].map(contrast);
      check(`primary button (${palette}, ${theme}): pressed is told apart from hover, and the label's contrast rises`,
        steps[0] > 4 && steps[1] > 2 * steps[0] && ratios[0] >= 4.5 && ratios[1] > ratios[0] && ratios[2] > ratios[1], JSON.stringify({ steps, ratios }));
      await page.context().close();
    }
  }
  // Menu button (decisions/0070): Select's chevron at the end, after the label and the icon; none on an
  // icon-only trigger or a popover's; it does not turn while open; the open trigger is pressed; mirrored.
  {
    const page = await open(hash({ page: 'components', theme: 'light', density: 'touch' }));
    // Where the chevron is, from what is drawn around it: the room between the last of the label and the
    // content box's end (or start, right to left) is the gap, the chevron's 2px margins and its 7px box.
    const layout = (el) => {
      const s = getComputedStyle(el);
      const b = el.getBoundingClientRect();
      const text = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      const range = document.createRange();
      if (text) range.selectNodeContents(text);
      const t = text ? range.getBoundingClientRect() : null;
      const icon = el.querySelector(':scope > svg')?.getBoundingClientRect();
      const rtl = s.direction === 'rtl';
      const startEdge = rtl ? b.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight) : b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
      const endEdge = rtl ? b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft) : b.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
      const chevron = getComputedStyle(el, '::before');
      return {
        content: chevron.content,
        after: t ? Math.round((rtl ? t.left - endEdge : endEdge - t.right) * 100) / 100 : null,
        iconFirst: icon && t ? (rtl ? icon.left > t.right : icon.right < t.left) && Math.abs((rtl ? startEdge - icon.right : icon.left - startEdge)) < 1 : null,
        colour: chevron.borderBottomColor,
      };
    };
    const room = 8 + 2 + 7 + 2;
    const byName = (scope, name) => page.locator(scope).getByRole('button', { name, exact: true });

    const plain = page.locator('.wb-row', { hasText: 'Last action:' }).getByRole('button', { name: 'Actions', exact: true });
    await plain.scrollIntoViewIfNeeded();
    const closed = await plain.evaluate(layout);
    const closedWay = await plain.evaluate(chevronPoints, '::before');
    check('menu button: the chevron is drawn after the label, at the end, pointing down',
      closed.content === '""' && Math.abs(closed.after - room) <= 0.5 && closedWay === 'down', JSON.stringify({ ...closed, closedWay }));

    const pressed = await page.evaluate(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--datum-surface-pressed)';
      document.querySelector('[data-datum]').append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    await plain.click();
    await page.locator('.datum-popover[data-kind="menu"] [role="menu"]').first().waitFor();
    await page.waitForTimeout(150);
    const opened = await plain.evaluate((el) => ({ expanded: el.getAttribute('aria-expanded'), haspopup: el.getAttribute('aria-haspopup'), bg: getComputedStyle(el).backgroundColor }));
    const openWay = await plain.evaluate(chevronPoints, '::before');
    check('menu button: open, it is pressed and its chevron has not turned (the pointer still on it)',
      opened.expanded === 'true' && opened.bg === pressed && openWay === 'down', JSON.stringify({ ...opened, pressed, openWay }));
    await page.keyboard.press('Escape');

    // A trigger's own icon comes first; the chevron is still last.
    const withIcon = await byName('[data-menu-button-rtl]', 'Layout').evaluate(layout);
    const studioView = await page.locator('.wb-matrix .datum-button[aria-haspopup]', { hasText: 'Layout' }).first().evaluate(layout);
    check('menu button: with an icon, the icon leads and the chevron is after the label',
      studioView.iconFirst === true && Math.abs(studioView.after - room) <= 0.5, JSON.stringify(studioView));

    // Right to left: the chevron at the end, the left, and still pointing down, closed and open.
    const rtlWays = [];
    for (const button of await page.locator('[data-menu-button-rtl] .datum-button:not([data-icon-only])').all()) rtlWays.push(await button.evaluate(chevronPoints, '::before'));
    check('menu button, right to left: the icon leads, the chevron is at the end, the left, pointing down open or closed',
      withIcon.iconFirst === true && Math.abs(withIcon.after - room) <= 0.5 && rtlWays.length === 2 && rtlWays.every((w) => w === 'down'),
      JSON.stringify({ withIcon, rtlWays }));

    // None on an icon-only trigger, nor on a popover's or a dialog's.
    const iconOnly = await page.locator('.datum-button[data-icon-only][aria-haspopup]').evaluateAll((els) => els.map((el) => getComputedStyle(el, '::before').content));
    const popoverTrigger = await page.getByRole('button', { name: 'Open popover', exact: true }).evaluateAll((els) => els.map((el) => ({ haspopup: el.getAttribute('aria-haspopup'), content: getComputedStyle(el, '::before').content })));
    check('menu button: an icon-only trigger draws no chevron, nor does a button that opens a popover',
      iconOnly.length >= 3 && iconOnly.every((c) => c === 'none') && popoverTrigger.length >= 2 && popoverTrigger.every((p) => p.content === 'none'),
      JSON.stringify({ iconOnly, popoverTrigger }));

    // Unavailable: the disabled text colour. Loading: the spinner alone after 300 ms.
    const states = page.locator('[data-menu-button-states]');
    const unavailable = await byName('[data-menu-button-states]', 'Arrange').first().evaluate((el) => ({
      chevron: getComputedStyle(el, '::before').borderBottomColor, text: getComputedStyle(el).color,
    }));
    await page.waitForTimeout(350);
    const loading = await states.getByRole('button', { name: 'Publish', exact: true }).evaluate((el) => ({
      chevron: getComputedStyle(el, '::before').opacity, spinner: getComputedStyle(el, '::after').opacity,
    }));
    check('menu button: unavailable, its chevron is in the disabled text colour; loading, only the spinner shows',
      unavailable.chevron === unavailable.text && loading.chevron === '0' && loading.spinner === '1', JSON.stringify({ unavailable, loading }));
    await page.context().close();
  }

  // Forced colours: the chevron is the button's own text colour, and the open trigger keeps a boundary.
  {
    const page = await open(hash({ page: 'components' }), { forcedColors: 'active' });
    const marks = await page.locator('.wb-matrix .datum-button[aria-haspopup]:not([data-icon-only])').evaluateAll((els) => els.map((el) => ({
      chevron: getComputedStyle(el, '::before').borderBottomColor, text: getComputedStyle(el).color,
    })));
    const open_ = await page.locator('[data-menu-button-states]').getByRole('button', { name: 'Hidden kinds', exact: true }).evaluate((el) => getComputedStyle(el).borderTopColor);
    const highlight = await page.evaluate(() => { const probe = document.createElement('i'); probe.style.color = 'Highlight'; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; });
    check('menu button, forced colours: the chevron follows the text colour, GrayText when unavailable; open has a Highlight boundary',
      marks.length >= 15 && marks.every((m) => m.chevron === m.text) && open_ === highlight, JSON.stringify({ sample: marks.slice(0, 2), open_, highlight }));
    await page.context().close();
  }

  // Text of any length (#422): in 14rem, and in 8rem, nothing leaves the box at any density, and one line is a button's height.
  for (const [density, locale] of [['compact', 'en'], ['comfortable', 'ja'], ['touch', 'en'], ['touch', 'ja']]) {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'button', density, locale }));
    const seen = await page.locator('[data-button-wrap]').evaluate((el) => ['14rem', '8rem'].map((width) => {
      el.style.inlineSize = width;
      const style = getComputedStyle(el);
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const buttons = [...el.querySelectorAll('.datum-button')].map((button) => {
        const text = document.createRange();
        text.selectNodeContents(button);
        const [box, words] = [button.getBoundingClientRect(), text.getBoundingClientRect()];
        return { width: box.width, height: box.height, inside: words.left >= box.left && words.right <= box.right + 0.5 && words.top >= box.top && words.bottom <= box.bottom };
      });
      return { room, buttons };
    }));
    check(`button that wraps (${density}, ${locale}): its text breaks inside it, and it is no wider than what holds it`,
      seen.every(({ room, buttons }) => buttons.slice(0, 4).every((b) => b.inside && b.width <= room + 0.5) && buttons.slice(0, 3).every((b) => b.height > buttons[4].height + 10)), JSON.stringify(seen));
    check(`button that wraps (${density}, ${locale}): on one line it is as any button`,
      seen[0].buttons[3].height === seen[0].buttons[4].height && Math.abs(seen[0].buttons[3].width - seen[0].buttons[4].width) < 0.5, JSON.stringify(seen[0].buttons.slice(3)));
    // In a row that does not wrap, it gives way, and the button beside it, which cannot break its text, keeps its width.
    const beside = await page.locator('[data-button-wrap]').evaluate((el) => {
      el.style.inlineSize = '14rem';
      const [long, , , , plain] = el.querySelectorAll('.datum-button');
      const own = plain.getBoundingClientRect().width;
      for (const each of el.querySelectorAll('.datum-button')) if (each !== long && each !== plain) each.style.display = 'none';
      el.style.flexWrap = 'nowrap';
      return { own, now: plain.getBoundingClientRect().width, inside: plain.scrollWidth <= plain.clientWidth };
    });
    check(`button that wraps (${density}, ${locale}): it does not crush the button beside it`, beside.own - beside.now < 1 && beside.inside, JSON.stringify(beside));
    await page.context().close();
  }
}
