import { useState } from 'react';
import { Minus, Plus, Ruler, Search } from 'lucide-react';
import { Button, Checkbox, Field, Panel, ProgressBar, PropertyGrid, PropertyRow, SegmentedControl, StatusBar, StatusBarSpacer } from '@datum-ui/react';
import { useCopy } from '../lib/copy';
import { Viewport } from '../lib/Viewport';

/**
 * Full-bleed map with overlays. The rule that differs from the studio: overlay
 * panels sit on map imagery whose colours are unknown, so they are opaque
 * raised surfaces (overlay radius), never translucent — contrast is only
 * measured against DATUM surfaces.
 */
export function GeoViewerScreen() {
  const c = useCopy();
  const [quality, setQuality] = useState<'balanced' | 'high' | 'ultra'>('balanced');
  return (
    <div className="scr-geo">
      <div className="scr-geo-map">
        <Viewport kind="map" label="Map of Tokyo Bay area" />

        <div className="scr-overlay scr-geo-search">
          <Field label={c.searchPlace} hideLabel placeholder={c.searchPlace} />
          <Button variant="ghost" iconOnly icon={<Search />} aria-label={c.searchPlace} />
        </div>

        <Panel title={c.layers} className="scr-overlay scr-geo-layers">
          <div style={{ display: 'grid', padding: 'var(--datum-space-4) var(--datum-space-12) var(--datum-space-12)' }}>
            <Checkbox label={c.terrain} defaultChecked />
            <Checkbox label={c.buildings} defaultChecked />
            <Checkbox label={c.roads} defaultChecked />
            <Checkbox label={c.landCover} />
            <Checkbox label={c.nightLights} />
            <div style={{ paddingBlockStart: 'var(--datum-space-8)' }}>
              <SegmentedControl legend="Quality" showLegend value={quality} onChange={setQuality}
                options={[{ value: 'balanced', label: 'Balanced' }, { value: 'high', label: 'High' }, { value: 'ultra', label: 'Ultra' }]} />
            </div>
          </div>
        </Panel>

        <div className="scr-overlay scr-geo-readout">
          <PropertyGrid>
            <PropertyRow label="Lat" value="35.659 482" unit="°N" />
            <PropertyRow label="Lon" value="139.700 554" unit="°E" />
            <PropertyRow label="Alt" value="1 240" unit="m" />
            <PropertyRow label="Ground" unit="m" />
          </PropertyGrid>
        </div>

        <div className="scr-overlay scr-geo-tools" role="group" aria-label="Map tools">
          <Button variant="ghost" iconOnly icon={<Plus />} aria-label="Zoom in" />
          <Button variant="ghost" iconOnly icon={<Minus />} aria-label="Zoom out" />
          <Button variant="ghost" iconOnly icon={<Ruler />} aria-label={c.measure} pressed />
        </div>
      </div>
      <StatusBar>
        <ProgressBar inline label={c.tiles} value={182} maxValue={240} valueLabel={c.tilesOf(182, 240)} />
        <StatusBarSpacer />
        <span>JST 14:20 · season 10-30</span>
        <span>© GSI Japan, PLATEAU, JAXA</span>
      </StatusBar>
    </div>
  );
}
