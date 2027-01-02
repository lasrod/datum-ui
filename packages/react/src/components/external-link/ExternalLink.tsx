import { useCallback, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ComponentPropsWithRef, type MouseEvent, type ReactNode, type Ref } from 'react';
import { Focusable, Tooltip as AriaTooltip, TooltipTrigger } from 'react-aria-components';
import { useOverlayRoot } from '../../DatumRoot';
import { assignRefs, cx } from '../../internal';
import { langOf } from '../../components/field/language';
import { TOOLTIP_CLOSE_DELAY, TOOLTIP_DELAY, TOOLTIP_OFFSET } from '../../components/tooltip/Tooltip';

/** The schemes an external link opens unless a product gives its own: http and https. */
export const EXTERNAL_SCHEMES: readonly string[] = ['http', 'https'];

/** Schemes whose address names a host after `//` (the WHATWG URL standard's special schemes). */
const SPECIAL = new Set(['http', 'https', 'ws', 'wss', 'ftp', 'file']);

/**
 * Characters that never stand in an address shown as a link: controls, every space and line separator,
 * format characters (bidi controls, zero-width characters, the soft hyphen, the byte-order mark), lone
 * surrogates, the backslash a browser reads as a slash, and the invisible fillers and variation selectors
 * that are not format characters. A browser drops some of these and reads others as something else, so
 * the address shown would not be the address opened (#121).
 */
// eslint-disable-next-line no-misleading-character-class -- each mark is refused on its own, not as a sequence
const REFUSED = /[\p{Cc}\p{Cf}\p{Cs}\p{Z}\\͏ᅟᅠ᠋-᠏ㅤ︀-️ﾠ]/u;

/**
 * The address an external link opens, or `null` when the text is not one to open. A link to it is
 * `href` exactly as this returns it: the address the browser parses (WHATWG URL), with a host that is
 * not ASCII in its punycode form, so `https://аpple.com` (a Cyrillic а) shows as `xn--pple-43d.com`.
 *
 * Refused, so the text stays text:
 * - a scheme not in `schemes` (http and https by default), or written in capitals (`HTTPS:`, `Http:`):
 *   a product's rule reads the scheme as it is written, and so does this;
 * - a relative address, and an http or https one without `//` (`https:example.org`);
 * - a user name or password before the host (`https://trusted@evil.example`);
 * - white space anywhere, controls, bidi and zero-width characters, and backslashes (`REFUSED`);
 * - anything the URL parser refuses.
 */
export function externalHref(text: string, schemes: readonly string[] = EXTERNAL_SCHEMES): string | null {
  if (typeof text !== 'string' || text === '' || REFUSED.test(text)) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(text)?.[1];
  if (!scheme || !schemes.some((allowed) => allowed.toLowerCase().replace(/:$/, '') === scheme)) return null;
  const special = SPECIAL.has(scheme);
  if (special && !text.startsWith(`${scheme}://`)) return null;
  // The authority as written: empty (`http:///x`, which a browser reads as `http://x/`), or with a user
  // name before an @, empty or not, is refused.
  const authority = special ? /^[^/?#]*/.exec(text.slice(scheme.length + 3))![0] : '';
  if (special && scheme !== 'file' && (authority === '' || authority.includes('@'))) return null;
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== `${scheme}:` || url.username !== '' || url.password !== '') return null;
  if (special && scheme !== 'file' && url.hostname === '') return null;
  return url.href;
}

export type ExternalLinkProps = Omit<ComponentPropsWithRef<'a'>, 'href' | 'children' | 'target' | 'rel' | 'ref'> & {
  /** The link, or the text that stands in its place when the address may not open. */
  ref?: Ref<HTMLAnchorElement | HTMLSpanElement>;
  /** The address, as the product holds it. It opens only if `externalHref` accepts it; otherwise it shows as text. */
  href: string;
  /**
   * The text, when it is not the address. Omitted, the text is the address that opens (host in punycode),
   * which is what a product shows wherever the person must see where a link goes before using it.
   */
  children?: ReactNode;
  /**
   * The language of the text, as a BCP 47 tag ("ja"), where it is not the interface's; `null` for a text that has
   * none. Its `lang` goes on the text alone: `opensLabel` stays in the interface's language, and the arrow stays
   * with the last character, which it does not for a `<span lang>` given as the children (#352).
   */
  textLanguage?: string | null;
  /** The schemes that open, without the colon. http and https by default. */
  schemes?: readonly string[];
  /**
   * Opens the address itself, as a desktop shell does through the system's browser: the default (a new tab)
   * is prevented, and this is called inside the click, so nothing is lost to a popup blocker. A middle
   * click comes here too. Without it, the link opens a new tab with `rel="noopener noreferrer"`.
   */
  onOpen?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
  /**
   * Where it opens, read after the text as part of the link's name and not shown: "(opens in a new tab)"
   * by default. Give the product's words, in its language: "(opens in your browser)" with `onOpen`,
   * "（新しいタブで開きます）". A space goes before it unless it starts with a character that is not ASCII.
   */
  opensLabel?: string;
  /** Monospace, for an address. */
  mono?: boolean;
  /** Breaks between any two characters, for an address. On by default when the text is the address. */
  breakAnywhere?: boolean;
};

