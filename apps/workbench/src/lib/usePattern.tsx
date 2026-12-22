// Assurance Forge's "Use pattern…": each optional element of a pattern is a question with no answer yet.
// Neither answer is chosen for the person, so each starts with no value; Apply says which are still open.
// Plain demonstration data: identifiers and statements are fixture values, and Apply has nothing behind it.
import { useEffect, useId, useRef, useState } from 'react';
import { Button, SegmentedControl } from '@assurance-forge/datum-react';
import { COPY, useCopy } from './copy';

type Lang = 'en' | 'ja';
const useLang = (): Lang => (useCopy() === COPY.ja ? 'ja' : 'en');

type Answer = 'include' | 'leave-out';

const ELEMENTS: Array<{ id: string; statement: Record<Lang, string> }> = [
  { id: 'G4', statement: { en: 'Braking: hazard 2 is mitigated', ja: 'ブレーキ：ハザード2は緩和されている' } },
  { id: 'S2', statement: { en: 'Argument over each operating mode', ja: '各運転モードについての議論' } },
  { id: 'Sn3', statement: { en: 'Brake test results', ja: 'ブレーキ試験結果' } },
];

const WORDS = {
  en: {
    title: 'Use pattern: Hazard mitigation', hint: 'Each optional element needs an answer: include it in this instance, or leave it out.',
    question: (id: string) => `Include ${id} in this instance?`, include: 'Include', leaveOut: 'Leave out',
    choose: 'Choose Include or Leave out.', error: 'Error', cancel: 'Cancel', apply: 'Apply',
    open: (n: number) => (n === 1 ? '1 element still needs an answer.' : `${n} elements still need an answer.`),
    done: 'Every element has an answer. Apply has nothing behind it here.',
  },
  ja: {
    title: 'パターンを使用：ハザード緩和', hint: '任意の要素ごとに回答が必要です。このインスタンスに含めるか、除外するかを選んでください。',
    question: (id: string) => `${id}をこのインスタンスに含めますか？`, include: '含める', leaveOut: '除外する',
    choose: '「含める」か「除外する」を選んでください。', error: 'エラー', cancel: 'キャンセル', apply: '適用',
    open: (n: number) => `${n}件の要素がまだ回答されていません。`,
    done: 'すべての要素に回答しました。ここでは適用には何も接続されていません。',
  },
};

/**
 * The dialog as it opens, in place: every question required and unanswered, and neutral. Apply marks
 * the ones still open as invalid and moves focus to the first; an answer clears its own error.
 * `answered` and `applied` start it later, for a second copy after an Apply with questions open.
 */
export function UsePatternSpecimen({ answered = {}, applied = false }: { answered?: Record<string, Answer>; applied?: boolean }) {
  const lang = useLang();
  const w = WORDS[lang];
  const base = useId();
  const body = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>(answered);
  const [tried, setTried] = useState(applied);
  const [attempt, setAttempt] = useState(0);
  const open = ELEMENTS.filter((e) => !answers[e.id]);

  // After a press of Apply, focus goes to the first question still open (not on the first render).
  useEffect(() => {
    if (attempt === 0) return;
    body.current?.querySelector<HTMLInputElement>('.datum-segmented-group[aria-invalid="true"] input:not(:disabled)')?.focus();
  }, [attempt]);

  return (
    <div className="datum-dialog wb-static-overlay wb-use-pattern-specimen" role="group" aria-label={w.title}>
      <div className="datum-dialog-content">
        <h3 className="datum-dialog-title">{w.title}</h3>
        <div className="datum-dialog-body" ref={body}>
          <p>{w.hint}</p>
          <div className="wb-use-pattern">
            {ELEMENTS.map((element) => (
              <div key={element.id} className="wb-use-pattern-item">
                <p id={`${base}-${element.id}`} className="wb-use-pattern-statement">
                  <span className="datum-mono">{element.id}</span> {element.statement[lang]}
                </p>
                <SegmentedControl legend={w.question(element.id)} value={answers[element.id] ?? null}
                  onChange={(answer) => setAnswers({ ...answers, [element.id]: answer })}
                  required aria-describedby={`${base}-${element.id}`}
                  error={tried && !answers[element.id] ? w.choose : undefined} errorLabel={w.error}
                  options={[{ value: 'include', label: w.include }, { value: 'leave-out', label: w.leaveOut }]} />
              </div>
            ))}
          </div>
          {/* Questions still open: focus moves to the first, which says its error, so the count is shown and not
              announced as well. None open: the region says so, a new element each Apply, so a repeat is said. */}
          <p className="datum-field-message">
            <span role="status"><span key={attempt}>{tried && !open.length ? w.done : ''}</span></span>
            {tried && open.length ? w.open(open.length) : null}
          </p>
        </div>
        <div className="datum-dialog-actions">
          <Button>{w.cancel}</Button>
          <Button variant="primary" onClick={() => { setTried(true); setAttempt(attempt + 1); }}>{w.apply}</Button>
        </div>
      </div>
    </div>
  );
}
