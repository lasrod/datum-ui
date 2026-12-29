import { CommitBar, Panel, PropertyGrid, PropertyRow, QuantityRow, ReferenceLink, Subject, TimeContext, type QuantityDef } from '@assurance-forge/datum-react';
import { Block, Example, Matrix } from '../../lib/specimen';
import { SPEED } from '../quantity/QuantitySpecimen';

const HEADING: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };

/** The Subject, commit and reference block on the Components page. */
export function SubjectCommitAndReferenceSpecimen() {
  return (
    <Block title="Subject, commit and reference" id="subject-commit-and-reference" group="Text and values" note="What a panel is about: one active subject, or a selection set named as such. Commit actions say what is pending and stay focusable when unavailable. A reference opens the object that owns the data, in text colour, with an underline, because the accent means selected here. In a heading or a sentence it is inline: the text's own size, weight and line (decisions/0059).">
      <div className="wb-surface wb-examples">
        <Example caption="one object">
          <Panel title={<Subject name="Ego vehicle" kind="Vehicle" />} level={3} footer={<CommitBar note="1 change to apply" applyLabel="Apply" revertLabel="Revert" canApply canRevert onApply={() => {}} onRevert={() => {}} />}>
            <div style={{ padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
              <PropertyGrid>
                <PropertyRow label="Road" value={<ReferenceLink mono onClick={() => {}}>road_0412</ReferenceLink>} />
                <QuantityRow label="Speed" def={{ unit: 'km/h', displayDecimals: 1 }} value={42.3} />
              </PropertyGrid>
            </div>
          </Panel>
        </Example>
        <Example caption="a selection set">
          <Panel title={<Subject name="3 vehicles" />} level={3} footer={<CommitBar note="No changes" applyLabel="Apply" revertLabel="Revert" canApply={false} canRevert={false} onApply={() => {}} onRevert={() => {}} />}>
            <div style={{ padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
              <PropertyGrid>
                <QuantityRow label="Set speed" def={SPEED} value={{ state: 'mixed' }} />
                <QuantityRow label="Heading" def={HEADING} value={87.5} />
              </PropertyGrid>
            </div>
          </Panel>
        </Example>
        <Example caption="time context">
          <TimeContext state="latest" label="Simulation time" time="00:32.40" />
          <TimeContext state="inspected" label="Inspecting" time="00:24.40" />
        </Example>
        <Example caption="a reference in a heading and in running text">
          <div data-testid="reference-inline">
            <h4 className="datum-subheading">Details of <ReferenceLink inline onClick={() => {}}>Ego vehicle</ReferenceLink></h4>
            <p style={{ margin: 0 }}>Follows <ReferenceLink inline onClick={() => {}}>Target 2</ReferenceLink> on <ReferenceLink inline mono onClick={() => {}}>road_0412</ReferenceLink>, and
              gives way at <ReferenceLink inline onClick={() => {}}>the crossing in front of the station&apos;s north entrance</ReferenceLink>.</p>
          </div>
        </Example>
      </div>
      <Matrix
        rows={[
          ['reference', (s) => <ReferenceLink disabled={s === 'disabled'}>Target 2</ReferenceLink>],
          ['inline', (s) => <span>Follows <ReferenceLink inline disabled={s === 'disabled'}>Target 2</ReferenceLink></span>],
        ]}
      />
    </Block>
  );
}
