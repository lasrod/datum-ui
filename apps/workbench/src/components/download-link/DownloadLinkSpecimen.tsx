import type { ReactNode } from 'react';
import { Download } from 'lucide-react';
import { DownloadLink, type ButtonVariant } from '@assurance-forge/datum-react';
import { Block, Matrix, type State } from '../../lib/specimen';

/** A small text file made here, so a press downloads something. */
const FILE = URL.createObjectURL(new Blob(['A demonstration file from the DATUM workbench.\n'], { type: 'text/plain' }));
const NAME = 'datum-demonstration.txt';

/** Its last column is unavailable: a link has no disabled state that is skipped. */
const LINK_STATES: readonly State[] = ['default', 'hover', 'pressed', 'focus', 'disabled'];
const VARIANTS: ButtonVariant[] = ['secondary', 'primary', 'ghost', 'danger'];

/** The Download link block on the Components page. */
export function DownloadLinkSpecimen() {
  const state = (s: State) => ({ href: FILE, fileName: NAME, unavailable: s === 'disabled', reason: 'No file for this system' });
  return (
    <Block title="Download link" id="download-link" group="Actions and links" note="A link that downloads a file, in the look of a button: its address can be copied, and Save link as… works. The file's name is its description where the label does not say it. The last column is unavailable, with its reason; it has no loading state, since the browser runs the download.">
      <Matrix
        cols={LINK_STATES}
        rows={[
          ...VARIANTS.map((v): [string, (s: State) => ReactNode] => [v, (s) => <DownloadLink {...state(s)} variant={v}>Download</DownloadLink>]),
          ['with an icon', (s) => <DownloadLink {...state(s)} icon={<Download />}>Download</DownloadLink>],
          ['icon only', (s) => <DownloadLink {...state(s)} variant="ghost" iconOnly icon={<Download />} aria-label="Download the file" />],
        ]}
      />
      <div className="wb-surface wb-row" data-download-link-demo="">
        <DownloadLink href={FILE} fileName={NAME} variant="primary" icon={<Download />}>Download the file</DownloadLink>
        <DownloadLink href={FILE} fileName={NAME}>{`Download ${NAME}`}</DownloadLink>
        <DownloadLink href={FILE} fileName={NAME} unavailable reason="No file for this system">Download for Linux</DownloadLink>
        <span lang="ja"><DownloadLink href={FILE} fileName={NAME} icon={<Download />}>ファイルをダウンロード</DownloadLink></span>
      </div>
    </Block>
  );
}
