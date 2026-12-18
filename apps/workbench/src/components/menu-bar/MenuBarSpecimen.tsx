import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, Submenu } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** A menu bar as plain HTML: the CSS contract, one forced state per cell. */
function StaticBar({ force, open }: { force?: string; open?: boolean }) {
  return (
    <div className="datum-menubar" role="menubar" aria-label="Example" data-force={force}>
      <button type="button" className="datum-menubar-item" role="menuitem" aria-haspopup="menu" aria-expanded={!!open} tabIndex={-1}>File</button>
    </div>
  );
}

/** A File, Edit, View bar: plain demonstration commands, with the last one named beside it. */
function MenuBarDemo() {
  const [panels, setPanels] = useState(['cases', 'outline']);
  const [theme, setTheme] = useState(['dark']);
  const [language, setLanguage] = useState(['en']);
  const [last, setLast] = useState('none yet');
  return (
    <div className="wb-menubar-demo">
      <MenuBar label="Application">
        <MenuBarMenu id="file" label="File" onAction={setLast}>
          <MenuItem id="new" shortcut="Ctrl+N">New case…</MenuItem>
          <MenuItem id="open" shortcut="Ctrl+O">Open…</MenuItem>
          <MenuItem id="save" shortcut="Ctrl+S" unavailable reason="Nothing has changed">Save</MenuItem>
          <MenuSeparator />
          <Submenu id="export" label="Export">
            <MenuItem id="export-pdf">PDF…</MenuItem>
            <MenuItem id="export-svg">SVG…</MenuItem>
            <MenuItem id="export-gsn">GSN exchange file…</MenuItem>
          </Submenu>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label="Edit" onAction={setLast}>
          <MenuItem id="undo" shortcut="Ctrl+Z" unavailable reason="Nothing to undo">Undo</MenuItem>
          <MenuItem id="redo" shortcut="Ctrl+Y" unavailable reason="Nothing to redo">Redo</MenuItem>
          <MenuSeparator />
          <MenuItem id="delete" icon={<Trash2 />} danger>Delete…</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label="View" onAction={setLast}>
          <MenuSection title="Panels" selection="multiple" selected={panels} onSelectionChange={setPanels}>
            <MenuItem id="cases">Cases</MenuItem>
            <MenuItem id="outline">Outline</MenuItem>
            <MenuItem id="details">Details</MenuItem>
          </MenuSection>
          <MenuSeparator />
          <Submenu id="appearance" label="Appearance">
            <Submenu id="theme" label="Theme">
              <MenuSection label="Theme" selection="single" selected={theme} onSelectionChange={(next) => { if (next[0]) setTheme(next); }}>
                <MenuItem id="dark">Dark</MenuItem>
                <MenuItem id="light">Light</MenuItem>
              </MenuSection>
            </Submenu>
            <Submenu id="language" label="Language">
              <MenuSection label="Language" selection="single" selected={language} onSelectionChange={(next) => { if (next[0]) setLanguage(next); }}>
                <MenuItem id="en">English</MenuItem>
                <MenuItem id="ja">日本語</MenuItem>
              </MenuSection>
            </Submenu>
          </Submenu>
        </MenuBarMenu>
      </MenuBar>
      <span className="datum-meta">Last command: {last}. Panels: {panels.join(', ') || 'none'}. Theme: {theme[0]}. Language: {language[0]}.</span>
    </div>
  );
}

/** The Menu bar block on the Components page. */
export function MenuBarSpecimen() {
  return (
    <Block title="Menu bar" note="The application's commands under titles that stay in view, drawn in the page so it is the same in a browser and a desktop shell. One Tab stop: ← and → move between titles, Enter, Space or ↓ opens a menu on its first item, and Escape returns to the title. In an open menu ← and → open the neighbouring menu, → on an item with a mark opens its submenu, and pointing at another title opens that one. An unavailable item keeps its place and says why; a shortcut is text only. An open title takes the pressed surface: it is not a selection, so it has no edge.">
      <div className="wb-surface"><MenuBarDemo /></div>
      <div className="wb-surface wb-matrix wb-menu-states" style={{ ['--cols' as string]: 5 }}>
        <span />
        <span className="wb-matrix-head">default</span>
        <span className="wb-matrix-head">hover</span>
        <span className="wb-matrix-head">pressed</span>
        <span className="wb-matrix-head">focus</span>
        <span className="wb-matrix-head">open</span>
        <span className="wb-matrix-head">title</span>
        <StaticBar />
        <StaticBar force="hover" />
        <StaticBar force="hover active" />
        <StaticBar force="focus" />
        <StaticBar open />
      </div>
    </Block>
  );
}
