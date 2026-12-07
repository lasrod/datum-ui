import { useState } from 'react';
import { Minus, Plus, Ruler, Search } from 'lucide-react';
import { Button, Checkbox, Field, Panel, ProgressBar, PropertyGrid, PropertyRow, QuantityField, QuantityRow, SegmentedControl, StatusBar, StatusBarSpacer, Subject, type QuantityDef } from '@assurance-forge/datum-react';
import { useCopy } from '../lib/copy';
import { Viewport } from '../lib/Viewport';

/** Fixture values: the point the map is centred on, and its camera. */
const LAT: QuantityDef = { unit: '°N', displayDecimals: 6, step: 0.0001 };
const LON: QuantityDef = { unit: '°E', displayDecimals: 6, step: 0.0001 };
const GROUND: QuantityDef = { unit: 'm', displayDecimals: 0, step: 1 };
const ALTITUDE: QuantityDef = { unit: 'm', displayDecimals: 0, min: 120, max: 900000, step: 10 };

/**
 * Full-bleed map with overlays. The rule that differs from the studio: overlay
 * panels sit on map imagery whose colours are unknown, so they are opaque
 * raised surfaces (overlay radius), never translucent — contrast is only
 * measured against DATUM surfaces.
 *
 * The readout uses the Studio's patterns on a different task: a subject, read-only
 * quantities on shared columns, and an editable one. A camera is not a document, so
 * nothing is pending here: the altitude commits at once.
 */
export function GeoViewerScreen() {
  const c = useCopy();
  const [quality, setQuality] = useState<'balanced' | 'high' | 'ultra'>('balanced');
  const [altitude, setAltitude] = useState(1240);
  return (
    <div className="scr-geo">
      <div className="scr-geo-map">
        <Viewport kind="map" label={c.mapLabel} />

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
              <SegmentedControl legend={c.quality} showLegend value={quality} onChange={setQuality}
                options={[{ value: 'balanced', label: c.qualities.balanced }, { value: 'high', label: c.qualities.high }, { value: 'ultra', label: c.qualities.ultra }]} />
            </div>
          </div>
        </Panel>

        <Panel title={<Subject name={c.markedArea} kind={c.area} />} level={2} className="scr-overlay scr-geo-readout">
          <div className="scr-geo-readout-body">
            <PropertyGrid>
              <QuantityRow label={c.lat} def={LAT} value={35.659482} />
              <QuantityRow label={c.lon} def={LON} value={139.700554} />
              <QuantityRow label={c.ground} def={GROUND} value={null} missingLabel={c.noValue} />
              <PropertyRow label={c.alt}>
                <QuantityField label={c.alt} hideLabel def={ALTITUDE} value={altitude} onCommit={(next) => { if (next !== null) setAltitude(next); }}
                  errorLabel={c.error} describeProblem={c.problems} />
              </PropertyRow>
            </PropertyGrid>
          </div>
        </Panel>

        <div className="scr-overlay scr-geo-tools" role="group" aria-label={c.mapTools}>
          <Button variant="ghost" iconOnly icon={<Plus />} aria-label={c.zoomIn} />
          <Button variant="ghost" iconOnly icon={<Minus />} aria-label={c.zoomOut} />
          <Button variant="ghost" iconOnly icon={<Ruler />} aria-label={c.measure} pressed />
        </div>
      </div>
      <StatusBar>
        <ProgressBar inline label={c.tiles} value={182} maxValue={240} valueLabel={c.tilesOf(182, 240)} longestValueLabel={c.tilesOf(240, 240)} />
        <StatusBarSpacer />
        <span>{c.mapNote}</span>
        <span>JST 14:20 · season 10-30</span>
        <span>© GSI Japan, PLATEAU, JAXA</span>
      </StatusBar>
    </div>
  );
}
