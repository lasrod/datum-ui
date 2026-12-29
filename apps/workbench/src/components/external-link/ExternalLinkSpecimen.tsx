import { useState, type ReactNode } from 'react';
import { ExternalLink } from '@assurance-forge/datum-react';
import { Block, Example, Matrix, type State } from '../../lib/specimen';

/** Plain demonstration addresses. */
const WIKI = 'https://wiki.example.org/display/SAF/HIL-run-0412';
const LONG = 'https://wiki.example.org/display/SAF/Brake+system+hardware-in-the-loop+test+campaign+2026/HIL-run-0412?view=attachments&version=12#results-summary';
/** Short enough for a matrix cell. */
const SHORT = 'https://example.org/run-0412';
const IDN = 'https://\u0430pple.example/login';

/** A link has no disabled state: one that may not open is text. */
const LINK_STATES: readonly State[] = ['default', 'hover', 'pressed', 'focus'];

/** The External link block on the Components page. Opening is routed to the note under it, so nothing leaves the workbench. */
export function ExternalLinkSpecimen() {
  const [opened, setOpened] = useState<string | null>(null);
  const open = (href: string) => setOpened(href);
  const opens = '(opens in the note below)';
  return (
    <Block title="External link" id="external-link" group="Actions and links" note="A way out of the product to an address, with the address as its text: a real link, in the text's own colour with an underline, 2px under the pointer, an arrow after it, and where it opens in its name. Only http and https addresses open; anything else is the same text with no link. A text that is not the address, or is cut, shows the address in a tooltip, its host in punycode.">
      <Matrix
        cols={LINK_STATES}
        rows={[
          ['address, mono', (): ReactNode => <ExternalLink href={SHORT} mono onOpen={open} opensLabel={opens} />],
          ['text', (): ReactNode => <ExternalLink href={WIKI} onOpen={open} opensLabel={opens}>HIL run 0412</ExternalLink>],
        ]}
      />
      <div className="wb-examples" data-external-link-demo="">
        <Example caption="A long address breaks anywhere and fills its lines">
          <div className="wb-surface" style={{ inlineSize: '100%', maxInlineSize: '18rem' }}>
            <ExternalLink href={LONG} mono onOpen={open} opensLabel={opens} />
          </div>
        </Example>
        <Example caption="A host that is not ASCII shows in punycode">
          <div className="wb-surface" style={{ inlineSize: '100%' }}>
            <ExternalLink href={IDN} mono onOpen={open} opensLabel={opens} />
          </div>
        </Example>
        <Example caption="Not http or https: text, no link">
          <div className="wb-surface" style={{ inlineSize: '100%', display: 'grid', gap: 'var(--datum-space-8)' }}>
            <ExternalLink href={'C:\\Reports\\hil\\run-0412.pdf'} mono />
            <ExternalLink href="file:///srv/reports/run-0412.pdf" mono />
            <ExternalLink href="javascript:alert(1)" mono />
          </div>
        </Example>
        <Example caption="日本語">
          <div className="wb-surface" lang="ja" style={{ inlineSize: '100%' }}>
            <ExternalLink href={WIKI} onOpen={open} opensLabel="（下の注記で開きます）">HIL試験結果（第0412回）</ExternalLink>
          </div>
        </Example>
        <Example caption="A text in a language of its own">
          <div className="wb-surface" data-external-link-language="" style={{ inlineSize: '100%' }}>
            <ExternalLink href={WIKI} textLanguage="ja" onOpen={open} opensLabel={opens}>ブレーキ系統の濡れた路面でのHIL試験結果</ExternalLink>
          </div>
        </Example>
      </div>
      <p className="wb-note" data-external-link-opened="">{opened ? `Opened ${opened} (demonstration: nothing leaves the workbench).` : 'A click, Enter or a middle click opens a link; here the note says which.'}</p>
    </Block>
  );
}
