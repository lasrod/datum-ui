import { useEffect, useId, useRef, useState } from 'react';
import { ListBox, MarkedText, MenuItem, SearchField, Toggletip, type ListBoxHandle, type ListGroup, type ListItem, type MarkedTextPiece } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';

/** Plain demonstration data: parts of a case, with a text each. */
type Part = { id: string; kind: string; name: string; text: string; under: string };
const PARTS: Record<'en' | 'ja', Part[]> = {
  en: [
    { id: 'C3', kind: 'Context', name: 'Braking function', text: 'Pedal sensors, brake control unit, electric actuators and the hydraulic backup, as they are fitted to the car', under: 'G1' },
    { id: 'A1', kind: 'Assumption', name: 'One failure at a time', text: 'Two independent failures do not happen in the same drive', under: 'G2' },
    { id: 'G4', kind: 'Goal', name: 'The backup brakes the car', text: 'The hydraulic backup reaches 5.0 m/s² within 200 ms of a detected failure or with no electric power at all', under: 'S2' },
    { id: 'G7', kind: 'Goal', name: 'A sensor failure is detected', text: 'Each pedal sensor is compared with the other every 10 ms, and a failure is reported', under: 'S2, G2, G6' },
    { id: 'Sn1', kind: 'Solution', name: 'Sensor test report', text: 'Bench test of 40 pedal sensors at −40 °C and 85 °C', under: 'G7' },
    { id: 'Sn2', kind: 'Solution', name: 'Failure rate analysis', text: 'The failure rate of each part, from field data', under: 'G2' },
    { id: 'S2', kind: 'Strategy', name: 'Over each failure', text: 'Each failure of the braking function in turn', under: 'G2' },
    { id: 'G9', kind: 'Goal', name: 'The control unit is supervised', text: 'A watchdog stops the control unit after a failure of its clock', under: 'S2' },
    { id: 'Sn4', kind: 'Solution', name: 'Watchdog test', text: 'A clock failure was injected 200 times', under: 'G9' },
    { id: 'G2', kind: 'Goal', name: 'Loss of braking is mitigated', text: 'No single failure leads to a loss of braking', under: 'G1' },
    { id: 'J1', kind: 'Justification', name: 'Why the bench is enough', text: 'The sensor does not know whether it is in a car', under: 'G7' },
    { id: 'C5', kind: 'Context', name: 'Failure list', text: 'The list of failures from the hazard analysis', under: 'S2' },
  ],
  ja: [
    { id: 'C3', kind: 'コンテキスト', name: 'ブレーキ機能', text: 'ペダルセンサー、ブレーキ制御ユニット、電動アクチュエーター、油圧バックアップ', under: 'G1' },
    { id: 'A1', kind: '前提', name: '故障は一度に一つ', text: '独立した二つの故障が同じ走行中に起きることはない', under: 'G2' },
    { id: 'G4', kind: 'ゴール', name: 'バックアップが車を止める', text: '油圧バックアップは、故障の検出から 200 ms 以内に 5.0 m/s² に達する', under: 'S2' },
    { id: 'G7', kind: 'ゴール', name: 'センサー故障を検出する', text: '二つのペダルセンサーを 10 ms ごとに比較し、故障を報告する', under: 'S2、G2、G6' },
    { id: 'Sn1', kind: 'ソリューション', name: 'センサー試験報告書', text: '−40 °C と 85 °C でペダルセンサー 40 個を試験した', under: 'G7' },
    { id: 'Sn2', kind: 'ソリューション', name: '故障率の分析', text: '市場データによる各部品の故障率', under: 'G2' },
    { id: 'S2', kind: '戦略', name: '故障ごとに', text: 'ブレーキ機能の故障を一つずつ扱う', under: 'G2' },
    { id: 'G9', kind: 'ゴール', name: '制御ユニットを監視する', text: 'クロックの故障の後、ウォッチドッグが制御ユニットを止める', under: 'S2' },
    { id: 'Sn4', kind: 'ソリューション', name: 'ウォッチドッグ試験', text: 'クロックの故障を 200 回注入した', under: 'G9' },
    { id: 'G2', kind: 'ゴール', name: '制動の喪失を防ぐ', text: '単一の故障が制動の喪失につながらない', under: 'G1' },
    { id: 'J1', kind: '正当化', name: 'ベンチ試験で足りる理由', text: 'センサーは車に載っているかどうかを区別しない', under: 'G7' },
    { id: 'C5', kind: 'コンテキスト', name: '故障の一覧', text: 'ハザード分析による故障の一覧', under: 'S2' },
  ],
};

const WORDS = {
  en: { find: 'Find', placeholder: 'Identifier or words', clear: 'Clear', results: 'Results', about: 'About Find', help: 'The words of twelve parts of a made-up case are searched.',
    start: 'sensor failure', id: 'This identifier', all: 'All the words', some: 'Some of the words', count: (n: number) => (n === 0 ? 'No match' : n === 1 ? '1 result' : `${n} results`),
    lacks: (w: string) => `Lacks: ${w}`, under: (u: string) => `Under ${u}`, more: (n: number) => `Show ${n} more`, actions: (n: string) => `Actions for ${n}`, connections: 'Show its connections',
    opened: (id: string, n: number) => `Opened ${id} (${n} opened; nothing is behind it here).`, none: 'Nothing opened yet.' },
  ja: { find: '検索', placeholder: '識別子または語', clear: 'クリア', results: '検索結果', about: '検索について', help: '架空のケースの 12 の部分の語を検索します。',
    start: 'センサー 故障', id: '識別子が一致', all: 'すべての語', some: '一部の語', count: (n: number) => (n === 0 ? '一致なし' : `${n} 件`),
    lacks: (w: string) => `含まない語: ${w}`, under: (u: string) => `${u} の下`, more: (n: number) => `さらに ${n} 件を表示`, actions: (n: string) => `${n}の操作`, connections: '接続を表示',
    opened: (id: string, n: number) => `${id} を開きました（${n} 回。ここでは何も起きません）。`, none: 'まだ何も開いていません。' },
};

