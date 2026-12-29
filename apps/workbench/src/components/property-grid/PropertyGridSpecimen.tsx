import { PropertyGrid, PropertyRow, QuantityField } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';
import { WIDTH } from '../quantity/QuantitySpecimen';

/** The Property grid block on the Components page. */
export function PropertyGridSpecimen() {
  return (
    <Block title="Property grid" id="property-grid" group="Text and values" note="Shared label | value | unit columns, with one fixed label width so separate grids line up. Read-only and editable quantities sit on the same tracks, so their digits and units share coordinates. Minus is U+2212; a missing value is an explicit dash. Words instead of quantities use data-values=&quot;text&quot; and start-align.">
      <div className="wb-surface" style={{ padding: 'var(--datum-space-12)', maxInlineSize: '24rem' }}>
        <PropertyGrid>
          <PropertyRow label="Road" value="road_0412" mono />
          <PropertyRow label="s" value="1 204.375" unit="m" />
          <PropertyRow label="t offset" value="−1.250" unit="m" />
          <PropertyRow label="Heading" value="87.5" unit="°" />
          <PropertyRow label="Elevation" unit="m" />
          <PropertyRow label="Lane width">
            <QuantityField label="Lane width" hideLabel def={WIDTH} value={3.5} />
          </PropertyRow>
        </PropertyGrid>
      </div>
    </Block>
  );
}
