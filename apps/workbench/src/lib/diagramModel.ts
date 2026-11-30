// Demonstration data for the diagram canvas: plain nodes at hand-placed positions. This is not
// a layout or an argument model. A product computes geometry itself (Assurance Forge in Rust);
// these numbers only stand in for it, so the canvas has something to draw.

export type DiagramShape = 'box' | 'slant' | 'rounded' | 'round';
export type DiagramLang = 'en' | 'ja';

export interface DiagramNode {
  id: string;
  /** The identifier drawn on the node: a technical name, the same in every language. */
  ident: string;
  shape: DiagramShape;
  /** Spoken after the text: "Goal G1". */
  kind: { en: string; ja: string };
  text: { en: string; ja: string };
  /** Centre of the node's top edge, in diagram units (CSS px at 100%). */
  x: number;
  y: number;
  width: number;
  /** A finding about the node, drawn as a status glyph and its text. */
  status?: { tone: 'warning' | 'error'; en: string; ja: string };
  children?: readonly string[];
}

export interface DiagramEdge {
  from: string;
  to: string;
  /** A filled head, or a hollow one: which is which is the product's rule. */
  head: 'filled' | 'hollow';
}

export interface DiagramFixture {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
  roots: readonly string[];
  /** The case's glossary: where a statement uses one of these words, it is marked as defined. */
  terms?: readonly DiagramTerm[];
}

/**
 * A glossary entry. Which words a statement uses is matched here by plain text, for the demonstration;
 * a product knows it from its own model.
 */
export interface DiagramTerm {
  id: string;
  name: { en: string; ja: string };
  definition: { en: string; ja: string };
  /** The forms that appear in statements, longest first. */
  forms: { en: readonly string[]; ja: readonly string[] };
}

/** Demonstration definitions: plain text, not a standard's wording. */
export const GLOSSARY: readonly DiagramTerm[] = [
  { id: 'acceptably-safe', name: { en: 'Acceptably safe', ja: '許容できる安全性' },
    forms: { en: ['acceptably safe'], ja: ['許容できる安全性'] },
    definition: {
      en: 'Free from unreasonable risk, judged against the criteria agreed for this case. It does not mean that no risk remains.',
      ja: 'このケースで合意した基準に照らして、不合理なリスクがないこと。リスクがまったく残らないという意味ではありません。',
    } },
  { id: 'braking-system', name: { en: 'Braking system', ja: 'ブレーキシステム' },
    forms: { en: ['braking system'], ja: ['ブレーキシステム'] },
    definition: {
      en: 'The service brake, its controller and the sensors it reads, as one item. The parking brake is outside it.',
      ja: '常用ブレーキ、その制御装置、読み取るセンサーをひとつのアイテムとしたもの。パーキングブレーキは含みません。',
    } },
  { id: 'hazard', name: { en: 'Hazard', ja: 'ハザード' },
    forms: { en: ['hazard'], ja: ['ハザード'] },
    definition: { en: 'A potential source of harm caused by the item behaving wrongly.', ja: 'アイテムの誤った振る舞いによって生じる、危害の潜在的な原因。' } },
  { id: 'mitigated', name: { en: 'Mitigated', ja: '軽減' },
    forms: { en: ['mitigated'], ja: ['軽減'] },
    definition: { en: 'Reduced to an acceptable level by a measure that has evidence behind it.', ja: '根拠のある対策によって、許容できる水準まで下げられていること。' } },
  { id: 'unintended-braking', name: { en: 'Unintended braking', ja: '意図しない制動' },
    forms: { en: ['unintended braking'], ja: ['意図しない制動'] },
    definition: { en: 'Braking that the driver did not ask for and the situation did not need.', ja: '運転者が求めておらず、状況も必要としていない制動。' } },
];

/** A glossary term's use in a statement: characters [start, end) of the text in that language. */
export interface DiagramTermUse { term: string; start: number; end: number }

