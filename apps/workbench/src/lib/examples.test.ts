import { describe, expect, it } from 'vitest';
import { examplesIn, findExamples } from './examples';

const page = (blocks: Array<[string, string, string]>) => {
  const root = document.createElement('div');
  for (const [id, title, group] of blocks) {
    const block = document.createElement('section');
    Object.assign(block.dataset, { exampleId: id, exampleGroup: group });
    block.appendChild(document.createElement('h2')).textContent = title;
    root.append(block);
  }
  return examplesIn(root);
};
const found = (examples: ReturnType<typeof page>, typed: string) => findExamples(examples, typed).flatMap((group) => group.items.map((item) => item.value));

describe('example index', () => {
  const all = page([['menu', 'Menu', 'Menus and overlays'], ['table', 'Table', 'Lists and tables'], ['table-links', 'Table, several links in a cell', 'Lists and tables']]);

  it('groups the examples in the groups\' order, and leaves out a group with none', () => {
    expect(findExamples(all, '').map((group) => group.heading)).toEqual(['Lists and tables', 'Menus and overlays']);
  });

  it('finds every word typed, in any order and case, in a title or its group', () => {
    expect(found(all, 'CELL table')).toEqual(['table-links']);
    expect(found(all, 'overlays')).toEqual(['menu']);
    expect(found(all, 'no such')).toEqual([]);
  });

  it('keeps the key of an example that is renamed', () => {
    expect(found(page([['table', 'Data grid', 'Lists and tables']]), 'data grid')).toEqual(['table']);
  });

  it('tells two examples with the same title apart by their keys', () => {
    expect(found(page([['first', 'Table', 'Lists and tables'], ['second', 'Table', 'Lists and tables']]), 'table')).toEqual(['first', 'second']);
  });
});
