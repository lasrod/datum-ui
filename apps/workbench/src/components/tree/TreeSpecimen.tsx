import { useRef, useState } from 'react';
import { Button, Tree, type TreeNode } from '@assurance-forge/datum-react';
import { Block, Matrix, type State } from '../../lib/specimen';
import { useRowMenu } from '../../lib/rowMenu';

// A scenario's structure, seven levels deep: plain demonstration data.
const leaf = (value: string, label: string, meta: string): TreeNode<string> => ({ value, label, meta });
const STORYBOARD: TreeNode<string>[] = [
  { value: 'init', label: 'Init', meta: 'init', children: [leaf('init-ego', 'Teleport Ego', 'action'), leaf('init-t1', 'Teleport Target 1', 'action')] },
  { value: 'story', label: 'Cut-in', meta: 'story', children: [
    { value: 'act', label: 'Approach and cut in', meta: 'act', children: [
      { value: 'group', label: 'Target 1 group', meta: 'maneuver group', children: [
        { value: 'maneuver', label: 'Lane change', meta: 'maneuver', children: [
          { value: 'event', label: 'Start the cut-in when Target 1 is 20 m ahead of Ego in the adjacent lane', meta: 'event', children: [
            leaf('change', 'Change lane to −1', 'action'),
            leaf('speed', 'Slow to 46 km/h', 'action'),
            leaf('ref', 'road_0412_lane_section_3_left_boundary', 'reference'),
          ] },
        ] },
      ] },
    ] },
  ] },
  leaf('stop', 'Stop after 40 s', 'trigger'),
];

/** 5,010 rows when every branch is open: the size of Assurance Forge's largest case (#40). */
function longStoryboard(): TreeNode<string>[] {
  return Array.from({ length: 10 }, (_, a) => ({
    value: `a${a}`, label: `Act ${a + 1}`, meta: 'act',
    children: Array.from({ length: 10 }, (_, m) => ({
      value: `a${a}m${m}`, label: `Maneuver ${a + 1}.${m + 1}`, meta: 'maneuver',
      children: Array.from({ length: 49 }, (_, e) => leaf(`a${a}m${m}e${e}`, `Event ${a + 1}.${m + 1}.${e + 1}`, 'event')),
    })),
  }));
}

/** A copy of the nodes with one node changed: only the arrays on its path are new, as in a product's edit. */
function editTree(list: ReadonlyArray<TreeNode<string>>, value: string, change: (node: TreeNode<string>) => TreeNode<string>[]): ReadonlyArray<TreeNode<string>> {
  let changed = false;
  const next = list.flatMap((node) => {
    if (node.value === value) { changed = true; return change(node); }
    if (!node.children) return [node];
    const children = editTree(node.children, value, change);
    if (children === node.children) return [node];
    changed = true;
    return [{ ...node, children }];
  });
  return changed ? next : list;
}

const openBranches = (nodes: ReadonlyArray<TreeNode<string>>) => new Set(nodes.flatMap((act) => [act.value, ...(act.children ?? []).map((m) => m.value)]));

function TreeDemo({ long }: { long: boolean }) {
  if (long) return <LongTreeDemo />;
  return <ShortTreeDemo />;
}

function ShortTreeDemo() {
  const [selected, setSelected] = useState<string | null>('change');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(['story', 'act', 'group', 'maneuver', 'event']));
  const rows = useRowMenu();
  return (
    <>
      <div className="wb-surface" style={{ maxInlineSize: '24rem' }} data-tree-menu-demo="" {...rows.triggerProps}>
        <Tree label="Storyboard" nodes={STORYBOARD} selected={selected} onSelect={setSelected} expanded={expanded} onExpandedChange={setExpanded} />
      </div>
      {rows.menu}
      {rows.note}
    </>
  );
}

/** One branch row of a tree in one state, as plain markup (tree.css): the CSS contract, forced per cell. */
function StaticRow({ selected, target }: { selected: boolean; target: boolean }) {
  return (
    <ul className="datum-list datum-tree" role="tree" aria-label="Road">
      <li className="datum-list-item" role="treeitem" aria-level={1} aria-setsize={1} aria-posinset={1} aria-expanded="false"
        aria-selected={selected} tabIndex={-1} data-context-target={target ? '' : undefined}>
        <span className="datum-tree-toggle" aria-hidden="true" />
        <span className="datum-list-item-label">road_0412</span>
        <span className="datum-list-item-meta">Road</span>
      </li>
    </ul>
  );
}

