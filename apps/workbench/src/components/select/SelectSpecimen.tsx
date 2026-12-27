import { useId, useState } from 'react';
import { Select, type SelectItem } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** Modules to cite a goal from, with All modules set apart: plain demonstration data. */
const SELECT_MODULES: SelectItem<string>[] = [
  { value: 'all', label: 'All modules', detail: '37 goals' },
  { label: 'Modules', options: [
    { value: 'braking', label: 'Braking', detail: '4 goals' },
    { value: 'cameras', label: 'Front cameras', unavailable: 'No goals' },
    { value: 'fusion', label: 'Sensor fusion and object tracking', detail: '7 goals' },
    { value: 'legacy', label: 'Legacy hazard log', disabled: true },
    { value: 'steering', label: 'Steering assistance', detail: '6 goals' },
  ] },
];
const SELECT_UNITS: SelectItem<'metric' | 'imperial' | 'nautical'>[] = [
  { value: 'metric', label: 'Metric' },
  { value: 'imperial', label: 'Imperial' },
  { value: 'nautical', label: 'Nautical', unavailable: 'The scenario stores metres' },
];

function SelectDemo() {
  const [module, setModule] = useState<string>('all');
  const [narrow, setNarrow] = useState<string>('fusion');
  const [units, setUnits] = useState<'metric' | 'imperial' | 'nautical'>('metric');
  const [none, setNone] = useState<string | null>(null);
  const name = (value: string | null) => SELECT_MODULES.flatMap((item) => ('options' in item ? item.options : [item])).find((o) => o.value === value)?.label ?? 'none';
  return (
    <>
      <div className="wb-select-fields" data-select-demo="live">
        <Select label="Module" options={SELECT_MODULES} value={module} onChange={setModule} hint="All modules lists every goal." />
        <Select label="Units" options={SELECT_UNITS} value={units} onChange={setUnits} />
        <div style={{ inlineSize: '11rem' }} data-select-demo="narrow">
          <Select label="Module, narrow" options={SELECT_MODULES} value={narrow} onChange={setNarrow} />
        </div>
        <Select label="Module, none yet" options={SELECT_MODULES} value={none} onChange={setNone} placeholder="Choose a module" />
        <Select label="Module, refused" options={SELECT_MODULES} value="braking" onChange={() => {}} error="Braking is cited already." />
        <Select label="Module, disabled" options={SELECT_MODULES} value="all" onChange={() => {}} disabled />
      </div>
      <p className="datum-meta" role="status" style={{ margin: 0, padding: '0 var(--datum-space-16) var(--datum-space-16)' }}>Module: {name(module)}. Narrow: {name(narrow)}. Units: {units}. None yet: {name(none)}.</p>
    </>
  );
}

/** The field as plain HTML: the CSS contract, one forced state per cell. */
function StaticSelect({ value, invalid, disabled, open, force, cut }: {
  value?: string; invalid?: boolean; disabled?: boolean; open?: boolean; force?: string; cut?: boolean;
}) {
  const id = useId();
  return (
    <div className="datum-field" data-force={force} style={cut ? { inlineSize: '9rem' } : undefined}>
      <span className="datum-field-label" id={`${id}-label`}>Module</span>
      <button type="button" className="datum-select" tabIndex={-1} aria-haspopup="listbox" aria-expanded={!!open}
        aria-labelledby={`${id}-value ${id}-label`} disabled={disabled} data-invalid={invalid ? '' : undefined}>
        <span className="datum-select-value" id={`${id}-value`} data-placeholder={value ? undefined : ''}>
          <span className="datum-select-value-text">{value ?? 'Choose a module'}</span>
        </span>
      </button>
      {invalid ? <p className="datum-field-message" data-tone="error"><strong>Error: </strong>Braking is cited already.</p> : null}
    </div>
  );
}

