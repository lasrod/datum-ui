// The diagram canvas on the Components page: a state matrix, the zoom levels, and a live canvas.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Maximize, Minus, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus } from 'lucide-react';
import {
  Button, ListBox, MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, PropertyGrid, PropertyRow, QuantityField, Section,
  StatusBar, Submenu, Tooltip, Tree, Workspace,
  type QuantityDef, type TreeNode, type WorkspaceHandle, type WorkspaceLayout, type WorkspaceMeasure,
} from '@datum-ui/react';
import { COPY, useCopy } from './copy';
import { DIAGRAM, stressDiagram, type DiagramFixture, type DiagramLang, type DiagramNode } from './diagramModel';
import { DiagramCanvas, zoomAbout, ZOOM_MAX, ZOOM_MIN, type DiagramSelection, type DiagramView } from './DiagramCanvas';

const ZOOM: QuantityDef = { unit: '%', displayDecimals: 0, min: ZOOM_MIN * 100, max: ZOOM_MAX * 100, step: 10 };

const useLang = (): DiagramLang => (useCopy() === COPY.ja ? 'ja' : 'en');

const only = (...ids: string[]): DiagramFixture => ({
  roots: [ids[0]!],
  nodes: DIAGRAM.nodes.filter((n) => ids.includes(n.id)).map((n, i) => ({ ...n, x: 0, y: 0, children: undefined, ...(i ? { x: n.width + 24 } : {}) })),
  edges: [],
});

function Cell({ head, children }: { head: string; children: ReactNode }) {
  return (
    <div className="wb-diagram-cell">
      <span className="wb-matrix-head">{head}</span>
      {children}
    </div>
  );
}

/** One node per cell, in one state each: only one thing can have focus at a time. */
export function DiagramMatrix() {
  const lang = useLang();
  const g1 = only('g1');
  const pair = only('g2', 'g3');
  const view = { x: 136, y: 12, zoom: 1 };
  const cell = (fixture: DiagramFixture, selection: DiagramSelection, forced?: { hover?: string; focus?: boolean }, v: DiagramView = view, wide = false) => (
    <DiagramCanvas
      label="Diagram state" fixture={fixture} lang={lang} interactive={false}
      selection={selection} view={v} forced={forced} className={wide ? 'wb-diagram-cell-wide' : 'wb-diagram-cell-canvas'}
    />
  );
  const none = { ids: [], active: null };
  const g1sel = { ids: ['g1'], active: 'g1' };
  return (
    <div className="wb-surface wb-diagram-matrix">
      <Cell head="default">{cell(g1, none)}</Cell>
      <Cell head="hover">{cell(g1, none, { hover: 'g1' })}</Cell>
      <Cell head="selected">{cell(g1, g1sel)}</Cell>
      <Cell head="focused">{cell(g1, { ids: [], active: 'g1' }, { focus: true })}</Cell>
      <Cell head="selected + focused">{cell(g1, g1sel, { focus: true })}</Cell>
      <Cell head="selected + hover">{cell(g1, g1sel, { hover: 'g1' })}</Cell>
      <Cell head="two selected, one active and focused">{cell(pair, { ids: ['g2', 'g3'], active: 'g3' }, { focus: true }, { x: 136, y: 12, zoom: 1 }, true)}</Cell>
      <Cell head="status: shape and words">{cell(only('g3'), none)}</Cell>
    </div>
  );
}

/** The same diagram at four zooms: strokes, arrowheads and far-out text. */
export function DiagramZooms({ stress = false }: { stress?: boolean }) {
  const lang = useLang();
  const fixture = stress ? stressDiagram() : DIAGRAM;
  const levels = stress ? [0.1, 0.25] : [0.25, 0.5, 1, 4];
  const at = (zoom: number): DiagramView => {
    if (stress) return { zoom, x: 8, y: 8 };
    // 400% is framed on G3's corner, where its outline, its arrowhead and its text meet.
    const cx = zoom >= 4 ? 75 : -40;
    const cy = zoom >= 4 ? 300 : 240;
    return { zoom, x: 180 - cx * zoom, y: 130 - cy * zoom };
  };
  return (
    <div className="wb-surface wb-diagram-zooms" data-stress={stress ? '' : undefined}>
      {levels.map((z) => (
        <Cell key={z} head={`${Math.round(z * 100)}%`}>
          <DiagramCanvas label={`Diagram at ${Math.round(z * 100)}%`} fixture={fixture} lang={lang}
            interactive={false} selection={{ ids: ['g3'], active: null }} view={at(z)} className="wb-diagram-zoom" />
        </Cell>
      ))}
    </div>
  );
}

