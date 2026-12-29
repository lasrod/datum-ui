import { useEffect, useLayoutEffect, useState } from 'react';
import { Field, ListBox } from '@assurance-forge/datum-react';
import { ALONE_KEYS } from './exampleSettings';
import { examplesIn, findExamples, type ExampleEntry } from './examples';

const KEY = 'example';
const params = () => new URLSearchParams(location.hash.slice(1));

/** The example, and what is set on it, leave the address together. */
export const dropExample = (from: URLSearchParams) => [KEY, ...ALONE_KEYS].forEach((key) => from.delete(key));

/** The first of the stages: with both themes shown each example is there twice. */
const stage = () => document.querySelector('.wb-stage');
/** What scrolls the page: the stage's own area, or in a low window the whole page. */
const scroller = () => {
  const main = document.querySelector('.wb-main');
  return main && getComputedStyle(main).overflowY !== 'visible' ? main : document.scrollingElement;
};

/** Puts the example the address names at the top, with the focus on its heading, so Tab goes on into it. */
function reveal() {
  const id = params().get(KEY);
  const heading = id ? stage()?.querySelector<HTMLElement>(`[data-example-id="${CSS.escape(id)}"] h2`) : null;
  if (!heading) return;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start' });
}

/**
 * The page's examples, and opening one. Each opened is an entry in the browser's history: Back goes to the example
 * before it, or to the index and the place the page was scrolled to.
 */
export function useExamples(page: string, on: boolean) {
  const [examples, setExamples] = useState<ExampleEntry[]>([]);
  useLayoutEffect(() => setExamples(on ? examplesIn(stage()) : []), [page, on]);

  const [visits, setVisits] = useState(0);
  useEffect(() => {
    const onVisit = () => setVisits((n) => n + 1);
    addEventListener('popstate', onVisit);
    return () => removeEventListener('popstate', onVisit);
  }, []);
  useEffect(() => {
    if (!on) return undefined;
    if (params().has(KEY)) {
      reveal();
      if (visits > 0) return undefined;
      // On a load the page is laid out again once its fonts are in. The reader who has moved on is left there.
      let here = true;
      const heading = document.activeElement;
      void document.fonts?.ready.then(() => requestAnimationFrame(() => {
        if (here && document.activeElement === heading) reveal();
      }));
      return () => { here = false; };
    }
    const from = (history.state as { from?: number } | null)?.from;
    if (from === undefined) return undefined;
    scroller()?.scrollTo({ top: from });
    document.querySelector<HTMLElement>('.wb-index [role="option"][tabindex="0"]')?.focus({ preventScroll: true });
    return undefined;
  }, [visits, on]);

  const open = (id: string) => {
    const next = params();
    if (next.get(KEY) !== id) {
      if (!next.has(KEY)) history.replaceState({ from: scroller()?.scrollTop ?? 0 }, '');
      dropExample(next);
      next.set(KEY, id);
      history.pushState(null, '', `#${next}`);
    }
    reveal();
  };
  return { examples, open };
}

/** Finds an example by its name or its group. The arrows move in the list; Enter or a click opens one. */
export function ExampleIndex({ examples, onOpen }: { examples: readonly ExampleEntry[]; onOpen: (id: string) => void }) {
  const [typed, setTyped] = useState('');
  const groups = findExamples(examples, typed);
  const count = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <div className="wb-index">
      <div className="wb-index-find">
        <Field label="Find an example" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
        <p className="datum-meta" role="status">{count === 0 ? 'No example matches.' : typed.trim() ? `${count} of ${examples.length}` : `${examples.length} examples`}</p>
      </div>
      {count ? <ListBox label="Examples" groups={groups} onAction={onOpen} /> : null}
    </div>
  );
}
