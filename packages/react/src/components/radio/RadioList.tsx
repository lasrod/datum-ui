import { useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode, type Ref } from 'react';
import { cx, ids } from '../../internal';
import { Choice, type RadioChoice } from './RadioGroup';

/** A pause in typing a filter: how long the empty sentence must hold before it is spoken, as `CommitBar`'s note. */
const SPOKEN_AFTER = 1000;

/** Scrolls `area`, and nothing round it, by the least that shows `row` whole, clear of its edges' scroll padding. */
function showRow(area: HTMLElement, row: Element) {
  const style = getComputedStyle(area);
  const box = area.getBoundingClientRect();
  const { top, bottom } = row.getBoundingClientRect();
  const start = box.top + area.clientTop + (parseFloat(style.scrollPaddingTop) || 0);
  const end = box.top + area.clientTop + area.clientHeight - (parseFloat(style.scrollPaddingBottom) || 0);
  // A row taller than the area shows its start.
  if (top < start || bottom - top > end - start) area.scrollTop += top - start;
  else if (bottom > end) area.scrollTop += bottom - end;
}

/** One group of a `RadioList`: a legend and its choices. A group with no choices is left out. */
export type RadioListGroup<V extends string> = {
  /** A stable key, where two legends could be the same. The legend's text by default. */
  id?: string;
  legend: ReactNode;
  choices: ReadonlyArray<RadioChoice<V>>;
};

type RadioListProps<V extends string> = {
  /** The list's name, shown over it as a field's label. */
  label: ReactNode;
  /** The label is not shown, where something else on the screen says what the list is for. It still names it. */
  hideLabel?: boolean;
  groups: ReadonlyArray<RadioListGroup<V>>;
  /**
   * The chosen value, or `null` for none: none is chosen for the person. The list scrolls it into view, without
   * moving focus, when it opens, when the value changes, and when a filter is cleared, which
   * is when every choice it has had is back (#351, #360).
   */
  value: V | null;
  /** Called with a choice that can be chosen. An unavailable one never arrives. */
  onChange: (value: V) => void;
  /** The one name of every radio in it. Unique on the page by default. */
  name?: string;
  /**
   * The sentence shown when no group has a choice, such as "No guideline matches “brake”.". Say what was looked
   * for. Localise it. It is said politely once it has held for a pause, so a filter typed to nothing is heard,
   * once, and not at every key.
   */
  emptyLabel?: ReactNode;
  /** An answer is needed (`aria-required` on the list). Said, not drawn, until the product sets `error`. */
  required?: boolean;
  /** Help text under the list. */
  hint?: ReactNode;
  /** Error text. Sets aria-invalid, draws the open radios' rings in the error colour, describes the list and replaces the hint. */
  error?: ReactNode;
  /** Invalid, with the message elsewhere: aria-invalid and the error rings, and no message of its own. */
  invalid?: boolean;
  /** Text prefix that marks the message as an error without relying on colour. Localise it. */
  errorLabel?: ReactNode;
  /** Ids of text that describes the list. */
  'aria-describedby'?: string;
  /**
   * On the list. Bound its block size, as a dialog's body does: the groups scroll inside what is left. Where a
   * filter changes what it holds, fix its block size, so what follows it does not move as the filter narrows.
   */
  className?: string;
  /** The list, the element with `role="radiogroup"`. */
  ref?: Ref<HTMLDivElement>;
};

/**
 * One choice from a long list in several groups, such as the guideline a finding cites, from the passes of a
 * review (decisions/0072). One radio group, named by its label, holding a scroll area of fieldsets, one per group,
 * each legend drawn as a list's group heading. Every radio has one name, so the list is one Tab stop and the
 * arrows cross the groups. A group with no choices is left out, and when none has any the list says so in
 * `emptyLabel`, shown at once and said after a pause, by a polite region that is in the list from the start.
 * Filtering, and keeping the chosen choice in the list while it does not match, are the product's.
 */
