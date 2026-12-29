import { Status } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** The Status block on the Components page. */
export function StatusSpecimen() {
  return (
    <Block title="Status" id="status" group="Status and data" note="Shape plus text, so status survives greyscale and forced colours. The brand accent is never used to mean healthy.">
      <div className="wb-surface wb-row">
        <Status>Idle</Status>
        <Status tone="success">Map validated</Status>
        <Status tone="warning">2 warnings</Status>
        <Status tone="error">Runtime disconnected</Status>
        <Status tone="info">Tiles loading</Status>
      </div>
      <div className="wb-examples">
        {([['en', ['Could not copy the setup for Claude Code.', 'The setup for Claude Code was copied.']], ['ja', ['Claude Code の設定をコピーできませんでした。', 'その他の MCP クライアントの設定をコピーしました。']]] as const).map(([lang, [bad, good]]) => (
          <Example key={lang} caption={lang === 'en' ? 'wrapped: the glyph stays on the first line' : '日本語'}>
            <div className="wb-surface wb-row" lang={lang} data-status-wrapped={lang}>
              {(['neutral', 'success', 'warning', 'error', 'info'] as const).map((tone) => (
                <div key={tone} style={{ inlineSize: '10rem' }}><Status tone={tone}>{tone === 'error' ? bad : good}</Status></div>
              ))}
            </div>
          </Example>
        ))}
      </div>
    </Block>
  );
}
