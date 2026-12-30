import { AxeBuilder } from '@axe-core/playwright';

/** Every mark in the block, with what is painted under it. */
function marksIn(block) {
  function luminance(rgb) {
    const [r, g, b] = rgb.match(/[\d.]+/g).map(Number).map((v) => v / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return [...block.querySelectorAll('.datum-marked-text > mark')].map((mark) => {
    const style = getComputedStyle(mark);
    const round = getComputedStyle(mark.parentElement);
    let background = style.backgroundColor;
    for (let el = mark.parentElement; el && background === 'rgba(0, 0, 0, 0)'; el = el.parentElement) background = getComputedStyle(el).backgroundColor;
    const [a, b] = [luminance(style.color), luminance(background)];
    return {
      own: style.backgroundColor, line: style.textDecorationLine, heavier: Number(style.fontWeight) > Number(round.fontWeight), selected: !!mark.closest('[aria-selected="true"]'),
      disabled: !!mark.closest('[aria-disabled="true"]'), ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
    };
  });
}

/** What a search found, in <mark> (decisions/0094): shown without colour, on the selected row too, and read as plain text. */
export default async function markedTextChecks({ open, hash, check, engine, chromiumOnly, AX_TREE }) {
  for (const [theme, density, locale, forcedColors] of [
    ['light', 'compact', 'en', 'none'], ['dark', 'touch', 'ja', 'none'], ...(engine === 'webkit' ? [] : [['light', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'components', view: 'frame', example: 'marked-text', theme, density, locale }), { viewport: { width: 1100, height: 800 }, forcedColors });
    const mode = forcedColors === 'active' ? 'forced colours' : theme;
    const block = page.locator('[data-example-id="marked-text"]');
    const marks = await block.evaluate(marksIn);
    check(`marked text: every mark is underlined, heavier and with no fill of its own (${mode})`,
      marks.length > 4 && marks.some((m) => m.selected) && marks.every((m) => m.own === 'rgba(0, 0, 0, 0)' && m.line === 'underline' && m.heavier), JSON.stringify(marks.find((m) => m.own !== 'rgba(0, 0, 0, 0)' || m.line !== 'underline' || !m.heavier) ?? marks.length));
    if (forcedColors === 'active') {
      // DATUM's own colour, kept on the system's surface, could be dark on dark.
      const colours = await block.evaluate((el) => {
        const probe = document.createElement('i');
        el.append(probe);
        const system = (name) => { probe.style.color = name; return getComputedStyle(probe).color; };
        const want = { text: system('CanvasText'), grey: system('GrayText') };
        const got = [...el.querySelectorAll('mark')].map((mark) => [getComputedStyle(mark).color, mark.closest('[aria-disabled="true"]') ? want.grey : want.text]);
        probe.remove();
        return got;
      });
      check('marked text: in forced colours a mark has the system\'s text colour, and grey in an unavailable row', colours.every(([is, wanted]) => is === wanted), JSON.stringify(colours.find(([is, wanted]) => is !== wanted) ?? colours.length));
    }
    if (forcedColors === 'none') {
      const low = marks.filter((m) => !m.disabled).sort((a, b) => a.ratio - b.ratio)[0];
      check(`marked text: a mark is at least 4.5:1 on its row, selected too (${mode})`, low.ratio >= 4.5, low.ratio.toFixed(2));
      const { violations } = await new AxeBuilder({ page }).include('[data-testid="marked-text"]').analyze();
      check(`marked text: passes axe (${mode})`, violations.length === 0, violations.map((v) => v.id).join(', '));
    }
    await page.context().close();
  }
  const name = 'marked text: an option with marks has the plain text as its name and its description';
  const named = chromiumOnly(AX_TREE);
  if (engine !== 'chromium') return named(name);
  const page = await open(hash({ page: 'compositions' }));
  const row = page.locator('[data-find-demo]').first().getByRole('option').filter({ hasText: 'G7' });
  await row.evaluate((el) => { el.dataset.axWanted = ''; });
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ax-wanted]' });
  const { nodes: [ax] } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  named(name, ax.name.value === 'G7 Goal A sensor failure is detected' && ax.description.value.startsWith('Each pedal sensor is compared with the other every 10 ms, and a failure is reported Under S2'),
    `${ax.name.value} | ${ax.description.value}`);
  await page.context().close();
}
