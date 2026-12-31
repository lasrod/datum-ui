// The diagram canvas on the Components page: a state matrix, the zoom levels, and a live canvas.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ChevronDown, ChevronUp, Maximize, Minus, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Plus } from 'lucide-react';
import {
  AnchoredTooltip, Button, ConsequencePopover, ContextMenu, ExternalLink, externalHref, Field, ListBox, MenuBar, MenuBarMenu, MenuItem, MenuSection, MenuSeparator, Notice, PropertyGrid, PropertyRow, QuantityField, Section,
  StatusBar, StatusBarButton, StatusBarMessage, Submenu, Table, Toggletip, Tooltip, Tree, useAnchoredTooltip, useContextMenu, Workspace,
  type QuantityDef, type TableColumn, type TableSort, type TreeNode, type WorkspaceHandle, type WorkspaceLayout, type WorkspaceMeasure,
} from '@assurance-forge/datum-react';
import { AboutDialog, aboutWords } from './about';
import { agentSetupWords, AgentSetupDialog } from './agentSetup';
import { awayGoalWords, AwayGoalDialog } from './awayGoal';
import { COPY, useCopy } from './copy';
import { DIAGRAM, GLOSSARY, stressDiagram, termUses, type DiagramFixture, type DiagramLang, type DiagramNode } from './diagramModel';
import { DiagramCanvas, zoomAbout, ZOOM_MAX, ZOOM_MIN, type DiagramCanvasHandle, type DiagramSelection, type DiagramTermTarget, type DiagramView } from './DiagramCanvas';

const ZOOM: QuantityDef = { unit: '%', displayDecimals: 0, min: ZOOM_MIN * 100, max: ZOOM_MAX * 100, step: 10 };

const useLang = (): DiagramLang => (useCopy() === COPY.ja ? 'ja' : 'en');

const only = (...ids: string[]): DiagramFixture => ({
  roots: [ids[0]!],
  nodes: DIAGRAM.nodes.filter((n) => ids.includes(n.id)).map((n, i) => ({ ...n, x: 0, y: 0, children: undefined, ...(i ? { x: n.width + 24 } : {}) })),
  edges: [],
  terms: DIAGRAM.terms,
});

/** Demonstration delay: the one Assurance Forge chose for definitions, over a control's 600 ms. */
const DEFINITION_DELAY = 300;
const termById = new Map(GLOSSARY.map((t) => [t.id, t]));

/**
 * A definition for the term under the pointer: the canvas reports what it is on, the hook times it,
 * and the tooltip stands at the term's line box. Never the only route: the node's details list them.
 */
function useDefinitions(lang: DiagramLang) {
  const tip = useAnchoredTooltip<DiagramTermTarget>({ delay: DEFINITION_DELAY });
  const term = tip.target ? termById.get(tip.target.term) : undefined;
  const element = <AnchoredTooltip {...tip.tooltipProps} text={term?.definition[lang] ?? ''} />;
  return { onTermHover: tip.hover, element };
}