export function RadioList<V extends string>({
  label, hideLabel, groups, value, onChange, name, emptyLabel = 'Nothing matches.', required, hint, error, invalid,
  errorLabel = 'Error', 'aria-describedby': describedBy, className, ref,
}: RadioListProps<V>) {
  const auto = useId();
  const labelId = `${auto}-label`;
  const messageId = `${auto}-message`;
  const message = error ?? hint;
  const shown = groups.filter((group) => group.choices.length > 0);
  const empty = shown.length === 0;
  // What the region says: the empty sentence once it has held for a pause, and nothing while there are choices.
  // A list that opens empty has it from the start, so it is read in place and not announced.
  const [spoken, setSpoken] = useState<ReactNode>(empty ? emptyLabel : null);
  useEffect(() => {
    if (!empty) {
      setSpoken(null);
      return undefined;
    }
    const timer = setTimeout(() => setSpoken(emptyLabel), SPOKEN_AFTER);
    return () => clearTimeout(timer);
  }, [empty, emptyLabel]);
  // A choice the keyboard reaches is shown whole, its description too: the scroll area brings the radio's input
  // into view, not its row.
  const reveal = (event: FocusEvent<HTMLDivElement>) => {
    const row = (event.target as Element).closest('.datum-radio');
    if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
  };
  // The chosen row is brought into view when the list opens, when the product sets the value, and when a filter is
  // cleared (#351). Not while one is typed, narrower or looser: the person is reading what it found (#360). The list
  // is not told of a filter: it is cleared when the choices have grown and every one the list has had is back.
  const area = useRef<HTMLDivElement>(null);
  const before = useRef<{ value: V | null; count: number; every: readonly V[] } | null>(null);
  const choices = shown.flatMap((group) => group.choices.map((choice) => choice.value));
  const choicesKey = JSON.stringify(choices);
  useLayoutEffect(() => {
    const last = before.current;
    const now = new Set(choices);
    const whole = !last || last.every.every((choice) => now.has(choice));
    // A choice it has not had makes it another list, whose choices are the ones to come back to.
    const known = new Set(last?.every);
    const every = !last || whole || choices.some((choice) => !known.has(choice)) ? choices : last.every;
    before.current = { value, count: choices.length, every };
    if (value === null || !area.current) return;
    const cleared = !!last && whole && choices.length > last.count;
    if (last && last.value === value && !cleared) return;
    const row = area.current.querySelector('input:checked')?.closest('.datum-radio');
    if (row) showRow(area.current, row);
  }, [value, choicesKey]); // eslint-disable-line react-hooks/exhaustive-deps -- choicesKey is choices, compared by what they are
  return (
    <div ref={ref} className={cx('datum-radio-list', className)} role="radiogroup" aria-labelledby={labelId}
      aria-required={required ? true : undefined} aria-invalid={error || invalid ? true : undefined}
      aria-describedby={ids(describedBy, message ? messageId : null)}>
      <span id={labelId} className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'}>{label}</span>
      <div className="datum-radio-list-frame">
      {/* tabIndex -1: Firefox makes a scrolling element a Tab stop of its own, with no name. The radios are the stop. */}
      <div ref={area} className="datum-radio-list-body datum-scroll-area" tabIndex={-1} onFocus={reveal}>
        {!empty ? shown.map((group, index) => (
          <fieldset key={group.id ?? (typeof group.legend === 'string' ? group.legend : index)} className="datum-radio-list-group">
            <legend>{group.legend}</legend>
            {group.choices.map((choice) => (
              <Choice key={choice.value} choice={choice} name={name ?? auto} value={value} onChange={onChange} />
            ))}
          </fieldset>
        )) : <p className="datum-radio-list-empty" aria-hidden="true">{emptyLabel}</p>}
        {/* The sentence as it is read, in place of the one drawn above: so it is met once in browse mode too. */}
        <span role="status" className="datum-visually-hidden">{spoken}</span>
      </div>
      </div>
      {message ? (
        <p id={messageId} className="datum-field-message" data-tone={error ? 'error' : undefined}>
          {error ? <strong>{errorLabel}: </strong> : null}
          {message}
        </p>
      ) : null}
    </div>
  );
}
