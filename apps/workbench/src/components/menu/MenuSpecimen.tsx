import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, EyeOff, PanelBottom, Trash2 } from 'lucide-react';
import { Button, Menu, MenuItem, MenuSection, MenuSeparator, Submenu } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** Plain demonstration data: a 160-character web address, as a Solution's location may be. */
const EVIDENCE_LONG = 'https://wiki.example.org/display/SAF/Brake+system+hardware-in-the-loop+test+campaign+2026/HIL-run-0412?view=attachments&version=12#results-summary';

/** A menu as plain HTML, shown in place: the CSS contract, one forced state per cell. */
function StaticMenu({ force, children }: { force?: string; children: ReactNode }) {
  return <div className="datum-menu" role="menu" aria-label="Example" data-force={force}>{children}</div>;
}

export function StaticItem({ role = 'menuitem', checked, disabled, danger, children, count, shortcut, mnemonic, submenu, note, noteMono, reason, chosen, help, force, icon }: {
  role?: string; checked?: boolean; disabled?: boolean; danger?: boolean; children: ReactNode; shortcut?: string;
  /** A mnemonic drawn after the label, as 開く(O) (decisions/0073): give it only where the label does not start with it. */
  mnemonic?: string;
  /** At the item's end, and in its name (#428). */
  count?: string;
  /** An icon before the label, as `MenuItem`'s: decorative. */
  icon?: ReactNode;
  /** A help mark at the end (decisions/0036): its text is the item's description, and a tooltip beside the menu. */
  help?: { text: string; variant?: 'warning' };
  /** Opens a submenu: `open` while it shows. */
  submenu?: 'closed' | 'open';
  /** Standing text: a line under the name, and the item's description. */
  note?: string;
  /** The note is an address: mono, breaking anywhere (#123). */
  noteMono?: boolean;
  /** Why an unavailable item cannot be chosen: its description, hidden, and shown beside the menu when it is chosen. */
  reason?: string;
  /** The item whose reason shows: focused, and what the specimen's tooltip is level with. */
  chosen?: boolean;
  /** One item in a forced state, in a whole menu. */
  force?: string;
}) {
  const noteId = useId();
  const nameId = useId();
  const keyId = useId();
  const countId = useId();
  const described = [note || help || reason ? noteId : null, shortcut ? keyId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="datum-menu-item" role={role} aria-labelledby={count ? `${nameId} ${countId}` : help || reason || shortcut || note || mnemonic ? nameId : undefined} data-mnemonic={mnemonic} aria-checked={checked} aria-disabled={disabled || undefined} data-tone={danger ? 'error' : undefined} tabIndex={-1}
      aria-haspopup={submenu ? 'menu' : undefined} aria-expanded={submenu ? submenu === 'open' : undefined}
      // The shortcut's ARIA form, as MenuItem gives it (#241); the specimen's are all Ctrl or Shift and a key.
      aria-keyshortcuts={shortcut?.replace(/^Ctrl\+/, 'Control+')}
      aria-describedby={described} data-force={chosen ? 'focus' : force} data-chosen={chosen ? '' : undefined}>
      {icon}
      <span className="datum-menu-item-label">
        <span id={nameId}>{children}</span>
        {mnemonic ? <span className="datum-menu-mnemonic" data-key={mnemonic} aria-hidden="true" /> : null}
        {/* Drawn from data-text, not text in the item, and said in its description by id (#315). */}
        {note ? <span className={noteMono ? 'datum-menu-item-note datum-mono' : 'datum-menu-item-note'} data-break={noteMono ? 'anywhere' : undefined} data-text={note} aria-hidden="true" /> : null}
        {note ? <span className="datum-visually-hidden" id={noteId}>{note}</span> : null}
        {help && !note ? <span className="datum-visually-hidden" id={noteId}>{help.text}</span> : null}
        {reason && !note && !help ? <span className="datum-visually-hidden" id={noteId}>{reason}</span> : null}
      </span>
      {count ? <span className="datum-menu-item-count" id={countId}>{count}</span> : null}
      {/* Drawn from data-keys, not text in the item, and said in its description by id (#241). */}
      {shortcut ? <kbd className="datum-menu-shortcut" data-keys={shortcut} aria-hidden="true" /> : null}
      {shortcut ? <span className="datum-visually-hidden" id={keyId}>{shortcut}</span> : null}
      {help ? <span className="datum-menu-item-help" data-variant={help.variant} aria-hidden="true" /> : null}
    </div>
  );
}

