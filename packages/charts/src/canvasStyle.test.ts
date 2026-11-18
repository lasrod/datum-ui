import { describe, expect, it } from 'vitest';
import { parseLength, tokenProperty } from './canvasStyle';

describe('canvas style', () => {
  it('names a token by its custom property', () => {
    expect(tokenProperty('surface.canvas')).toBe('--datum-surface-canvas');
    expect(tokenProperty('type.control.size')).toBe('--datum-type-control-size');
    expect(tokenProperty('--datum-focus-ring')).toBe('--datum-focus-ring');
  });

  it('resolves a length in rem against the root size, so it follows the text size', () => {
    expect(parseLength('0.875rem', 16)).toBe(14);
    expect(parseLength('0.875rem', 20)).toBe(17.5);
    expect(parseLength('2px', 16)).toBe(2);
    expect(parseLength('1.5', 16)).toBe(1.5);
    expect(parseLength('calc(1rem + 2px)', 16)).toBeNull();
  });
});
