import { useState } from 'react';
import { ChevronUp, PanelLeftOpen } from 'lucide-react';
import { Button, Rail, Splitter, ToolbarSpacer } from '@assurance-forge/datum-react';
import { Block } from '../../lib/specimen';

function SplitterDemo() {
  const [size, setSize] = useState(12);
  const [open, setOpen] = useState(true);
  return (
    <div className="wb-split-demo">
      {open ? (
        <>
          <div className="wb-split-pane" style={{ inlineSize: `${size}rem` }}>
            <span className="datum-meta">Panel: {Math.round(size)} rem</span>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </div>
          <Splitter label="Resize panel" orientation="vertical" value={size} min={8} max={24} onChange={setSize} onCollapse={() => setOpen(false)} onReset={() => setSize(12)} />
        </>
      ) : (
        <Rail label="Panels"><Button variant="ghost" icon={<PanelLeftOpen />} aria-expanded={false} onClick={() => setOpen(true)}>Panel</Button></Rail>
      )}
      <div className="wb-split-rest"><span className="datum-meta">Drag the grip, or focus it and use the arrow keys. Shift for bigger steps, Enter to close, double-click to reset. Drag well past the minimum and the panel closes.</span></div>
    </div>
  );
}

/** The Splitter and rail block on the Components page. */
export function SplitterAndRailSpecimen() {
  return (
    <Block title="Splitter and rail" note="A panel's seam is the 8px gap between two blocks on the frame. The splitter adds a hit area centred on it and an always-visible grip, so resizing is not found by hovering. A closed panel leaves a rail at the same edge, and all of it opens the panel again.">
      <div className="wb-surface"><SplitterDemo /></div>
      <div className="wb-surface wb-matrix wb-split-states" style={{ ['--cols' as string]: 5 }}>
        <span className="wb-matrix-head">default</span>
        <span className="wb-matrix-head">hover</span>
        <span className="wb-matrix-head">focus</span>
        <span className="wb-matrix-head">dragging</span>
        <span className="wb-matrix-head">letting go closes</span>
        <div className="wb-split-cell"><Splitter label="Default" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell" data-force="hover"><Splitter label="Hover" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell" data-force="focus"><Splitter label="Focus" orientation="vertical" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell"><div className="datum-splitter" data-orientation="vertical" data-dragging="" /></div>
        <div className="wb-split-cell"><div className="datum-splitter" data-orientation="vertical" data-dragging="" data-closing="" /></div>
        <div className="wb-split-cell"><Splitter label="Default horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell" data-force="hover"><Splitter label="Hover horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell" data-force="focus"><Splitter label="Focus horizontal" orientation="horizontal" value={1} min={0} max={2} onChange={() => {}} /></div>
        <div className="wb-split-cell"><div className="datum-splitter" data-orientation="horizontal" data-dragging="" /></div>
        <div className="wb-split-cell"><div className="datum-splitter" data-orientation="horizontal" data-dragging="" data-closing="" /></div>
      </div>
      <div className="wb-surface wb-row wb-rails">
        <Rail label="Vertical rail"><Button variant="ghost" icon={<PanelLeftOpen />} aria-expanded={false}>Outliner</Button></Rail>
        <Rail label="Horizontal rail" orientation="horizontal" style={{ flex: 1 }}>
          <Button variant="ghost" aria-expanded={false}>Telemetry</Button>
          <Button variant="ghost" aria-expanded={false}>Diagnostics (2)</Button>
          <ToolbarSpacer />
          <Button variant="ghost" iconOnly icon={<ChevronUp />} aria-label="Show dock" aria-expanded={false} />
        </Rail>
      </div>
    </Block>
  );
}
