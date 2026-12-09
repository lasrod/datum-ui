import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { bindQuantityInput } from '@assurance-forge/datum-quantity';
import { CommitBar, DatumRoot, Dialog, Field, ListBox, QuantityField, QuantityRow, ReferenceLink, Subject, TimeContext, Menu, MenuItem, MenuSection, Popover, Rail, SegmentedControl, Splitter, Tabs, Toolbar, Tooltip, Button, PropertyGrid, PropertyRow, ProgressBar, Steps, TimeSeriesChart, ChartGroup, Tree, treeRows, nextIndex, type TreeNode } from './index';

describe('nextIndex', () => {
  it('wraps, skips disabled items and supports Home/End', () => {
    const enabled = (i: number) => i !== 1;
    expect(nextIndex('ArrowRight', 0, 3, 'horizontal', enabled)).toBe(2);
    expect(nextIndex('ArrowRight', 2, 3, 'horizontal', enabled)).toBe(0);
    expect(nextIndex('ArrowLeft', 0, 3, 'horizontal', enabled)).toBe(2);
    expect(nextIndex('Home', 2, 3, 'horizontal')).toBe(0);
    expect(nextIndex('End', 0, 3, 'horizontal')).toBe(2);
    expect(nextIndex('ArrowDown', 0, 3, 'horizontal')).toBeNull();
  });

  it('mirrors horizontal arrows in RTL', () => {
    expect(nextIndex('ArrowLeft', 0, 3, 'horizontal', () => true, true)).toBe(1);
  });
});

describe('Field', () => {
  it('announces unit and error, and marks the input invalid', () => {
    render(<Field label="Lane width" unit="m" error="Must be at least 2.50 m" defaultValue="1" numeric />);
    const input = screen.getByLabelText('Lane width');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('m Error: Must be at least 2.50 m');
  });
});

describe('Tabs', () => {
  it('has one tab stop and moves selection with arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <Tabs
        label="Inspector"
        items={[
          { value: 'road', label: 'Road', panel: 'road panel' },
          { value: 'lane', label: 'Lane', panel: 'lane panel', disabled: true },
          { value: 'signal', label: 'Signal', panel: 'signal panel' },
        ]}
      />,
    );
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Road' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    const signal = screen.getByRole('tab', { name: 'Signal' });
    expect(signal).toHaveFocus();
    expect(signal).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('signal panel');
  });
});