/** The text cut at each of the words, as a search's answer has it. */
function pieces(text: string, words: string[]): MarkedTextPiece[] {
  const out: MarkedTextPiece[] = [];
  const low = text.toLowerCase();
  let from = 0;
  while (from < text.length) {
    const next = words.map((word) => ({ at: low.indexOf(word, from), length: word.length })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at || b.length - a.length)[0];
    if (!next) break;
    if (next.at > from) out.push({ text: text.slice(from, next.at) });
    out.push({ text: text.slice(next.at, next.at + next.length), found: true });
    from = next.at + next.length;
  }
  return from < text.length ? [...out, { text: text.slice(from) }] : out;
}

const SHOWN = 3;

/**
 * A field over its results (decisions/0093, 0094): two Tab stops, and the arrows go from the one into the other and back.
 * What is found, and how it is ranked, is demonstration only; a product's search answers with its own.
 */
export function FindDemo({ width }: { width: string }) {
  const locale = useCopy().lang.locale === 'ja' ? 'ja' : 'en';
  const w = WORDS[locale];
  const [text, setText] = useState(w.start);
  const [asked, setAsked] = useState(w.start);
  const [shown, setShown] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [times, setTimes] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<ListBoxHandle<string>>(null);
  const listId = useId();
  // The text was searched for since the focus was last in the results, or one was opened: ↓ then goes to the first, not to the opened one.
  const fresh = useRef(false);
  // The other language has its own words.
  useEffect(() => { setText(w.start); setAsked(w.start); setOpen(null); setShown({}); }, [w]);

  const words = asked.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length === 0 ? [] : PARTS[locale].map((part) => {
    const has = words.filter((word) => `${part.id} ${part.name} ${part.text}`.toLowerCase().includes(word));
    return { part, has, group: part.id.toLowerCase() === asked.trim().toLowerCase() ? 'id' : has.length === words.length ? 'all' : has.length ? 'some' : null };
  }).filter((each) => each.group !== null);

  const item = ({ part, has }: (typeof found)[number]): ListItem<string> => {
    const lacking = words.filter((word) => !has.includes(word));
    return {
      value: part.id,
      label: <><MarkedText className="datum-mono" pieces={pieces(part.id, words.includes(part.id.toLowerCase()) ? words : [])} /><span className="datum-visually-hidden"> {part.kind}</span> <MarkedText pieces={pieces(part.name, words)} /></>,
      description: <MarkedText pieces={pieces(part.text, words)} />,
      detail: [lacking.length ? w.lacks(lacking.join(', ')) : null, w.under(part.under)].filter(Boolean).join(' · '),
    };
  };
  const groups: ListGroup<string>[] = (['id', 'all', 'some'] as const).map((id) => {
    const of = found.filter((each) => each.group === id);
    const limit = shown[id] ?? SHOWN;
    const left = of.length - limit;
    return {
      id, heading: w[id], count: of.length, items: of.slice(0, limit).map(item),
      more: left > 0 ? { label: w.more(Math.min(left, SHOWN)), onMore: () => setShown((before) => ({ ...before, [id]: limit + SHOWN })) } : undefined,
    };
  });
  const openPart = (id: string) => { fresh.current = false; setOpen(id); setTimes((n) => n + 1); };
  const first = groups.flatMap((group) => group.items)[0];

  return (
    <div data-find-demo="">
      <div className="wb-surface wb-find" style={{ inlineSize: width, maxInlineSize: '100%' }}>
        <div className="wb-find-head">
          <SearchField ref={field} label={w.find} placeholder={w.placeholder} clearLabel={w.clear} value={text} onChange={setText} aria-controls={found.length ? listId : undefined}
            toggletip={<Toggletip label={w.about}>{w.help}</Toggletip>}
            onSearch={(next) => { fresh.current = true; setAsked(next); setShown({}); }}
            onSubmit={() => { if (first) openPart(first.value); }}
            onMoveToResults={() => { if (list.current?.focus(fresh.current ? first?.value : undefined)) fresh.current = false; }} />
          <p className="datum-meta" role="status" data-find-count="">{asked.trim() ? w.count(found.length) : ''}</p>
        </div>
        {found.length ? (
          <div id={listId} className="wb-find-results" tabIndex={-1}>
            <ListBox ref={list} label={w.results} groups={groups} value={open} onChange={openPart} activation="manual" descriptionLines={2}
              onLeaveStart={() => field.current?.focus()}
              rowAction={{ actionLabel: w.actions, children: () => <MenuItem id="connections">{w.connections}</MenuItem> }} />
          </div>
        ) : null}
      </div>
      <p className="datum-meta" data-find-opened={times}>{open ? w.opened(open, times) : w.none}</p>
    </div>
  );
}
