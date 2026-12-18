import { render, screen } from '@testing-library/react';
import { Steps } from '../../index';

describe('Steps', () => {
  it('marks the current step and gives every state a word', () => {
    render(<Steps aria-label="Startup" steps={[{ label: 'Load', state: 'done' }, { label: 'Connect', state: 'current' }, { label: 'Compile', state: 'waiting' }]} />);
    const items = screen.getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('LoadDone');
    expect(items[2]).toHaveTextContent('CompileWaiting');
  });

  it('keeps two steps that share a name apart', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<Steps aria-label="Export" steps={[{ label: 'Upload', state: 'done' }, { label: 'Upload', state: 'current' }]} />);
    rerender(<Steps aria-label="Export" steps={[{ label: 'Upload', state: 'done' }, { label: 'Upload', state: 'done' }, { label: 'Check', state: 'current' }]} />);
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['UploadDone', 'UploadDone', 'CheckIn progress']);
    expect(errors.mock.calls.some((call) => String(call[0]).includes('same key'))).toBe(false);
    errors.mockRestore();
  });
});