function Cell({ head, children }: { head: string; children: ReactNode }) {
  return (
    <div className="wb-diagram-cell">
      <span className="wb-matrix-head" lang="en">{head}</span>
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
  const cell = (fixture: DiagramFixture, selection: DiagramSelection, forced?: { hover?: string; focus?: boolean; term?: string }, v: DiagramView = view, wide = false) => (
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
      <Cell head="defined terms, selected">{cell(only('g3'), { ids: ['g3'], active: 'g3' })}</Cell>
      <Cell head="defined term hovered">{cell(only('g3'), none, { term: 'g3:2' })}</Cell>
      <Cell head="defined term hovered, wrapped, with its definition">
        <DiagramCanvas label="Diagram state" fixture={g1} lang={lang} interactive={false} selection={none} view={view}
          forced={{ term: 'g1:1', tip: termById.get(termUses(g1.nodes[0]!.text[lang], lang, GLOSSARY)[1]!.term)!.definition[lang] }}
          className="wb-diagram-cell-tip" />
      </Cell>
    </div>
  );
}

/** The same diagram at four zooms: strokes, arrowheads and far-out text. */
export function DiagramZooms({ stress = false }: { stress?: boolean }) {
  const lang = useLang();
  const fixture = useMemo(() => (stress ? stressDiagram() : DIAGRAM), [stress]);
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
  // Made once: a new fixture would lay out every node again.
  const fixture = useMemo(() => (stress ? stressDiagram() : DIAGRAM), [stress]);
  const root = fixture.roots[0]!;
  const [selection, setSelection] = useState<DiagramSelection>({ ids: [root], active: root });
  const [view, setView] = useState<DiagramView>({ x: 400, y: 24, zoom: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fit, setFit] = useState(0);
  const onSize = useCallback((s: { width: number; height: number }) => setSize(s), []);
  const zoomBy = (factor: number) => setView((v) => zoomAbout(v, factor, size.width / 2, size.height / 2));
  const canvas = useRef<DiagramCanvasHandle>(null);
  const [said, setSaid] = useState<string | null>(null);
  const menu = useDiagramMenu({ lang, fixture, canvas, selection, setSelection, onFit: () => setFit((n) => n + 1), say: setSaid });
  const definitions = useDefinitions(lang);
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
      <DiagramCanvas label="Assurance diagram" fixture={fixture} lang={lang} handle={canvas} contextMenu={menu.trigger} onTermHover={definitions.onTermHover}
        selection={selection} onSelectionChange={setSelection} view={view} onViewChange={setView} onSize={onSize} fitAll={fit} className="wb-diagram-main" />
      {menu.element}
      {definitions.element}
      <span className="datum-meta" role="status">{said === null ? WORDS[lang].menuIdle : WORDS[lang].chose(said)}</span>
    </div>
  );
}

/** Demonstration data, not a notation's rules: what each kind of node takes is the product's to say. */
const ADDS = ['goal', 'strategy', 'solution', 'context', 'assumption', 'justification'] as const;
type Add = (typeof ADDS)[number];
type Words = (typeof WORDS)['en'];
const refused = (node: DiagramNode | undefined, add: Add, w: Words): string | undefined => {
  if (!node) return add === 'goal' ? undefined : w.chooseFirst;
  if (node.kind.en === 'Solution' || node.kind.en === 'Context') return w.leaf(node.kind[w.lang]);
  if (node.kind.en === 'Strategy' && add === 'solution') return w.strategyGoals;
  return undefined;
};

/**
 * The diagram's context menu: a right click on a node selects it and lists what can be added under
 * it, and the menu key or Shift+F10 opens it at the active node. Adding has nothing behind it here.
 */
function useDiagramMenu({ lang, fixture, canvas, selection, setSelection, onFit, say }: {
  lang: DiagramLang;
  fixture: DiagramFixture;
  canvas: RefObject<DiagramCanvasHandle | null>;
  selection: DiagramSelection;
  setSelection: (next: DiagramSelection) => void;
  onFit: () => void;
  say: (command: string) => void;
}) {
  const w = WORDS[lang];
  const byId = useMemo(() => new Map(fixture.nodes.map((n) => [n.id, n])), [fixture]);
  const [about, setAbout] = useState<string | null>(null);
  const menu = useContextMenu({
    onOpen: (request) => {
      const id = request.source === 'pointer' ? canvas.current?.nodeAt(request.x, request.y) ?? null : selection.active;
      // A right click on a node outside the selection selects it, so the menu is about what is selected.
      if (id && !selection.ids.includes(id)) setSelection({ ids: [id], active: id });
      setAbout(id);
    },
    // Below the start of the active node, kept on the canvas; with none, at the canvas's centre.
    keyboardPosition: () => {
      const box = canvas.current?.box();
      if (!box) return null;
      const node = selection.active ? canvas.current?.nodeBox(selection.active) : null;
      if (!node) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
      return { x: clamp(node.left, box.left, box.right), y: clamp(node.bottom, box.top, box.bottom) };
    },
  });
  const node = about ? byId.get(about) : undefined;
  const label = node ? `${node.kind[lang]} ${node.ident}` : w.diagram;
  const location = node ? EVIDENCE_PATHS[node.id] : undefined;
  const href = location !== undefined ? externalHref(location) : null;
  const element = (
    <ContextMenu label={label} {...menu.menuProps}>
      {/* Reading comes first, apart from the edits: the address it opens is the item's note, whole, before it
          is chosen. A location that is not a web address leaves the item unavailable, saying why. */}
      {location !== undefined ? (
        <>
          <MenuItem id="open-evidence" note={href ?? undefined} noteMono unavailable={href === null} reason={w.onlyWeb}
            onAction={() => { if (href) say(href); }}>{w.openEvidence}</MenuItem>
          <MenuSeparator />
        </>
      ) : null}
      <MenuSection title={w.add}>
        {ADDS.map((add) => {
          const reason = refused(node, add, w);
          return (
            <MenuItem key={add} id={add} unavailable={!!reason} reason={reason} onAction={() => say(`${label}: ${w.adds[add]}`)}>
              {w.adds[add]}
            </MenuItem>
          );
        })}
      </MenuSection>
      <MenuSeparator />
      <MenuItem id="fit" shortcut="Shift+1" onAction={onFit}>{w.fitAll}</MenuItem>
    </ContextMenu>
  );
  return { trigger: menu.triggerProps, element };
}

/**
 * The terms a node's statement uses, with their definitions: the route to a definition that needs no
 * pointer, so the tooltip on the canvas is never the only one. Prose, so a list of terms, not properties.
 */
function Terms({ node, lang, title }: { node: DiagramNode; lang: DiagramLang; title: string }) {
  const ids = [...new Set(termUses(node.text[lang], lang, GLOSSARY).map((use) => use.term))];
  if (!ids.length) return null;
  return (
    <>
      <h4 className="datum-meta wb-diagram-terms-title">{title}</h4>
      <dl className="wb-diagram-terms">
        {ids.map((id) => {
          const term = termById.get(id)!;
          return (
            <div key={id}>
              <dt>{term.name[lang]}</dt>
              <dd>{term.definition[lang]}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}

/**
 * The zoom controls a diagram's centre carries: the route that needs no drag or wheel. `end` is what
 * sits at the bar's end, as a review's Cancel review does.
 */
function ZoomBar({ view, setView, size, onFit, end }: {
  view: DiagramView;
  setView: (f: (v: DiagramView) => DiagramView) => void;
  size: { width: number; height: number };
  onFit: () => void;
  end?: ReactNode;
}) {
  const zoomBy = (factor: number) => setView((v) => zoomAbout(v, factor, size.width / 2, size.height / 2));
  return (
    <div className="wb-diagram-bar">
      <Tooltip text="Zoom out (−)"><Button variant="ghost" iconOnly icon={<Minus />} aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)} /></Tooltip>
      <QuantityField label="Zoom" hideLabel def={ZOOM} value={Math.round(view.zoom * 100)}
        onCommit={(value) => { if (value !== null) setView((v) => zoomAbout(v, value / 100 / v.zoom, size.width / 2, size.height / 2)); }} />
      <Tooltip text="Zoom in (+)"><Button variant="ghost" iconOnly icon={<Plus />} aria-label="Zoom in" onClick={() => zoomBy(1.25)} /></Tooltip>
      <Tooltip text="Fit all (Shift+1)"><Button variant="ghost" iconOnly icon={<Maximize />} aria-label="Fit all" onClick={onFit} /></Tooltip>
      {end ? <div className="wb-diagram-bar-end">{end}</div> : null}
    </div>
  );
}

const WORDS = {
  en: {
    evidence: 'Evidence', evidenceName: 'Name', supports: 'Supports', location: 'Location', evidenceNone: 'No evidence yet', evidenceHint: 'Enter shows the evidence', linksHint: 'F2 moves to the row’s links, Escape back', showEvidence: (ident: string) => `Show ${ident}`,
    review: 'Review',
    diagram: 'Diagram', name: 'Assurance diagram', outline: 'Outline', details: 'Details', node: 'Node', problems: 'Problems', ident: 'Identifier', kind: 'Kind', statement: 'Statement', status: 'Status', none: 'No problems', nothing: 'No node selected',
    explorer: 'Explorer', cases: 'Cases', casesInText: 'cases', outlineInText: 'outline',
    application: 'Application', file: 'File', edit: 'Edit', view: 'View', newCase: 'New case…', open: 'Open…', save: 'Save', saveNote: 'Nothing has changed',
    exportAs: 'Export', pdf: 'PDF…', svg: 'SVG…', gsn: 'GSN exchange file…', undo: 'Undo', undoNote: 'Nothing to undo', redo: 'Redo', redoNote: 'Nothing to redo',
    selectAll: 'Select all', panels: 'Panels', appearance: 'Appearance', theme: 'Theme', dark: 'Dark', light: 'Light', language: 'Language',
    idle: 'Demonstration: commands are named here and do nothing more.', chose: (command: string) => `Demonstration: ${command} has nothing behind it here.`,
    hideLike: 'Hide problems like this', actionsFor: (name: string) => `Actions for ${name}`,
    problemCount: (n: number) => (n === 1 ? '1 problem' : `${n} problems`), located: (n: number, total: number) => `${n} of ${total} located`,
    showed: (name: string) => `Showed ${name}`, hid: (name: string) => `Hid ${name}`, undone: 'Undone',
    lang: 'en' as DiagramLang, add: 'Add', fitAll: 'Fit all', terms: 'Terms',
    adds: { goal: 'Add Goal', strategy: 'Add Strategy', solution: 'Add Solution', context: 'Add Context', assumption: 'Add Assumption', justification: 'Add Justification' },
    leaf: (kind: string) => `A ${kind} is a leaf: nothing goes under it.`,
    strategyGoals: 'A Strategy is supported by goals: add a Goal first.',
    chooseFirst: 'Choose a node first: this goes under one.',
    menuIdle: 'Right-click a node or the ground, or press Shift+F10 or the menu key: a context menu lists what can be added there.',
    notice: 'Notice', filed: 'Route checker filed a finding on G2 for you to review. View it now?', notNow: 'Not now', viewIt: 'View', viewed: 'View the finding on G2',
    cancelReview: 'Cancel review', cancelReviewAsk: 'Cancel this review? Its findings so far stay in the case.', keepReviewing: 'Keep reviewing',
    description: 'Description', descriptionAbout: 'More information: Description', descriptionTip: 'What the statement leaves out: context, assumptions, where it came from.',
    descriptionHint: 'Plain text. Nothing reads it in this demonstration.',
    opens: '(opens in a new tab)', openEvidence: 'Open evidence', onlyWeb: 'Only an http or https address opens.',
    line: (from: string, to: string, context: boolean) => `${context ? 'In context of' : 'Supported by'} line, ${from} to ${to}`,
    lineTitle: 'Line', lineNote: 'Alt+↓ returns to the node. The diagram here does not draw a selected line.',
  },
  ja: {
    evidence: 'エビデンス', evidenceName: '名前', supports: '支える対象', location: '場所', evidenceNone: 'エビデンスはまだありません', evidenceHint: 'Enter でエビデンスを表示', linksHint: 'F2 で行のリンクへ移動、Esc で戻る', showEvidence: (ident: string) => `${ident}を表示`,
    review: 'レビュー',
    diagram: 'ダイアグラム', name: 'アシュアランスダイアグラム', outline: 'アウトライン', details: '詳細', node: 'ノード', problems: '問題', ident: '識別子', kind: '種類', statement: '記述', status: '状態', none: '問題なし', nothing: 'ノードが選択されていません',
    explorer: 'エクスプローラー', cases: 'ケース', casesInText: 'ケース', outlineInText: 'アウトライン',
    application: 'アプリケーション', file: 'ファイル', edit: '編集', view: '表示', newCase: '新規ケース…', open: '開く…', save: '保存', saveNote: '変更はありません',
    exportAs: 'エクスポート', pdf: 'PDF…', svg: 'SVG…', gsn: 'GSN交換ファイル…', undo: '元に戻す', undoNote: '元に戻す操作はありません', redo: 'やり直す', redoNote: 'やり直す操作はありません',
    selectAll: 'すべて選択', panels: 'パネル', appearance: '外観', theme: 'テーマ', dark: 'ダーク', light: 'ライト', language: '言語',
    idle: 'デモ：コマンドはここに表示されるだけで、何も実行しません。', chose: (command: string) => `デモ：「${command}」はここでは何も実行しません。`,
    hideLike: '同種の問題を隠す', actionsFor: (name: string) => `${name}の操作`,
    problemCount: (n: number) => `問題 ${n} 件`, located: (n: number, total: number) => `${total} 件中 ${n} 件の場所を登録済み`,
    showed: (name: string) => `「${name}」を表示しました`, hid: (name: string) => `「${name}」を非表示にしました`, undone: '元に戻しました',
    lang: 'ja' as DiagramLang, add: '追加', fitAll: '全体を表示', terms: '用語',
    adds: { goal: 'ゴールを追加', strategy: '戦略を追加', solution: 'ソリューションを追加', context: 'コンテキストを追加', assumption: '前提を追加', justification: '正当化を追加' },
    leaf: (kind: string) => `${kind}は末端です。下には何も置けません。`,
    strategyGoals: '戦略はゴールで支えます。先にゴールを追加してください。',
    chooseFirst: '先にノードを選んでください。これはノードの下に置きます。',
    menuIdle: 'ノードか余白を右クリックするか、Shift+F10またはメニューキーを押すと、そこに追加できるものがコンテキストメニューに表示されます。',
    notice: 'お知らせ', filed: 'Route checker が G2 に所見を登録しました。今すぐ確認しますか？', notNow: '後で', viewIt: '表示', viewed: 'G2 の所見を表示',
    cancelReview: 'レビューを中止', cancelReviewAsk: 'このレビューを中止しますか？これまでの所見はケースに残ります。', keepReviewing: 'レビューを続ける',
    description: '説明', descriptionAbout: '「説明」の詳細', descriptionTip: '記述に書かれていないこと：背景、前提、出典。',
    descriptionHint: 'プレーンテキスト。このデモでは何にも使われません。',
    opens: '（新しいタブで開きます）', openEvidence: 'エビデンスを開く', onlyWeb: 'http または https のアドレスだけが開きます。',
    line: (from: string, to: string, context: boolean) => `${context ? 'コンテキストの線' : '支持の線'}、${from} から ${to}`,
    lineTitle: '線', lineNote: 'Alt+↓ でノードに戻ります。このデモのダイアグラムは選択された線を描きません。',
  },
};

/** Plain demonstration data: where each piece of evidence is kept, a path or a web address. */
const EVIDENCE_PATHS: Record<string, string> = {
  sn1: 'safety/fta/FTA-12-loss-of-braking.fta',
  sn2: 'https://wiki.example.org/display/SAF/Brake-HIL-campaign-2026/HIL-run-0412',
};

type EvidenceRow = { id: string; ident: string; name: string; supports: string; path: string };

/**
 * The evidence register's columns, in the language shown. A web address in Location is a link (F2 from its row).
 * In a narrow dock the location leaves first, then what it supports (decisions/0096).
 */
function evidenceColumns(w: (typeof WORDS)['en'] | (typeof WORDS)['ja'], onOpen: (href: string) => void): TableColumn<EvidenceRow>[] {
  return [
    { id: 'ident', header: w.ident, cell: (r) => r.ident, width: '4.5rem', sortable: true, className: 'datum-mono' },
    { id: 'name', header: w.evidenceName, cell: (r) => r.name, share: 2, minWidth: '8rem', sortable: true, rowHeader: true },
    { id: 'supports', header: w.supports, cell: (r) => r.supports, width: '6rem', leaves: 1, sortable: true, className: 'datum-mono' },
    { id: 'path', header: w.location, cell: (r) => <ExternalLink href={r.path} mono opensLabel={w.opens} onOpen={onOpen} />, minWidth: '8rem', leaves: 2, truncate: true, links: true },
  ];
}

const evidenceCollator = new Intl.Collator(undefined, { numeric: true });

/** Plain demonstration data: the cases a product would list. */
const CASES = [
  { value: 'braking', label: { en: 'Braking system', ja: 'ブレーキシステム' }, meta: 'AEB-2' },
  { value: 'steering', label: { en: 'Steering assistance', ja: '操舵支援' }, meta: 'LKA-1' },
  { value: 'perception', label: { en: 'Perception', ja: '認識' }, meta: 'PER-4' },
];

/** Review findings, each on a node: a one-sentence summary and its marks. Plain demonstration data. */
const FINDINGS: ReadonlyArray<{ id: string; node: string; summary: Record<DiagramLang, string>; marks: Record<DiagramLang, string> }> = [
  { id: 'f1', node: 'g1', summary: { en: 'The claim does not say in which operating domain it holds.', ja: 'どの運用領域で成り立つ主張かが書かれていない。' },
    marks: { en: 'F-1 · SCCG 2.3 · Gap · New', ja: 'F-1 · SCCG 2.3 · 欠落 · 新規' } },
  { id: 'f2', node: 'g2', summary: { en: 'No failure rate target is stated for the hazard.', ja: 'ハザードに対する故障率の目標が示されていない。' },
    marks: { en: 'F-2 · SCCG 4.1 · Gap', ja: 'F-2 · SCCG 4.1 · 欠落' } },
  { id: 'f3', node: 'g2', summary: { en: 'The fault tree is dated before the last design change, so it may not cover the current brake controller or its software.', ja: '故障木解析は最後の設計変更より前の日付であり、現在のブレーキ制御器とそのソフトウェアを対象としていない可能性がある。' },
    marks: { en: 'F-3 · Sn1 · SCCG 5.2 · Doubt · Stale', ja: 'F-3 · Sn1 · SCCG 5.2 · 疑義 · 古い' } },
  { id: 'f4', node: 'g3', summary: { en: 'No evidence is linked, so the claim stands unsupported.', ja: '根拠が接続されておらず、主張が裏付けられていない。' },
    marks: { en: 'F-4 · SCCG 5.1 · Gap', ja: 'F-4 · SCCG 5.1 · 欠落' } },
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
  // The review's findings, grouped under the node each is on; choosing one selects its node too.
  const [finding, setFinding] = useState<string | null>(null);
  // The finding stays chosen while its node is the selection, and is let go when the selection moves on:
  // one subject, not two, and coming back to the node does not choose a finding for the person.
  useEffect(() => {
    if (finding && FINDINGS.find((f) => f.id === finding)?.node !== selection.active) setFinding(null);
  }, [finding, selection.active]);
  const findingGroups = fixture.nodes.flatMap((n) => {
    const items = FINDINGS.filter((f) => f.node === n.id).map((f) => ({ value: f.id, label: f.summary[lang], description: f.marks[lang] }));
    return items.length ? [{ id: n.id, heading: `${n.ident} ${n.text[lang]}`, items }] : [];
  });
  const [theme, setTheme] = useState(['dark']);
  const [language, setLanguage] = useState(['en']);
  // The status bar's message: a command that has nothing behind it, a panel the bar showed or hid
  // (which Undo reverses), or that it was undone. The next one replaces it.
  const [said, setSaidState] = useState<{ command: string } | { panel: string; shown: boolean } | 'undone' | null>(null);
  // Each message is a new one, so the same words a second time are announced again.
  const [saidKey, setSaidKey] = useState(0);
  const setSaid = (next: typeof said) => { setSaidState(next); setSaidKey((n) => n + 1); };
  const [away, setAway] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [about, setAbout] = useState(false);
  // Cancel review, at the end of the diagram's bar, asks first: its question stays inside the diagram's
  // region rather than crossing into Details (decisions/0036, D15). Nothing is behind the answer.
  const cancelReview = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  // A finding filed by an agent, which the person did not do. It arrives after the first paint, into a
  // live region that is already in the page, as a product's would. Plain demonstration data.
  const [filed, setFiled] = useState(false);
  useEffect(() => { setFiled(true); }, []);
  // Each node's description, as typed: plain demonstration data that nothing else reads.
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(fixture.nodes.filter((n) => n.children?.length).map((n) => n.id)));
  const onSize = useCallback((s: { width: number; height: number }) => setSize(s), []);
  // Open on the whole diagram, once the centre has a size.
  const sized = size.width > 0;
  useEffect(() => { if (sized) setFit((n) => n + 1); }, [sized]);

  // Each row below the root carries the line that places it under its parent (decisions/0068), named as the
  // product names a connector: Alt+↑ in the outline selects it.
  const lineName = (parent: DiagramNode, n: DiagramNode) =>
    w.line(`${parent.kind[lang]} ${parent.ident}`, `${n.kind[lang]} ${n.ident}`, ['Context', 'Assumption', 'Justification'].includes(n.kind.en));
  const toTree = (id: string, parent?: DiagramNode): TreeNode<string> => {
    const n = byId.get(id)!;
    return { value: n.id, label: n.text[lang], textValue: n.text[lang], meta: n.ident, children: n.children?.map((child) => toTree(child, n)),
      part: parent ? { label: lineName(parent, n) } : undefined };
  };
  const parentNode = (id: string) => fixture.nodes.find((n) => n.children?.includes(id));
  // The selected line, the line into the active node, or none. Only the outline's Alt+↑ selects a line; every other
  // way of choosing (the canvas, its menu, the lists, the notice) chooses nodes, so it lets the line go, even when it
  // chooses the same node again.
  const [lineOf, setLineOf] = useState<string | null>(null);
  const chooseNodes = useCallback((next: DiagramSelection) => { setSelection(next); setLineOf(null); }, []);
  const tree = fixture.roots.map((id) => toTree(id));
  const active = selection.active ? byId.get(selection.active) : undefined;
  const problems = fixture.nodes.filter((n) => n.status);
  // The evidence register: each Solution, what it supports and where it is kept. Sorted here, as a
  // product sorts; a row selects its node in the shared selection.
  const [evidenceSort, setEvidenceSort] = useState<TableSort | null>({ column: 'ident', direction: 'ascending' });
  // Opening a link says so in the status bar; the latest `say`, so the columns stay stable.
  const opener = useRef<(href: string) => void>(() => {});
  const columns = useMemo(() => evidenceColumns(w, (href) => opener.current(href)), [w]);
  const evidence = useMemo(() => {
    const parentOf = new Map(fixture.nodes.flatMap((n) => (n.children ?? []).map((child) => [child, n] as const)));
    const rows: EvidenceRow[] = fixture.nodes.filter((n) => n.shape === 'round').map((n) => ({
      id: n.id, ident: n.ident, name: n.text[lang], supports: parentOf.get(n.id)?.ident ?? '', path: EVIDENCE_PATHS[n.id] ?? '',
    }));
    if (!evidenceSort) return rows;
    const key = evidenceSort.column as keyof EvidenceRow;
    const sign = evidenceSort.direction === 'ascending' ? 1 : -1;
    return rows.sort((a, b) => sign * evidenceCollator.compare(a[key], b[key]));
  }, [fixture, lang, evidenceSort]);
  const select = (id: string) => chooseNodes({ ids: [id], active: id });
  // The statement is prose, so it is a paragraph that wraps, not a property value.
  const lineParent = active && lineOf === active.id ? parentNode(active.id) : undefined;
  const details = (n: DiagramNode | undefined) => n && lineParent ? (
    <Section title={w.lineTitle}>
      <p className="wb-diagram-statement">{lineName(lineParent, n)}</p>
      <p className="datum-meta">{w.lineNote}</p>
    </Section>
  ) : n ? (
    <Section title={w.node}>
      <p className="wb-diagram-statement">{n.text[lang]}</p>
      <PropertyGrid>
        <PropertyRow label={w.ident} value={n.ident} mono />
        <PropertyRow label={w.kind} value={n.kind[lang]} />
        <PropertyRow label={w.status} value={n.status?.[lang]} missingLabel={w.none} />
      </PropertyGrid>
      {/* Where the evidence is kept: a web address is a link out, with the address as its text; a path is text. */}
      {EVIDENCE_PATHS[n.id] ? (
        <PropertyGrid data-values="text">
          <PropertyRow label={w.location}>
            <ExternalLink href={EVIDENCE_PATHS[n.id]!} mono opensLabel={w.opens} onOpen={(href) => say(href)} />
          </PropertyRow>
        </PropertyGrid>
      ) : null}
      {/* Prose the person writes: a multi-line field, which grows to ten lines and then scrolls (decisions/0042). */}
      <Field multiline className="wb-diagram-description" label={w.description} hint={w.descriptionHint}
        toggletip={<Toggletip label={w.descriptionAbout}>{w.descriptionTip}</Toggletip>}
        value={descriptions[n.id] ?? ''} onChange={(event) => { const text = event.target.value; setDescriptions((all) => ({ ...all, [n.id]: text })); }} />
      <Terms node={n} lang={lang} title={w.terms} />
    </Section>
  ) : <p className="datum-meta">{w.nothing}</p>;

  // The View menu's panels are the workspace's views. The workspace says which show, at whatever
  // tier it is in, and shows or hides one: the menu holds no copy of where a view lives.
  const workspace = useRef<WorkspaceHandle>(null);
  const [measure, setMeasure] = useState<WorkspaceMeasure | null>(null);
  const panels = [
    { id: 'cases', name: w.cases }, { id: 'outline', name: w.outline }, { id: 'details', name: w.details }, { id: 'problems', name: w.problems }, { id: 'review', name: w.review }, { id: 'evidence', name: w.evidence },
  ];
  const showing = measure?.docks.flatMap((dock) => dock.views.filter((item) => item.shown).map((item) => item.id)) ?? [];
  const setPanels = (ids: string[]) => {
    const change = panels.find((panel) => ids.includes(panel.id) !== showing.includes(panel.id));
    if (!change) return;
    if (ids.includes(change.id)) workspace.current?.showView(change.id);
    else workspace.current?.hideView(change.id);
  };
  const say = (command: string) => setSaid({ command });
  opener.current = say;
  // A status-bar button opens the panel that holds its state, and closes it again.
  const togglePanel = (id: string) => {
    const shown = showing.includes(id);
    if (shown) workspace.current?.hideView(id);
    else workspace.current?.showView(id);
    setSaid({ panel: id, shown: !shown });
  };
  const panelName = (id: string) => panels.find((panel) => panel.id === id)?.name ?? id;
  // Idle, the slot says nothing: it holds what just happened, not a standing sentence.
  const message = said === null ? undefined : said === 'undone' ? w.undone
    : 'command' in said ? w.chose(said.command) : said.shown ? w.showed(panelName(said.panel)) : w.hid(panelName(said.panel));
  const undoPanel = said !== null && said !== 'undone' && 'panel' in said ? () => {
    if (said.shown) workspace.current?.hideView(said.panel);
    else workspace.current?.showView(said.panel);
    setSaid('undone');
  } : undefined;
  const located = evidence.filter((row) => row.path).length;
  const canvas = useRef<DiagramCanvasHandle>(null);
  const menu = useDiagramMenu({ lang, fixture, canvas, selection, setSelection: chooseNodes, onFit: () => setFit((n) => n + 1), say });
  const definitions = useDefinitions(lang);

  return (
    <div className="wb-diagram-workspace">
      {/* Mnemonics are the English labels' first letters in both languages, as a Japanese Windows application's are:
          drawn as ファイル(F) in Japanese, and not at all where the label starts with its letter (decisions/0073). */}
      <MenuBar label={w.application} end={<>
        <span className="datum-meta">braking.sacm</span>
        <StatusBarButton aria-haspopup="dialog" onClick={() => setConnecting(true)}>{agentSetupWords[lang].state}</StatusBarButton>
      </>}>
        <MenuBarMenu id="file" label={w.file} mnemonic="F">
          <MenuItem id="new" mnemonic="N" shortcut="Ctrl+N" onAction={() => say(w.newCase)}>{w.newCase}</MenuItem>
          <MenuItem id="open" mnemonic="O" shortcut="Ctrl+O" onAction={() => say(w.open)}>{w.open}</MenuItem>
          <MenuItem id="save" mnemonic="S" shortcut="Ctrl+S" unavailable reason={w.saveNote}>{w.save}</MenuItem>
          <MenuSeparator />
          <Submenu id="export" label={w.exportAs} mnemonic="E">
            <MenuItem id="pdf" onAction={() => say(`${w.exportAs}: ${w.pdf}`)}>{w.pdf}</MenuItem>
            <MenuItem id="svg" onAction={() => say(`${w.exportAs}: ${w.svg}`)}>{w.svg}</MenuItem>
            <MenuItem id="gsn" onAction={() => say(`${w.exportAs}: ${w.gsn}`)}>{w.gsn}</MenuItem>
          </Submenu>
          <MenuSeparator />
          <MenuItem id="agent" mnemonic="C" onAction={() => setConnecting(true)}>{agentSetupWords[lang].open}</MenuItem>
          <MenuItem id="about" mnemonic="A" onAction={() => setAbout(true)}>{aboutWords[lang].open}</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="edit" label={w.edit} mnemonic="E">
          <MenuItem id="undo" mnemonic="U" shortcut="Ctrl+Z" unavailable reason={w.undoNote}>{w.undo}</MenuItem>
          <MenuItem id="redo" mnemonic="R" shortcut="Ctrl+Y" unavailable reason={w.redoNote}>{w.redo}</MenuItem>
          <MenuSeparator />
          <MenuItem id="all" mnemonic="S" shortcut="Ctrl+A" onAction={() => say(w.selectAll)}>{w.selectAll}</MenuItem>
          <MenuSeparator />
          <MenuItem id="away" mnemonic="A" onAction={() => setAway(true)}>{awayGoalWords[lang].open}</MenuItem>
        </MenuBarMenu>
        <MenuBarMenu id="view" label={w.view} mnemonic="V">
          <MenuSection title={w.panels} selection="multiple" selected={panels.filter((panel) => showing.includes(panel.id)).map((panel) => panel.id)} onSelectionChange={setPanels}>
            {panels.map((panel) => <MenuItem key={panel.id} id={panel.id}>{panel.name}</MenuItem>)}
          </MenuSection>
          <MenuSeparator />
          <Submenu id="appearance" label={w.appearance} mnemonic="A">
            <Submenu id="theme" label={w.theme} mnemonic="T">
              <MenuSection label={w.theme} selection="single" selected={theme}
                onSelectionChange={(next) => { if (next[0]) { setTheme(next); say(`${w.theme}: ${next[0] === 'dark' ? w.dark : w.light}`); } }}>
                <MenuItem id="dark">{w.dark}</MenuItem>
                <MenuItem id="light">{w.light}</MenuItem>
              </MenuSection>
            </Submenu>
            <Submenu id="language" label={w.language} mnemonic="L">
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
        centreHeader={<ZoomBar view={view} setView={setView} size={size} onFit={() => setFit((n) => n + 1)}
          end={<Button ref={cancelReview} onClick={() => setAsking(true)}>{w.cancelReview}</Button>} />}
        start={{ name: w.explorer, arrangement: 'stacked', min: 14, icons: { hide: <PanelLeftClose />, show: <PanelLeftOpen /> },
          views: [
            { id: 'cases', label: w.cases, nameInText: w.casesInText, min: 7, content: (
              <ListBox label={w.cases} value={openCase} onChange={(id) => { if (id) setOpenCase(id); }}
                items={CASES.map((item) => ({ value: item.value, label: item.label[lang], meta: item.meta }))} />
            ) },
            { id: 'outline', label: w.outline, nameInText: w.outlineInText, content: (
              <Tree label={w.outline} nodes={tree} selected={selection.active} selectedPart={lineOf !== null && lineOf === selection.active}
                onSelect={(id, part) => { select(id); setLineOf(part ? id : null); }} expanded={expanded} onExpandedChange={setExpanded} />
            ) },
          ] }}
        end={{ name: w.details, min: 14, icons: { hide: <PanelRightClose />, show: <PanelRightOpen /> },
          views: [{ id: 'details', label: w.details, content: details(active) }] }}
        bottom={{ name: w.problems, min: 7, icons: { hide: <ChevronDown />, show: <ChevronUp /> },
          views: [{ id: 'problems', label: `${w.problems} (${problems.length})`, content: (
            <ListBox label={w.problems} value={problems.some((p) => p.id === selection.active) ? selection.active : null}
              onChange={(id) => { if (id) select(id); }}
              items={problems.map((p) => ({ value: p.id, label: `${p.ident}: ${p.status![lang]}`, meta: p.kind[lang] }))}
              // A menu on a problem (decisions/0067): on the selected one, and on the one under a mouse, which it
              // opens without selecting it. Nothing is behind the command here.
              rowAction={{ actionLabel: w.actionsFor, onAction: () => say(w.chose(w.hideLike)),
                children: () => <MenuItem id="hide">{w.hideLike}</MenuItem> }} />
          ) }, { id: 'review', label: `${w.review} (${FINDINGS.length})`, content: (
            <ListBox label={w.review} groups={findingGroups}
              value={finding}
              onChange={(id) => { setFinding(id); const on = FINDINGS.find((f) => f.id === id)?.node; if (on) select(on); }} />
          ) }, { id: 'evidence', label: `${w.evidence} (${evidence.length})`, content: (
            <Table label={w.evidence} columns={columns} rows={evidence} getRowId={(r) => r.id}
              selected={evidence.some((r) => r.id === selection.active) ? selection.active : null} onSelect={select}
              sort={evidenceSort} onSortChange={setEvidenceSort} emptyLabel={w.evidenceNone}
              onAction={(id) => say(w.showEvidence(byId.get(id)?.ident ?? id))} actionHint={w.evidenceHint} linksHint={w.linksHint} />
          ) }] }}
      >
        <DiagramCanvas label={w.name} fixture={fixture} lang={lang} selection={selection} onSelectionChange={chooseNodes}
          handle={canvas} contextMenu={menu.trigger} onTermHover={definitions.onTermHover} view={view} onViewChange={setView} onSize={onSize} fitAll={fit} className="wb-diagram-fill" />
      </Workspace>
      {menu.element}
      {definitions.element}
      <Notice open={filed} contained label={w.notice} onDismiss={() => setFiled(false)} actions={[
        { label: w.notNow, onClick: () => setFiled(false) },
        { label: w.viewIt, primary: true, onClick: () => { setFiled(false); select('g2'); say(w.viewed); } },
      ]}>{w.filed}</Notice>
      <ConsequencePopover mode="confirm" open={asking} anchor={cancelReview} message={w.cancelReviewAsk}
        confirmLabel={w.cancelReview} cancelLabel={w.keepReviewing} onConfirm={() => say(w.cancelReview)} onClose={() => setAsking(false)} />
      <AgentSetupDialog open={connecting} onOpenChange={setConnecting} />
      <AboutDialog open={about} onOpenChange={setAbout} />
      <AwayGoalDialog open={away} onOpenChange={setAway} onAdd={(ident) => say(`${awayGoalWords[lang].title}: ${ident}`)} />
      <StatusBar>
        <StatusBarButton tone={problems.length ? 'warning' : undefined} aria-expanded={showing.includes('problems')} onClick={() => togglePanel('problems')}>
          {w.problemCount(problems.length)}
        </StatusBarButton>
        <StatusBarButton aria-expanded={showing.includes('evidence')} onClick={() => togglePanel('evidence')}
          progress={{ value: located, max: evidence.length, valueLabel: w.located(located, evidence.length), longestValueLabel: w.located(evidence.length, evidence.length) }}>
          {w.evidence}
        </StatusBarButton>
        <StatusBarMessage messageKey={saidKey} action={undoPanel ? { label: w.undo, onClick: undoPanel } : undefined}>{message}</StatusBarMessage>
        <span>{w.idle}</span>
      </StatusBar>
    </div>
  );
}
