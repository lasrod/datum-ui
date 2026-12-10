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
