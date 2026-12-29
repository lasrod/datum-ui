import { Steps } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** The Steps block on the Components page. */
export function StepsSpecimen() {
  return (
    <Block title="Steps" id="steps" group="Status and data" note="Stages of a long operation, each with its state as shape plus word. The current or failed step carries aria-current. Step names may wrap; state words do not.">
      <div className="wb-surface wb-examples">
        <Example caption="running">
          <Steps aria-label="Import" steps={[
            { label: 'Read file', state: 'done' },
            { label: 'Validate geometry against OpenDRIVE 1.8', state: 'current' },
            { label: 'Write map', state: 'waiting' },
          ]} />
        </Example>
        <Example caption="failed">
          <Steps aria-label="Import" steps={[
            { label: 'Read file', state: 'done' },
            { label: 'Validate geometry against OpenDRIVE 1.8', state: 'failed' },
            { label: 'Write map', state: 'skipped' },
          ]} />
        </Example>
        <Example caption="complete">
          <Steps aria-label="Import" steps={[
            { label: 'Read file', state: 'done' },
            { label: 'Validate geometry against OpenDRIVE 1.8', state: 'done' },
            { label: 'Write map', state: 'done' },
          ]} />
        </Example>
      </div>
    </Block>
  );
}
