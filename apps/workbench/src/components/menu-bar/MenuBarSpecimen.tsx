import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, StatusBarButton, Submenu } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/**
 * A menu bar as plain HTML: the CSS contract, one forced state per cell. With `mnemonic`, a Japanese title and its
 * mnemonic drawn after it, as ファイル(F) (decisions/0073).
 */
function StaticBar({ force, open, mnemonic }: { force?: string; open?: boolean; mnemonic?: boolean }) {
  return (
    <div className="datum-menubar" role="menubar" aria-label="Example" data-force={force}>
      <button type="button" className="datum-menubar-item" role="menuitem" aria-haspopup="menu" aria-expanded={!!open} tabIndex={-1}
        data-mnemonic={mnemonic ? 'F' : undefined}>
        {mnemonic ? <>ファイル<span className="datum-menu-mnemonic" data-key="F" aria-hidden="true" /></> : 'File'}
      </button>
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
        <MenuBarMenu id="file" label="File" mnemonic="F" onAction={setLast}>
          <MenuItem id="new" mnemonic="N" shortcut="Ctrl+N">New case…</MenuItem>
          <MenuItem id="open" mnemonic="O" shortcut="Ctrl+O">Open…</MenuItem>
          <MenuItem id="save" mnemonic="S" shortcut="Ctrl+S" unavailable reason="Nothing has changed">Save</MenuItem>
          <MenuSeparator />
          <Submenu id="export" label="Export" mnemonic="E">
            <MenuItem id="export-pdf">PDF…</MenuItem>
            <MenuItem id="export-svg">SVG…</MenuItem>
            <MenuItem id="export-gsn">GSN exchange file…</MenuItem>
          </Submenu>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label="Edit" mnemonic="E" onAction={setLast}>
          <MenuItem id="undo" shortcut="Ctrl+Z" unavailable reason="Nothing to undo">Undo</MenuItem>
          <MenuItem id="redo" shortcut="Ctrl+Y" unavailable reason="Nothing to redo">Redo</MenuItem>
          <MenuSeparator />
          <MenuItem id="delete" icon={<Trash2 />} danger>Delete…</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label="View" mnemonic="V" onAction={setLast}>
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

/** A bar with something at its end (decisions/0080): a file's name, and a standing state that would open its dialog. */
function EndBar({ ja, label }: { ja?: boolean; label: string }) {
  const titles = ja ? ['ファイル', '編集', '表示'] : ['File', 'Edit', 'View'];
  return (
    <div className="wb-menubar-demo" lang={ja ? 'ja' : undefined}>
      <MenuBar label={label} end={<><span className="datum-meta">braking.sacm</span><StatusBarButton aria-haspopup="dialog">{ja ? 'エージェント：オン' : 'Agents: on'}</StatusBarButton></>}>
        {titles.map((title) => <MenuBarMenu key={title} id={title} label={title}><MenuItem id="one">{ja ? '開く…' : 'Open…'}</MenuItem></MenuBarMenu>)}
      </MenuBar>
    </div>
  );
}

/** The Menu bar block on the Components page. */
export function MenuBarSpecimen() {
  return (
    <Block title="Menu bar" id="menu-bar" group="Menus and overlays" note="The application's commands under titles that stay in view, drawn in the page so it is the same in a browser and a desktop shell. One Tab stop: ← and → move between titles, Enter, Space or ↓ opens a menu on its first item, and Escape returns to the title. In an open menu ← and → open the neighbouring menu, → on an item with a mark opens its submenu, and pointing at another title opens that one. An unavailable item keeps its place and says why; a shortcut is text only. A mnemonic moves to its title or item by the physical key, under any layout or input method, and is drawn after a label that does not start with it, as ファイル(F). An open title takes the pressed surface: it is not a selection, so it has no edge.">
      <div className="wb-surface"><MenuBarDemo /></div>
      <div className="wb-row wb-menubar-ends" data-testid="menubar-ends">
        <Example caption="With a standing state at its end"><div style={{ inlineSize: '34rem', maxInlineSize: '100%' }}><EndBar label="Application, with an end" /></div></Example>
        <Example caption="Narrow: the end drops whole"><div style={{ inlineSize: '15rem' }}><EndBar label="Application, narrow" /></div></Example>
        <Example caption="日本語"><div style={{ inlineSize: '15rem' }}><EndBar ja label="アプリケーション" /></div></Example>
      </div>
      <div className="wb-surface wb-matrix wb-menu-states" style={{ ['--cols' as string]: 5 }}>
        <span />
        <span className="wb-matrix-head" lang="en">default</span>
        <span className="wb-matrix-head" lang="en">hover</span>
        <span className="wb-matrix-head" lang="en">pressed</span>
        <span className="wb-matrix-head" lang="en">focus</span>
        <span className="wb-matrix-head" lang="en">open</span>
        <span className="wb-matrix-head" lang="en">title</span>
        <StaticBar />
        <StaticBar force="hover" />
        <StaticBar force="hover active" />
        <StaticBar force="focus" />
        <StaticBar open />
        <span className="wb-matrix-head" lang="en">title with a mnemonic</span>
        <StaticBar mnemonic />
        <StaticBar mnemonic force="hover" />
        <StaticBar mnemonic force="hover active" />
        <StaticBar mnemonic force="focus" />
        <StaticBar mnemonic open />
      </div>
    </Block>
  );
}
