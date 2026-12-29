import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Crosshair, Video } from 'lucide-react';
import { Button, PropertyGrid, PropertyRow, SegmentedControl, SegmentedRow, Toggletip } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

const ANSWERS = [{ value: 'include', label: 'Include' }, { value: 'leave-out', label: 'Leave out' }] as const;
type Answer = (typeof ANSWERS)[number]['value'];

/**
 * One segmented control with a state forced on one segment: hover on the second, focus on the first,
 * so a cell never shows two segments in a state only one can have. With a value, focus is on the
 * selected segment: selected and focused.
 */
function SegmentSpecimen({ force, value, ...props }: { force?: 'hover' | 'focus'; value: Answer | null; required?: boolean; error?: string; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const labels = ref.current?.querySelectorAll('.datum-segmented > label');
    labels?.forEach((label) => label.removeAttribute('data-force'));
    if (force) labels?.[force === 'hover' ? 1 : 0]?.setAttribute('data-force', force);
  }, [force]);
  return (
    <div ref={ref}>
      <SegmentedControl legend="Include G4 in this instance?" value={value} onChange={() => {}} options={ANSWERS} {...props} />
    </div>
  );
}

/** Answered, not yet answered, required and invalid, in each state the group and its segments have. */
function SegmentedStates() {
  const cols: Array<[string, { force?: 'hover' | 'focus'; disabled?: boolean }]> = [
    ['default', {}], ['hover', { force: 'hover' }], ['focus', { force: 'focus' }], ['disabled', { disabled: true }],
  ];
  const rows: Array<[string, { value: Answer | null; required?: boolean; error?: string }]> = [
    ['value', { value: 'include' }],
    ['no value', { value: null }],
    ['required, no value', { value: null, required: true }],
    ['invalid', { value: null, required: true, error: 'Choose Include or Leave out.' }],
  ];
  return (
    <div className="wb-surface wb-matrix wb-states" data-segmented-states="" style={{ ['--cols' as string]: cols.length }}>
      <span />
      {cols.map(([name]) => <span key={name} className="wb-matrix-head" lang="en">{name}</span>)}
      {rows.map(([name, row]) => (
        <Fragment key={name}>
          <span className="wb-matrix-head" lang="en">{name}</span>
          {cols.map(([col, state]) => <SegmentSpecimen key={col} {...row} {...state} />)}
        </Fragment>
      ))}
    </div>
  );
}

const LANGUAGES = [{ value: 'en', label: 'EN', accessibleName: 'English' }, { value: 'ja', label: 'JA', accessibleName: 'Japanese' }] as const;

/** A panel of a set width: a property grid stacks its rows by its container's width. */
function PropertyPanel({ width, name, beside, children }: { width: number; name: string; beside?: boolean; children: ReactNode }) {
  return (
    <div className="wb-surface" data-segmented-row={name} style={{ containerType: 'inline-size', inlineSize: width, maxInlineSize: 'none', boxSizing: 'border-box' }}>
      <div style={{ padding: 'var(--datum-space-12)' }}><PropertyGrid data-values="text" data-narrow={beside ? 'beside' : undefined}>{children}</PropertyGrid></div>
    </div>
  );
}

