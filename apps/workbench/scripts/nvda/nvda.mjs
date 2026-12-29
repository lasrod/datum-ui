// Runs NVDA over the workbench in Chrome and records what it says (#63, docs/screen-reader-passes.md). On a Windows
// machine that nobody is using: it presses real keys, and NVDA follows the window in front. .github/workflows/nvda.yml
// runs it. NVDA's voice is off; its log has each thing it would have said.
import { spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** The words of one `Speaking [...]` line of NVDA's log, without its commands, such as a change of language. */
export function wordsOf(line) {
  const list = line.replace(/\b[A-Z]\w*(Command)?\s?\((?:[^()'"]|'[^']*'|"[^"]*"|\([^()]*\))*\)/g, '');
  return [...list.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)]
    .map((m) => (m[1] ?? m[2]).replace(/\\x([0-9a-f]{2})|\\u([0-9a-f]{4})/gi, (_, x, u) => String.fromCharCode(parseInt(x ?? u, 16))).replace(/\\(.)/g, '$1').trim())
    .filter(Boolean).join(' ');
}

export async function start({ nvda, url, log = join(tmpdir(), 'datum-nvda.log') }) {
  const helper = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', fileURLToPath(new URL('keys.ps1', import.meta.url))], { stdio: ['pipe', 'pipe', 'inherit'] });
  const replies = createInterface({ input: helper.stdout })[Symbol.asyncIterator]();
  const ask = async (line) => {
    helper.stdin.write(`${line}\n`);
    const { value = 'error: the helper ended' } = await replies.next();
    if (value.startsWith('error')) throw new Error(`${line}: ${value}`);
    return value;
  };

  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=0,0', '--window-size=1020,700', '--disable-features=Translate'] });
  const page = await (await browser.newContext({ viewport: null })).newPage();
  await page.goto(url);

  rmSync(log, { force: true });
  const reader = spawn(nvda, ['--minimal', `--log-file=${log}`, '--log-level=12'], { stdio: 'ignore' });
  for (let i = 0; i < 60 && !/NVDA initialized/.test(read()); i += 1) await sleep(500);
  if (!/NVDA initialized/.test(read())) throw new Error(`NVDA did not start:\n${read().slice(-3000)}`);
  await sleep(1500);

  function read() { try { return readFileSync(log, 'utf8'); } catch { return ''; } }
  let from = 0;
  const said = () => {
    const size = statSync(log).size;
    const part = Buffer.alloc(size - from);
    const file = openSync(log, 'r');
    readSync(file, part, 0, part.length, from);
    closeSync(file);
    return part.toString('utf8').split(/\r?\n/).filter((line) => line.startsWith('Speaking [')).map(wordsOf).filter(Boolean);
  };
  /** What NVDA has said since it was last asked, once it has said nothing new for `quiet` ms. */
  const heard = async (quiet = 700, most = 8000) => {
    let size = -1;
    for (const end = Date.now() + most; Date.now() < end;) {
      const now = statSync(log).size;
      if (now === size) break;
      size = now;
      await sleep(quiet);
    }
    const words = said();
    from = statSync(log).size;
    return words;
  };

  const chrome = (await ask('front')).split(' ')[0];
  if (!await page.evaluate(() => document.hasFocus())) throw new Error('The page does not have the focus');
  const front = async () => {
    const now = await ask('front');
    if (now.split(' ')[0] !== chrome || !/DATUM/.test(now)) throw new Error(`Another window is in front, so no key was pressed: ${now} (Chrome was ${chrome})`);
    return now;
  };
  const press = async (keys) => { await front(); await ask(`press ${keys.toLowerCase()}`); };
  const focused = () => page.evaluate(() => {
    const e = document.activeElement;
    return `${e.tagName.toLowerCase()} ${(e.getAttribute('aria-label') || e.textContent || e.value || '').trim().slice(0, 40)}`;
  });
  const stop = async () => {
    await browser.close().catch(() => {});
    spawn(nvda, ['--quit'], { stdio: 'ignore' });
    helper.stdin.end();
    await sleep(2500);
    reader.kill();
  };
  return { page, press, heard, focused, front, stop, log: read };
}

/** Focuses the Tab stop before what `find` returns in the page, then presses a real Tab, as a person arrives at it. */
export async function tabTo({ page, press, heard }, example, name, { nth = 0, role = 'button, input, textarea, [role=button], [role=treeitem], [role=row]' } = {}) {
  const missing = await page.evaluate(([id, text, index, selector]) => {
    const box = document.querySelector(`[data-example-id="${id}"]`);
    const label = (e) => [e.getAttribute('aria-label'), e.labels?.[0]?.textContent, e.textContent].filter(Boolean).join(' ');
    const stop = (e) => e.tabIndex >= 0 && !e.disabled && !e.closest('[inert]') && e.getClientRects().length > 0;
    const to = [...box.querySelectorAll(selector)].filter((e) => stop(e) && label(e).includes(text))[index];
    if (!to) return `nothing named ${text}`;
    const stops = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter(stop);
    const before = stops[stops.indexOf(to) - 1];
    if (!before) return 'no Tab stop before it';
    before.focus();
    to.scrollIntoView({ block: 'center' });
    return '';
  }, [example, name, nth, role]);
  if (missing) return [`!${missing}`];
  await heard();
  await press('tab');
  return heard();
}

/** Focuses the Tab stop before the first `selector` of an example, to read on from there in browse mode. */
export async function before({ page, heard }, example, selector) {
  const missing = await page.evaluate(([id, wanted]) => {
    const to = document.querySelector(`[data-example-id="${id}"]`)?.querySelector(wanted);
    if (!to) return `nothing matches ${wanted}`;
    const stops = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')]
      .filter((e) => e.tabIndex >= 0 && !e.disabled && !e.closest('[inert]') && e.getClientRects().length > 0);
    stops.filter((e) => e.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.focus();
    return '';
  }, [example, selector]);
  return missing ? [`!${missing}`] : heard();
}