/** The text without its last character, and that character (a grapheme, so an emoji or a kana with its mark stays whole). */
function lastCharacter(text: string): [string, string] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const all = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)];
    const last = all.at(-1);
    return last ? [text.slice(0, last.index), last.segment] : ['', ''];
  }
  const all = Array.from(text);
  return [all.slice(0, -1).join(''), all.at(-1) ?? ''];
}

/**
 * A way out of the product to an address (#121): a real `<a href>`, with the address as its text by
 * default, an arrow after it, and where it opens in its name. It keeps the text's colour and an
 * underline. The address is checked first (`externalHref`): one that may not open is the same text
 * with no link, so there is no disabled link.
 *
 * Where the text is not the address that opens, or is cut, a tooltip shows that address on hover and
 * focus. In a `Table` cell that truncates, the table's own tooltip shows the cell's text instead.
 * Not `ReferenceLink`, which is a button to an object inside the product.
 */
export function ExternalLink({
  href: given,
  children,
  textLanguage,
  schemes = EXTERNAL_SCHEMES,
  onOpen,
  opensLabel = '(opens in a new tab)',
  mono,
  breakAnywhere,
  className,
  onClick,
  onAuxClick,
  ref,
  ...rest
}: ExternalLinkProps) {
  const href = externalHref(given, schemes);
  const lang = langOf(textLanguage);
  const anywhere = breakAnywhere ?? children === undefined;
  const root = useOverlayRoot();
  const own = useRef<HTMLAnchorElement | null>(null);
  const setRef = useCallback((node: HTMLAnchorElement | null) => assignRefs(node, own, ref), [ref]);

  // Cut: the link reaches past the inline edges of the box that clips it, the nearest ancestor whose
  // overflow is not visible. A truncating table cell shows its own tooltip, so the link adds none there.
  const [cut, setCut] = useState(false);
  const [inCell, setInCell] = useState(false);
  useLayoutEffect(() => {
    const link = own.current;
    if (!link) return;
    if (link.closest('[data-truncate]')) {
      setInCell(true);
      return;
    }
    setInCell(false);
    if (typeof ResizeObserver === 'undefined') return;
    let clip: HTMLElement | null = link.parentElement;
    const clips = (element: HTMLElement) => !['visible', ''].includes(getComputedStyle(element).overflowX);
    while (clip && clip !== document.body && !clips(clip)) clip = clip.parentElement;
    if (!clip || clip === document.body) return;
    const box = clip;
    const measure = () => {
      const edges = box.getBoundingClientRect();
      const start = edges.left + box.clientLeft;
      const end = start + box.clientWidth;
      const own = link.getBoundingClientRect();
      setCut(own.left < start - 1 || own.right > end + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(link);
    measure();
    return () => observer.disconnect();
  }, [href]);

  if (href === null) {
    // The same text with no link, keeping what applies to a span: id, aria-*, data-*, title, style and
    // the ref. What only a link has goes, and so do onClick and onAuxClick, which are about opening.
    const { download: _download, hrefLang: _hrefLang, media: _media, ping: _ping, referrerPolicy: _referrerPolicy, type: _type, ...span } = rest;
    return (
      <span ref={ref as Ref<HTMLSpanElement>} {...(span as ComponentPropsWithoutRef<'span'>)} {...(lang === undefined ? {} : { lang })}
        className={cx('datum-external-link-text', mono && 'datum-mono', className)} data-break={anywhere ? 'anywhere' : undefined}>
        {children ?? given}
      </span>
    );
  }

  const differs = children !== undefined && children !== href;
  // The arrow goes with the last character, in a piece that never wraps, so no engine draws it alone or over the
  // text (#238). `display: inline` said in the element too: a test's DOM without the styles takes an element of
  // no known display for a block, and would put a space in the link's name.
  const text = children ?? href;
  const [head, end] = typeof text === 'string' && text ? lastCharacter(text) : ['', ''];
  const shown = end ? <>{head}<span className="datum-external-link-end" style={{ display: 'inline' }}>{end}</span></> : text;
  const gap = /^\p{ASCII}/u.test(opensLabel) ? ' ' : '';
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY} closeDelay={TOOLTIP_CLOSE_DELAY} isDisabled={inCell || (!differs && !cut)}>
      <Focusable>
        <a
          {...rest}
          ref={setRef}
          // eslint-disable-next-line no-restricted-syntax -- `externalHref` has checked it, above.
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cx('datum-external-link', mono && 'datum-mono', className)}
          data-break={anywhere ? 'anywhere' : undefined}
          data-end={end ? '' : undefined}
          onClick={(event) => {
            onClick?.(event);
            if (event.defaultPrevented || !onOpen) return;
            event.preventDefault();
            onOpen(href, event);
          }}
          onAuxClick={(event) => {
            onAuxClick?.(event);
            if (event.defaultPrevented || !onOpen || event.button !== 1) return;
            event.preventDefault();
            onOpen(href, event);
          }}
        >
          {lang === undefined ? shown : <span lang={lang} style={{ display: 'inline' }}>{shown}</span>}
          <span className="datum-visually-hidden">{gap}{opensLabel}</span>
        </a>
      </Focusable>
      <AriaTooltip {...root} className="datum-tooltip datum-external-link-tooltip" data-react-aria-top-layer="" placement="bottom start" offset={TOOLTIP_OFFSET}>{href}</AriaTooltip>
    </TooltipTrigger>
  );
}
