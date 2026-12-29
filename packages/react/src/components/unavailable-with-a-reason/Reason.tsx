import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type RefObject } from 'react';
import { Tooltip as AriaTooltip, TooltipTriggerStateContext } from 'react-aria-components';
import { useAnchoredTooltip } from '../../components/anchored-tooltip/AnchoredTooltip';
import { useOverlayRoot } from '../../DatumRoot';
import { tipWarmth, useNextInteraction, useOneOpenTip } from '../../interaction';
import { TOOLTIP_OFFSET } from '../../components/tooltip/Tooltip';

/** A reason opens after the pointer rests this long, as a toggletip does, and at once within this long of a tip closing. */
export const REASON_DELAY = 300;

/** Added to the tooltip's 4px while the control shows its focus ring, which is 2px wide and 2px out: the two do not touch. */
const CLEAR_OF_RING = 4;

/** A region is in the page this long before a reason that arrives with it is put there, so it is announced. */
const SAID_AFTER_MOUNT = 100;

/** The region is empty this long before the same words are put back. VoiceOver in Safari said them after 150 ms, not 100 (#411). */
export const SAID_AGAIN_AFTER = 200;

/** What a press said, and which press, so the same words are announced again. */
export type SaidText = { text: string; key: number } | null;

/** The text for a polite region that is in the page, empty, before anything is said in it. */
export function useSaid(): [SaidText, (text: string | null) => void] {
  const [said, setSaid] = useState<SaidText>(null);
  const say = useCallback((text: string | null) => {
    setSaid((last) => (text === null ? null : { text, key: (last?.key ?? 0) + 1 }));
  }, []);
  return [said, say];
}

/**
 * The polite region a press fills: a description is read when focus arrives, and not again on a press
 * (decisions/0038). Visually hidden, always mounted, empty until then and again once the reason closes.
 * The same words again are taken out and put back: swapped for a new element at once, VoiceOver says nothing.
 */
export function Said({ said }: { said: SaidText }) {
  const [shown, setShown] = useState<SaidText>(null);
  const words = useRef<string | null>(null);
  const text = said?.text ?? null;
  const key = said?.key ?? 0;
  useLayoutEffect(() => {
    const now = text === null ? null : { text, key };
    const again = now !== null && words.current === text;
    words.current = text;
    setShown(again ? null : now);
    if (!again) return undefined;
    const timer = setTimeout(() => setShown(now), SAID_AGAIN_AFTER);
    return () => clearTimeout(timer);
  }, [text, key]);
  return (
    <span role="status" className="datum-visually-hidden">
      {shown ? <span key={shown.key}>{shown.text}</span> : null}
    </span>
  );
}

const focusVisible = (element: Element) => {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
};

type ReasonTipProps = {
  /** The id of the description: the control's `aria-describedby` names it. */
  id: string;
  /** Why the control cannot be used now. Plain text. */
  reason: string;
  /** The control: the element that takes focus and has `aria-disabled`. */
  control: RefObject<HTMLElement | null>;
  /** Where the pointer may be, and what the reason sits under: a checkbox's whole row. The control by default. */
  hit?: RefObject<HTMLElement | null>;
  /**
   * A click that comes with no pointer and no Space or Enter is focus arriving, not a press: an arrow
   * key in a radio group clicks the radio it moves to. It opens the reason and says nothing.
   */
  arrowsClick?: boolean;
  /**
   * The element whose block end the reason stands clear of, where that is not `hit`'s: a segment is
   * shorter than its group, and its reason sits level with the reason of a button beside the group.
   */
  clearOf?: () => Element | null | undefined;
};

