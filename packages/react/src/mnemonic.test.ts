import { describe, expect, it } from 'vitest';
import { mnemonicCode, mnemonicDrawn, mnemonicKey, mnemonicOf } from './mnemonic';

const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

describe('mnemonic (#333)', () => {
  it('is one Latin letter or digit, upper case, matched by its physical key', () => {
    expect(mnemonicOf('f')).toBe('F');
    expect(mnemonicOf('ファ')).toBeUndefined();
    expect(mnemonicOf('FF')).toBeUndefined();
    expect(mnemonicCode('f')).toBe('KeyF');
    expect(mnemonicCode('1')).toBe('Digit1');
    expect(mnemonicCode('')).toBeUndefined();
  });

  it('is drawn after a label that does not start with it', () => {
    expect(mnemonicDrawn('ファイル', 'F')).toBe(true);
    expect(mnemonicDrawn('File', 'F')).toBe(false);
    expect(mnemonicDrawn('file', 'F')).toBe(false);
    expect(mnemonicDrawn('Ｆｉｌｅ', 'F')).toBe(false);
    expect(mnemonicDrawn('Element', 'L')).toBe(true);
    expect(mnemonicDrawn(undefined, 'F')).toBe(true);
    expect(mnemonicDrawn('ファイル', undefined)).toBe(false);
  });

  it('takes a key with Shift, and none with Ctrl, Alt or Meta, or in a composition', () => {
    expect(mnemonicKey(key({ key: 'f', code: 'KeyF' }))).toBe('KeyF');
    expect(mnemonicKey(key({ key: 'а', code: 'KeyF' }))).toBe('KeyF');
    expect(mnemonicKey(key({ key: 'F', code: 'KeyF', shiftKey: true }))).toBe('KeyF');
    expect(mnemonicKey(key({ key: 'f', code: 'KeyF', ctrlKey: true }))).toBeUndefined();
    expect(mnemonicKey(key({ key: 'f', code: 'KeyF', altKey: true }))).toBeUndefined();
    expect(mnemonicKey(key({ key: 'f', code: 'KeyF', metaKey: true }))).toBeUndefined();
    expect(mnemonicKey(key({ key: 'f', code: 'KeyF', isComposing: true }))).toBeUndefined();
    expect(mnemonicKey(key({ key: 'Process', code: 'KeyF', keyCode: 229 }))).toBeUndefined();
    expect(mnemonicKey(key({ key: 'Enter', code: 'Enter' }))).toBeUndefined();
  });
});
