// Assurance Forge's "Add an away goal": a module from a long list, then a goal from a filtered table.
// Plain demonstration data: module names, counts and statements are fixture values, not a notation's.
import { useMemo, useState } from 'react';
import { Button, Dialog, Field, Select, Table, type SelectItem, type TableColumn } from '@assurance-forge/datum-react';
import { COPY, useCopy } from './copy';

type Lang = 'en' | 'ja';
const useLang = (): Lang => (useCopy() === COPY.ja ? 'ja' : 'en');

/** Twelve modules, one with nothing to cite. */
const MODULES: Array<{ id: string; name: Record<Lang, string>; goals: number }> = [
  { id: 'braking', name: { en: 'Braking', ja: 'ブレーキ' }, goals: 4 },
  { id: 'steering', name: { en: 'Steering assistance', ja: '操舵支援' }, goals: 6 },
  { id: 'perception', name: { en: 'Perception', ja: '認識' }, goals: 5 },
  { id: 'cameras', name: { en: 'Front cameras', ja: '前方カメラ' }, goals: 0 },
  { id: 'fusion', name: { en: 'Sensor fusion and object tracking', ja: 'センサーフュージョンと物体追跡' }, goals: 7 },
  { id: 'planning', name: { en: 'Motion planning', ja: '動作計画' }, goals: 3 },
  { id: 'hmi', name: { en: 'Driver monitoring and takeover requests', ja: 'ドライバーモニタリングと引き継ぎ要求' }, goals: 2 },
  { id: 'power', name: { en: 'Power supply', ja: '電源' }, goals: 2 },
  { id: 'network', name: { en: 'Vehicle network', ja: '車載ネットワーク' }, goals: 3 },
  { id: 'updates', name: { en: 'Software updates', ja: 'ソフトウェア更新' }, goals: 1 },
  { id: 'maps', name: { en: 'Map data', ja: '地図データ' }, goals: 2 },
  { id: 'operations', name: { en: 'Operational design domain', ja: '運行設計領域' }, goals: 2 },
];

type Goal = { id: string; ident: string; statement: string; module: string };

/** Goals this module cites already: they stay in the table, unavailable, and say why (#298). */
const CITED = new Set(['steering-1', 'fusion-3']);

const goalsIn = (lang: Lang): Goal[] => {
  let n = 0;
  return MODULES.flatMap((m) => Array.from({ length: m.goals }, (_, i) => {
    n += 1;
    const statement = lang === 'en' ? `${m.name.en}: hazard ${i + 1} is mitigated` : `${m.name.ja}：ハザード${i + 1}は緩和されている`;
    return { id: `${m.id}-${i + 1}`, ident: `G${n}`, statement, module: m.name[lang] };
  }));
};

const WORDS = {
  en: {
    title: 'Add an away goal', hint: 'Choose a goal from another module to cite here.', module: 'Module', all: 'All modules', modules: 'Modules', goals: (n: number) => (n === 1 ? '1 goal' : `${n} goals`), noGoals: 'No goals',
    filter: 'Filter', filterHint: 'G12, or a word', table: 'Goals', ident: 'Identifier', goal: 'Goal', inModule: 'Module', none: 'No goal matches the filter',
    cancel: 'Cancel', add: 'Add', choose: 'Choose a goal to cite', placeholder: 'Choose a module', open: 'Add an away goal…',
    cited: 'Already cited here',
  },
  ja: {
    title: '外部ゴールを追加', hint: 'ここで引用する、他のモジュールのゴールを選んでください。', module: 'モジュール', all: 'すべてのモジュール', modules: 'モジュール', goals: (n: number) => `${n}件のゴール`, noGoals: 'ゴールなし',
    filter: '絞り込み', filterHint: 'G12 または語句', table: 'ゴール', ident: '識別子', goal: 'ゴール', inModule: 'モジュール', none: '絞り込みに合うゴールはありません',
    cancel: 'キャンセル', add: '追加', choose: '引用するゴールを選んでください', placeholder: 'モジュールを選択', open: '外部ゴールを追加…',
    cited: 'ここで引用済み',
  },
};

/**
 * The dialog's body: a module, a filter beside it, and the goals that match. "All modules" is set
 * apart from the modules; a module with nothing to cite stays in the list and says why, and so does a goal
 * cited here already.
 */
