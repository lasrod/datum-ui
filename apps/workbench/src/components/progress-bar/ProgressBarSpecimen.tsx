import { ProgressBar } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** The Progress bar's blocks on the Components page: "Progress bar" and "Inline progress on the frame". */
export function ProgressBarSpecimen() {
  return (
    <>
      <Block title="Progress bar" id="progress-bar" group="Status and data" note="The value is always text as well as a fill, so the track can stay quiet. Indeterminate travels (it stops with reduced motion) and still says what it is doing. Failed keeps the bar where it stopped, in the error colour, with a text-prefixed reason.">
        <div className="wb-surface wb-examples">
          <Example caption="started"><ProgressBar label="Loading road network" value={0} detail="Step 1 of 5 · road_0412.xodr" /></Example>
          <Example caption="partway"><ProgressBar label="Loading road network" value={45} detail="Step 3 of 5 · road_0412.xodr" /></Example>
          <Example caption="complete"><ProgressBar label="Loading road network" value={100} detail="Done" /></Example>
          <Example caption="steps as value"><ProgressBar label="Importing scenario" value={2} maxValue={5} valueLabel="2 of 5" /></Example>
          <Example caption="indeterminate"><ProgressBar label="Connecting to runtime" indeterminate detail="Waiting for port 7400" /></Example>
          <Example caption="failed"><ProgressBar label="Connecting to runtime" value={28} tone="error" detail="Error: Runtime did not answer within 10 s." /></Example>
          <Example caption="inline, on a panel"><ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" /></Example>
          <Example caption="inline indeterminate"><ProgressBar inline label="Tiles" indeterminate /></Example>
        </div>
      </Block>

      <Block title="Inline progress on the frame" id="progress-inline" group="Status and data" note="In a status bar the track is a 1px rail in the control-boundary colour and the fill is the 4px bar on it, because the block bar's track cannot be seen on the frame. A value that changes length reserves its longest text, so nothing beside it moves: the last two differ by a digit and end at the same place.">
        <div className="wb-frame wb-examples" data-inline-progress="">
          <Example caption="started"><ProgressBar inline label="Tiles" value={0} maxValue={240} valueLabel="0 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="partway"><ProgressBar inline label="Tiles" value={182} maxValue={240} valueLabel="182 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="complete"><ProgressBar inline label="Tiles" value={240} maxValue={240} valueLabel="240 of 240" longestValueLabel="240 of 240" /></Example>
          <Example caption="failed"><ProgressBar inline label="Tiles" value={28} tone="error" valueLabel="Error: 28%" /></Example>
          <Example caption="indeterminate"><ProgressBar inline label="Tiles" indeterminate /></Example>
          <Example caption="percentage"><ProgressBar inline label="Tiles" value={45} /></Example>
          <Example caption="reserved, 9 of 12"><ProgressBar inline label="Review R2" value={9} maxValue={12} valueLabel="9 of 12 checked" longestValueLabel="12 of 12 checked" /></Example>
          <Example caption="reserved, 10 of 12"><ProgressBar inline label="Review R2" value={10} maxValue={12} valueLabel="10 of 12 checked" longestValueLabel="12 of 12 checked" /></Example>
        </div>
      </Block>
    </>
  );
}
