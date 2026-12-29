import { RotateCcw, RotateCw } from 'lucide-react';
import { Button, Tooltip } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

/** The Tooltip block on the Components page. */
export function TooltipSpecimen() {
  return (
    <Block title="Tooltip" id="tooltip" group="Menus and overlays" note="Names or explains a control, on hover and on keyboard focus. Plain text only, and never the only route to something essential. Escape dismisses it. A target with no element, such as a term drawn on a canvas, has an AnchoredTooltip at a rectangle instead, timed by useAnchoredTooltip from what the product's hit test reports: see the defined terms in the diagram canvas above.">
      <div className="wb-surface wb-row">
        <Tooltip text="Undo"><Button variant="ghost" iconOnly icon={<RotateCcw />} aria-label="Undo" /></Tooltip>
        <Tooltip text="Redo"><Button variant="ghost" iconOnly icon={<RotateCw />} aria-label="Redo" unavailable reason="Nothing to redo" /></Tooltip>
        <span className="datum-tooltip wb-static-overlay">Static tooltip, with a longer explanation that wraps</span>
      </div>
    </Block>
  );
}
