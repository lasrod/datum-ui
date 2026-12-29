import { Fragment } from 'react';
import { CodeBlock } from '@assurance-forge/datum-react';
import { CopyCode } from '../../lib/agentSetup';
import { Block } from '../../lib/specimen';

const LONG = 'claude mcp add assurance-forge -- "C:\\Program Files\\Assurance Forge\\assurance-forge-mcp.exe" --stdio';
const SETUP = `{
  "mcpServers": {
    "assurance-forge": {
      "command": "C:\\\\Program Files\\\\Assurance Forge\\\\assurance-forge-mcp.exe",
      "args": ["--stdio"]
    }
  }
}`;
const ROWS: Array<[string, string, string]> = [
  ['fits', 'Command', 'pnpm check'],
  ['goes on', 'Command for Claude Code', LONG],
  ['lines', 'Setup for other clients', SETUP],
  ['Japanese', 'Path', 'D:\\安全ケース\\ブレーキ\\braking-制動.sacm'],
];

/** The Code block's place on the Components page. */
export function CodeBlockSpecimen() {
  return (
    <Block title="Code block" id="code-block" group="Text and values" note="A command or a configuration to read and copy, not to edit (decisions/0061). Its lines never wrap: the box scrolls sideways, and a thin scrollbar under the text says that it goes on. It takes the width it is given and never widens what holds it. One line is one control tall, plus its scrollbar where that takes room. It is always one Tab stop, so the arrow keys can scroll it, and it is named by its label. Copy is an ordinary button under it, with its result beside it.">
      <div className="wb-surface wb-matrix wb-code-states" data-testid="code-block-states">
        <span /><span className="wb-matrix-head" lang="en">default</span><span className="wb-matrix-head" lang="en">focus</span>
        {ROWS.map(([name, label, text]) => (
          <Fragment key={name}>
            <span className="wb-matrix-head" lang="en">{name}</span>
            <CodeBlock label={label}>{text}</CodeBlock>
            <CodeBlock label={label} data-force="focus">{text}</CodeBlock>
          </Fragment>
        ))}
      </div>
      <div className="wb-surface wb-code-copy" data-testid="code-block-copy"><CopyCode label="Command for Claude Code" text={LONG} lang="en" /></div>
    </Block>
  );
}
