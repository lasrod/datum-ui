/** What the examples are grouped under in the index, in its order (#383). */
export const EXAMPLE_GROUPS = [
  'Actions and links', 'Fields and choices', 'Lists and tables', 'Text and values', 'Status and data', 'Menus and overlays', 'Layout and frame',
  'Playback and telemetry', 'Editing and review', 'Dialogs and choices', 'Whole windows',
  'Colour', 'Type and space',
] as const;
export type ExampleGroup = (typeof EXAMPLE_GROUPS)[number];

export interface ExampleEntry {
  id: string;
  title: string;
  group: string;
}

/** The examples in a page, in its order. Read from the page, so the index lists what is there. */
export function examplesIn(root: ParentNode | null): ExampleEntry[] {
  return [...root?.querySelectorAll<HTMLElement>('[data-example-id]') ?? []].map((block) => ({
    id: block.dataset.exampleId ?? '',
    title: block.querySelector('h2')?.textContent ?? '',
    group: block.dataset.exampleGroup ?? '',
  }));
}

/** The groups with an example whose title or group has every word typed, in any order. */
export function findExamples(examples: readonly ExampleEntry[], typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return EXAMPLE_GROUPS.map((group) => ({
    id: group,
    heading: group,
    items: examples.filter((each) => each.group === group && words.every((word) => `${each.title} ${group}`.toLowerCase().includes(word)))
      .map(({ id, title }) => ({ value: id, label: title })),
  })).filter((group) => group.items.length > 0);
}