describe('SegmentedControl', () => {
  it('is a named radio group', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'chase' | 'free'>('chase');
      return (
        <SegmentedControl legend="Camera" value={v} onChange={setV}
          options={[{ value: 'chase', label: 'Chase' }, { value: 'free', label: 'Free' }]} />
      );
    }
    render(<Demo />);
    expect(screen.getByRole('radiogroup', { name: 'Camera' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Free' }));
    expect(screen.getByRole('radio', { name: 'Free' })).toBeChecked();
  });

  const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;

  it('has no value: no radio is checked, and a choice arrives', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Include G4?" value={null} onChange={onChange} options={ANSWERS} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).not.toHaveAttribute('aria-required');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).not.toHaveAttribute('aria-describedby');
    await user.click(screen.getByRole('radio', { name: 'Leave out' }));
    expect(onChange).toHaveBeenCalledWith('leave-out');
  });

  it('reaches a group with no value by Tab, and an arrow key chooses', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<'include' | 'leave-out' | null>(null);
      return <SegmentedControl legend="Include G4?" value={v} onChange={setV} options={ANSWERS} />;
    }
    render(<Demo />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Include' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Include' })).not.toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Leave out' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Leave out' })).toHaveFocus();
  });

  it('is required, and described by the text it is about', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated');
  });

  it('says it is invalid with a prefixed message, read after its own description', () => {
    render(<>
      <p id="g4">Braking: hazard 2 is mitigated</p>
      <SegmentedControl legend="Include G4?" value={null} onChange={() => {}} options={ANSWERS} required aria-describedby="g4"
        hint="Optional in the pattern" error="Choose Include or Leave out." errorLabel="Fel" />
    </>);
    const group = screen.getByRole('radiogroup', { name: 'Include G4?' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('Braking: hazard 2 is mitigated Fel: Choose Include or Leave out.');
    // The error replaces the hint.
    expect(screen.queryByText('Optional in the pattern')).not.toBeInTheDocument();
  });

  it('shows a hint, which describes the group', () => {
    render(<SegmentedControl legend="Units" value="metric" onChange={() => {}} hint="Applies to every panel"
      options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Units' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).toHaveAccessibleDescription('Applies to every panel');
  });
});

describe('Toolbar', () => {
  it('keeps a single tab stop for its buttons', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Button>Stop</Button>
        <Button>Restart</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('is one tab stop from the start, before any arrow key', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('starts on the first available button', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Edit">
        <Button unavailable>Undo</Button>
        <Button>Save</Button>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('is not fooled by a tooltip wrapper giving a later button tabindex="0"', async () => {
    const user = userEvent.setup();
    render(
      <Toolbar label="Playback">
        <Button>Play</Button>
        <Tooltip text="Restart"><Button>Restart</Button></Tooltip>
      </Toolbar>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Play' })).toHaveFocus();
  });

  it('returns to the last focused button, including one reached by pointer', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Toolbar label="Playback">
          <Button>Play</Button>
          <Button>Stop</Button>
        </Toolbar>
        <Button>After</Button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await user.click(screen.getByRole('button', { name: 'After' }));
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveFocus();
  });

  it('keeps one tab stop when a button is enabled after mount', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [ready, setReady] = useState(false);
      return (
        <>
          <Toolbar label="Edit">
            <Button onClick={() => setReady(true)}>Enable</Button>
            <Button disabled={!ready}>Undo</Button>
          </Toolbar>
          <Button>After</Button>
        </>
      );
    }
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Enable' }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });
});

describe('Menu', () => {
  function Demo({ onAction }: { onAction?: (id: string) => void }) {
    return (
      <Menu label="View" onAction={onAction} trigger={<Button>View</Button>}>
        <MenuItem id="one">One</MenuItem>
        <MenuItem id="two" disabled>Two</MenuItem>
        <MenuItem id="three">Three</MenuItem>
      </Menu>
    );
  }

  it('opens from the keyboard, skips disabled items and returns focus on Escape', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const trigger = screen.getByRole('button', { name: 'View' });
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu', { name: 'View' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'One' })).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Three' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('reports the chosen item and closes', async () => {
    const user = userEvent.setup();
    const chosen: string[] = [];
    render(<Demo onAction={(id) => chosen.push(id)} />);
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click(screen.getByRole('menuitem', { name: 'Three' }));
    expect(chosen).toEqual(['three']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('exposes options as checkbox and radio items with their state', async () => {
    const user = userEvent.setup();
    render(
      <Menu label="Layout" trigger={<Button>Layout</Button>}>
        <MenuSection title="Panels" selection="multiple" selected={['a']}><MenuItem id="a">A</MenuItem><MenuItem id="b">B</MenuItem></MenuSection>
        <MenuSection title="Sizes" selection="single" selected={['c']}><MenuItem id="c">C</MenuItem></MenuSection>
      </Menu>,
    );
    await user.click(screen.getByRole('button', { name: 'Layout' }));
    expect(screen.getByRole('menuitemcheckbox', { name: 'A' })).toBeChecked();
    expect(screen.getByRole('menuitemcheckbox', { name: 'B' })).not.toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'C' })).toBeChecked();
  });

  it('carries the theme of the root that opened it into the portal', async () => {
    const user = userEvent.setup();
    render(
      <DatumRoot theme="light" density="touch" lang="ja">
        <Menu label="View" trigger={<Button>View</Button>}><MenuItem id="one">One</MenuItem></Menu>
      </DatumRoot>,
    );
    await user.click(screen.getByRole('button', { name: 'View' }));
    const surface = screen.getByRole('menu').closest('.datum-popover')!;
    expect(surface).toHaveAttribute('data-datum-theme', 'light');
    expect(surface).toHaveAttribute('data-datum-density', 'touch');
    expect(surface).toHaveAttribute('lang', 'ja');
  });
});

describe('Tooltip', () => {
  it('appears on keyboard focus, describes the control, and Escape dismisses it', async () => {
    const user = userEvent.setup();
    render(<Tooltip text="Nothing to undo"><Button unavailable>Undo</Button></Tooltip>);
    await user.tab();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Nothing to undo');
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveAccessibleDescription('Nothing to undo');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('Popover', () => {
  it('moves focus in, and Escape returns it to the trigger', async () => {
    const user = userEvent.setup();
    render(<Popover label="Details" trigger={<Button>Details</Button>}><Button>Inside</Button></Popover>);
    const trigger = screen.getByRole('button', { name: 'Details' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe('Dialog', () => {
  function Demo({ role }: { role?: 'dialog' | 'alertdialog' }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Dialog role={role} title="Delete Target 2?" open={open} onOpenChange={setOpen}
          actions={(close) => <><Button autoFocus onClick={close}>Cancel</Button><Button onClick={close}>Delete</Button></>}>
          <p>Body</p>
        </Dialog>
      </>
    );
  }

  it('is named by its title, starts on the safe choice and keeps focus inside', async () => {
    const user = userEvent.setup();
    render(<Demo role="alertdialog" />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('alertdialog', { name: 'Delete Target 2?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('is described by its whole body by default', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Body');
  });

  it('is described by its description alone when it has one, drawn first in the body (#37)', async () => {
    const user = userEvent.setup();
    function Long() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open</Button>
          <Dialog title="Add an away goal" description="Choose a goal from another module to cite." open={open} onOpenChange={setOpen}
            actions={(close) => <Button onClick={close}>Cancel</Button>}>
            <ul>{['G1', 'G2', 'G3'].map((g) => <li key={g}>{g}</li>)}</ul>
          </Dialog>
        </>
      );
    }
    render(<Long />);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an away goal' });
    expect(dialog).toHaveAccessibleDescription('Choose a goal from another module to cite.');
    const description = screen.getByText('Choose a goal from another module to cite.');
    expect(description.tagName).toBe('P');
    expect(description.parentElement?.firstElementChild).toBe(description);
  });

  it('returns focus to what opened it', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe('Splitter', () => {
  function Demo({ onCollapse, grow }: { onCollapse?: () => void; grow?: 'forward' | 'backward' }) {
    const [size, setSize] = useState(14);
    return <Splitter label="Resize outliner" orientation="vertical" grow={grow} value={size} min={10} max={20} onChange={setSize} onCollapse={onCollapse} />;
  }

  it('is a focusable separator that states its size and limits', () => {
    render(<Demo />);
    const splitter = screen.getByRole('separator', { name: 'Resize outliner' });
    expect(splitter).toHaveAttribute('aria-orientation', 'vertical');
    expect(splitter).toHaveAttribute('aria-valuenow', '14');
    expect(splitter).toHaveAttribute('aria-valuemin', '10');
    expect(splitter).toHaveAttribute('aria-valuemax', '20');
  });

  it('resizes with arrow keys, in bigger steps with Shift, within its limits', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    const splitter = screen.getByRole('separator');
    await user.tab();
    expect(splitter).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(splitter).toHaveAttribute('aria-valuenow', '15');
    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    expect(splitter).toHaveAttribute('aria-valuenow', '11');
    await user.keyboard('{Home}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{ArrowLeft}');
    expect(splitter).toHaveAttribute('aria-valuenow', '10');
    await user.keyboard('{End}');
    expect(splitter).toHaveAttribute('aria-valuenow', '20');
  });

  it('follows the panel: on the far side of the line, the arrow towards it enlarges it', async () => {
    const user = userEvent.setup();
    render(<Demo grow="backward" />);
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '15');
  });

  it('never reports a value outside its limits', () => {
    render(<Splitter label="Resize dock" orientation="horizontal" value={8} min={9} max={8} onChange={() => {}} />);
    const splitter = screen.getByRole('separator');
    expect(Number(splitter.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(Number(splitter.getAttribute('aria-valuemax'))).toBeGreaterThanOrEqual(Number(splitter.getAttribute('aria-valuemin')));
    expect(splitter).toHaveAttribute('aria-valuetext', '9 rem');
  });

  it('closes the panel with Enter', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(<Demo onCollapse={() => { closed = true; }} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(closed).toBe(true);
  });
});

describe('Rail', () => {
  it('is a named group', () => {
    render(<Rail label="Closed panels"><Button>Outliner</Button></Rail>);
    expect(screen.getByRole('group', { name: 'Closed panels' })).toBeInTheDocument();
  });
});

describe('ListBox', () => {
  it('selects with arrow keys', async () => {
    const user = userEvent.setup();
    function Demo() {
      const [v, setV] = useState<string | null>('a');
      return <ListBox label="Entities" value={v} onChange={setV}
        items={[{ value: 'a', label: 'Ego' }, { value: 'b', label: 'Target' }]} />;
    }
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Target' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('Tree', () => {
  const NODES: TreeNode<string>[] = [
    { value: 'g1', label: 'G1 System is safe', meta: 'goal', children: [
      { value: 's1', label: 'S1 Argue over hazards', meta: 'strategy', children: [
        { value: 'g2', label: 'G2 Hazard H1 is controlled', meta: 'goal' },
        { value: 'g3', label: 'G3 Hazard H2 is controlled', meta: 'goal' },
      ] },
      { value: 'c1', label: 'C1 Operating context', meta: 'context', children: [] },
    ] },
    { value: 'g9', label: 'G9 Hazards are complete', meta: 'goal' },
  ];

  function Demo({ initial = ['g1'], start = 'g1', onSelect }: { initial?: string[]; start?: string | null; onSelect?: (v: string) => void }) {
    const [selected, setSelected] = useState<string | null>(start);
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(initial));
    return <Tree label="Argument" nodes={NODES} selected={selected} expanded={expanded} onExpandedChange={setExpanded}
      onSelect={(v) => { setSelected(v); onSelect?.(v); }} />;
  }
  const item = (name: RegExp) => screen.getByRole('treeitem', { name });

  it('flattens the open branches in order, with level and position', () => {
    const rows = treeRows(NODES, new Set(['g1', 's1']));
    expect(rows.map((r) => [r.node.value, r.level, r.posInSet, r.setSize])).toEqual([
      ['g1', 1, 1, 2], ['s1', 2, 1, 2], ['g2', 3, 1, 2], ['g3', 3, 2, 2], ['c1', 2, 2, 2], ['g9', 1, 2, 2],
    ]);
    expect(rows.find((r) => r.node.value === 'c1')?.branch).toBe(false);
  });

  it('exposes the tree pattern with one Tab stop', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByRole('tree', { name: 'Argument' })).toBeInTheDocument();
    const g1 = item(/^G1/);
    expect(g1).toHaveAttribute('aria-level', '1');
    expect(g1).toHaveAttribute('aria-expanded', 'true');
    expect(g1).toHaveAttribute('aria-selected', 'true');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'false');
    expect(item(/^C1/)).not.toHaveAttribute('aria-expanded');
    expect(item(/^S1/)).toHaveAttribute('aria-level', '2');
    expect(screen.getAllByRole('treeitem').filter((el) => el.tabIndex === 0)).toHaveLength(1);
    await user.tab();
    expect(g1).toHaveFocus();
  });

  it('moves with the APG keys, and selection follows', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(item(/^S1/)).toHaveFocus();
    expect(item(/^S1/)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'true');
    expect(item(/^S1/)).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(item(/^G2/)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(item(/^S1/)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{End}');
    expect(item(/^G9/)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(item(/^G9/)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(item(/^G1/)).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(item(/^G1/)).toHaveFocus();
  });

  it('opens every sibling with *, and moves by typed name', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.tab();
    await user.keyboard('{ArrowDown}*');
    expect(item(/^S1/)).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('c');
    expect(item(/^C1/)).toHaveFocus();
    await user.keyboard('{Home}gg');
    expect(item(/^G3/)).toHaveFocus();
  });

  it('toggles from the mark without selecting, and keeps focus out of <body> when a branch closes over it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Demo initial={['g1', 's1']} start="g2" onSelect={onSelect} />);
    item(/^G2/).focus();
    const mark = item(/^G1/).querySelector('.datum-tree-toggle')!;
    await user.click(mark);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('treeitem', { name: /^G2/ })).not.toBeInTheDocument();
    expect(item(/^G1/)).toHaveFocus();
    expect(item(/^G1/).tabIndex).toBe(0);
  });

  it('keeps the Tab stop on the focused row after a branch closes and reopens, so Tab leaves the tree', async () => {
    const user = userEvent.setup();
    render(<><Demo initial={['g1', 's1']} start="g2" /><button type="button">After</button></>);
    item(/^G2/).focus();
    const mark = () => item(/^G1/).querySelector('.datum-tree-toggle')!;
    await user.click(mark());
    expect(item(/^G1/)).toHaveFocus();
    await user.click(mark());
    expect(item(/^G2/)).toBeInTheDocument();
    expect(item(/^G1/).tabIndex).toBe(0);
    expect(item(/^G2/).tabIndex).toBe(-1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('moves focus to the Tab stop when new data removes the focused row and its ancestors', () => {
    const other: TreeNode<string>[] = [{ value: 'g9', label: 'G9 Hazards are complete', meta: 'goal' }];
    const props = { label: 'Argument', selected: null, onSelect: () => {}, expanded: new Set(['g1']), onExpandedChange: () => {} };
    const { rerender } = render(<Tree {...props} nodes={NODES} />);
    item(/^C1/).focus();
    rerender(<Tree {...props} nodes={other} />);
    expect(item(/^G9/)).toHaveFocus();
  });

  it('puts the Tab stop on the visible ancestor of a hidden selection', () => {
    render(<Demo initial={[]} start="g3" />);
    expect(item(/^G1/).tabIndex).toBe(0);
    expect(item(/^G1/)).toHaveAttribute('aria-selected', 'false');
  });

  it('indents any depth', () => {
    const deep: TreeNode<string>[] = [{ value: 'a', label: 'A', children: [{ value: 'b', label: 'B', children: [{ value: 'c', label: 'C', children: [{ value: 'd', label: 'D', children: [{ value: 'e', label: 'E' }] }] }] }] }];
    render(<Tree label="Deep" nodes={deep} selected={null} onSelect={() => {}} expanded={new Set(['a', 'b', 'c', 'd'])} onExpandedChange={() => {}} />);
    expect(item(/^E/).style.getPropertyValue('--datum-level')).toBe('5');
  });
});

describe('PropertyRow', () => {
  it('announces a missing value', () => {
    render(<PropertyGrid><PropertyRow label="Heading" unit="°" /></PropertyGrid>);
    expect(screen.getByText('No value')).toBeInTheDocument();
  });
});

describe('ProgressBar', () => {
  it('exposes the value and a custom value label', () => {
    render(<ProgressBar label="Loading road network" value={2} maxValue={5} valueLabel="Step 2 of 5" />);
    const bar = screen.getByRole('progressbar', { name: 'Loading road network' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 5');
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
  });

  it('links the detail, so an error is read with the value', () => {
    render(<ProgressBar label="Connecting" value={28} tone="error" detail="Error: no answer" />);
    expect(screen.getByRole('progressbar', { name: 'Connecting' })).toHaveAccessibleDescription('Error: no answer');
  });

  it('has no value while indeterminate, but still says so in text', () => {
    render(<ProgressBar label="Connecting" indeterminate indeterminateLabel="Waiting" />);
    const bar = screen.getByRole('progressbar', { name: 'Connecting' });
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('data-indeterminate');
    expect(screen.getByText('Waiting')).toBeInTheDocument();
    expect(bar).toHaveAccessibleDescription('Waiting');
  });
});

describe('TimeSeriesChart', () => {
  const series = [{ label: 'Ego' }, { label: 'Target 1' }];
  const initialSamples = [0, 1, 2, 3].map((t) => ({ t, values: [40 + t, 50 - t] }));

  it('speaks the latest values as soon as it has focus, and steps earlier by key', async () => {
    const user = userEvent.setup();
    render(<TimeSeriesChart title="Velocity" unit="km/h" series={series} initialSamples={initialSamples} window={3} />);
    const plot = screen.getByRole('slider', { name: 'Velocity' });
    await user.tab();
    expect(plot).toHaveFocus();
    expect(plot).toHaveAttribute('aria-valuetext', '00:03.00: Ego 43.0 km/h, Target 1 47.0 km/h');
    await user.keyboard('{Home}');
    expect(plot).toHaveAttribute('aria-valuetext', '00:00.00: Ego 40.0 km/h, Target 1 50.0 km/h');
    await user.keyboard('{Escape}');
    expect(plot.getAttribute('aria-valuetext')).toMatch(/^Latest: /);
  });

  it('names its series and says when there is no data', () => {
    render(<TimeSeriesChart title="Acceleration" series={[{ label: 'Ego' }]} />);
    expect(screen.getByText('Ego', { selector: '.datum-chart-name' })).toBeInTheDocument();
    expect(screen.getByText('Waiting for data')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Acceleration' })).toHaveAttribute('aria-valuetext', 'Waiting for data');
    expect(screen.getByText('No value')).toBeInTheDocument();
  });

  it('shows a reference by what it is, with the value it was given', () => {
    const { container } = render(<TimeSeriesChart title="Speed" series={series} initialSamples={initialSamples}
      references={[{ value: 60, label: 'Limit', kind: 'limit', displayValue: '60' }, { value: 50, label: 'Set speed', kind: 'target' }]} />);
    expect(container.querySelector('[data-reference="limit"]')).toHaveTextContent('Limit60');
    expect(container.querySelector('[data-reference="target"]')).toHaveTextContent('Set speed50.0');
  });

  it('gives only the last chart of a stack the time axis, by default', () => {
    render(
      <ChartGroup>
        <TimeSeriesChart title="A" series={[{ label: 'Ego' }]} />
        <TimeSeriesChart title="B" series={[{ label: 'Ego' }]} />
      </ChartGroup>,
    );
    expect(screen.getAllByRole('slider')).toHaveLength(2);
  });

  it('replaces its history when the revision changes', async () => {
    const { rerender } = render(<TimeSeriesChart title="Speed" series={[{ label: 'Ego' }]} initialSamples={initialSamples} revision={1} window={3} />);
    const plot = screen.getByRole('slider', { name: 'Speed' });
    const moved = initialSamples.map(({ t, values }) => ({ t, values: [values[0]! + 100] }));
    rerender(<TimeSeriesChart title="Speed" series={[{ label: 'Ego' }]} initialSamples={moved} revision={2} window={3} />);
    await userEvent.setup().tab();
    await waitFor(() => expect(plot.getAttribute('aria-valuetext')).toContain('143.0'));
  });

  it('keeps the same moment when Tab moves between charts in a group', async () => {
    const user = userEvent.setup();
    render(
      <ChartGroup>
        <TimeSeriesChart title="Velocity" series={[{ label: 'Ego' }]} initialSamples={initialSamples} window={3} />
        <TimeSeriesChart title="Acceleration" series={[{ label: 'Ego' }]} initialSamples={initialSamples} window={3} />
      </ChartGroup>,
    );
    await user.tab();
    await user.keyboard('{Home}');
    await user.tab();
    expect(screen.getByRole('slider', { name: 'Acceleration' }).getAttribute('aria-valuetext')).toMatch(/^00:00\.00/);
  });

  it('refuses a fourth series', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ChartGroup><TimeSeriesChart title="Too many" series={[...series, ...series]} /></ChartGroup>)).toThrow(/at most 3/);
    quiet.mockRestore();
  });
});

describe('Steps', () => {
  it('marks the current step and gives every state a word', () => {
    render(<Steps aria-label="Startup" steps={[{ label: 'Load', state: 'done' }, { label: 'Connect', state: 'current' }, { label: 'Compile', state: 'waiting' }]} />);
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('LoadDone');
    expect(items[2]).toHaveTextContent('CompileWaiting');
  });
});

describe('QuantityField', () => {
  const def = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };

  function Pending({ value, onEnter }: { value: number; onEnter?: () => void }) {
    const [draft, setDraft] = useState<string | undefined>();
    return <QuantityField label="t lateral" def={def} value={value} draft={draft} onDraftChange={setDraft} onEnter={onEnter} />;
  }

  it('reads like a read-only value at rest, and opens as plain text', async () => {
    const user = userEvent.setup();
    render(<Pending value={-1.25} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    expect(field).toHaveValue('−1.250');
    await user.click(field);
    expect(field).toHaveValue('-1.250');
    await user.tab();
    expect(field).toHaveValue('−1.250');
  });

  it('carries its unit in the description and its bounds for assistive technology', () => {
    render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    expect(field).toHaveAccessibleDescription('m');
    expect(field).toHaveAttribute('aria-valuenow', '1');
    expect(field).toHaveAttribute('aria-valuemin', '-6');
    expect(field).toHaveAttribute('aria-valuemax', '6');
  });

  it('marks a draft as not applied, in words as well as its boundary', async () => {
    const user = userEvent.setup();
    const { container } = render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.clear(field);
    await user.type(field, '2');
    expect(container.querySelector('.datum-quantity')).toHaveAttribute('data-state', 'pending');
    expect(field).toHaveAccessibleDescription('m Not applied');
  });

  it('keeps an intermediate string, and says nothing until blur', async () => {
    const user = userEvent.setup();
    render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.clear(field);
    await user.type(field, '-');
    expect(field).toHaveValue('-');
    expect(field).not.toHaveAttribute('aria-invalid');
    await user.tab();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Enter a number/, { selector: '.datum-field-message' })).toBeInTheDocument();
  });

  it('steps by arrow key from the stored digits, and keeps focus on Enter', async () => {
    const user = userEvent.setup();
    const onEnter = vi.fn();
    render(<Pending value={1.25012} onEnter={onEnter} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    await user.tab();
    expect(field).toHaveValue('1.25012');
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue('1.35012');
    await user.keyboard('{Enter}');
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(field).toHaveFocus();
  });

  it('says a problem aloud, and again on another attempt', async () => {
    const user = userEvent.setup();
    const { container } = render(<Pending value={1} />);
    const field = screen.getByRole('spinbutton', { name: 't lateral' });
    const region = container.querySelector('[role="status"]')!;
    expect(region).toBeInTheDocument();
    expect(region).toHaveTextContent('');
    await user.clear(field);
    await user.type(field, '9{Enter}');
    const first = region.textContent;
    expect(first).toContain('t lateral: Error: Enter 6.000 m or less.');
    await user.keyboard('{Enter}');
    expect(region.textContent).not.toBe(first);
  });

  it('commits at once in immediate mode', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<QuantityField label="Altitude" def={{ unit: 'm', displayDecimals: 0, step: 1 }} value={1240} onCommit={onCommit} />);
    await user.tab();
    await user.keyboard('{ArrowUp}{Enter}');
    expect(onCommit).toHaveBeenCalledWith(1241, '1241');
  });

  it('shows an unavailable value read-only, with its reason', () => {
    render(<QuantityField label="Set speed" def={def} value={{ state: 'unavailable', reason: 'The controller is external.' }} />);
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.getByText('The controller is external.')).toBeInTheDocument();
  });

  it('says a set is mixed, and stepping does nothing', async () => {
    const user = userEvent.setup();
    const onDraftChange = vi.fn();
    render(<QuantityField label="Set speed" def={def} value={{ state: 'mixed' }} onDraftChange={onDraftChange} />);
    const field = screen.getByRole('spinbutton', { name: 'Set speed' });
    expect(field).toHaveAttribute('placeholder', 'Mixed');
    expect(field).toHaveAttribute('aria-valuetext', 'Mixed');
    await user.tab();
    await user.keyboard('{ArrowUp}');
    expect(onDraftChange).not.toHaveBeenCalled();
  });
});

describe('QuantityRow', () => {
  const def = { unit: 'm', displayDecimals: 3 };

  it('formats, and gives every state its word', () => {
    render(
      <PropertyGrid>
        <QuantityRow label="a" def={def} value={-1204.5} />
        <QuantityRow label="b" def={def} value={null} />
        <QuantityRow label="c" def={def} value={{ state: 'mixed' }} />
        <QuantityRow label="d" def={def} value={{ state: 'unavailable' }} />
      </PropertyGrid>,
    );
    expect(screen.getByText(/^−1.204\.500$/)).toBeInTheDocument();
    expect(screen.getByText('No value')).toBeInTheDocument();
    expect(screen.getByText('Mixed')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });
});

describe('the shared editing patterns', () => {
  it('Subject names a set as well as an object, and can take focus', () => {
    render(<h2><Subject name="3 vehicles" /></h2>);
    expect(screen.getByText('3 vehicles')).toHaveAttribute('tabindex', '-1');
  });

  it('CommitBar keeps unavailable actions focusable, and says why', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={onApply} onRevert={() => {}} />);
    const apply = screen.getByRole('button', { name: 'Apply' });
    expect(apply).toHaveAttribute('aria-disabled', 'true');
    expect(apply).toHaveAccessibleDescription('No changes');
    await user.click(apply);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('ReferenceLink is a button with the visible text in its name', () => {
    render(<ReferenceLink mono onClick={() => {}}>road_0412</ReferenceLink>);
    expect(screen.getByRole('button', { name: 'road_0412' })).toHaveClass('datum-reference', 'datum-mono');
  });

  it('TimeContext says its state', () => {
    const { container } = render(<TimeContext state="inspected" label="Inspecting" time="00:24.40" />);
    expect(container.firstChild).toHaveAttribute('data-state', 'inspected');
  });
});

describe('SegmentedControl, unavailable option', () => {
  it('stays in the group with its reason, and choosing it changes nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SegmentedControl legend="Camera" value="chase" onChange={onChange}
      options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit', unavailable: 'Needs the 3D view.' }]} />);
    const cockpit = screen.getByRole('radio', { name: 'Cockpit' });
    expect(cockpit).toHaveAttribute('aria-disabled', 'true');
    expect(cockpit).not.toBeDisabled();
    expect(cockpit).toHaveAccessibleDescription('Needs the 3D view.');
    await user.click(cockpit);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Chase' })).toBeChecked();
  });
});

describe('QuantityField governed by its owner', () => {
  const lane = { unit: 'm', displayDecimals: 2, min: 0, minExclusive: true, step: 0.5 };

  it('shows text the grammar refuses, and reads it as the value', async () => {
    const onCommit = vi.fn();
    render(<QuantityField label="Width" def={lane} value={{ state: 'text', text: '$Top' }} acceptText={(text) => text.startsWith('$')} onCommit={onCommit} />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    expect(field).toHaveValue('$Top');
    expect(field).toHaveAttribute('aria-valuetext', '$Top');
    expect(field).not.toHaveAttribute('aria-valuenow');
    await userEvent.click(field);
    await userEvent.tab();
    expect(onCommit).not.toHaveBeenCalled();
    expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('keeps a refused entry with its reason, without passing it through describeProblem', async () => {
    const describeProblem = vi.fn(() => 'unused');
    render(<QuantityField label="Width" def={lane} value={3} onCommit={() => 'Overlaps the next lane.'} describeProblem={describeProblem} errorLabel="Error" />);
    const field = screen.getByRole('spinbutton', { name: 'Width' });
    await userEvent.clear(field);
    await userEvent.type(field, '4{Enter}');
    expect(field).toHaveValue('4');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Overlaps the next lane.');
    expect(describeProblem).not.toHaveBeenCalled();
  });

  it('shows an outside error', () => {
    render(<QuantityField label="Width" def={lane} value={3} draft="4" onDraftChange={() => {}} error="Overlaps the next lane." />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Overlaps the next lane.');
  });

  it('leaves out aria-valuemin for an exclusive minimum', () => {
    render(<QuantityField label="Width" def={lane} value={3} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).not.toHaveAttribute('aria-valuemin');
  });

  it('asks for a text keyboard when text is accepted, unless the owner chooses', () => {
    const whole = { unit: 'm', displayDecimals: 0, min: 0, step: 1 };
    const { rerender } = render(<QuantityField label="Width" def={whole} value={1} acceptText={() => true} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('inputmode', 'text');
    rerender(<QuantityField label="Width" def={whole} value={1} acceptText={() => true} inputProps={{ inputMode: 'decimal' }} />);
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveAttribute('inputmode', 'decimal');
  });

  it('passes input props, while its own stay', () => {
    render(<QuantityField label="Width" def={lane} value={null} inputProps={{ 'data-testid': 'width', title: 'Lane width', placeholder: 'Default', role: 'textbox' }} />);
    const field = screen.getByTestId('width');
    expect(field).toHaveAttribute('title', 'Lane width');
    expect(field).toHaveAttribute('placeholder', 'Default');
    expect(field).toHaveAttribute('role', 'spinbutton');
  });

  it('commits held steps once', async () => {
    const onCommit = vi.fn();
    render(<QuantityField label="Width" def={lane} value={3} onCommit={onCommit} commitSteps={false} />);
    await userEvent.click(screen.getByRole('spinbutton', { name: 'Width' }));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(onCommit).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith(4, '4.00');
  });

  it('puts rest props on a property row', () => {
    render(<PropertyGrid><PropertyRow label="Road" value="road_0412" data-testid="row" className="mine" /></PropertyGrid>);
    expect(screen.getByTestId('row')).toHaveClass('datum-property-row', 'mine');
  });
});

describe('bindQuantityInput governed by its page', () => {
  const lane = { unit: 'm', displayDecimals: 1, min: 0, minExclusive: true, step: 0.5 };

  function bound(options: Partial<Parameters<typeof bindQuantityInput>[1]> = {}) {
    const input = document.createElement('input');
    const message = document.createElement('p');
    document.body.append(input, message);
    const onCommit = vi.fn();
    const handle = bindQuantityInput(input, { def: lane, value: 1, onCommit, message, ...options });
    return { input, message, onCommit, handle };
  }

  const type = (input: HTMLInputElement, text: string) => {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('holds accepted text, and remembers it once committed', () => {
    const { input, onCommit } = bound({ acceptText: (text) => text.startsWith('$') });
    type(input, '$Top');
    input.blur();
    expect(onCommit).toHaveBeenCalledWith(null, '$Top');
    expect(input.value).toBe('$Top');
    expect(input).not.toHaveAttribute('aria-invalid');
    input.focus();
    input.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('keeps an entry the page refuses, with the reason', () => {
    const { input, message } = bound({ onCommit: () => 'Overlaps the next lane.' });
    type(input, '2');
    input.blur();
    expect(input.value).toBe('2.0');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(message).toHaveTextContent('Overlaps the next lane.');
  });

  it('shows an outside error, and takes a text value', () => {
    const { input, message, handle } = bound();
    handle.setError('Overlaps the next lane.');
    expect(message).toHaveTextContent('Overlaps the next lane.');
    handle.setError(undefined);
    expect(input).not.toHaveAttribute('aria-invalid');
    handle.setValue({ state: 'text', text: '$Low' });
    expect(input.value).toBe('$Low');
  });

  it('keeps aria-valuetext with the text, and asks for a text keyboard when text is accepted', () => {
    const { input, handle } = bound({ acceptText: (text) => text.startsWith('$') });
    expect(input).toHaveAttribute('inputmode', 'text');
    expect(input).toHaveAttribute('aria-valuetext', '1.0');
    handle.setValue({ state: 'text', text: '$Top' });
    expect(input).toHaveAttribute('aria-valuetext', '$Top');
    expect(input).not.toHaveAttribute('aria-valuenow');
    handle.setValue(null);
    expect(input).toHaveAttribute('aria-valuetext', 'No value');
  });

  it('shows an unavailable value read-only with its reason, and commits nothing over it', () => {
    const { input, message, onCommit, handle } = bound({ value: { state: 'unavailable', reason: 'Not loaded yet.' } });
    expect(input).toHaveValue('Unavailable');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveAttribute('aria-valuetext', 'Unavailable');
    expect(message).toHaveTextContent('Not loaded yet.');
    type(input, '3');
    input.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('Unavailable');
    handle.setValue(1);
    expect(input).not.toHaveAttribute('readonly');
    type(input, '3');
    handle.setValue({ state: 'unavailable' });
    input.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('Unavailable');
  });

  it('holds arrow steps, and leaves out aria-valuemin for an exclusive minimum', () => {
    const { input, onCommit } = bound({ commitSteps: false });
    expect(input).not.toHaveAttribute('aria-valuemin');
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(onCommit).not.toHaveBeenCalled();
    input.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(1.5, '1.5');
  });
});
