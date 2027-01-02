import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from 'react-aria-components';
import { FocusScope } from 'react-aria/FocusScope';
import { useOverlayPosition } from 'react-aria/useOverlayPosition';
import { useAnchoredTooltip } from '../../components/anchored-tooltip/AnchoredTooltip';
import { useOverlayRoot } from '../../DatumRoot';
import { HelpLead } from '../../HelpLead';
import { nextTabbable, tipWarmth, useNextInteraction, useOneOpenTip } from '../../interaction';
import { cx } from '../../internal';

export type ToggletipVariant = 'info' | 'warning';

/**
 * At most one, after the text: a route to where the rule comes from, such as a guideline. An `href` must
 * be relative, or use http, https, mailto or the page's own scheme (`safeHref`); any other is left out.
 */
export type ToggletipLink =
  | { label: string; href: string; onPress?: never }
  | { label: string; onPress: () => void; href?: never };

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:']);

/**
 * `href` if a link to it is safe to follow, else `null`: relative, or http, https, mailto or the page's own
 * scheme (a desktop shell's, say). Read the way a browser reads it, so tabs, newlines and leading spaces
 * cannot hide a `javascript:` or `data:` scheme. Content from a case or a file may reach a link, so the
 * allow-list holds whatever React itself blocks.
 */
export function safeHref(href: string): string | null {
  const page = typeof location === 'undefined' ? 'https://datum.invalid/' : location.href;
  let scheme: string;
  try { scheme = new URL(href, page).protocol; } catch { return null; }
  const own = typeof location === 'undefined' ? null : location.protocol;
  return SAFE_SCHEMES.has(scheme) || scheme === own ? href : null;
}

export type ToggletipProps = {
  /** One or two sentences: what a setting means, why it exists, a condition worth knowing. */
  children: ReactNode;
  /** `warning` for a standing condition worth knowing before acting; `info` (the default) for background. */
  variant?: ToggletipVariant;
  /**
   * The button's name. "More information" or "Warning" by default. Where several share a view, give each
   * its whole name, written for the language ("More information: Snap to grid").
   */
  label?: string;
  /** A warning's default name, when there is no `label`. Localise it. */
  warningLabel?: string;
  /**
   * The whole lead a warning's text starts with, punctuation and all, as a field's error starts with its
   * label: "Warning:", "注意：". It stays on one line with the first word. Localise it.
   */
  warningLead?: string;
  link?: ToggletipLink;
  /** Below by default; above where it does not fit, and the other way round for `top start`. */
  placement?: 'bottom start' | 'top start';
  className?: string;
};

/** A toggletip opens after the pointer rests this long on its mark, and at once within this long of one closing. */
export const TOGGLETIP_DELAY = 300;

/* The caret: an 8px square turned 45° (toggletip.css), at most CARET_BASE across (11.3px). Its centre is on the
 * inner edge of the 1px boundary, so it stands 4√2 − 1 ≈ 4.7px out of the surface: CARET_DEPTH, rounded.
 * Its centre stays CARET_BASE / 2 + the overlay radius (8px) from a corner, so it never meets the curve. */
const CARET_BASE = 12;
const CARET_DEPTH = 5;
const RADIUS = 8;
/** The surface's start: as far before the glyph's centre as the caret's centre must be from the start edge. */
const CARET_CENTRE = CARET_BASE / 2 + RADIUS;
/** The glyph, and the pressed chip around it: 4px all round. */
const GLYPH = 16;
const CHIP = GLYPH + 8;
/** The caret's tip, clear of the chip. */
const TIP_GAP = 2;

/**
 * A (?) or warning mark beside a label, and a sentence or two behind it, read when someone wants it
 * (decisions/0036). A disclosure button: click, Enter or Space opens and pins it, and again closes it; a
 * pointer resting on it 300 ms opens it until the pointer leaves it and the text, and a click then pins
 * it. Keyboard focus alone does not open it. Focus stays on the button; the text is a polite live region
 * that is in the page, empty, from the start. Escape, a press outside, a wheel or a scroll of what holds
 * it, and focus leaving it close it. Tab from an open one reaches its link.
 *
 * Put it straight after the label's last word, with no space: a browser may still wrap it alone
 * before the inline-block, so its host keeps it there by not wrapping its line (component-contract.md). Never inside a `<label>`: its name would join the control's (`Checkbox`, `Field`,
 * `Select`, `Section` and `Dialog` have a `toggletip` slot). Not for an instruction someone needs to fill a field (WCAG 3.3.2): that is the
 * field's `hint`. Not for an icon-only control's name: that is a `Tooltip`.
 */
