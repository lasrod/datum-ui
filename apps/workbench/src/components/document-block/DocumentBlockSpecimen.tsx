import { Fragment } from 'react';
import { DocumentBlock } from '@assurance-forge/datum-react';
import { NOTICE_TEXT } from '../../lib/about';
import { Block } from '../../lib/specimen';

const ROWS: Array<[string, string, string, string]> = [
  ['fits', 'Notice', 'en', 'A short notice.\n\n  Its second line starts with two spaces.'],
  ['scrolls', 'Licence text', 'en', NOTICE_TEXT],
  ['Japanese', '使用条件', 'ja', '第1条　この文章は実際の使用条件ではありません。\n\n　改行と行頭の空白は、与えられたとおりに残ります。長い行は箱の幅で折り返し、横には動きません。'],
];

/** The Document block's place on the Components page. */
export function DocumentBlockSpecimen() {
  return (
    <Block title="Document block" id="document-block" group="Text and values" note="A long text to read, such as a licence, as it was given (decisions/0079). Its line breaks and leading spaces are kept, and a line too long for the box wraps, so it never scrolls sideways. It grows to sixteen lines, then scrolls: one Tab stop with a name, so the arrow keys can scroll it. A command or a configuration is a code block, whose lines never wrap.">
      <div className="wb-surface wb-matrix wb-code-states" data-testid="document-block-states">
        <span /><span className="wb-matrix-head" lang="en">default</span><span className="wb-matrix-head" lang="en">focus</span>
        {ROWS.map(([name, label, language, text]) => (
          <Fragment key={name}>
            <span className="wb-matrix-head" lang="en">{name}</span>
            <DocumentBlock label={label} language={language}>{text}</DocumentBlock>
            <DocumentBlock label={label} language={language} data-force="focus">{text}</DocumentBlock>
          </Fragment>
        ))}
        <span className="wb-matrix-head" lang="en">maxRows 6</span>
        <DocumentBlock label="Licence text, six lines" language="en" maxRows={6}>{NOTICE_TEXT}</DocumentBlock>
        <DocumentBlock label="Notice, as tall as its text" language="en" maxRows={null}>{ROWS[0]![3]}</DocumentBlock>
      </div>
    </Block>
  );
}
