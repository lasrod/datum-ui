// The header over a block: its words, and the code a product would write for it.
import type { Usage } from '../lib/exampleSettings';

export interface HeaderWords { block: string; view: string; overview: string; diagram: string; zoomOut: string; zoomIn: string; legend: string }

export const HEADER_WORDS: Record<'en' | 'ja', Record<'short' | 'long', HeaderWords>> = {
  en: {
    short: { block: 'Diagram', view: 'View', overview: 'Overview', diagram: 'Diagram', zoomOut: 'Zoom out', zoomIn: 'Zoom in', legend: 'Legend' },
    long: { block: 'Diagram', view: 'View', overview: 'Overview of the whole argument', diagram: 'Diagram of the open case', zoomOut: 'Zoom out one step', zoomIn: 'Zoom in one step', legend: 'Legend of symbols and colours' },
  },
  ja: {
    short: { block: '図', view: '表示', overview: '概要', diagram: '図', zoomOut: '縮小', zoomIn: '拡大', legend: '凡例' },
    long: { block: '図', view: '表示', overview: '議論全体の概要を表示', diagram: '開いているケースの図を表示', zoomOut: '一段階縮小する', zoomIn: '一段階拡大する', legend: '記号と色の凡例を表示' },
  },
};

export function headerUsage(w: HeaderWords, chosen: 'overview' | 'diagram'): Usage {
  const checked = (value: string) => (value === chosen ? ' checked' : '');
  return {
    react: `import { useState } from 'react';
import { Button, SegmentedControl, Toolbar, ToolbarGroup, ToolbarSpacer } from '@assurance-forge/datum-react';

export function CentreHeader() {
  const [view, setView] = useState('${chosen}');
  // As a Workspace's centreHeader. The toolbar's padding keeps its controls clear of the block's round corners.
  return (
    <Toolbar label="${w.block}">
      <SegmentedControl legend="${w.view}" value={view} onChange={setView}
        options={[{ value: 'overview', label: '${w.overview}' }, { value: 'diagram', label: '${w.diagram}' }]} />
      <ToolbarGroup>
        <Button>${w.zoomOut}</Button>
        <Button>${w.zoomIn}</Button>
      </ToolbarGroup>
      <ToolbarSpacer />
      <Button>${w.legend}</Button>
    </Toolbar>
  );
}`,
    html: `<div class="datum-toolbar" role="toolbar" aria-label="${w.block}">
  <fieldset class="datum-segmented-group" role="radiogroup">
    <legend class="datum-visually-hidden">${w.view}</legend>
    <div class="datum-segmented">
      <label><input type="radio" name="view" value="overview"${checked('overview')}><span>${w.overview}</span></label>
      <label><input type="radio" name="view" value="diagram"${checked('diagram')}><span>${w.diagram}</span></label>
    </div>
  </fieldset>
  <div class="datum-toolbar-group">
    <button type="button" class="datum-button">${w.zoomOut}</button>
    <button type="button" class="datum-button">${w.zoomIn}</button>
  </div>
  <div class="datum-toolbar-spacer"></div>
  <button type="button" class="datum-button">${w.legend}</button>
</div>`,
  };
}