/** A segmented control as a row of a property grid (#348): beside its label, stacked, with an error, disabled, in Japanese. */
function SegmentedRows() {
  const [language, setLanguage] = useState<'en' | 'ja'>('en');
  const help = <Toggletip label="More information: Language">The language of the texts below.</Toggletip>;
  return (
    <div className="wb-examples">
      <Example caption="In a property grid">
        <PropertyPanel width={360} name="wide">
          <SegmentedRow legend="Language" toggletip={help} value={language} onChange={setLanguage} options={LANGUAGES} />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="In a narrow panel, stacked with the other rows">
        <PropertyPanel width={220} name="narrow">
          <SegmentedRow legend="Language" toggletip={help} value={language} onChange={setLanguage} options={LANGUAGES} />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="In a narrow panel, kept beside its label: data-narrow">
        <PropertyPanel width={272} name="beside" beside>
          <SegmentedRow legend="Language" toggletip={help} value={language} onChange={setLanguage} options={LANGUAGES} />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="With an error, the message as wide as the column">
        <PropertyPanel width={360} name="invalid">
          <SegmentedRow legend="Language" toggletip={help} value={null} onChange={() => {}} options={LANGUAGES} required error="Choose a language." />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="Disabled: the mark can still be read">
        <PropertyPanel width={360} name="disabled">
          <SegmentedRow legend="Language" toggletip={help} value="en" onChange={() => {}} options={LANGUAGES} disabled />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="With a key that does the same: F8">
        <PropertyPanel width={360} name="key">
          <SegmentedRow legend="Language" toggletip={help} value={language} onChange={setLanguage} options={LANGUAGES} shortcut="F8" />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="A key, with an error under both">
        <PropertyPanel width={360} name="key-invalid">
          <SegmentedRow legend="Language" toggletip={help} value={null} onChange={() => {}} options={LANGUAGES} shortcut="F8" required error="Choose a language." />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="A key, disabled">
        <PropertyPanel width={360} name="key-disabled">
          <SegmentedRow legend="Language" toggletip={help} value="en" onChange={() => {}} options={LANGUAGES} shortcut="F8" disabled />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="A key in a narrow panel: the segments wrap, the key stays">
        <PropertyPanel width={220} name="key-narrow">
          <SegmentedRow legend="Viewpoint" toggletip={<Toggletip label="More information: Viewpoint">Where the view is from.</Toggletip>} value="chase" onChange={() => {}}
            options={[{ value: 'chase', label: 'Chase' }, { value: 'cockpit', label: 'Cockpit' }, { value: 'free', label: 'Free' }]} shortcut="Ctrl+Shift+L" />
          <PropertyRow label="Identifier" value="G3" />
        </PropertyPanel>
      </Example>
      <Example caption="日本語">
        <div lang="ja">
          <PropertyPanel width={360} name="ja">
            <SegmentedRow legend="言語" toggletip={<Toggletip label="詳細：言語">下のテキストの言語です。</Toggletip>} value="ja" onChange={() => {}}
              options={[{ value: 'en', label: '英語' }, { value: 'ja', label: '日本語' }]} shortcut="F8" />
            <PropertyRow label="識別子" value="G3" />
          </PropertyPanel>
        </div>
      </Example>
    </div>
  );
}

/** The Segmented selector block on the Components page. */
export function SegmentedControlSpecimen() {
  const [camera, setCamera] = useState<'chase' | 'cockpit' | 'free'>('chase');
  return (
    <Block title="Segmented selector" id="segmented-control" group="Fields and choices" note="Mutually exclusive modes, or a question with a few answers. Native radios in a radio group: arrow keys move the selection. A 1px control boundary round the group in every state, with dividers inside; the selected segment keeps its edge inside it. With no value no radio is checked, and with nothing chosen the box still says it is one control. Required is said to assistive technology and changes nothing visible: not yet answered stays neutral until the product sets an error, after Apply, which draws the box in the error colour with a prefixed message under it. Disabled takes the divider's boundary. Recenter is an action, so it is a button beside the group, not a segment. In a property grid, SegmentedRow puts the label and its toggletip in the label column and the segments at the value column's edge. A key that does the same from elsewhere is quiet text after the segments; no key is bound here, since handling it is the product's.">
      <SegmentedStates />
      <div className="wb-surface wb-row">
        <SegmentedControl legend="Camera" value={camera} onChange={setCamera}
          options={[
            { value: 'chase', label: 'Chase', icon: <Video /> },
            { value: 'cockpit', label: 'Cockpit' },
            { value: 'free', label: 'Free' },
          ]} />
        <Button variant="ghost" icon={<Crosshair />}>Recenter</Button>
        <SegmentedControl legend="Units" value="metric" onChange={() => {}}
          options={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial', disabled: true }]} />
      </div>
      <SegmentedRows />
    </Block>
  );
}
