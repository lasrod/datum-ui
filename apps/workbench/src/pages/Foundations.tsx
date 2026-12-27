import { useContext } from 'react';
import { foundations, palettes, type SemanticToken, type ThemeName } from '@assurance-forge/datum-tokens';
import report from '@assurance-forge/datum-tokens/contrast-report.json';
import { Status } from '@assurance-forge/datum-react';
import { Block } from '../lib/specimen';
import { PaletteContext, ThemeContext } from '../lib/theme';

const ROLE_NOTES: Partial<Record<SemanticToken, string>> = {
  'line.divider': 'Decorative grouping only — never the sole boundary of a control.',
  'line.control': 'Boundary required to recognise a control (3:1).',
  'text.disabled': 'Inactive controls only; exempt from contrast, never for content.',
  'brand.mark': 'Identity. Not action, focus, selection or status.',
  'shadow.floating': 'Under a notice only, at a strength the component sets. Not for anchored overlays.',
  'focus.ring': 'Measured against the listed surfaces only.',
  'data.series-1': 'Not yet validated for charts.',
  'data.series-2': 'Not yet validated for charts.',
};

type ReportRecord = {
  foreground: string;
  background: string;
  required_ratio: number;
  measured_ratio: number;
  passes: boolean;
  intended_use: string;
};

export function FoundationsPage() {
  const theme = useContext(ThemeContext) as ThemeName;
  const palette = useContext(PaletteContext);
  const roles = palettes[palette][theme];
  const records = ((palette === 'moss' ? report.themes : report.palettes[palette]) as Record<ThemeName, ReportRecord[]>)[theme];
  const lowest = [...records].sort((a, b) => a.measured_ratio / a.required_ratio - b.measured_ratio / b.required_ratio).slice(0, 10);
  const spaces = Object.entries(foundations).filter(([k]) => k.startsWith('space.') && k !== 'space.0')
    .sort(([, a], [, b]) => parseFloat(a as string) - parseFloat(b as string));

  return (
    <div className="wb-page">
      <header lang="en">
        <h1 className="datum-heading">Foundations — {palette === 'moss' ? theme : `${palette}, ${theme}`}</h1>
        <p>
          Components consume semantic roles, never palette values. Values below are read from the generated
          token module, the same one WebGL viewports use.
        </p>
      </header>

      <Block title="Semantic colour roles" id="semantic-colour-roles" group="Colour">
        <div className="wb-surface wb-swatches">
          {(Object.keys(roles) as SemanticToken[]).map((role) => (
            <div key={role} className="wb-swatch">
              <div className="wb-swatch-chip" style={{ background: roles[role] }} />
              <div>
                <div className="datum-mono">{role}</div>
                <div className="datum-meta">
                  <span className="datum-mono">{roles[role]}</span>
                  {ROLE_NOTES[role] ? ` — ${ROLE_NOTES[role]}` : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Block>

      <Block title="Tightest contrast pairs" id="tightest-contrast-pairs" group="Colour" note={`${records.length} specified pairs, all passing. These are the ten with the least margin over their requirement — the ones to watch when a palette value changes. Passing pairs is not a full accessibility audit.`}>
        <div className="wb-surface">
          <table className="wb-table">
            <thead>
              <tr><th>Foreground</th><th>Background</th><th>Use</th><th>Ratio</th><th>Needs</th><th>Result</th></tr>
            </thead>
            <tbody>
              {lowest.map((r) => (
                <tr key={r.foreground + r.background}>
                  <td className="datum-mono">{r.foreground}</td>
                  <td className="datum-mono">{r.background}</td>
                  <td>{r.intended_use}</td>
                  <td className="wb-num">{r.measured_ratio.toFixed(2)}:1</td>
                  <td className="wb-num">{r.required_ratio}:1</td>
                  <td>{r.passes ? <Status tone="success">Pass</Status> : <Status tone="error">Fail</Status>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>

      <Block title="Type roles" id="type-roles" group="Type and space">
        <div className="wb-surface" style={{ padding: 'var(--datum-space-16)', display: 'grid', gap: 'var(--datum-space-12)' }}>
          {(['metadata', 'control', 'prose', 'heading', 'reading', 'hero'] as const).map((role) => (
            <div key={role} style={{ display: 'grid', gridTemplateColumns: '8rem 1fr', alignItems: 'baseline', gap: 'var(--datum-space-16)' }}>
              <span className="datum-meta datum-mono">
                {role} {foundations[`type.${role}.size`]}
              </span>
              <span style={{ fontSize: `var(--datum-type-${role}-size)`, lineHeight: `var(--datum-type-${role}-line-height)` }}>
                Lane 3 offset −1.250 m · 車線オフセット
              </span>
            </div>
          ))}
          <div style={{ display: 'grid', gridTemplateColumns: '8rem 1fr', gap: 'var(--datum-space-16)' }}>
            <span className="datum-meta datum-mono">mono</span>
            <span className="datum-mono">road_0412.lane[-1] · 35.659482, 139.700554</span>
          </div>
        </div>
      </Block>

      <Block title="Spacing — 4px module, 8px cadence" id="spacing" group="Type and space">
        <div className="wb-surface" style={{ padding: 'var(--datum-space-16)', display: 'grid', gap: 'var(--datum-space-8)' }}>
          {spaces.map(([name, value]) => (
            <div key={name} style={{ display: 'grid', gridTemplateColumns: '8rem 1fr', alignItems: 'center', gap: 'var(--datum-space-16)' }}>
              <span className="datum-meta datum-mono">{name} {value as string}</span>
              <div className="wb-space-bar" style={{ inlineSize: value as string }} />
            </div>
          ))}
        </div>
      </Block>

      <Block title="Geometry" id="geometry" group="Type and space">
        <div className="wb-row wb-surface">
          {(['structural', 'control', 'overlay'] as const).map((r) => (
            <div key={r} style={{ display: 'grid', gap: 'var(--datum-space-4)', justifyItems: 'center' }}>
              <div style={{ inlineSize: 64, blockSize: 40, border: '1px solid var(--datum-line-control)', borderRadius: `var(--datum-radius-${r})`, background: 'var(--datum-surface-raised)' }} />
              <span className="datum-meta">{r} {foundations[`radius.${r}`]}</span>
            </div>
          ))}
        </div>
      </Block>
    </div>
  );
}
