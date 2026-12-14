import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListBox, Table, Tree } from './index';

// Left to the browser, Firefox leaves a row reached by a key partly cut off by its scroller (#202).
describe('a row reached by the arrow keys', () => {
  const scrolled = vi.fn();
  const original = Element.prototype.scrollIntoView;
  beforeEach(() => { scrolled.mockClear(); Element.prototype.scrollIntoView = scrolled; });
  afterEach(() => { Element.prototype.scrollIntoView = original; vi.restoreAllMocks(); });

  const none = () => {};
  const rows = ['a', 'b'].map((id) => ({ id, name: `Row ${id}` }));
  const items = rows.map((r) => ({ value: r.id, label: r.name }));
  const cases = [
    ['ListBox', 'option', <ListBox label="List" value="a" onChange={none} items={items} />],
    ['Tree', 'treeitem', <Tree label="Tree" nodes={items} selected="a" expanded={new Set<string>()} onExpandedChange={none} onSelect={none} />],
    ['Table', 'row', <Table label="Table" columns={[{ id: 'name', header: 'Name', cell: (r) => r.name, rowHeader: true }]} rows={rows}
      getRowId={(r) => r.id} selected="a" onSelect={none} emptyLabel="None" />],
  ] as const;

  it.each(cases)('is wholly scrolled into view: %s', async (_, role, element) => {
    const user = userEvent.setup();
    render(element);
    await user.tab();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    scrolled.mockClear();
    await user.keyboard('{ArrowDown}');
    const row = screen.getByRole(role, { name: 'Row b' });
    expect(row).toHaveFocus();
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    expect(scrolled.mock.contexts).toEqual([row]);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });
});