/**
 * Menus in place with one unavailable item chosen, and its reason where the component puts it: on the
 * tooltip surface beside the last menu, 4px clear, level with the item. Workbench only: the live menus
 * are placed by React Aria.
 */
export function BesideChosen({ reason, children }: { reason?: string; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const measure = () => {
      const item = element.querySelector('[data-chosen]');
      if (item) setTop(Math.round(item.getBoundingClientRect().top - element.getBoundingClientRect().top));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={host} className="wb-beside-chosen">
      {children}
      {reason ? <span className="datum-tooltip" aria-hidden="true" style={{ marginBlockStart: top }}>{reason}</span> : null}
    </div>
  );
}

/** A menu and a submenu in place, each with an unavailable item chosen: its reason beside that menu level. */
function ReasonMenus() {
  return (
    <div className="wb-surface wb-row wb-context-specimens" data-reason-menus="">
      <Example caption="an unavailable item chosen: its reason beside the menu, level with it">
        <BesideChosen reason="The clipboard is empty">
          <div className="datum-popover wb-static-overlay wb-reason-menu" data-kind="menu">
            <StaticMenu>
              <StaticItem shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem shortcut="Ctrl+V" disabled reason="The clipboard is empty" chosen>Paste</StaticItem>
              <StaticItem submenu="closed">Move to</StaticItem>
              <hr className="datum-menu-separator" />
              <StaticItem danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
        </BesideChosen>
      </Example>
      <Example caption="a submenu that cannot open now: its mark stays, and its reason is where the submenu would be">
        <BesideChosen reason="Select an element first">
          <div className="datum-popover wb-static-overlay wb-reason-menu" data-kind="menu">
            <StaticMenu>
              <StaticItem submenu="closed">Kind</StaticItem>
              <StaticItem submenu="closed" disabled reason="Select an element first" chosen>Under</StaticItem>
            </StaticMenu>
          </div>
        </BesideChosen>
      </Example>
      <Example caption="in a submenu: beside the submenu">
        <BesideChosen reason="Nothing is grouped yet">
          <div className="datum-popover wb-static-overlay wb-reason-menu" data-kind="menu">
            <StaticMenu>
              <StaticItem shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem submenu="open">Move to</StaticItem>
              <StaticItem danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
          <div className="datum-popover wb-static-overlay wb-reason-menu wb-reason-submenu" data-kind="menu">
            <StaticMenu>
              <StaticItem>Front</StaticItem>
              <StaticItem>Back</StaticItem>
              <StaticItem disabled reason="Nothing is grouped yet" chosen>A group</StaticItem>
            </StaticMenu>
          </div>
        </BesideChosen>
      </Example>
    </div>
  );
}

function MenuDemo() {
  const [kinds, setKinds] = useState(['goal']);
  const [panels, setPanels] = useState(['outliner', 'dock']);
  const [layout, setLayout] = useState(['default']);
  const [last, setLast] = useState('none yet');
  return (
    <div className="wb-row">
      <Menu label="Actions" onAction={setLast} trigger={<Button>Actions</Button>}>
        <MenuItem id="duplicate" icon={<Copy />} shortcut="Ctrl+D">Duplicate</MenuItem>
        <MenuItem id="locked" disabled>Disabled: skipped</MenuItem>
        <MenuItem id="paste" shortcut="Ctrl+V" unavailable reason="The clipboard is empty">Paste</MenuItem>
        <Submenu id="move" label="Move to">
          <MenuItem id="move-front">Front</MenuItem>
          <MenuItem id="move-back">Back</MenuItem>
          <MenuItem id="move-group" unavailable reason="Nothing is grouped yet">A group</MenuItem>
        </Submenu>
        <MenuSeparator />
        <MenuItem id="delete" icon={<Trash2 />} danger>Delete…</MenuItem>
      </Menu>
      <Menu label="View" trigger={<Button>View</Button>}>
        <MenuSection title="Panels" selection="multiple" selected={panels} onSelectionChange={setPanels}>
          <MenuItem id="outliner">Outliner</MenuItem>
          <MenuItem id="inspector">Inspector</MenuItem>
          <MenuItem id="dock">Bottom dock</MenuItem>
        </MenuSection>
        <MenuSeparator />
        <MenuSection title="Layout" selection="single" selected={layout} onSelectionChange={setLayout}>
          <MenuItem id="default">Default sizes</MenuItem>
          <MenuItem id="wide">Largest viewport</MenuItem>
        </MenuSection>
      </Menu>
      {/* Counts in one column, and a submenu that cannot open yet and says why (#428). */}
      <Menu label="Filters" trigger={<Button>Filters</Button>}>
        <MenuSection title="Kind" selection="multiple" selected={kinds} onSelectionChange={setKinds}>
          <MenuItem id="goal" count="14">Goal</MenuItem>
          <MenuItem id="strategy" count="1">Strategy</MenuItem>
          <MenuItem id="solution" count="1,204">Solution</MenuItem>
        </MenuSection>
        <MenuSeparator />
        <Submenu id="under" label="Under" unavailable reason="Select an element first">
          <MenuItem id="under-g1">G1</MenuItem>
        </Submenu>
      </Menu>
      {/* A trigger that cannot act now opens nothing, and says why or that it is busy (#225). */}
      <Menu label="Repairs" trigger={<Button unavailable reason="The case is still being checked">Repair</Button>}><MenuItem id="goal">Add a goal</MenuItem></Menu>
      <Menu label="Exports" trigger={<Button loading>Export</Button>}><MenuItem id="csv">As CSV</MenuItem></Menu>
      <span className="datum-meta">Last action: {last}</span>
    </div>
  );
}

/** The Menu block on the Components page. */
export function MenuSpecimen() {
  return (
    <Block title="Menu" id="menu" group="Menus and overlays" note="Commands and options in a popup. One surface for every overlay: the panel surface, with a control boundary and the overlay radius. Checked items carry a mark in a reserved column, and once any item has an icon every label leaves its room, so labels still share one start. Arrow keys, typeahead and an item's mnemonic move, the mnemonic by the physical key and drawn after a label that does not start with it, as 開く(O); Escape closes and returns focus to the trigger. An unavailable item has no line under it: chosen, or rested on, its reason shows beside the menu, level with it, and the menu stays open; the first Escape closes the reason.">
      <div className="wb-surface"><MenuDemo /></div>
      <div className="wb-surface wb-matrix wb-menu-states" style={{ ['--cols' as string]: 5 }}>
        <span />
        <span className="wb-matrix-head" lang="en">default</span>
        <span className="wb-matrix-head" lang="en">hover</span>
        <span className="wb-matrix-head" lang="en">pressed</span>
        <span className="wb-matrix-head" lang="en">focus</span>
        <span className="wb-matrix-head" lang="en">disabled</span>
        <span className="wb-matrix-head" lang="en">item</span>
        <StaticMenu><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem shortcut="Ctrl+D">Duplicate</StaticItem></StaticMenu>
        <StaticMenu><StaticItem shortcut="Ctrl+D" disabled>Duplicate</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">checked</span>
        <StaticMenu><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem></StaticMenu>
        <StaticMenu><StaticItem role="menuitemcheckbox" checked disabled>Outliner</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">radio</span>
        <StaticMenu><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem role="menuitemradio" checked>Default sizes</StaticItem></StaticMenu>
        <StaticMenu><StaticItem role="menuitemradio" checked disabled>Default sizes</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">danger</span>
        <StaticMenu><StaticItem danger>Delete…</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem danger>Delete…</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem danger>Delete…</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem danger>Delete…</StaticItem></StaticMenu>
        <StaticMenu><StaticItem danger disabled>Delete…</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">submenu</span>
        <StaticMenu><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem submenu="closed">Export</StaticItem></StaticMenu>
        <StaticMenu><StaticItem submenu="closed" disabled>Export</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">count</span>
        <StaticMenu><StaticItem role="menuitemcheckbox" checked count="14">Goal</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem role="menuitemcheckbox" checked count="14">Goal</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem role="menuitemcheckbox" checked count="14">Goal</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem role="menuitemcheckbox" checked count="14">Goal</StaticItem></StaticMenu>
        <StaticMenu><StaticItem role="menuitemcheckbox" checked disabled count="14">Goal</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">help mark</span>
        <StaticMenu><StaticItem shortcut="Ctrl+D" help={{ text: 'Warning: Later changes to the template will not reach it.', variant: 'warning' }}>Detach from template</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem shortcut="Ctrl+D" help={{ text: 'Warning: Later changes to the template will not reach it.', variant: 'warning' }}>Detach from template</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
        <StaticMenu><StaticItem disabled help={{ text: 'Points snap to the nearest 0.5 m.' }}>Snap to grid</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">note and icon</span>
        <StaticMenu><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems">Hide this kind</StaticItem></StaticMenu>
        <StaticMenu><StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems" disabled>Hide this kind</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">mnemonic</span>
        <StaticMenu><StaticItem mnemonic="O" shortcut="Ctrl+O">開く…</StaticItem></StaticMenu>
        <StaticMenu force="hover"><StaticItem mnemonic="O" shortcut="Ctrl+O">開く…</StaticItem></StaticMenu>
        <StaticMenu force="hover active"><StaticItem mnemonic="O" shortcut="Ctrl+O">開く…</StaticItem></StaticMenu>
        <StaticMenu force="focus"><StaticItem mnemonic="O" shortcut="Ctrl+O">開く…</StaticItem></StaticMenu>
        <StaticMenu><StaticItem mnemonic="O" shortcut="Ctrl+O" disabled>開く…</StaticItem></StaticMenu>
        <span className="wb-matrix-head" lang="en">submenu open; standing note</span>
        <StaticMenu><StaticItem submenu="open">Export</StaticItem></StaticMenu>
        <span />
        <span />
        <StaticMenu force="focus"><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
        <StaticMenu><StaticItem disabled shortcut="Ctrl+S" note="Nothing has changed">Save</StaticItem></StaticMenu>
      </div>
      <div className="wb-examples">
        <Example caption="Some items with an icon: every label leaves its room, so labels share one start">
          <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-icons="some">
            <StaticMenu>
              <StaticItem icon={<Copy aria-hidden="true" />} shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem shortcut="Ctrl+V" disabled>Paste</StaticItem>
              <StaticItem submenu="closed">Move to</StaticItem>
              <hr className="datum-menu-separator" />
              <StaticItem icon={<Trash2 aria-hidden="true" />} danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
        </Example>
        <Example caption="Check marks and an icon: the check column first, then the icon's">
          <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-icons="checks">
            <StaticMenu>
              <div className="datum-menu-heading">Panels</div>
              <StaticItem role="menuitemcheckbox" checked>Outliner</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false}>Inspector</StaticItem>
              <StaticItem role="menuitemcheckbox" checked icon={<PanelBottom aria-hidden="true" />}>Bottom dock</StaticItem>
            </StaticMenu>
          </div>
        </Example>
        <Example caption="Counts at the items' ends, in one column; a long name wraps beside its count">
          <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-counts="">
            <StaticMenu>
              <div className="datum-menu-heading">Kind</div>
              <StaticItem role="menuitemcheckbox" checked count="14">Goal</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false} count="1">Strategy</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false} count="1,204">Solution</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false} count="17">Independent review of the perception system&apos;s safety requirements, second round</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false} count="3" note="In another module">Away goal</StaticItem>
              <StaticItem role="menuitemcheckbox" checked={false} count="26"><span lang="ja">前提条件</span></StaticItem>
            </StaticMenu>
          </div>
        </Example>
        <Example caption="Items with a note: two lines, at least a control tall, the icon, shortcut and marks on the first line">
          <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-notes="">
            <StaticMenu>
              <StaticItem icon={<EyeOff aria-hidden="true" />} note="MULT-001 · 162 problems" force="focus">Hide this kind</StaticItem>
              <StaticItem icon={<Copy aria-hidden="true" />} note="With its 4 children" shortcut="Ctrl+D">Duplicate</StaticItem>
              <StaticItem submenu="closed" note="SVG, PNG or PDF">Export</StaticItem>
              <hr className="datum-menu-separator" />
              <StaticItem icon={<Trash2 aria-hidden="true" />} danger>Delete…</StaticItem>
            </StaticMenu>
          </div>
        </Example>
        <Example caption="A note that is an address: mono, breaking anywhere, at the menu's widest (24rem)">
          {/* The menu's own surface, standing in the page, so its widest is the one a popup has. */}
          <div className="datum-popover wb-static-overlay" data-kind="menu" data-menu-address="">
            <StaticMenu>
              <StaticItem note={EVIDENCE_LONG} noteMono force="focus">Open evidence 1</StaticItem>
              <StaticItem note="https://example.org/r/0412" noteMono>Open evidence 2</StaticItem>
              <hr className="datum-menu-separator" />
              <StaticItem>Add Context</StaticItem>
            </StaticMenu>
          </div>
        </Example>
      </div>
      <ReasonMenus />
    </Block>
  );
}
