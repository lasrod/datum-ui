import { Tabs } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** The Tabs block on the Components page. */
export function TabsSpecimen() {
  return (
    <Block title="Tabs" id="tabs" group="Layout and frame" note="Arrow keys move and select; one Tab stop. Selected tab shares the segmented control's block-end indicator edge.">
      <div className="wb-surface">
        <Tabs label="Bottom dock"
          items={[
            { value: 'diag', label: 'Diagnostics', panel: <p style={{ padding: 16, margin: 0 }}>Diagnostics panel</p> },
            { value: 'events', label: 'Events', panel: <p style={{ padding: 16, margin: 0 }}>Events panel</p> },
            { value: 'timeline', label: 'Timeline', panel: <p style={{ padding: 16, margin: 0 }}>Timeline panel</p> },
            { value: 'perf', label: 'Profiler', disabled: true, panel: null },
          ]} />
      </div>
    </Block>
  );
}
