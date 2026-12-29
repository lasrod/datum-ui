// Product layouts in small, installed from the release's tarballs (decisions/0091). Each stands for a place where a
// product's settings, and not DATUM's defaults, once went wrong. The texts are made up.
import { useState, type ReactNode } from 'react';
import {
  Button, DatumRoot, Dialog, Field, Panel, PropertyGrid, PropertyRow, QuantityField, QuantityRow, RadioList, ReadOnlyField,
  Section, SegmentedControl, Subject, ToolbarGroup, ToolbarSpacer, Workspace,
} from '@assurance-forge/datum-react';

/** Assurance Forge's centre header: a bar of the product's own at the top of a rounded block that clips (#378). */
function Header() {
  const [view, setView] = useState('diagram');
  return (
    <DatumRoot app theme="dark" palette="blue" density="compact" className="product-frame">
      <Workspace centreLabel="Diagram" layout={{ open: { start: true, end: true, bottom: true }, size: {} }} onLayoutChange={() => {}}
        centreMin={{ block: 3 }}
        centreHeader={(
          <div className="product-header">
            <SegmentedControl legend="View" value={view} onChange={setView}
              options={[{ value: 'overview', label: 'Overview' }, { value: 'diagram', label: 'Diagram' }]} />
            <ToolbarGroup><Button>Zoom out</Button><Button>Zoom in</Button></ToolbarGroup>
            <ToolbarSpacer />
            <Button>Legend</Button>
          </div>
        )}>
        {null}
      </Workspace>
    </DatumRoot>
  );
}

const PASSES = ['Structure', 'Wording', 'Evidence'].map((legend, pass) => ({
  legend,
  choices: Array.from({ length: 8 }, (_, i) => ({ value: `${pass}-${i}`, label: `Guideline ${pass + 1}.${i + 1}: each claim is one sentence that is true or false` })),
}));

/** Assurance Forge's guideline picker: a list that scrolls in a dialog, and hidden status text last (#377). */
function Picker({ long = false }: { long?: boolean }) {
  const [rule, setRule] = useState<string | null>('0-1');
  return (
    <DatumRoot app theme="light" palette="blue" density="compact" className="product-frame">
      <Dialog title="File a finding" open onOpenChange={() => {}}
        actions={() => <><Button>Cancel</Button><Button variant="primary">File</Button></>}>
        <Field label="Filter" defaultValue="" />
        <RadioList className="product-guidelines" label="Guideline" groups={PASSES} value={rule} onChange={setRule} />
        {long ? Array.from({ length: 30 }, (_, i) => <p key={i}>Note {i + 1}: what the reviewer saw, in a sentence that wraps in a narrow dialog.</p>) : null}
        <span role="status" className="datum-visually-hidden">24 guidelines</span>
      </Dialog>
    </DatumRoot>
  );
}

/** Simulation Studio's inspector, as narrow as its dock goes, with a value that is refused. */
function StudioInspector() {
  const [draft, setDraft] = useState<string | undefined>('1.20');
  return (
    <DatumRoot app theme="dark" density="compact" className="product-frame">
      <div className="product-dock">
        <Panel title={<Subject name="Shibuya crossing, northbound lane 2" kind="Lane" />}>
          <Section title="Geometry"><PropertyGrid>
            <PropertyRow label="Road" value="road_0412_northbound" mono />
            <QuantityRow label="Length" def={{ unit: 'm', displayDecimals: 1 }} value={1204.4} />
            <PropertyRow label="Lane width">
              <QuantityField label="Lane width" hideLabel def={{ unit: 'm', displayDecimals: 2, min: 2.5, max: 5, step: 0.1 }} value={3.5}
                draft={draft} onDraftChange={setDraft} />
            </PropertyRow>
          </PropertyGrid></Section>
        </Panel>
      </div>
    </DatumRoot>
  );
}

/** The Structured Translation Lab's editor: a source and its translations, each in its own language. */
function TranslationEditor() {
  return (
    <DatumRoot app theme="light" density="comfortable" className="product-frame">
      <Panel title={<Subject name="Segment 12" kind="Segment" />} footer={<div className="product-actions"><Button>Skip</Button><Button variant="primary">Confirm</Button></div>}>
        <div className="product-languages">
          <ReadOnlyField label="Source" language="en">The braking system stops the vehicle within the stated distance.</ReadOnlyField>
          <Field multiline rows={2} label="Translation" language="ja" defaultValue="ブレーキシステムは、規定の距離以内で車両を停止させる。" />
          <Field multiline rows={2} label="Translation" language="de" defaultValue="Die Bremsanlage hält das Fahrzeug innerhalb der Straßenverkehrszulassungsordnungsstrecke an."
            error="Bremsanlage is not the term agreed for this project." />
        </div>
      </Panel>
    </DatumRoot>
  );
}

export const EXAMPLES: Record<string, ReactNode> = {
  'af-header': <Header />,
  'af-picker': <Picker />,
  'af-picker-long': <Picker long />,
  'studio-inspector': <StudioInspector />,
  'translation-editor': <TranslationEditor />,
};