/** Where a statement uses the glossary's terms, without overlaps, in reading order. */
export function termUses(text: string, lang: DiagramLang, terms: readonly DiagramTerm[] = []): DiagramTermUse[] {
  const lower = text.toLocaleLowerCase(lang);
  const found: DiagramTermUse[] = [];
  for (const term of terms) {
    for (const form of term.forms[lang]) {
      const f = form.toLocaleLowerCase(lang);
      for (let i = lower.indexOf(f); i >= 0; i = lower.indexOf(f, i + f.length)) {
        const end = i + f.length;
        if (!found.some((u) => i < u.end && end > u.start)) found.push({ term: term.id, start: i, end });
      }
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

const GOAL = { en: 'Goal', ja: 'ゴール' };
const STRATEGY = { en: 'Strategy', ja: '戦略' };
const SOLUTION = { en: 'Solution', ja: 'ソリューション' };
const CONTEXT = { en: 'Context', ja: 'コンテキスト' };

export const DIAGRAM: DiagramFixture = {
  roots: ['g1'],
  nodes: [
    { id: 'g1', ident: 'G1', shape: 'box', kind: GOAL, x: 0, y: 0, width: 240, children: ['c1', 's1'],
      text: { en: 'The braking system is acceptably safe to operate', ja: 'ブレーキシステムは運用上許容できる安全性を持つ' } },
    { id: 'c1', ident: 'C1', shape: 'rounded', kind: CONTEXT, x: 330, y: 0, width: 220,
      text: { en: 'Urban roads below 60 km/h', ja: '時速60 km以下の市街地道路' } },
    { id: 's1', ident: 'S1', shape: 'slant', kind: STRATEGY, x: 0, y: 150, width: 260, children: ['g2', 'g3'],
      text: { en: 'Argument over each identified hazard', ja: '特定された各ハザードについての論証' } },
    { id: 'g2', ident: 'G2', shape: 'box', kind: GOAL, x: -170, y: 300, width: 240, children: ['sn1', 'sn2'],
      text: { en: 'Hazard H1, loss of braking, is mitigated', ja: 'ハザードH1（制動力の喪失）は軽減されている' } },
    { id: 'g3', ident: 'G3', shape: 'box', kind: GOAL, x: 170, y: 300, width: 240,
      text: { en: 'Hazard H2, unintended braking, is mitigated', ja: 'ハザードH2（意図しない制動）は軽減されている' },
      status: { tone: 'warning', en: 'No evidence linked', ja: '根拠が未接続' } },
    { id: 'sn1', ident: 'Sn1', shape: 'round', kind: SOLUTION, x: -300, y: 460, width: 150,
      text: { en: 'Fault tree FTA-12', ja: '故障木解析 FTA-12' } },
    { id: 'sn2', ident: 'Sn2', shape: 'round', kind: SOLUTION, x: -40, y: 460, width: 150,
      text: { en: 'HIL test report', ja: 'HILS試験報告書' } },
  ],
  edges: [
    { from: 'g1', to: 'c1', head: 'hollow' },
    { from: 'g1', to: 's1', head: 'filled' },
    { from: 's1', to: 'g2', head: 'filled' },
    { from: 's1', to: 'g3', head: 'filled' },
    { from: 'g2', to: 'sn1', head: 'filled' },
    { from: 'g2', to: 'sn2', head: 'filled' },
  ],
  terms: GLOSSARY,
};

/** About 1,500 nodes, for judging the diagram zoomed out: the small fixture, repeated on a grid. */
export function stressDiagram(): DiagramFixture {
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const roots: string[] = [];
  const COLS = 15;
  const COPIES = 215; // 7 nodes each
  for (let k = 0; k < COPIES; k++) {
    const dx = (k % COLS) * 820;
    const dy = Math.floor(k / COLS) * 640;
    const id = (n: string) => `${n}-${k}`;
    roots.push(id('g1'));
    for (const n of DIAGRAM.nodes) {
      nodes.push({
        ...n, id: id(n.id), ident: `${n.ident}.${k + 1}`, x: n.x + dx, y: n.y + dy,
        children: n.children?.map(id),
      });
    }
    for (const e of DIAGRAM.edges) edges.push({ ...e, from: id(e.from), to: id(e.to) });
  }
  return { nodes, edges, roots, terms: DIAGRAM.terms };
}

/** Depth-first order, which keyboard navigation follows (the Tree pattern). */
export function diagramOrder(fixture: DiagramFixture) {
  const byId = new Map(fixture.nodes.map((n) => [n.id, n]));
  const rows: Array<{ node: DiagramNode; level: number; parent: string | null; posinset: number; setsize: number }> = [];
  const visit = (ids: readonly string[], level: number, parent: string | null) => {
    ids.forEach((id, i) => {
      const node = byId.get(id);
      if (!node) return;
      rows.push({ node, level, parent, posinset: i + 1, setsize: ids.length });
      if (node.children) visit(node.children, level + 1, id);
    });
  };
  visit(fixture.roots, 1, null);
  return rows;
}
