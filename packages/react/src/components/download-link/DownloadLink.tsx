import { useCallback, useEffect, useId, useRef, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from 'react';
import { assignRefs, cx, ids, textOf, useUnavailableWarning } from '../../internal';
import type { ButtonVariant } from '../button/Button';
import { ReasonTip } from '../unavailable-with-a-reason/Reason';

declare const process: { env: { NODE_ENV?: string } };

/** What a download may come from: the page's own scheme too, so a relative address works in a desktop shell. */
const SCHEMES = new Set(['http:', 'https:', 'blob:']);

function mayDownload(href: string): boolean {
  const page = typeof location === 'undefined' ? 'https://datum.invalid/' : location.href;
  let scheme: string;
  try { scheme = new URL(href, page).protocol; } catch { return false; }
  return SCHEMES.has(scheme) || (typeof location !== 'undefined' && scheme === location.protocol);
}

type CommonProps = Omit<ComponentPropsWithRef<'a'>, 'children' | 'href' | 'download' | 'target' | 'role' | 'tabIndex'> & {
  /**
   * The file's address: relative, or http, https, blob or the page's own scheme. Any other, such as `javascript:`,
   * is left out: nothing is drawn, with a warning in development.
   */
  href: string;
  /**
   * The file's name, with its extension ("af-mcp.exe"). It is what the browser saves the file as, and the link's
   * description where the label does not say it. From another origin the browser may ignore it: the server's
   * Content-Disposition then names the file, and makes it a download at all.
   */
  fileName: string;
  variant?: ButtonVariant;
  /** Cannot be downloaded now, but still focusable and announced, so it can say why with `reason`. It has no address meanwhile. */
  unavailable?: boolean;
  /** Why it is unavailable, in a few plain words. Shown and read as a `Button`'s is (decisions/0038). */
  reason?: string;
};

/** An icon-only link must carry an accessible name. */
export type DownloadLinkProps =
  | (CommonProps & { icon?: ReactNode; children: ReactNode; iconOnly?: false })
  | (CommonProps & { icon: ReactNode; iconOnly: true; 'aria-label': string; children?: never });

/**
 * A link that downloads a file, in the look of a button (#338, decisions/0075): a real `<a href download>`, so its
 * address can be copied and "Save link as…" works. For a command, use `Button`; for a page, `ExternalLink`.
 * It has no loading state: the browser runs the download, and does not tell the page when it ends.
 */
export function DownloadLink({
  href,
  fileName,
  variant,
  unavailable,
  reason,
  icon,
  iconOnly,
  children,
  className,
  onClick,
  onKeyDown,
  ref,
  'aria-describedby': describedBy,
  ...rest
}: DownloadLinkProps) {
  const own = useRef<HTMLAnchorElement>(null);
  const setRef = useCallback((node: HTMLAnchorElement | null) => assignRefs(node, own, ref), [ref]);
  const id = useId();
  const why = unavailable && reason ? reason : undefined;
  useUnavailableWarning('DownloadLink', unavailable, !!reason || !!describedBy);

  const allowed = mayDownload(href);
  useEffect(() => {
    if (allowed) return;
    let development = false;
    try { development = process.env.NODE_ENV !== 'production'; } catch { development = false; }
    if (development) console.warn(`DATUM: a DownloadLink's address must be relative, or http, https, blob or the page's own scheme. This one is left out: ${href}`);
  }, [allowed, href]);
  if (!allowed) return null;

  const says = (rest['aria-label'] ?? textOf(children)).includes(fileName);
  const fileId = says ? undefined : `${id}-file`;
  const reasonId = `${id}-reason`;
  return (
    <>
      {/* Unavailable, it has no href, so nothing can follow it; the role and the Tab stop an address gives are said. */}
      <a
        {...rest}
        ref={setRef}
        className={cx('datum-button', 'datum-download-link', className)}
        data-variant={variant && variant !== 'secondary' ? variant : undefined}
        data-icon-only={iconOnly ? '' : undefined}
        // eslint-disable-next-line no-restricted-syntax -- `mayDownload` has checked it, above.
        href={unavailable ? undefined : href}
        download={unavailable ? undefined : fileName}
        role={unavailable ? 'link' : undefined}
        tabIndex={unavailable ? 0 : undefined}
        aria-disabled={unavailable || undefined}
        aria-describedby={ids(describedBy, fileId, why && reasonId)}
        onClick={unavailable ? (event) => event.preventDefault() : onClick}
        onKeyDown={(event: KeyboardEvent<HTMLAnchorElement>) => {
          onKeyDown?.(event);
          // Without an address Enter clicks nothing, and a press is what says the reason.
          if (unavailable && event.key === 'Enter' && !event.repeat && !event.defaultPrevented) event.currentTarget.click();
        }}
      >
        {icon}
        {iconOnly ? null : children}
      </a>
      {fileId ? <span id={fileId} className="datum-visually-hidden">{fileName}</span> : null}
      {why ? <ReasonTip id={reasonId} reason={why} control={own} /> : null}
    </>
  );
}