/**
 * Why an unavailable control cannot be used, for `Button`, `StatusBarButton` and `Checkbox`
 * (decisions/0038). Render it straight after the control, never inside it or its `<label>`, whose name it
 * would join. It is three things:
 *
 * - the control's description, visually hidden and always there, so arriving by Tab reads name, role,
 *   unavailable, reason;
 * - a polite region, empty until a press, since a description is not read again on a press;
 * - the tooltip surface, centred under the control, 4px clear, and 8px while the control shows its
 *   focus ring, hidden from assistive technology.
 *
 * The surface opens after the pointer rests 300 ms (at once within 300 ms of another tip closing) and
 * stays while the pointer is on the control or the text, closing 200 ms after it leaves both. Keyboard
 * focus opens it. A click, Enter, Space or a tap opens and pins it, and does nothing else: the press is
 * cancelled here, which is what keeps a checkbox's state. Escape closes it and goes no further; so do
 * focus leaving, a press outside, a wheel and a scroll of what holds the control.
 */
export function ReasonTip({ id, reason, control, hit = control, arrowsClick, clearOf }: ReasonTipProps) {
  const root = useOverlayRoot();
  const [pinned, setPinned] = useState(false);
  const [focused, setFocused] = useState(false);
  const [said, say] = useSaid();
  const pointerOn = useRef(false);
  // A press on the reason's own text takes focus from the control. That is not leaving it.
  const pressOnTip = useRef(false);
  const options = useRef({ arrowsClick, clearOf });
  options.current = { arrowsClick, clearOf };
  const text = useRef(reason);
  text.current = reason;
  const within = useCallback((target: Element) => !!hit.current?.contains(target), [hit]);
  const hover = useAnchoredTooltip({ delay: REASON_DELAY, warm: REASON_DELAY, warmth: tipWarmth, isInside: within });
  const open = pinned || focused || hover.target !== null;

  const { close: closeHover, hover: report } = hover;
  const close = useCallback(() => {
    setPinned(false);
    setFocused(false);
    say(null);
    closeHover();
    // A closed one opens again the next time the pointer comes to it.
    if (!pointerOn.current) report(null);
  }, [closeHover, report, say]);

  useOneOpenTip(open, close);

  // How far the block end it stands clear of is past its own, measured as it opens.
  const [past, setPast] = useState(0);
  useEffect(() => {
    if (!open) return;
    const edge = options.current.clearOf?.();
    const area = hit.current;
    setPast(edge && area ? Math.max(0, edge.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom) : 0);
  }, [open, hit]);

  // It became unavailable while it had keyboard focus, as Undo does when Enter uses up the last step:
  // nothing arrived, so nothing would be read. It opens, and says why once the region is in the page,
  // unless focus has moved on by then, as it does when the press that used it up opened something (#288).
  useEffect(() => {
    const element = control.current;
    if (!element || document.activeElement !== element || !focusVisible(element)) return undefined;
    setFocused(true);
    const timer = setTimeout(() => {
      if (document.activeElement === element) say(text.current);
    }, SAID_AFTER_MOUNT);
    return () => clearTimeout(timer);
  }, [control, say]);

  // Escape closes it wherever focus is, and goes no further: the first Escape is the reason's, so a
  // dialog that holds the control stays open. Heard on the window, before any listener on the document:
  // the hover timing closes on a key too, and React would take this listener away between the two. From
  // the moment it is drawn (#152).
  useLayoutEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  // Something else closed a hover-opened one while the pointer was on its text, such as a key: the
  // pointer never left the control, so the timing still holds the control as dismissed. Told that
  // the pointer is off it, the next hover opens it again.
  const shown = hover.target !== null;
  useEffect(() => {
    if (!shown && !pointerOn.current) report(null);
  }, [shown, report]);

  // Opened by focus or a press, it stays until a press outside, a wheel, or a scroll of what holds the
  // control. Keys do not close it: Escape is above, and Tab moves focus, which does.
  useNextInteraction(pinned || focused, close, {
    inside: (target) => within(target) || !!target.closest('.datum-tooltip'),
    keys: false,
    blur: false,
    scroll: () => hit.current,
  });

  // The control's own events, listened for on the elements: the component that renders the control
  // keeps its handlers, and a press is cancelled before React hears of it.
  useEffect(() => {
    const element = control.current;
    const area = hit.current;
    if (!element || !area) return undefined;
    const enter = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointerOn.current = true;
      const box = area.getBoundingClientRect();
      report({ id, rect: { x: box.left, y: box.top, width: box.width, height: box.height } });
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointerOn.current = false;
      report(null);
    };
    const focus = () => { if (focusVisible(element)) setFocused(true); };
    // Focus that leaves for somewhere else closes it; a window losing focus does not.
    const blur = (event: FocusEvent) => {
      if (event.relatedTarget === null && !document.hasFocus()) return;
      // A press on the reason's text, to select it or, by touch, to keep it: it stays, pinned or not.
      if (pressOnTip.current) return;
      close();
    };
    let key = '';
    const keydown = (event: KeyboardEvent) => { key = event.key; };
    // A click is also Enter, Space and a tap. Cancelled: a checkbox keeps its state, mixed included.
    const click = (event: MouseEvent) => {
      event.preventDefault();
      const pressed = event.detail > 0 || key === ' ' || key === 'Enter';
      key = '';
      if (document.activeElement !== element) element.focus({ preventScroll: true });
      if (options.current.arrowsClick && !pressed) {
        setFocused(true);
        return;
      }
      setPinned(true);
      say(text.current);
    };
    area.addEventListener('pointerenter', enter);
    area.addEventListener('pointerleave', leave);
    area.addEventListener('click', click);
    element.addEventListener('keydown', keydown);
    element.addEventListener('focus', focus);
    element.addEventListener('blur', blur);
    return () => {
      area.removeEventListener('pointerenter', enter);
      area.removeEventListener('pointerleave', leave);
      area.removeEventListener('click', click);
      element.removeEventListener('keydown', keydown);
      element.removeEventListener('focus', focus);
      element.removeEventListener('blur', blur);
    };
  }, [control, hit, id, report, close, say]);

  // The state a TooltipTrigger would give the surface. Opening and closing are decided above, so React
  // Aria's own calls do nothing.
  const state = useMemo(() => ({ isOpen: open, shouldSkipAnimation: true, open: () => {}, close: () => {} }), [open]);
  const onTip = (hovering: boolean) => (event: { pointerType: string }) => {
    if (event.pointerType !== 'touch') hover.tooltipProps.onHoverChange(hovering);
  };
  return (
    <>
      <span id={id} className="datum-visually-hidden">{reason}</span>
      <Said said={said} />
      <TooltipTriggerStateContext.Provider value={state}>
        {/* Hidden from assistive technology: the description and the region above carry the text. */}
        {/* Kept out of what React Aria makes inert behind a modal, as its own top-layer elements are:
            in a Dialog the pointer can still reach the text (WCAG 1.4.13). */}
        <AriaTooltip {...root} triggerRef={hit} className="datum-tooltip" data-reason="" data-react-aria-top-layer=""
          render={(props) => <div {...(props as ComponentProps<'div'>)} aria-hidden="true" />}
          placement="bottom" offset={TOOLTIP_OFFSET + past + (focused ? CLEAR_OF_RING : 0)} onPointerEnter={onTip(true)} onPointerLeave={onTip(false)}
          onPointerDown={() => {
            // Until the press is over: by touch, focus moves only when the finger lifts.
            pressOnTip.current = true;
            const over = () => {
              document.removeEventListener('pointerup', over, true);
              document.removeEventListener('pointercancel', over, true);
              setTimeout(() => { pressOnTip.current = false; }, 100);
            };
            document.addEventListener('pointerup', over, true);
            document.addEventListener('pointercancel', over, true);
          }}>
          {reason}
        </AriaTooltip>
      </TooltipTriggerStateContext.Provider>
    </>
  );
}
