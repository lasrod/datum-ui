import { render, screen } from '@testing-library/react';
import { Button } from '../../index';

describe('Button', () => {
  it('lets its text wrap where asked to, and not by itself', () => {
    render(<><Button wrap>A long module name</Button><Button>Run</Button></>);
    // What the attribute draws is measured in the browser (button.checks.mjs).
    expect(screen.getByRole('button', { name: 'A long module name' })).toHaveAttribute('data-wrap');
    expect(screen.getByRole('button', { name: 'Run' })).not.toHaveAttribute('data-wrap');
  });

  it('keeps wrapping text in one element, whatever is in it, beside its icon', () => {
    render(<Button wrap icon={<svg />}>Module <b>Braking</b> of two</Button>);
    const button = screen.getByRole('button', { name: 'Module Braking of two' });
    expect([...button.childNodes].map((node) => node.nodeName.toLowerCase())).toEqual(['svg', 'span']);
  });
});
