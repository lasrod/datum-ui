// How a canvas reads DATUM: resolved values from the custom properties on its own element, so
// it follows the theme, density and forced colours of the region it sits in, and the moments it
// must draw again. Charts use it, and so can any product canvas that draws in DATUM's language,
// such as a diagram (component contract, "Canvas surfaces").

/** What changed, so a caller can skip work: only `dpr` needs a new backing store. */
export type CanvasStyleCause = 'theme' | 'media' | 'fonts' | 'dpr';

export interface CanvasStyle {
  /** A colour token resolved for this element, as `rgb()`: `color('surface.canvas')`. */
  color(token: string): string;
  /** A length token in CSS px: `px('type.control.size')` is 14 at the default text size. */
  px(token: string): number;
  /** The computed value of a token, as written: `value('font.family.mono')`. */
  value(token: string): string;
  /** The element's own font family, which is DATUM's UI stack inside a DATUM root. */
  readonly fontFamily: string;
  /** Forced colours are on: draw system colours (Canvas, CanvasText, Highlight, GrayText) instead. */
  readonly forced: boolean;
  /** Device pixels per CSS px, read when asked: size the backing store by it. */
  readonly dpr: number;
}

export interface CanvasStyleWatch {
  /** The current style. It is a fresh reading after each change. */
  readonly style: CanvasStyle;
  dispose(): void;
}

/** `surface.canvas` or `--datum-surface-canvas` → `--datum-surface-canvas`. */
export function tokenProperty(token: string): string {
  return token.startsWith('--') ? token : `--datum-${token.replaceAll('.', '-')}`;
}

/** A length as written in a token, in px; null when it needs layout to resolve. */
export function parseLength(value: string, rootPx: number): number | null {
  const m = /^(-?[\d.]+)(px|rem)?$/.exec(value.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === 'rem' ? n * rootPx : n;
}

/** Read the style once. Prefer `watchCanvasStyle`, which also says when to read it again. */
export function readCanvasStyle(el: Element): CanvasStyle {
  const cs = getComputedStyle(el);
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // A probe inherits the element's scope, so var() resolves as it would there, including
  // color-mix() and references between tokens. It opts out of forced colours, or every
  // colour would read as the system's.
  let probe: HTMLElement | null = null;
  const withProbe = <T>(apply: (p: HTMLElement) => T): T => {
    if (!probe) {
      probe = document.createElement('span');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;forced-color-adjust:none;inline-size:0;block-size:0';
      (el instanceof HTMLCanvasElement && el.parentElement ? el.parentElement : el).appendChild(probe);
      // Kept for the rest of the caller's turn, so a burst of reads shares one probe.
      queueMicrotask(() => {
        probe?.remove();
        probe = null;
      });
    }
    return apply(probe);
  };
  const colors = new Map<string, string>();
  const read: CanvasStyle = {
    value: (token) => cs.getPropertyValue(tokenProperty(token)).trim(),
    color(token) {
      const property = tokenProperty(token);
      let resolved = colors.get(property);
      if (resolved === undefined) {
        resolved = withProbe((p) => {
          p.style.color = `var(${property})`;
          return getComputedStyle(p).color;
        });
        colors.set(property, resolved);
      }
      return resolved;
    },
    px(token) {
      const raw = read.value(token);
      const direct = parseLength(raw, rootPx);
      if (direct !== null) return direct;
      return withProbe((p) => {
        p.style.inlineSize = `var(${tokenProperty(token)})`;
        return parseFloat(getComputedStyle(p).inlineSize) || 0;
      });
    },
    fontFamily: cs.fontFamily,
    forced: matchMedia('(forced-colors: active)').matches,
    // Live, not a reading: a redraw for any other reason must still use the current ratio.
    get dpr() { return devicePixelRatio || 1; },
  };
  return read;
}

/**
 * Read an element's DATUM style, and call `onChange` with a fresh reading whenever it must be
 * drawn again: a theme, palette or density change on any enclosing DATUM root, the colour scheme or forced
 * colours, a font finishing loading (canvas text does not follow it as DOM text does), or the
 * device pixel ratio, which a ResizeObserver does not report. Changes in one task arrive once.
 */
export function watchCanvasStyle(el: Element, onChange: (style: CanvasStyle, causes: Set<CanvasStyleCause>) => void): CanvasStyleWatch {
  let style = readCanvasStyle(el);
  let pending: Set<CanvasStyleCause> | null = null;
  let disposed = false;
  const notify = (cause: CanvasStyleCause) => {
    if (disposed) return;
    if (pending) { pending.add(cause); return; }
    pending = new Set([cause]);
    queueMicrotask(() => {
      const causes = pending!;
      pending = null;
      if (disposed) return;
      style = readCanvasStyle(el);
      onChange(style, causes);
    });
  };

  const theme = new MutationObserver(() => notify('theme'));
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.hasAttribute('data-datum')) {
      theme.observe(node, { attributes: true, attributeFilter: ['data-datum-theme', 'data-datum-palette', 'data-datum-density'] });
    }
  }
  const media = ['(prefers-color-scheme: dark)', '(forced-colors: active)', '(prefers-contrast: more)'].map((q) => matchMedia(q));
  const onMedia = () => notify('media');
  for (const q of media) q.addEventListener('change', onMedia);

  const onFonts = () => notify('fonts');
  document.fonts?.addEventListener('loadingdone', onFonts);

  // A resolution query matches one ratio, so it is armed again for each new one.
  let dprQuery: MediaQueryList | null = null;
  const onDpr = () => {
    notify('dpr');
    armDpr();
  };
  const armDpr = () => {
    dprQuery?.removeEventListener('change', onDpr);
    dprQuery = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener('change', onDpr);
  };
  armDpr();

  return {
    get style() { return style; },
    dispose() {
      disposed = true;
      theme.disconnect();
      for (const q of media) q.removeEventListener('change', onMedia);
      document.fonts?.removeEventListener('loadingdone', onFonts);
      dprQuery?.removeEventListener('change', onDpr);
    },
  };
}
