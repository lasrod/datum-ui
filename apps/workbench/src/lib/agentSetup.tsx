// Assurance Forge's "Connect an agent": a command and a configuration to copy. Plain demonstration data:
// the program and its options are fixture values, and no agent is behind them.
import { useState } from 'react';
import { Button, CodeBlock, Dialog, DownloadLink, Status } from '@assurance-forge/datum-react';
import { COPY, useCopy } from './copy';

type Lang = 'en' | 'ja';

/** A small text file made here, in place of the bundle a product serves. */
const BUNDLE = URL.createObjectURL(new Blob(['A demonstration file from the DATUM workbench.\n'], { type: 'text/plain' }));

const COMMAND = 'claude mcp add assurance-forge -- "C:\\Program Files\\Assurance Forge\\assurance-forge-mcp.exe" --stdio';
const SETUP = JSON.stringify({ mcpServers: { 'assurance-forge': { command: 'C:\\Program Files\\Assurance Forge\\assurance-forge-mcp.exe', args: ['--stdio'] } } }, null, 2);

export const agentSetupWords = {
  en: {
    state: 'Agents: on', open: 'Connect an agent…', title: 'Connect an agent', hint: 'Download or copy what your agent needs. This is a demonstration: no agent is behind it.', close: 'Close',
    download: 'Download for Claude Desktop',
    command: 'Command for Claude Code', setup: 'Setup for other clients',
    copy: 'Copy', copyWhat: (label: string) => `Copy: ${label}`, copied: 'Copied.', failed: 'Could not copy. Select the text and copy it yourself.',
  },
  ja: {
    state: 'エージェント：オン', open: 'エージェントを接続…', title: 'エージェントを接続', hint: 'エージェントに必要なものをダウンロードまたはコピーしてください。これはデモで、エージェントは接続されません。', close: '閉じる',
    download: 'Claude Desktop用をダウンロード',
    command: 'Claude Code用のコマンド', setup: '他のクライアント用の設定',
    copy: 'コピー', copyWhat: (label: string) => `コピー：${label}`, copied: 'コピーしました。', failed: 'コピーできませんでした。テキストを選択してコピーしてください。',
  },
};

/** A code block, and under it the product's own Copy with its result beside it (decisions/0060, 0061). */
export function CopyCode({ label, text, lang }: { label: string; text: string; lang: Lang }) {
  const w = agentSetupWords[lang];
  const [result, setResult] = useState<{ copied: boolean; key: number } | null>(null);
  const copy = async () => {
    // The text itself, not what the page shows of it.
    const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setResult((last) => ({ copied, key: (last?.key ?? 0) + 1 }));
  };
  return (
    <div className="wb-copy-code">
      <CodeBlock label={label}>{text}</CodeBlock>
      <div className="datum-action-row">
        <Button aria-label={w.copyWhat(label)} onClick={() => void copy()}>{w.copy}</Button>
        <span className="datum-action-result" role="status">
          {result ? <Status key={result.key} tone={result.copied ? 'success' : 'error'}>{result.copied ? w.copied : w.failed}</Status> : null}
        </span>
      </div>
    </div>
  );
}

/** The dialog, opened from a product's menu. */
export function AgentSetupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const lang: Lang = useCopy() === COPY.ja ? 'ja' : 'en';
  const w = agentSetupWords[lang];
  return (
    <Dialog title={w.title} description={w.hint} open={open} onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>{w.close}</Button>}>
      <div className="wb-agent-setup">
        <div className="datum-action-row">
          <DownloadLink variant="primary" href={BUNDLE} fileName="demonstration.txt">{w.download}</DownloadLink>
        </div>
        <CopyCode label={w.command} text={COMMAND} lang={lang} />
        <CopyCode label={w.setup} text={SETUP} lang={lang} />
      </div>
    </Dialog>
  );
}
