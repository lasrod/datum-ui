// The ESLint rules that keep a product's content from being read as HTML or run (docs/threat-model.md, "Content from
// outside") refuse what they are there for. Each sample is linted as if it were a file of a package.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const eslint = new ESLint();
const RULES = /^no-(restricted-syntax|restricted-globals|eval|implied-eval|new-func|script-url)$/;
async function refused(code) {
  const [{ messages }] = await eslint.lintText(`${code}\n`, { filePath: 'packages/react/src/sample.tsx' });
  assert.ok(!messages.some((message) => message.fatal), messages[0]?.message);
  return messages.some((message) => RULES.test(message.ruleId ?? ''));
}

const REFUSED = [
  'export const a = <p dangerouslySetInnerHTML={{ __html: text }} />;',
  'export const a = { dangerouslySetInnerHTML: { __html: text } };',
  "export const a = { 'dangerouslySetInnerHTML': { __html: text } };",
  'export const a = <iframe title="a" srcDoc={text} />;',
  'node.innerHTML = text;',
  "node['innerHTML'] = text;",
  'node.outerHTML = text;',
  "node.insertAdjacentHTML('beforeend', text);",
  'range.createContextualFragment(text);',
  "new DOMParser().parseFromString(text, 'text/html');",
  'document.write(text);',
  "node.setAttribute('onclick', text);",
  "document.createElement('script');",
  'eval(text);',
  'new Function(text);',
  "setTimeout('run()', 1);",
  "export const a = 'javascript:run()';",
  'export const a = <a href={text}>a</a>;',
  'export const a = <img alt="" src={text} />;',
  'export const a = <form action={text} />;',
  "fetch('/a');",
  "window.fetch('/a');",
  'new XMLHttpRequest();',
  "new WebSocket('wss://example.org');",
  "new EventSource('/a');",
  "navigator.sendBeacon('/a');",
  "localStorage.setItem('a', text);",
  "window.sessionStorage.setItem('a', text);",
  "indexedDB.open('a');",
  "document.cookie = text;",
];
for (const code of REFUSED) test(`refuses ${code}`, async () => assert.equal(await refused(code), true));

const TAKEN = [
  'export const a = <p title={text}>{text}</p>;',
  'export const a = <Link href={text} action={text} />;',
  "node.setAttribute('aria-label', text);",
  'node.textContent = text;',
  "document.createElement('canvas');",
];
for (const code of TAKEN) test(`takes ${code}`, async () => assert.equal(await refused(code), false));

const PACKAGES = readdirSync('packages');

test('no package runs a script when it is installed', () => {
  for (const name of PACKAGES) {
    const { scripts = {} } = JSON.parse(readFileSync(`packages/${name}/package.json`, 'utf8'));
    assert.deepEqual(Object.keys(scripts).filter((script) => /^(pre|post)?install$|^prepare$/.test(script)), [], name);
  }
});

test('no built style sheet names an address on another site', () => {
  let read = 0;
  for (const name of PACKAGES.filter((each) => existsSync(`packages/${each}/dist`))) {
    for (const file of readdirSync(`packages/${name}/dist`, { recursive: true }).filter((each) => each.endsWith('.css'))) {
      read += 1;
      assert.doesNotMatch(readFileSync(`packages/${name}/dist/${file}`, 'utf8'), /(url\(|@import)\s*["']?\s*(https?:)?\/\//i, `${name}/${file}`);
    }
  }
  assert.ok(read > 0);
});
