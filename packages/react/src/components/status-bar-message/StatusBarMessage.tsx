import { useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../internal';
import { StatusBarButton, type StatusBarButtonProps } from '../../components/status-bar-button/StatusBarButton';

type StatusBarMessageProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** What just happened, in a few words. Leave it out, or empty, when there is nothing to say. */
  children?: ReactNode;
  /**
   * Which message this is. A live region announces a change, so the same words a second time say
   * nothing: give each message its own key (a counter will do) and it is a new element, announced
   * again. Without it, word a repeat differently ("Undone again").
   */
  messageKey?: string | number;
  /**
   * The status shape and colour: `error` when it was refused or failed, `warning` when it was done and something
   * was lost or needs a look. They only repeat what the words say ("Layout failed: G4 links to itself"), since
   * neither is in the accessibility tree. Leave it out for news (decisions/0058).
   */
  tone?: 'warning' | 'error';
  /**
   * At most one thing to do about it, such as Undo: a status-bar button after the message. While it still
   * applies and the message is about something else, its label names what it acts on: "Undo statement change".
   */
  action?: Omit<StatusBarButtonProps, 'children' | 'tone' | 'progress'> & { label: ReactNode };
};

/**
 * The status bar's flexible middle: a short message and at most one action (decisions/0037). Use it
 * in place of `StatusBarSpacer`, and keep it mounted: the message is a polite live region that must
 * be in the page before its text. The next message replaces the last and nothing times out. A long
 * message wraps, onto a row of its own; the action is outside the live region and is never cut. A
 * message that arrives while a `Dialog` is open is still announced.
 *
 * When the action goes while it has focus, focus moves to the message that replaced it. So replace
 * the message when you withdraw an action ("Undone"): with no message there is nothing to move
 * to, and focus is left to the product. That message is said by the focus moving there, so the
 * region is quiet for it (`aria-live="off"`) and it is not said twice; the next message is
 * announced as before.
 */
export function StatusBarMessage({ children, messageKey, tone, action, className, ...rest }: StatusBarMessageProps) {
  const text = useRef<HTMLSpanElement>(null);
  const focused = useRef(false);
  const has = Boolean(action);
  const empty = children === undefined || children === null || children === false || children === '';
  // The message focus is about to move to: the focus says it, so the region does not as well. It stays quiet
  // until the message changes, so a later render does not announce it either.
  const landed = useRef<{ key: unknown; text: ReactNode } | null>(null);
  if (!has && !empty && focused.current) landed.current = { key: messageKey, text: children };
  const quiet = landed.current !== null && landed.current.key === messageKey && landed.current.text === children;
  useLayoutEffect(() => {
    if (has || !focused.current) return;
    focused.current = false;
    // An empty region has no size and no name: it is not somewhere to put focus.
    if (!empty && document.activeElement === document.body) text.current?.focus();
  }, [has, empty]);
  const { label, onFocus, onBlur, ...button } = action ?? { label: null };
  return (
    <span className={cx('datum-statusbar-message', className)} {...rest}>
      {/* Said also while a modal dialog is open (#131): React Aria hides the rest of the page from assistive
          technology, but not what carries this. On the text alone, so the action stays behind the modal. */}
      <span ref={text} role="status" aria-live={quiet ? 'off' : undefined} data-live-announcer="" tabIndex={-1} className="datum-statusbar-message-text" data-tone={empty ? undefined : tone}>
        {empty ? null : <span key={messageKey}>{children}</span>}
      </span>
      {action ? (
        <StatusBarButton
          onFocus={(event) => { focused.current = true; onFocus?.(event); }}
          onBlur={(event) => { focused.current = false; onBlur?.(event); }}
          {...button}
        >
          {label}
        </StatusBarButton>
      ) : null}
    </span>
  );
}