/** A live canvas: scroll pans, Ctrl or ⌘ with the wheel zooms, arrows move between nodes. */
export function DiagramLive({ stress = false }: { stress?: boolean }) {
  const lang = useLang();
  const fixture = stress ? stressDiagram() : DIAGRAM;
  const [selection, setSelection] = useState<DiagramSelection>({ ids: ['g1'], active: 'g1' });
  const [view, setView] = useState<DiagramView>({ x: 400, y: 24, zoom: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fit, setFit] = useState(0);
  const onSize = useCallback((s: { width: number; height: number }) => setSize(s), []);
  const zoomBy = (factor: number) => setView((v) => zoomAbout(v, factor, size.width / 2, size.height / 2));
  return (
    <div className="wb-surface wb-diagram-live">
      <div className="wb-diagram-bar">
        <Tooltip text="Zoom out (−)"><Button variant="ghost" iconOnly icon={<Minus />} aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)} /></Tooltip>
        <QuantityField label="Zoom" hideLabel def={ZOOM} value={Math.round(view.zoom * 100)}
          onCommit={(value) => { if (value !== null) setView((v) => zoomAbout(v, value / 100 / v.zoom, size.width / 2, size.height / 2)); }} />
        <Tooltip text="Zoom in (+)"><Button variant="ghost" iconOnly icon={<Plus />} aria-label="Zoom in" onClick={() => zoomBy(1.25)} /></Tooltip>
        <Tooltip text="Fit all (Shift+1)">
          <Button variant="ghost" iconOnly icon={<Maximize />} aria-label="Fit all" onClick={() => setFit((n) => n + 1)} />
        </Tooltip>
      </div>
      <DiagramCanvas label="Assurance diagram" fixture={fixture} lang={lang}
        selection={selection} onSelectionChange={setSelection} view={view} onViewChange={setView} onSize={onSize} fitAll={fit} className="wb-diagram-main" />
    </div>
  );
}

/** The zoom controls a diagram's centre carries: the route that needs no drag or wheel. */
function ZoomBar({ view, setView, size, onFit }: {
  view: DiagramView;
  setView: (f: (v: DiagramView) => DiagramView) => void;
  size: { width: number; height: number };
  onFit: () => void;
}) {
  const zoomBy = (factor: number) => setView((v) => zoomAbout(v, factor, size.width / 2, size.height / 2));
  return (
    <div className="wb-diagram-bar">
      <Tooltip text="Zoom out (−)"><Button variant="ghost" iconOnly icon={<Minus />} aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)} /></Tooltip>
      <QuantityField label="Zoom" hideLabel def={ZOOM} value={Math.round(view.zoom * 100)}
        onCommit={(value) => { if (value !== null) setView((v) => zoomAbout(v, value / 100 / v.zoom, size.width / 2, size.height / 2)); }} />
      <Tooltip text="Zoom in (+)"><Button variant="ghost" iconOnly icon={<Plus />} aria-label="Zoom in" onClick={() => zoomBy(1.25)} /></Tooltip>
      <Tooltip text="Fit all (Shift+1)"><Button variant="ghost" iconOnly icon={<Maximize />} aria-label="Fit all" onClick={onFit} /></Tooltip>
    </div>
  );
}

const WORDS = {
  en: {
    diagram: 'Diagram', name: 'Assurance diagram', outline: 'Outline', details: 'Details', node: 'Node', problems: 'Problems', ident: 'Identifier', kind: 'Kind', statement: 'Statement', status: 'Status', none: 'No problems', nothing: 'No node selected',
    explorer: 'Explorer', cases: 'Cases', casesInText: 'cases', outlineInText: 'outline',
    application: 'Application', file: 'File', edit: 'Edit', view: 'View', newCase: 'New case…', open: 'Open…', save: 'Save', saveNote: 'Nothing has changed',
    exportAs: 'Export', pdf: 'PDF…', svg: 'SVG…', gsn: 'GSN exchange file…', undo: 'Undo', undoNote: 'Nothing to undo', redo: 'Redo', redoNote: 'Nothing to redo',
    selectAll: 'Select all', panels: 'Panels', appearance: 'Appearance', theme: 'Theme', dark: 'Dark', light: 'Light', language: 'Language',
    idle: 'Demonstration: commands are named here and do nothing more.', chose: (command: string) => `Demonstration: ${command} has nothing behind it here.`,
  },
  ja: {
    diagram: 'ダイアグラム', name: 'アシュアランスダイアグラム', outline: 'アウトライン', details: '詳細', node: 'ノード', problems: '問題', ident: '識別子', kind: '種類', statement: '記述', status: '状態', none: '問題なし', nothing: 'ノードが選択されていません',
    explorer: 'エクスプローラー', cases: 'ケース', casesInText: 'ケース', outlineInText: 'アウトライン',
    application: 'アプリケーション', file: 'ファイル', edit: '編集', view: '表示', newCase: '新規ケース…', open: '開く…', save: '保存', saveNote: '変更はありません',
    exportAs: 'エクスポート', pdf: 'PDF…', svg: 'SVG…', gsn: 'GSN交換ファイル…', undo: '元に戻す', undoNote: '元に戻す操作はありません', redo: 'やり直す', redoNote: 'やり直す操作はありません',
    selectAll: 'すべて選択', panels: 'パネル', appearance: '外観', theme: 'テーマ', dark: 'ダーク', light: 'ライト', language: '言語',
    idle: 'デモ：コマンドはここに表示されるだけで、何も実行しません。', chose: (command: string) => `デモ：「${command}」はここでは何も実行しません。`,
  },
};

