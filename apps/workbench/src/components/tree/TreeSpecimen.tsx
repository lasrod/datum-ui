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
  return <><ShortTreeDemo /><LineTreeDemo /></>;
}

// An argument the tree outlines, each row below the root with the line that places it under its parent: plain
// demonstration data. The names are the product's words.
const line = (from: string, to: string, kind = 'Supported by') => ({ label: `${kind} line, ${from} to ${to}` });
const ARGUMENT: TreeNode<string>[] = [
  { value: 'g1', label: 'Braking is acceptably safe', meta: 'G1', children: [
    { value: 'c1', label: 'Urban roads below 60 km/h', meta: 'C1', part: line('Goal G1', 'Context C1', 'In context of') },
    { value: 's1', label: 'Argue over each identified hazard', meta: 'S1', part: line('Goal G1', 'Strategy S1'), children: [
      { value: 'g2', label: 'Loss of braking is mitigated', meta: 'G2', part: line('Strategy S1', 'Goal G2'), children: [
        { value: 'sn1', label: 'Fault tree FTA-12', meta: 'Sn1', part: line('Goal G2', 'Solution Sn1') },
      ] },
      { value: 'g3', label: 'Unintended braking is mitigated', meta: 'G3', part: line('Strategy S1', 'Goal G3') },
    ] },
  ] },
];

/**
 * A tree that outlines a diagram (decisions/0068): Alt+↑ from a row to the line into it, Alt+↓ back. Its context
 * menu and Delete name the line when it has the focus, and Select Line selects it as a product's command would.
 */
function LineTreeDemo() {
  const [selected, setSelected] = useState<{ value: string | null; part: boolean }>({ value: 'g3', part: false });
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set(['g1', 's1', 'g2']));
  const rows = useRowMenu();
  const root = selected.value === 'g1';
  return (
    <>
      <div className="wb-surface" style={{ maxInlineSize: '24rem' }} data-tree-line-demo="" {...rows.triggerProps}>
        <Tree label="Argument" nodes={ARGUMENT} selected={selected.value} selectedPart={selected.part}
          onSelect={(value, part) => setSelected({ value, part })} expanded={expanded} onExpandedChange={setExpanded} />
      </div>
      <div className="wb-row">
        <Button onClick={() => setSelected((s) => ({ ...s, part: true }))} unavailable={selected.value === null || root || selected.part}
          reason={root ? 'The root has no line into it' : selected.part ? 'The line is selected' : 'Select a row first'}>Select Line</Button>
      </div>
      {rows.menu}
      {rows.note}
    </>
  );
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
        <span className="datum-list-item-meta" data-short="">Road</span>
      </li>
    </ul>
  );
}

/**
 * A row's part, the line into it (decisions/0068), as plain markup: the rows from the root down to the one that
 * carries the part, at level 2 or 3, a leaf or a branch. `part` is the row's data-part. A picture of the look: the
 * line's name (aria-label) is left out, as it would be read in place of the row's words; the demo below has it.
 */
function StaticLine({ level, branch, part, selected }: { level: 2 | 3; branch: boolean; part?: 'active' | 'selected'; selected: boolean }) {
  const chain = [['G1', 'Braking is acceptably safe'], ['S1', 'Argue over each hazard'], ['G3', 'Unintended braking is mitigated']].slice(0, level);
  return (
    <ul className="datum-list datum-tree" role="tree" aria-label="Argument">
      {chain.map(([ident, text], i) => {
        const last = i === level - 1;
        const open = !last || !branch ? undefined : 'false';
        return (
          <li key={ident} className="datum-list-item" role="treeitem" aria-level={i + 1} aria-setsize={1} aria-posinset={1}
            aria-expanded={last ? open : 'true'} aria-selected={last && selected} tabIndex={-1}
            data-part={last ? part : undefined} data-wb-context={last ? undefined : ''}>
            <span className="datum-tree-toggle" aria-hidden="true">{last ? <span className="datum-tree-part" /> : null}</span>
            <span className="datum-list-item-label">{text}</span>
            <span className="datum-list-item-meta">{ident}</span>
          </li>
        );
      })}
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
    <Block title="Tree" id="tree" group="Lists and tables" note={fixture === 'stress'
      ? 'Stress: 5,010 rows, every act and maneuver open, and the edits a product makes. Only the rows in view, 10 more at each end and the focused row are in the page; spacers stand for the rest, so the scrollbar is the whole list’s (decisions/0043).'
      : 'An outliner: the same rows, edge and indent as a list, with a mark for each branch and aligned space for a leaf. Indentation has no depth limit. ↑/↓ move and select, → opens or goes to the first child, ← closes or goes to the parent, Home/End, * opens the siblings, and typing a name moves to it. The mark toggles without selecting. The row a context menu is open for, when it is not the selected one, has a 1px outline in the control line while the menu is open (decisions/0065). A row below the roots can carry one part, here the line into it: Alt+↑ moves to it and selects it, in the row’s place, Alt+↓ back; a 1px elbow shows it selected, and its ring is the indent step and the mark column (decisions/0068).'}>
      {fixture === 'stress' ? null : (
        <Matrix cols={TREE_STATES} rows={[
          ['row', () => <StaticRow selected={false} target={false} />],
          ['selected', () => <StaticRow selected target={false} />],
          ['context target', () => <StaticRow selected={false} target />],
          ['context target, selected', () => <StaticRow selected target />],
        ]} />
      )}
      {fixture === 'stress' ? null : (
        // A row's part, the line into it (decisions/0068): selected with the focus elsewhere, standing in the row's
        // place (its ring in the focus column), and the row back after Alt+↓, at levels 2 and 3, leaf and branch.
        <Matrix cols={TREE_STATES} rows={[
          ['row selected, level 3 leaf', () => <StaticLine level={3} branch={false} selected />],
          ['line selected, level 3 leaf', () => <StaticLine level={3} branch={false} part="selected" selected={false} />],
          ['line, level 3 leaf', () => <StaticLine level={3} branch={false} part="active" selected />],
          ['line selected, level 2 branch', () => <StaticLine level={2} branch part="selected" selected={false} />],
          ['line, level 2 branch', () => <StaticLine level={2} branch part="active" selected />],
          ['row after Alt+↓, level 2 branch', () => <StaticLine level={2} branch selected />],
        ]} />
      )}
      <TreeDemo key={fixture} long={fixture === 'stress'} />
    </Block>
  );
}
