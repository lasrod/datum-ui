import { useEffect, useRef, type ReactNode } from 'react';
import type { ExampleGroup } from './examples';
import { useDrawn } from './alone';

/** What in a block may scroll sideways by itself: a surface, a matrix (which is one) or a captioned example. */
const MAY_SCROLL = '.wb-surface, .wb-example';

function mark(example: HTMLElement, title: string, at: number) {
  const caption = example.matches('.wb-example') ? example.querySelector('.wb-matrix-head')?.textContent : null;
  example.dataset.wide = '';
  example.dataset.made = '';
  example.tabIndex = 0;
  example.setAttribute('role', 'group');
  example.setAttribute('aria-label', `${title}: ${caption ?? 'examples'}`);
  if (at) example.scrollLeft = at;
}

/** Takes back what `mark` set, and nothing the example has of its own. */
function unmark(example: HTMLElement) {
  if (example.dataset.made === undefined) return;
  for (const name of ['data-made', 'tabindex', 'role', 'aria-label']) example.removeAttribute(name);
}

/** Finds the examples of these blocks that do not fit, and makes each a scroll area of its own. */
function measure(blocks: readonly HTMLElement[]) {
  const all = blocks.flatMap((block) => [...block.querySelectorAll<HTMLElement>(MAY_SCROLL)]);
  const at = new Map(all.map((each) => [each, each.scrollLeft]));
  for (const each of all) each.removeAttribute('data-wide');
  // The innermost first: once it scrolls, what is round it fits. A level is read whole before it is written, over
  // every block, so the page is laid out once a level and not once an example.
  const depth = new Map<HTMLElement, number>();
  for (const each of [...all].reverse()) {
    const own = depth.get(each) ?? 0;
    depth.set(each, own);
    const outer = each.parentElement?.closest<HTMLElement>(MAY_SCROLL);
    if (outer) depth.set(outer, Math.max(depth.get(outer) ?? 0, own + 1));
  }
  for (let level = 0; level <= Math.max(0, ...depth.values()); level += 1) {
    const those = all.filter((each) => depth.get(each) === level);
    const wide = those.map((each) => each.scrollWidth > each.clientWidth + 1);
    those.forEach((each, i) => {
      if (wide[i]) mark(each, each.closest('.wb-block')?.querySelector('h2')?.textContent ?? '', at.get(each) ?? 0);
      else unmark(each);
    });
  }
}

/** What each block was last measured at: its room, and the text's size, which changes its height alone. */
const measured = new Map<HTMLElement, string>();
// Not measured for a height by itself: a scroll bar that comes or goes changes that.
const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
  const text = getComputedStyle(document.documentElement).fontSize;
  const changed = entries.map(({ target, contentRect }) => ({ block: target as HTMLElement, now: `${contentRect.width} ${text}` }))
    .filter(({ block, now }) => measured.has(block) && measured.get(block) !== now);
  for (const { block, now } of changed) measured.set(block, now);
  if (changed.length) measure(changed.map(({ block }) => block));
});
// Text is wider or narrower once its font is in.
if (sizes) void document.fonts?.ready.then(() => measure([...measured.keys()]));

/**
 * Makes each example that is wider than its room a scroll area of its own, named and a Tab stop, so the page never
 * scrolls sideways and a key can reach what is cut (#382, WCAG 1.4.10 and 2.1.1). One that fits is left as it is.
 */
function useWideExamples() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const block = ref.current;
    if (!block || !sizes) return undefined;
    measured.set(block, '');
    sizes.observe(block);
    return () => {
      sizes.unobserve(block);
      measured.delete(block);
    };
  }, []);
  return ref;
}

/**
 * One component's place on a page: its name, what it is for, and its states. `id` is its key in the index, the address
 * (`example=`), screenshots and checks (#383): it stays when the title changes, and no other block has it. Where one is
 * shown alone (#397) the others are not drawn, and its title is for a screen reader: the bar over it shows it.
 */
type BlockProps = { title: string; id: string; group: ExampleGroup; children: ReactNode; note?: ReactNode };
export function Block(props: BlockProps) {
  const { drawn, alone } = useDrawn(props.id);
  return drawn ? <DrawnBlock {...props} alone={alone} /> : null;
}

function DrawnBlock({ title, id, group, children, note, alone }: BlockProps & { alone: boolean }) {
  const ref = useWideExamples();
  return (
    <section ref={ref} className="wb-block" data-example-id={id} data-example-group={group}>
      <h2 tabIndex={-1} lang="en" className={alone ? 'datum-visually-hidden' : undefined}>{title}</h2>
      {note && !alone ? <p lang="en">{note}</p> : null}
      {children}
    </section>
  );
}

/** A caption of the workbench's own: in English, whatever the copy's language, unless it is in Japanese. */
function Caption({ children }: { children: string }) {
  return <span className="wb-matrix-head" lang={/[\u3040-\u30ff\u4e00-\u9fff]/.test(children) ? 'ja' : 'en'}>{children}</span>;
}

/** One captioned example inside a block, optionally with a state forced on it. */
export function Example({ caption, children, force }: { caption: string; children: ReactNode; force?: string }) {
  return (
    <div className="wb-example" data-force={force}>
      <Caption>{caption}</Caption>
      {children}
    </div>
  );
}

export const STATES = ['default', 'hover', 'pressed', 'focus', 'disabled'] as const;
/** The interaction states a matrix shows by default, in order. */
export type State = (typeof STATES)[number];

/** One matrix cell: forces a pseudo-state on its contents for display. */
function Cell({ state, children }: { state: State; children: ReactNode }) {
  const force = state === 'hover' ? 'hover' : state === 'pressed' ? 'hover active' : state === 'focus' ? 'focus' : undefined;
  return <div data-force={force}>{children}</div>;
}

/** A state matrix: one row per variant, one column per state, each cell with its state forced on. */
export function Matrix({ rows, cols = STATES }: { rows: Array<[string, (state: State) => ReactNode]>; cols?: readonly State[] }) {
  return (
    <div className="wb-surface wb-matrix" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map((c) => (
        <Caption key={c}>{c}</Caption>
      ))}
      {rows.map(([name, render]) => (
        <Row key={name} name={name} render={render} cols={cols} />
      ))}
    </div>
  );
}

function Row({ name, render, cols }: { name: string; render: (s: State) => ReactNode; cols: readonly State[] }) {
  return (
    <>
      <Caption>{name}</Caption>
      {cols.map((c) => (
        <Cell key={c} state={c}>{render(c)}</Cell>
      ))}
    </>
  );
}