/** A tree row has no pressed or disabled look of its own. */
const TREE_STATES: readonly State[] = ['default', 'hover', 'focus'];

/** The stress view: 5,010 rows, and the edits a product makes, so their cost can be measured. */
function LongTreeDemo() {
  const [opened, setOpened] = useState(0);
  const [nodes, setNodes] = useState<ReadonlyArray<TreeNode<string>>>(longStoryboard);
  const [selected, setSelected] = useState<string | null>('a0m0e0');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => openBranches(nodes));
  const added = useRef(0);
  const rename = () => selected && setNodes((list) => editTree(list, selected, (node) => [{
    ...node, label: typeof node.label === 'string' && node.label.endsWith(' (renamed)') ? node.label.slice(0, -10) : `${String(node.label)} (renamed)`,
  }]));
  const add = () => {
    if (!selected) return;
    const value = `added${++added.current}`;
    setNodes((list) => editTree(list, selected, (node) => [node, leaf(value, `Added event ${added.current}`, 'event')]));
    setSelected(value);
  };
  const reopen = () => {
    const fresh = longStoryboard();
    setNodes(fresh);
    setExpanded(openBranches(fresh));
    setSelected('a0m0e0');
    setOpened((n) => n + 1);
  };
  return (
    <>
      <div className="wb-row" data-tree-stress="">
        <Button onClick={reopen}>Open again</Button>
        <Button onClick={rename} unavailable={selected === null} reason="Select a row first">Rename the selected row</Button>
        <Button onClick={add} unavailable={selected === null} reason="Select a row first">Add a row after it</Button>
        <span className="datum-meta">Demonstration: the edits are this page's own.</span>
      </div>
      <div className="wb-surface" style={{ maxInlineSize: '24rem', maxBlockSize: '28rem', overflow: 'auto' }}>
        <Tree key={opened} label="Storyboard" nodes={nodes} selected={selected} onSelect={setSelected} expanded={expanded} onExpandedChange={setExpanded} />
      </div>
    </>
  );
}

const ONE_BRANCH: TreeNode<string>[] = [{ value: 'a', label: 'road_0412', meta: 'Road', children: [leaf('b', 'Lane −1', 'Lane')] }];
const NONE: ReadonlySet<string> = new Set();
export const treeCell = (label: string, selected: string | null) => (
  <Tree label={label} nodes={ONE_BRANCH} selected={selected} onSelect={() => {}} expanded={NONE} onExpandedChange={() => {}} />
);

/** The Tree's block on the Components page; the stress fixture shows 5,010 rows. */
export function TreeSpecimen({ fixture }: { fixture: string }) {
  return (
    <Block title="Tree" note={fixture === 'stress'
      ? 'Stress: 5,010 rows, every act and maneuver open, and the edits a product makes. Only the rows in view, 10 more at each end and the focused row are in the page; spacers stand for the rest, so the scrollbar is the whole list’s (decisions/0043).'
      : 'An outliner: the same rows, edge and indent as a list, with a mark for each branch and aligned space for a leaf. Indentation has no depth limit. ↑/↓ move and select, → opens or goes to the first child, ← closes or goes to the parent, Home/End, * opens the siblings, and typing a name moves to it. The mark toggles without selecting. The row a context menu is open for, when it is not the selected one, has a 1px outline in the control line while the menu is open (decisions/0065).'}>
      {fixture === 'stress' ? null : (
        <Matrix cols={TREE_STATES} rows={[
          ['row', () => <StaticRow selected={false} target={false} />],
          ['selected', () => <StaticRow selected target={false} />],
          ['context target', () => <StaticRow selected={false} target />],
          ['context target, selected', () => <StaticRow selected target />],
        ]} />
      )}
      <TreeDemo key={fixture} long={fixture === 'stress'} />
    </Block>
  );
}
