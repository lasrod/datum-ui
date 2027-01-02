// Values a product may take from content it did not write, where they are more than text (docs/threat-model.md,
// "Content from outside"). Text is hostileText.test.tsx, and addresses links.property.test.tsx.
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ExternalLink, QuantityField, Table, TimeSeriesChart } from './index';

const ESCAPE = '1rem;position:fixed;background:url(https://example.org/x)';

describe('a value from outside', () => {
  it('cannot undo what keeps an external link from its opener', () => {
    const record = { rel: 'opener', target: '_top', title: 'kept' };
    render(<ExternalLink href="https://example.org/" {...record}>Source</ExternalLink>);
    const link = screen.getByRole('link');
    expect([link.getAttribute('rel'), link.getAttribute('target'), link.title]).toEqual(['noopener noreferrer', '_blank', 'kept']);
  });

  it('cannot start a style of its own where a server writes the page', () => {
    const page = renderToString(<>
      <TimeSeriesChart title="Speed" series={[{ label: 'Ego' }]} height={ESCAPE} />
      <Table label="Cases" columns={[{ id: 'a', header: 'A', cell: () => '', width: ESCAPE }, { id: 'b', header: 'B', cell: () => '', minWidth: ESCAPE }]}
        rows={['r']} getRowId={(row) => row} selected={null} onSelect={() => {}} />
    </>);
    expect(page).toContain('--datum-table-columns');
    expect(page).not.toContain('position:fixed');
  });

  it('shows a draft with more decimals than a number can be written with', () => {
    const def = { unit: 'm', displayDecimals: 3, step: 1 };
    render(<QuantityField label="Start" def={def} value={1} draft={`0.${'0'.repeat(101)}`} onDraftChange={() => {}} />);
    expect(screen.getByLabelText<HTMLInputElement>(/Start/).value).toMatch(/^0\.0+$/);
  });
});