export function Toggletip(props: ToggletipProps) {
  return <Tip {...props} />;
}

/** Mark running text for review. Supply a short explanation to make the text a disclosure button. */
export function ReviewMark({ children, explanation }: { children: string; explanation?: string }) {
  return explanation
    ? <Tip word={children}>{explanation}</Tip>
    : <mark className="datum-review-mark">{children}</mark>;
}

function Tip({ word, children, variant = 'info', label, warningLabel = 'Warning', warningLead = 'Warning:', link, placement = 'bottom start', className }: ToggletipProps & { word?: string }) {
  const root = useOverlayRoot();
  const { direction } = useLocale();
  const trigger = useRef<HTMLElement>(null);
  const setTrigger = useCallback((element: HTMLElement | null) => { trigger.current = element; }, []);
  const inline = word !== undefined;
  const content = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLDivElement>(null);
  const id = useId();
  const [pinned, setPinned] = useState(false);
  const pointerOn = useRef(false);
  const within = useCallback((target: Element) => !!trigger.current?.contains(target) || !!content.current?.contains(target), []);
  const hover = useAnchoredTooltip({ delay: TOGGLETIP_DELAY, warm: TOGGLETIP_DELAY, warmth: tipWarmth, isInside: within });
  const open = pinned || hover.target !== null;

  const { close: closeHover, hover: report } = hover;
  const close = useCallback(() => {
    // Focus inside the text goes back to the button, never to the page's body.
    if (content.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
    setPinned(false);
    closeHover();
    // A closed one opens again the next time the pointer comes to it.
    if (!pointerOn.current) report(null);
  }, [closeHover, report]);

  // One open at a time, among toggletips and every other tip (decisions/0038).
  useOneOpenTip(open, close);

  // Escape closes it wherever focus is, and goes no further: the first Escape is the toggletip's. Heard on the
  // window, as a reason's is: the hover timing closes on a key on the document, and React would take this
  // listener away between the two (#222). From the moment it is drawn (#152).
  useLayoutEffect(() => {
    if (!open) return undefined;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  // Pinned, it stays until a press outside, a wheel, or a scroll of what holds it. Keys do not close
  // it: Tab goes to its link, and Escape is above.
  useNextInteraction(pinned, close, { inside: within, keys: false, blur: false, scroll: () => trigger.current });

  // Placed by React Aria, at the chip round the glyph rather than the whole hit area, which a host may
  // start at the label's end. The caret points at the glyph's centre, so the surface starts a little
  // before it.
  // A wrapped word can span several lines. Point at its first fragment, not the gap between lines.
  const glyphRect = useCallback(() => {
    const element = trigger.current!;
    if (!inline) return chipRect(element);
    return element.getClientRects()[0] ?? element.getBoundingClientRect();
  }, [inline]);
  const { overlayProps, arrowProps, placement: side } = useOverlayPosition({
    targetRef: trigger,
    overlayRef: content,
    arrowRef: caret,
    placement,
    offset: TIP_GAP + CARET_DEPTH,
    crossOffset: inline ? 0 : (chipSize(open ? trigger.current : null) / 2 - CARET_CENTRE) * (direction === 'rtl' ? -1 : 1),
    arrowSize: CARET_BASE,
    arrowBoundaryOffset: RADIUS,
    containerPadding: 12,
    isOpen: open,
    onClose: null,
    getTargetRect: glyphRect,
  });

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (inline && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (!event.repeat && event.key === 'Enter') event.currentTarget.click();
      return;
    }
    // Tab from an open one reaches its link, which a portal would otherwise put at the page's end.
    if (event.key !== 'Tab' || event.shiftKey || !open) return;
    const to = content.current?.querySelector<HTMLElement>('.datum-toggletip-link');
    if (!to) return;
    event.preventDefault();
    setPinned(true);
    to.focus();
  };
  const onContentKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    if (event.shiftKey) { trigger.current?.focus(); return; }
    // Past the link, on to whatever follows the button.
    const next = trigger.current ? nextTabbable(trigger.current, content.current) : null;
    close();
    next?.focus();
  };
  // Focus leaving both closes a pinned one; losing the window does not.
  const onBlur = (event: FocusEvent) => {
    const to = event.relatedTarget;
    if (!pinned || (to instanceof Element && within(to))) return;
    if (to === null && !document.hasFocus()) return;
    close();
  };

  const hoverable = (on: boolean) => (event: { pointerType: string }) => {
    if (event.pointerType !== 'touch') hover.tooltipProps.onHoverChange(on);
  };
  const followLink = () => {
    if (link && 'onPress' in link && link.onPress) link.onPress();
    close();
  };
  const href = link?.href !== undefined ? safeHref(link.href) : null;
  const refused = link?.href !== undefined && href === null ? link.href : null;
  useEffect(() => {
    if (refused !== null) console.warn(`Toggletip: left out a link to "${refused}": its scheme is not one a link may use (safeHref).`);
  }, [refused]);
  const warning = variant === 'warning';
  const name = label ?? (warning ? warningLabel : 'More information');
  // React Aria gives the caret's centre from the surface's left edge; the CSS takes it from the start.
  const caretLeft = arrowProps.style?.left;
  const caretX = typeof caretLeft === 'number'
    ? (direction === 'rtl' ? (content.current?.offsetWidth ?? 0) - caretLeft : caretLeft)
    : undefined;

  const triggerProps = {
    ref: setTrigger,
    'aria-expanded': open,
    'aria-controls': id,
    onClick: () => (pinned ? close() : setPinned(true)),
    onBlur,
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      pointerOn.current = true;
      const box = event.currentTarget.getBoundingClientRect();
      report({ id, rect: { x: box.left, y: box.top, width: box.width, height: box.height } });
    },
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      pointerOn.current = false;
      report(null);
    },
  };
  return (
    <>
      {inline ? (
        <span {...triggerProps} role="button" tabIndex={0} className="datum-review-mark"
          onKeyDown={onTriggerKeyDown} onKeyUp={(event) => {
            if (event.key === ' ') event.currentTarget.click();
          }}>{word}</span>
      ) : (
        <>
          {/* Keep the glyph with its label. Running text needs no joiner. */}
          {'⁠'}
          <button {...triggerProps} type="button" className={cx('datum-toggletip', className)}
            data-variant={warning ? 'warning' : undefined} aria-label={name} onKeyDown={onTriggerKeyDown} />
        </>
      )}
      {typeof document === 'undefined' ? null : createPortal(
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- keeps the toggletip open while the pointer is over its text (WCAG 1.4.13)
        <div
          ref={content}
          {...root}
          // Kept visible to assistive technology while a modal is open behind it, as React Aria's own
          // top-layer elements are: a toggletip in a Dialog is the dialog's.
          data-react-aria-top-layer=""
          id={id}
          className="datum-toggletip-content"
          data-variant={warning ? 'warning' : undefined}
          data-open={open ? '' : undefined}
          data-placement={open ? side ?? undefined : undefined}
          role="status"
          style={open ? { ...overlayProps.style, ['--datum-toggletip-caret-x' as string]: caretX === undefined ? undefined : `${caretX}px` } : undefined}
          onPointerEnter={hoverable(true)}
          onPointerLeave={hoverable(false)}
          onKeyDown={onContentKeyDown}
          onBlur={onBlur}
        >
          {/* Filled when it opens and emptied when it closes, so each opening is announced. A focus
              scope, so a dialog that holds focus lets it reach the link. */}
          {open ? (
            <FocusScope>
              <div ref={caret} className="datum-toggletip-caret" aria-hidden="true" />
              <p className="datum-toggletip-text">{warning ? <HelpLead lead={warningLead} /> : null}{children}</p>
              {link ? (link.href !== undefined
                // eslint-disable-next-line no-restricted-syntax -- `safeHref` has checked it, above.
                ? (href ? <a className="datum-toggletip-link" href={href} onClick={followLink}>{link.label}</a> : null)
                : <button type="button" className="datum-toggletip-link" onClick={followLink}>{link.label}</button>) : null}
            </FocusScope>
          ) : null}
        </div>,
        document.body,
      )}
    </>
  );
}

/** The chip the glyph sits on, in client pixels: where the caret points. Its size and place are the host's. */
function chipRect(button: HTMLElement): DOMRect {
  const box = button.getBoundingClientRect();
  const chip = getComputedStyle(button, '::before');
  const size = parseFloat(chip.width) || CHIP;
  const left = parseFloat(chip.left);
  const top = parseFloat(chip.top);
  const x = Number.isFinite(left) ? box.left + left : box.left + (box.width - size) / 2;
  // Over a control the chip is on the label's line, not the hit area's middle (toggletip.css, #247).
  const y = Number.isFinite(top) ? box.top + top : box.top + (box.height - size) / 2;
  return new DOMRect(x, y, size, size);
}

const chipSize = (button: HTMLElement | null) => (button ? chipRect(button).width : CHIP);
