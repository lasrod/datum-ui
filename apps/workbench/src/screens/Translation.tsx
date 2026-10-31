import { useState } from 'react';
import { Check, FileText } from 'lucide-react';
import { Button, ListBox, Panel, PropertyGrid, PropertyRow, Status, StatusBar, StatusBarSpacer, Toolbar, ToolbarGroup, ToolbarSpacer, type Tone } from '@datum-ui/react';
import { useCopy } from '../lib/copy';

const SEGMENTS: Array<{ id: string; source: string; target: string; state: 'translated' | 'review' | 'empty' }> = [
  { id: '1', source: '車両は第2車線を走行し、交差点の手前で減速する。', target: 'The vehicle travels in lane 2 and decelerates before the intersection.', state: 'translated' },
  { id: '2', source: '歩行者は信号が青に変わった後に横断を開始する。', target: 'Pedestrians start crossing after the light turns green.', state: 'review' },
  { id: '3', source: '自車両の目標速度は時速50キロメートルとする。', target: '', state: 'empty' },
  { id: '4', source: '対向車線の車両は右折待ちで停止している。', target: 'Oncoming vehicles are stopped, waiting to turn right.', state: 'translated' },
];

/**
 * Document-style tool: the same parts as the studio, but prose density and a
 * reading layout. Related products should feel related without sharing an
 * inappropriate layout (DESIGN-SPEC §6).
 */
export function TranslationScreen() {
  const c = useCopy();
  const [file, setFile] = useState<string | null>('scenario');
  const tone: Record<string, { tone: Tone; label: string }> = {
    translated: { tone: 'success', label: c.translated },
    review: { tone: 'warning', label: c.needsReview },
    empty: { tone: 'neutral', label: c.untranslated },
  };
  return (
    <div className="scr-tl">
      <Toolbar label="Document" className="scr-tl-bar">
        <ToolbarGroup>
          <span className="datum-toolbar-label">Structured Translation Lab</span>
          <span>scenario_brief.md · JA → EN</span>
        </ToolbarGroup>
        <ToolbarSpacer />
        <ToolbarGroup>
          <Button>{c.save}</Button>
          <Button variant="primary" icon={<Check />}>{c.approve}</Button>
        </ToolbarGroup>
      </Toolbar>

      <Panel title={c.files} className="scr-tl-files">
        <ListBox label={c.files} value={file} onChange={setFile}
          items={[
            { value: 'scenario', label: 'scenario_brief.md', icon: <FileText />, meta: '3/4' },
            { value: 'safety', label: 'safety_case.md', icon: <FileText />, meta: '12/40' },
            { value: 'glossary', label: 'glossary.csv', icon: <FileText />, meta: '—' },
          ]} />
      </Panel>

      <section className="scr-tl-doc" aria-label="Segments">
        <table className="scr-tl-table">
          <thead>
            <tr><th scope="col">#</th><th scope="col">{c.source}</th><th scope="col">{c.target}</th><th scope="col">{c.status}</th></tr>
          </thead>
          <tbody>
            {SEGMENTS.map((s) => (
              <tr key={s.id}>
                <td className="datum-meta datum-num">{s.id}</td>
                <td lang="ja">{s.source}</td>
                <td>
                  <textarea className="datum-input scr-tl-target" aria-label={`${c.target} ${s.id}`} defaultValue={s.target} rows={2} />
                </td>
                <td><Status tone={tone[s.state]!.tone}>{tone[s.state]!.label}</Status></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Panel title={c.glossary} className="scr-tl-glossary">
        <div style={{ padding: 'var(--datum-space-12)' }}>
          <PropertyGrid>
            <PropertyRow label={<span lang="ja">自車両</span>} value="ego vehicle" />
            <PropertyRow label={<span lang="ja">車線</span>} value="lane" />
            <PropertyRow label={<span lang="ja">交差点</span>} value="intersection" />
            <PropertyRow label={<span lang="ja">右折待ち</span>} value="waiting to turn right" />
          </PropertyGrid>
        </div>
      </Panel>

      <StatusBar className="scr-tl-status">
        <span>3 / 4 {c.translated}</span>
        <StatusBarSpacer />
        <span>Model: claude-opus-5-5</span>
      </StatusBar>
    </div>
  );
}
