import type { ReactNode } from 'react';

/** One component's place on the Components page: its name, what it is for, and its states. */
export function Block({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="wb-block">
      <h2>{title}</h2>
      {note ? <p>{note}</p> : null}
      {children}
    </section>
  );
}

/** One captioned example inside a block, optionally with a state forced on it. */
export function Example({ caption, children, force }: { caption: string; children: ReactNode; force?: string }) {
  return (
    <div className="wb-example" data-force={force}>
      <span className="wb-matrix-head">{caption}</span>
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
        <span key={c} className="wb-matrix-head">{c}</span>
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
      <span className="wb-matrix-head">{name}</span>
      {cols.map((c) => (
        <Cell key={c} state={c}>{render(c)}</Cell>
      ))}
    </>
  );
}
