// The specimen uses opaque DATUM surfaces. Measure the painted row, including its selection.
function changesIn(surface) {
  function luminance(rgb) {
    const [r, g, b] = rgb.match(/[\d.]+/g).map(Number).map((v) => v / 255)
      .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return [...surface.querySelectorAll('.datum-changed-text')].map((element) => {
    const style = getComputedStyle(element);
    let background = style.backgroundColor;
    for (let parent = element.parentElement; parent && background === 'rgba(0, 0, 0, 0)'; parent = parent.parentElement) {
      background = getComputedStyle(parent).backgroundColor;
    }
    const a = luminance(style.color);
    const b = luminance(background);
    return {
      tag: element.localName, line: style.textDecorationLine, stroke: style.textDecorationStyle,
      ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
    };
  });
}

export default async function changedTextChecks({ hash, check, open, engine }) {
  for (const [theme, density, locale, forcedColors] of [
    ['light', 'compact', 'en', 'none'],
    ['dark', 'touch', 'ja', 'none'],
    ...(engine === 'webkit' ? [] : [['dark', 'compact', 'en', 'active']]),
  ]) {
    const page = await open(hash({ page: 'components', theme, density, locale }), {
      forcedColors, viewport: { width: 360, height: 800 },
    });
    try {
      if (forcedColors === 'active') {
        check('changed text: forced colours are active', await page.evaluate(() => matchMedia('(forced-colors: active)').matches));
      }
      const results = await page.getByTestId('changed-text').evaluate(changesIn);
      const mode = forcedColors === 'active' ? 'forced colours' : theme;
      check(`changed text: a strike and double underline in prose and both rows (${mode})`,
        results.length === 6 && results.every(({ tag, line, stroke }, i) => i % 2 === 0
          ? tag === 'del' && line === 'line-through'
          : tag === 'ins' && line === 'underline' && stroke === 'double'));
      if (forcedColors === 'none') {
        check(`changed text: each reading meets 4.5:1 (${mode})`,
          results.length === 6 && results.every(({ ratio }) => ratio >= 4.5),
          results.map(({ ratio }) => ratio.toFixed(2)).join(', '));
      }
    } finally {
      await page.context().close();
    }
  }
}