function AwayGoalPicker({ goal, onGoal, onAdd }: { goal: string | null; onGoal: (id: string) => void; onAdd?: () => void }) {
  const lang = useLang();
  const w = WORDS[lang];
  const [module, setModule] = useState<string>('all');
  const [filter, setFilter] = useState('');
  const all = useMemo(() => goalsIn(lang), [lang]);
  const options = useMemo<SelectItem<string>[]>(() => [
    { value: 'all', label: w.all, detail: w.goals(all.length) },
    { label: w.modules, options: MODULES.map((m) => (m.goals
      ? { value: m.id, label: m.name[lang], detail: w.goals(m.goals) }
      : { value: m.id, label: m.name[lang], unavailable: w.noGoals })) },
  ], [lang, w, all.length]);
  const needle = filter.trim().toLocaleLowerCase();
  const rows = all.filter((g) => (module === 'all' || g.id.startsWith(`${module}-`))
    && (!needle || g.ident.toLocaleLowerCase().includes(needle) || g.statement.toLocaleLowerCase().includes(needle)));
  const columns: TableColumn<Goal>[] = [
    { id: 'ident', header: w.ident, cell: (g) => g.ident, width: '4.5rem', className: 'datum-mono' },
    { id: 'statement', header: w.goal, cell: (g) => g.statement, share: 2, minWidth: '8rem', rowHeader: true },
    ...(module === 'all' ? [{ id: 'module', header: w.inModule, cell: (g: Goal) => g.module, minWidth: '6rem', truncate: true }] : []),
  ];
  return (
    <div className="wb-away-goal">
      <div className="wb-away-goal-fields">
        <Select label={w.module} options={options} value={module} placeholder={w.placeholder} onChange={setModule} />
        <Field label={w.filter} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={w.filterHint} />
      </div>
      <div className="wb-away-goal-table">
        <Table label={w.table} columns={columns} rows={rows} getRowId={(g) => g.id} selected={rows.some((g) => g.id === goal) ? goal : null}
          onSelect={onGoal} onAction={onAdd ? () => onAdd() : undefined} emptyLabel={w.none}
          unavailable={(g) => (CITED.has(g.id) ? w.cited : null)} />
      </div>
    </div>
  );
}

/** Why Add cannot add the chosen goal, if it cannot. */
const whyNot = (goal: string | null, w: (typeof WORDS)[Lang]) => (!goal ? w.choose : CITED.has(goal) ? w.cited : null);

/** The dialog as it opens, shown in place on the Compositions page. */
export function AwayGoalSpecimen() {
  const w = WORDS[useLang()];
  const [goal, setGoal] = useState<string | null>('steering-2');
  return (
    <div className="datum-dialog wb-static-overlay wb-away-goal-specimen" role="group" aria-label={w.title}>
      <div className="datum-dialog-content">
        <h3 className="datum-dialog-title">{w.title}</h3>
        <div className="datum-dialog-body"><p>{w.hint}</p><AwayGoalPicker goal={goal} onGoal={setGoal} /></div>
        <div className="datum-dialog-actions">
          <Button>{w.cancel}</Button>
          <Button variant="primary" unavailable={!!whyNot(goal, w)} reason={whyNot(goal, w) ?? undefined}>{w.add}</Button>
        </div>
      </div>
    </div>
  );
}

/** The dialog itself, opened from a product's menu. Adding has nothing behind it: `onAdd` says so. */
export function AwayGoalDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (open: boolean) => void; onAdd: (ident: string) => void }) {
  const lang = useLang();
  const w = WORDS[lang];
  const [goal, setGoal] = useState<string | null>(null);
  const ident = () => goalsIn(lang).find((g) => g.id === goal)?.ident ?? '';
  return (
    <Dialog title={w.title} description={w.hint} open={open} onOpenChange={(next) => { if (!next) setGoal(null); onOpenChange(next); }}
      actions={(close) => (
        <>
          <Button onClick={close}>{w.cancel}</Button>
          <Button variant="primary" unavailable={!!whyNot(goal, w)} reason={whyNot(goal, w) ?? undefined} onClick={() => { if (!whyNot(goal, w)) { onAdd(ident()); close(); } }}>{w.add}</Button>
        </>
      )}>
      <AwayGoalPicker goal={goal} onGoal={setGoal} onAdd={() => { if (!whyNot(goal, w)) { onAdd(ident()); onOpenChange(false); setGoal(null); } }} />
    </Dialog>
  );
}

export const awayGoalWords = WORDS;
