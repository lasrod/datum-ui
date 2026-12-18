import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Checkbox, Field, FieldAction, FieldMenu, MenuItem } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';

/**
 * A `FieldAction` at the end of a list of groups of fields, which adds an item there inline (#288, decisions/0066):
 * "Add a description" after a list of descriptions, each a text and its reference, with a row after the list. The
 * action is one group gap after the last group, and the row is further from it than that. Add moves focus into the
 * new item's first field; Escape on it while it is empty, or leaving it empty, removes it, and focus goes back to the
 * action. Remove, from an item's menu, moves focus to the next item's first field, else the previous one's, else the
 * action. Where the list holds `max` items the action is unavailable and says why. Demonstration data: the limit is
 * the specimen's, not a product rule, and nothing is kept.
 */

type Item = { key: number; text: string; reference: string };

const START: Item[] = [
  { key: 1, text: 'The braking system stops the vehicle within the stated distance.', reference: 'SRS-12' },
  { key: 2, text: 'Measured on a dry, level road at the rated load.', reference: 'TR-4' },
];

export function FieldActionList({ max = 4, testId }: { max?: number; testId?: string }) {
  const l = useCopy().lang;
  const base = useId();
  const [items, setItems] = useState<Item[]>(START);
  // The item just added, until it has text: Escape, or leaving it empty, removes it.
  const [fresh, setFresh] = useState<number | null>(null);
  // Where focus goes once the list has been drawn again: an item's first field, or the action.
  const [focusTo, setFocusTo] = useState<{ to: number | 'add'; at: number } | null>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const next = useRef(START.length + 1);
  const full = items.length >= max;
  const fieldId = (key: number) => `${base}-${key}-text`;

  useEffect(() => {
    if (!focusTo) return undefined;
    // After the frame, so a menu that closed with the command has put its focus back first.
    const frame = requestAnimationFrame(() => {
      const target = focusTo.to === 'add' ? addRef.current : document.getElementById(fieldId(focusTo.to));
      target?.focus();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fieldId is derived from base, which never changes.
  }, [focusTo]);

  const add = () => {
    const key = next.current++;
    setItems((current) => [...current, { key, text: '', reference: '' }]);
    setFresh(key);
    setFocusTo({ to: key, at: Date.now() });
  };

  const remove = (key: number, focus: 'add' | 'neighbour') => {
    const index = items.findIndex((item) => item.key === key);
    const rest = items.filter((item) => item.key !== key);
    setItems(rest);
    if (fresh === key) setFresh(null);
    const neighbour = rest[index] ?? rest[index - 1];
    setFocusTo({ to: focus === 'neighbour' && neighbour ? neighbour.key : 'add', at: Date.now() });
  };

  const edit = (key: number, part: 'text' | 'reference', value: string) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, [part]: value } : item)));
  };

  const empty = (item: Item) => item.text.trim() === '' && item.reference.trim() === '';

  const onKeyDown = (item: Item) => (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || item.key !== fresh || !empty(item)) return;
    event.preventDefault();
    remove(item.key, 'add');
  };

  // Left empty: it goes. Focus stays where the person put it, unless it had nowhere to go. Read on the whole
  // group, so leaving from its menu trigger counts too; a menu the group opened, or another window, is not leaving.
  const onBlur = (item: Item) => (event: FocusEvent<HTMLElement>) => {
    const to = event.relatedTarget as Element | null;
    if (item.key !== fresh || event.currentTarget.contains(to)) return;
    if (to === null && !document.hasFocus()) return;
    if (to?.closest('[role="menu"], [role="dialog"]')) return;
    if (!empty(item)) {
      setFresh(null);
      return;
    }
    setItems((current) => current.filter((i) => i.key !== item.key));
    setFresh(null);
    if (event.relatedTarget === null) setFocusTo({ to: 'add', at: Date.now() });
  };

  return (
    <div className="wb-field-list-demo" data-testid={testId}>
      <section aria-labelledby={`${base}-title`}>
        <h3 className="datum-subheading" id={`${base}-title`}>{l.descriptions}</h3>
        <div className="wb-field-list">
          {items.map((item, index) => {
            const name = l.descriptionN(index + 1);
            return (
              <div key={item.key} className="wb-field-list-item" role="group" aria-label={name} data-item="" onBlur={onBlur(item)}>
                <Field multiline rows={2} id={fieldId(item.key)} label={name} value={item.text}
                  onChange={(event) => edit(item.key, 'text', event.target.value)}
                  onKeyDown={onKeyDown(item)}
                  action={(
                    <FieldMenu actionLabel={l.actionsFor}>
                      <MenuItem id="remove" onAction={() => remove(item.key, 'neighbour')}>{l.removeItem(name)}</MenuItem>
                    </FieldMenu>
                  )} />
                <Field mono label={l.reference} value={item.reference} onChange={(event) => edit(item.key, 'reference', event.target.value)}
                  onKeyDown={onKeyDown(item)} />
              </div>
            );
          })}
          <FieldAction ref={addRef} aria-describedby={`${base}-title`} unavailable={full} reason={full ? l.descriptionsFull(max) : undefined}
            onClick={add}>{l.addDescription}</FieldAction>
        </div>
      </section>
      <Checkbox label={l.showInReport} defaultChecked />
    </div>
  );
}