/** Plain demonstration data: the cases a product would list. */
const CASES = [
  { value: 'braking', label: { en: 'Braking system', ja: 'ブレーキシステム' }, meta: 'AEB-2' },
  { value: 'steering', label: { en: 'Steering assistance', ja: '操舵支援' }, meta: 'LKA-1' },
  { value: 'perception', label: { en: 'Perception', ja: '認識' }, meta: 'PER-4' },
];

/**
 * Assurance Forge's arrangement, with plain fixture data: a menu bar on the frame, and under it a
 * Workspace with the cases stacked above the outline, the diagram, the selected node's details and
 * its problems. The outline and the canvas share one selection, so the outline is the canvas's
 * parallel structure. The View menu's panel items are the workspace's layout; the other commands
 * have nothing behind them, and the status bar says so.
 */
export function DiagramWorkspace() {
  const lang = useLang();
  const w = WORDS[lang];
  const fixture = DIAGRAM;
  const byId = useMemo(() => new Map(fixture.nodes.map((n) => [n.id, n])), [fixture]);
  const [selection, setSelection] = useState<DiagramSelection>({ ids: ['g3'], active: 'g3' });
  const [view, setView] = useState<DiagramView>({ x: 260, y: 24, zoom: 0.75 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fit, setFit] = useState(0);
  const [layout, setLayout] = useState<WorkspaceLayout>({ open: { start: true, end: true, bottom: true }, size: {} });
  const [openCase, setOpenCase] = useState('braking');
  const [theme, setTheme] = useState(['dark']);
  const [language, setLanguage] = useState(['en']);
  const [said, setSaid] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(fixture.nodes.filter((n) => n.children?.length).map((n) => n.id)));
  const onSize = useCallback((s: { width: number; height: number }) => setSize(s), []);
  // Open on the whole diagram, once the centre has a size.
  const sized = size.width > 0;
  useEffect(() => { if (sized) setFit((n) => n + 1); }, [sized]);

  const toTree = (id: string): TreeNode<string> => {
    const n = byId.get(id)!;
    return { value: n.id, label: n.text[lang], textValue: n.text[lang], meta: n.ident, children: n.children?.map(toTree) };
  };
  const tree = fixture.roots.map(toTree);
  const active = selection.active ? byId.get(selection.active) : undefined;
  const problems = fixture.nodes.filter((n) => n.status);
  const select = (id: string) => setSelection({ ids: [id], active: id });
  // The statement is prose, so it is a paragraph that wraps, not a property value.
  const details = (n: DiagramNode | undefined) => n ? (
    <Section title={w.node}>
      <p className="wb-diagram-statement">{n.text[lang]}</p>
      <PropertyGrid>
        <PropertyRow label={w.ident} value={n.ident} mono />
        <PropertyRow label={w.kind} value={n.kind[lang]} />
        <PropertyRow label={w.status} value={n.status?.[lang]} missingLabel={w.none} />
      </PropertyGrid>
    </Section>
  ) : <p className="datum-meta">{w.nothing}</p>;

  // The View menu's panels are the workspace's views. The workspace says which show, at whatever
  // tier it is in, and shows or hides one: the menu holds no copy of where a view lives.
  const workspace = useRef<WorkspaceHandle>(null);
  const [measure, setMeasure] = useState<WorkspaceMeasure | null>(null);
  const panels = [
    { id: 'cases', name: w.cases }, { id: 'outline', name: w.outline }, { id: 'details', name: w.details }, { id: 'problems', name: w.problems },
  ];
  const showing = measure?.docks.flatMap((dock) => dock.views.filter((item) => item.shown).map((item) => item.id)) ?? [];
  const setPanels = (ids: string[]) => {
    const change = panels.find((panel) => ids.includes(panel.id) !== showing.includes(panel.id));
    if (!change) return;
    if (ids.includes(change.id)) workspace.current?.showView(change.id);
    else workspace.current?.hideView(change.id);
  };
  const say = (command: string) => setSaid(command);

  return (
    <div className="wb-diagram-workspace">
      <MenuBar label={w.application}>
        <MenuBarMenu id="file" label={w.file}>
          <MenuItem id="new" shortcut="Ctrl+N" onAction={() => say(w.newCase)}>{w.newCase}</MenuItem>
          <MenuItem id="open" shortcut="Ctrl+O" onAction={() => say(w.open)}>{w.open}</MenuItem>
          <MenuItem id="save" shortcut="Ctrl+S" unavailable note={w.saveNote}>{w.save}</MenuItem>
          <MenuSeparator />
          <Submenu id="export" label={w.exportAs}>
            <MenuItem id="pdf" onAction={() => say(`${w.exportAs}: ${w.pdf}`)}>{w.pdf}</MenuItem>
            <MenuItem id="svg" onAction={() => say(`${w.exportAs}: ${w.svg}`)}>{w.svg}</MenuItem>
            <MenuItem id="gsn" onAction={() => say(`${w.exportAs}: ${w.gsn}`)}>{w.gsn}</MenuItem>
          </Submenu>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label={w.edit}>
          <MenuItem id="undo" shortcut="Ctrl+Z" unavailable note={w.undoNote}>{w.undo}</MenuItem>
          <MenuItem id="redo" shortcut="Ctrl+Y" unavailable note={w.redoNote}>{w.redo}</MenuItem>
          <MenuSeparator />
          <MenuItem id="all" shortcut="Ctrl+A" onAction={() => say(w.selectAll)}>{w.selectAll}</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label={w.view}>
          <MenuSection title={w.panels} selection="multiple" selected={panels.filter((panel) => showing.includes(panel.id)).map((panel) => panel.id)} onSelectionChange={setPanels}>
            {panels.map((panel) => <MenuItem key={panel.id} id={panel.id}>{panel.name}</MenuItem>)}
          </MenuSection>
          <MenuSeparator />
          <Submenu id="appearance" label={w.appearance}>
            <Submenu id="theme" label={w.theme}>
              <MenuSection label={w.theme} selection="single" selected={theme}
                onSelectionChange={(next) => { if (next[0]) { setTheme(next); say(`${w.theme}: ${next[0] === 'dark' ? w.dark : w.light}`); } }}>
                <MenuItem id="dark">{w.dark}</MenuItem>
                <MenuItem id="light">{w.light}</MenuItem>
              </MenuSection>
            </Submenu>
            <Submenu id="language" label={w.language}>
              <MenuSection label={w.language} selection="single" selected={language}
                onSelectionChange={(next) => { if (next[0]) { setLanguage(next); say(`${w.language}: ${next[0] === 'en' ? 'English' : '日本語'}`); } }}>
                <MenuItem id="en">English</MenuItem>
                <MenuItem id="ja">日本語</MenuItem>
              </MenuSection>
            </Submenu>
          </Submenu>
        </MenuBarMenu>
      </MenuBar>
      <Workspace
        ref={workspace}
        centreLabel={w.diagram}
        layout={layout}
        onLayoutChange={setLayout}
        onMeasure={setMeasure}
        centreHeader={<ZoomBar view={view} setView={setView} size={size} onFit={() => setFit((n) => n + 1)} />}
        start={{ name: w.explorer, arrangement: 'stacked', min: 14, icons: { hide: <PanelLeftClose />, show: <PanelLeftOpen /> },
          views: [
            { id: 'cases', label: w.cases, nameInText: w.casesInText, min: 7, content: (
              <ListBox label={w.cases} value={openCase} onChange={(id) => { if (id) setOpenCase(id); }}
                items={CASES.map((item) => ({ value: item.value, label: item.label[lang], meta: item.meta }))} />
            ) },
            { id: 'outline', label: w.outline, nameInText: w.outlineInText, content: (
              <Tree label={w.outline} nodes={tree} selected={selection.active} onSelect={select} expanded={expanded} onExpandedChange={setExpanded} />
            ) },
          ] }}
        end={{ name: w.details, min: 14, icons: { hide: <PanelRightClose />, show: <PanelRightOpen /> },
          views: [{ id: 'details', label: w.details, content: details(active) }] }}
        bottom={{ name: w.problems, min: 7, icons: { hide: <ChevronDown />, show: <ChevronUp /> },
          views: [{ id: 'problems', label: `${w.problems} (${problems.length})`, content: (
            <ListBox label={w.problems} value={problems.some((p) => p.id === selection.active) ? selection.active : null}
              onChange={(id) => { if (id) select(id); }}
              items={problems.map((p) => ({ value: p.id, label: `${p.ident}: ${p.status![lang]}`, meta: p.kind[lang] }))} />
          ) }] }}
      >
        <DiagramCanvas label={w.name} fixture={fixture} lang={lang} selection={selection} onSelectionChange={setSelection}
          view={view} onViewChange={setView} onSize={onSize} fitAll={fit} className="wb-diagram-fill" />
      </Workspace>
      <StatusBar><span role="status">{said === null ? w.idle : w.chose(said)}</span></StatusBar>
    </div>
  );
}
