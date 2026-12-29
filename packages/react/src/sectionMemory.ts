import { createContext } from 'react';

/** One uncontrolled section on the page: its title's words, and whether it is open. */
export interface SectionRecord { title: string; open: boolean }

/**
 * What a workspace's view knows of the sections in it (#386). A change of tier draws the views anew, and a section
 * drawn during one opens as the section with its title was. At any other time a new section opens as it says itself:
 * another object's is not the last one's.
 */
export class SectionMemory {
  private readonly present = new Set<SectionRecord>();
  private before: SectionRecord[] | null = null;

  /** The tier is about to change: what is here now is what the sections drawn next were. */
  hold() { this.before = [...this.present].map((record) => ({ ...record })); }
  release() { this.before = null; }

  /** Undefined where nothing is held, or where two sections had this title and were not alike. */
  recall(title: string): boolean | undefined {
    const same = this.before?.filter((record) => record.title === title) ?? [];
    return same.length && same.every((record) => record.open === same[0]!.open) ? same[0]!.open : undefined;
  }

  add(record: SectionRecord) {
    this.present.add(record);
    return () => { this.present.delete(record); };
  }
}

export const SectionMemoryContext = createContext<SectionMemory | null>(null);