/** A whole list shown in place, as it opens: one option in a forced state. */
function StaticSelectList({ focus }: { focus: string }) {
  const base = useId();
  // As the CSS header's recipe: named by the label, the reason and the detail drawn from data-text and said
  // in a visually hidden description (#315).
  const option = (value: string, label: string, { detail, note, disabled, chosen }: { detail?: string; note?: string; disabled?: boolean; chosen?: boolean } = {}) => {
    const key = `${base}-${value}`;
    return (
      <div className="datum-select-option" role="option" aria-selected={!!chosen} aria-disabled={note || disabled ? true : undefined}
        aria-labelledby={`${key}-label`} aria-describedby={note || detail ? `${key}-text` : undefined} tabIndex={-1}
        data-force={focus === value ? 'hover focus' : undefined}>
        <span className="datum-select-option-label">
          <span id={`${key}-label`}>{label}</span>
          {note ? <span className="datum-select-option-note" data-text={note} aria-hidden="true" /> : null}
        </span>
        {detail ? <span className="datum-select-option-detail" data-text={detail} aria-hidden="true" /> : null}
        {note || detail ? <span className="datum-visually-hidden" id={`${key}-text`}>{note ?? detail}</span> : null}
      </div>
    );
  };
  return (
    <div className="datum-popover wb-static-overlay wb-select-specimen" data-kind="listbox">
      <div className="datum-select-list" role="listbox" aria-label={`Module, focus on ${focus}`}>
        <div className="datum-select-section" role="group">
          {option('all', 'All modules', { detail: '37 goals', chosen: true })}
        </div>
        <div className="datum-select-section" role="group" aria-labelledby={`${base}-heading`}>
          <div className="datum-select-heading" id={`${base}-heading`}>Modules</div>
          {option('braking', 'Braking', { detail: '4 goals' })}
          {option('cameras', 'Front cameras', { note: 'No goals' })}
          {option('fusion', 'Sensor fusion and object tracking', { detail: '7 goals' })}
          {option('legacy', 'Legacy hazard log', { disabled: true })}
        </div>
      </div>
    </div>
  );
}

/** The Select block on the Components page. */
export function SelectSpecimen() {
  return (
    <Block title="Select" id="select" group="Fields and choices" note="One value from a list: a field-like button that opens a listbox. Enter, Space, ↓ or ↑ open it on the chosen option; ↑/↓, Home/End, PageUp/PageDown and typing a name move; Enter, Space or a click chooses; Escape closes; focus returns to the field. The chosen option has a mark, as a menu's checked item: a value is a setting, so it takes no list edge. A group is set apart by a rule. An option that cannot be chosen now stays in reach and says why on a line under its name, which is its description; choosing it does nothing. A disabled option is skipped. The field takes its container's width; a value too long ends in an ellipsis, and shows whole in a tooltip on hover and keyboard focus. Options wrap.">
      <div className="wb-surface"><SelectDemo /></div>
      <div className="wb-surface wb-matrix wb-select-states" style={{ ['--cols' as string]: 5 }}>
        <span />
        <span className="wb-matrix-head" lang="en">default</span>
        <span className="wb-matrix-head" lang="en">hover</span>
        <span className="wb-matrix-head" lang="en">open</span>
        <span className="wb-matrix-head" lang="en">focus</span>
        <span className="wb-matrix-head" lang="en">disabled</span>
        <span className="wb-matrix-head" lang="en">value</span>
        <StaticSelect value="All modules" />
        <StaticSelect value="All modules" force="hover" />
        <StaticSelect value="All modules" open />
        <StaticSelect value="All modules" force="focus" />
        <StaticSelect value="All modules" disabled />
        <span className="wb-matrix-head" lang="en">placeholder</span>
        <StaticSelect />
        <StaticSelect force="hover" />
        <StaticSelect open />
        <StaticSelect force="focus" />
        <StaticSelect disabled />
        <span className="wb-matrix-head" lang="en">cut value</span>
        <StaticSelect value="Sensor fusion and object tracking" cut />
        <StaticSelect value="Sensor fusion and object tracking" cut force="hover" />
        <StaticSelect value="Sensor fusion and object tracking" cut open />
        <StaticSelect value="Sensor fusion and object tracking" cut force="focus" />
        <StaticSelect value="Sensor fusion and object tracking" cut disabled />
        <span className="wb-matrix-head" lang="en">invalid</span>
        <StaticSelect value="Braking" invalid />
        <StaticSelect value="Braking" invalid force="hover" />
        <StaticSelect value="Braking" invalid open />
        <StaticSelect value="Braking" invalid force="focus" />
        <StaticSelect value="Braking" invalid disabled />
      </div>
      <div className="wb-surface wb-row wb-context-specimens">
        <StaticSelectList focus="braking" />
        <StaticSelectList focus="cameras" />
        <StaticSelectList focus="all" />
      </div>
    </Block>
  );
}
