import { describe, expect, it, vi } from 'vitest';
import {
  createQuantityController,
  describeQuantityProblem,
  editText,
  formatNumber,
  formatQuantity,
  inputModeFor,
  parseQuantity,
  quantityProblem,
  stepQuantity,
  toQuantityValue,
  type QuantityDef,
  type QuantityValue,
} from './index';
import { exactText } from './format';
import { typedDigits } from './parse';

const metres: QuantityDef = { unit: 'm', displayDecimals: 3, min: -6, max: 6, step: 0.1 };
const open: QuantityDef = { unit: 'm', displayDecimals: 3, step: 1 };
const speed: QuantityDef = { unit: 'km/h', displayDecimals: 0, min: 0, max: 130, step: 1 };
const heading: QuantityDef = { unit: '°', displayDecimals: 1, min: 0, max: 360, wrap: true, step: 1 };

const value = (text: string, def: QuantityDef = open) => {
  const parsed = parseQuantity(text, def);
  return parsed.kind === 'value' ? parsed.value : parsed.kind === 'rejected' ? parsed.code : parsed.kind;
};

describe('parsing', () => {
  it.each([
    ['1.', 1], ['.5', 0.5], ['-.5', -0.5], ['+1', 1], ['007', 7], ['-1.250', -1.25], ['0', 0],
  ])('reads %s as a value', (text, expected) => expect(value(text)).toBe(expected));

  it.each([
    ['１２．５', 12.5], ['−1.250', -1.25], ['ー1.25', -1.25], ['－1.25', -1.25], ['1 204.375', 1204.375],
    ['1 204.375', 1204.375], ['1 204', 1204], ['-1.250 m', -1.25], ['1.250m', 1.25], ['12。5', 12.5],
    ['​1.5﻿', 1.5], ['1　204', 1204],
  ])('accepts the IME and pasted form %s', (text, expected) => expect(value(text)).toBe(expected));

  it.each(['', '-', '+', '.', '-.', '1 2', '1 20', '12 34', ' '])('treats %j as a prefix, not an error', (text) => {
    expect(value(text)).toBe('incomplete');
  });

  it.each(['1,5', '1,204', '1,204.5', '１，５', '1、5'])('refuses the ambiguous comma in %s', (text) => {
    expect(value(text)).toBe('comma');
  });

  it.each(['1e3', '0x10', '0b1', 'Infinity', 'NaN', '∞', '1 2345', '1 2 3', '1.2.3', '--1', '1-', '(1)', '一二三', '—'])(
    'refuses %s as not a number',
    (text) => expect(value(text)).toBe('number'),
  );

  it('refuses another unit rather than converting it', () => {
    expect(value('12 km', metres)).toBe('unit');
    expect(value('12 km/h', speed)).toBe(12);
  });

  it('turns negative zero into zero', () => {
    expect(Object.is(value('-0'), 0)).toBe(true);
    expect(Object.is(value('-0.000'), 0)).toBe(true);
  });

  it('refuses digits a double cannot hold, instead of rounding them', () => {
    expect(value('1204.375123456789')).toBe('precision');
    expect(value('1204.37512345678')).toBe(1204.37512345678);
    expect(value('000000000000000000001.5')).toBe(1.5);
  });
});

describe('formatting', () => {
  it('uses a real minus, thin-space groups and fixed decimals', () => {
    expect(formatNumber(-1234567.5, 2)).toBe('−1 234 567.50');
    expect(formatNumber(999, 0)).toBe('999');
  });

  it('never shows a negative zero', () => {
    expect(formatNumber(-0.0001, 3)).toBe('0.000');
  });

  it('wraps display rounding on a circle', () => {
    expect(formatQuantity(359.96, heading)).toBe('0.0');
    expect(formatQuantity(359.94, heading)).toBe('359.9');
  });

  it('keeps every stored digit for editing', () => {
    expect(editText(1204.37512, 3)).toBe('1204.37512');
    expect(editText(1.5, 3)).toBe('1.500');
    expect(editText(50, 0)).toBe('50');
    expect(editText(0.0000001, 0)).toBe('0.0000001');
  });
});

describe('exact text', () => {
  it('expands an exponent without rounding, so the text reads back as the same double', () => {
    for (const [stored, text] of [
      [1.23456789012345e-7, '0.000000123456789012345'],
      [-1.5e-7, '-0.00000015'],
      [1.5e21, '1500000000000000000000'],
      [-1e21, '-1000000000000000000000'],
    ] as const) {
      expect(editText(stored, 0)).toBe(text);
      expect(Number(text)).toBe(stored);
    }
  });
});

describe('owner-governed fields', () => {
  const above: QuantityDef = { unit: 'm', displayDecimals: 1, min: 0, minExclusive: true, step: 0.5 };
  const symbol = (text: string) => text.startsWith('$') || /^\d+e\d+$/.test(text);

  it('refuses an exclusive minimum, and says so', () => {
    expect(quantityProblem('0', above)).toMatchObject({ code: 'above' });
    expect(quantityProblem('-1', above)).toMatchObject({ code: 'above' });
    expect(quantityProblem('0.1', above)).toBeNull();
    expect(describeQuantityProblem(quantityProblem('0', above)!)).toBe('Enter more than 0.0 m.');
  });

  it('never steps onto an exclusive minimum', () => {
    expect(stepQuantity('0.5', -1, above)).toBeNull();
    expect(stepQuantity('0.7', -1, above)).toBe('0.2');
    expect(stepQuantity('0', 1, above)).toBeNull();
  });

  function field(start: QuantityValue, extra: { commitSteps?: boolean; refuse?: (value: number | null, text: string | null) => string | void } = {}) {
    const state = { value: start };
    const onCommit = vi.fn((next: number | null, text: string | null) => {
      const reason = extra.refuse?.(next, text);
      if (!reason) state.value = next === null && text !== null ? { state: 'text', text } : toQuantityValue(next);
      return reason;
    });
    const controller = createQuantityController({ read: () => ({ def: above, value: state.value, acceptText: symbol, commitSteps: extra.commitSteps }), onCommit });
    return { controller, onCommit, state };
  }

  it('holds text the grammar refuses, verbatim', () => {
    const { controller, onCommit } = field({ state: 'text', text: '$Top' });
    expect(controller.view().text).toBe('$Top');
    controller.focus();
    expect(controller.view()).toMatchObject({ text: '$Top', problem: null, valueNow: undefined });
    expect(controller.keyDown({ key: 'ArrowUp' })).toBe(true);
    expect(controller.view().text).toBe('$Top');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits accepted text as text, a number with its typed digits, and clearing as nulls', () => {
    const { controller, onCommit } = field({ state: 'value', value: 1 });
    controller.focus();
    controller.input(' $Top ');
    controller.keyDown({ key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith(null, '$Top');
    controller.input('1e1');
    controller.keyDown({ key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith(null, '1e1');
    controller.input('2.50');
    controller.keyDown({ key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith(2.5, '2.50');
    expect(controller.view().problem).toBeNull();
    expect(onCommit).toHaveBeenCalledTimes(3);
  });

  it('still refuses what the owner does not accept', () => {
    const { controller, onCommit } = field({ state: 'value', value: 1 });
    controller.focus();
    controller.input('abc');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(controller.view().problem).toMatchObject({ code: 'number' });
  });

  it('follows a text value that changes under focus', () => {
    const { controller, state } = field({ state: 'text', text: '$Top' });
    controller.focus();
    state.value = { state: 'text', text: '$Low' };
    expect(controller.view().text).toBe('$Low');
  });

  it('keeps an entry the owner refuses, with the reason, until it changes', () => {
    const { controller, state } = field({ state: 'value', value: 1 }, { refuse: () => 'Overlaps the next lane.' });
    controller.focus();
    controller.input('2');
    controller.keyDown({ key: 'Enter' });
    expect(controller.view()).toMatchObject({ text: '2', problem: { code: 'owner', message: 'Overlaps the next lane.' } });
    controller.blur();
    expect(controller.view()).toMatchObject({ text: '2.0', problem: { code: 'owner' } });
    expect(state.value).toEqual({ state: 'value', value: 1 });
    controller.focus();
    controller.input('3');
    expect(controller.view().problem).toBeNull();
  });

  it('reaches the stored value from a refused entry with Escape', () => {
    const { controller, onCommit } = field({ state: 'value', value: 1 }, { refuse: () => 'No.' });
    controller.focus();
    controller.input('2');
    controller.blur();
    controller.focus();
    expect(controller.keyDown({ key: 'Escape' })).toBe(true);
    expect(controller.view()).toMatchObject({ text: '1.0', problem: null });
    expect(controller.keyDown({ key: 'Escape' })).toBe(false);
    controller.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(controller.view().text).toBe('1.0');
  });

  it('keeps the reason when Escape restores a refused entry', () => {
    const { controller } = field({ state: 'value', value: 1 }, { refuse: () => 'No.' });
    controller.focus();
    controller.input('2');
    controller.blur();
    controller.focus();
    controller.input('3');
    expect(controller.view().problem).toBeNull();
    expect(controller.keyDown({ key: 'Escape' })).toBe(true);
    expect(controller.view()).toMatchObject({ text: '2', problem: { code: 'owner', message: 'No.' } });
  });

  it('neither edits nor commits an unavailable value, even one that arrives under focus', () => {
    const { controller, onCommit, state } = field({ state: 'unavailable', reason: 'Not loaded.' });
    controller.focus();
    controller.input('3');
    expect(controller.keyDown({ key: 'ArrowUp' })).toBe(false);
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(controller.view()).toMatchObject({ text: '', editable: false });
    state.value = { state: 'value', value: 1 };
    controller.focus();
    controller.input('3');
    state.value = { state: 'unavailable' };
    expect(controller.view().editable).toBe(false);
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('shows an outside refusal, and lets a problem in the text speak first', () => {
    let error: string | undefined = 'Overlaps the next lane.';
    const value: QuantityValue = { state: 'value', value: 1 };
    const controller = createQuantityController({ read: () => ({ def: above, value, error }), onDraft: () => {} });
    expect(controller.view().problem).toMatchObject({ code: 'owner', message: error });
    controller.focus();
    controller.input('1,5');
    expect(controller.view().problem).toMatchObject({ code: 'comma' });
    error = undefined;
    controller.input('2');
    expect(controller.view().problem).toBeNull();
  });

  it('holds arrow steps for one commit', () => {
    const { controller, onCommit } = field({ state: 'value', value: 1 }, { commitSteps: false });
    controller.focus();
    controller.keyDown({ key: 'ArrowUp' });
    controller.keyDown({ key: 'ArrowUp' });
    expect(onCommit).not.toHaveBeenCalled();
    expect(controller.view().text).toBe('2.0');
    controller.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenLastCalledWith(2, '2.0');
  });

  it('returns to the opening text from held steps', () => {
    const { controller, onCommit } = field({ state: 'value', value: 1 }, { commitSteps: false });
    controller.focus();
    controller.keyDown({ key: 'ArrowUp' });
    controller.keyDown({ key: 'Escape' });
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
  });
});

describe('the keypad', () => {
  it('asks for digits only for a whole, unsigned quantity', () => {
    expect(inputModeFor(speed)).toBe('numeric');
    expect(inputModeFor(metres)).toBe('text');
    expect(inputModeFor({ displayDecimals: 2, min: 2, step: 0.1 })).toBe('text');
  });
});

describe('stepping', () => {
  it('uses decimal arithmetic', () => {
    expect(stepQuantity('0.2', 1, metres)).toBe('0.300');
    expect(stepQuantity('0.1', -1, metres)).toBe('0.000');
  });

  it('keeps sub-display digits rather than snapping', () => {
    expect(stepQuantity('1.25012', 1, metres)).toBe('1.35012');
  });

  it('stops at a linear bound', () => {
    expect(stepQuantity('5.95', 1, metres)).toBe('6.000');
    expect(stepQuantity('6', 1, metres)).toBe('6.000');
    expect(stepQuantity('129', 1, speed, 1)).toBe('130');
  });

  it('wraps a circular quantity', () => {
    expect(stepQuantity('359.5', 1, heading)).toBe('0.5');
    expect(stepQuantity('0.5', -1, heading)).toBe('359.5');
    expect(stepQuantity('355', 1, heading, 1)).toBe('5.0');
  });

  it('scales by a power of ten', () => {
    expect(stepQuantity('1.000', 1, metres, 1)).toBe('2.000');
    expect(stepQuantity('1.000', 1, metres, -1)).toBe('1.010');
  });

  it('reaches a bound finer than the step or the text', () => {
    const fine: QuantityDef = { unit: 'm', displayDecimals: 1, min: 0.05, max: 0.95, step: 0.1 };
    expect(stepQuantity('0.1', -1, fine)).toBe('0.05');
    expect(stepQuantity('0.9', 1, fine)).toBe('0.95');
    expect(stepQuantity('0.5', 1, fine)).toBe('0.6');
  });

  it('does nothing from invalid or out-of-range text', () => {
    expect(stepQuantity('abc', 1, metres)).toBeNull();
    expect(stepQuantity('', 1, metres)).toBeNull();
    expect(stepQuantity('7', -1, metres)).toBeNull();
    expect(stepQuantity('360', 1, heading)).toBeNull();
  });
});

describe('problems', () => {
  it('keeps prefixes and bounds quiet, and speaks at once when typing cannot help', () => {
    expect(quantityProblem('', metres)).toMatchObject({ code: 'required', quiet: true });
    expect(quantityProblem('-', metres)).toMatchObject({ code: 'number', quiet: true });
    expect(quantityProblem('7', metres)).toMatchObject({ code: 'max', quiet: true });
    expect(quantityProblem('1,5', metres)).toMatchObject({ code: 'comma', quiet: false });
    expect(quantityProblem('1e3', metres)).toMatchObject({ code: 'number', quiet: false });
  });

  it('checks the exact value, not what it would display as', () => {
    expect(quantityProblem('6.0000001', metres)).toMatchObject({ code: 'max' });
  });

  it('refuses a typed value outside a wrapping range rather than storing another number', () => {
    expect(quantityProblem('360', heading)).toMatchObject({ code: 'range' });
    expect(quantityProblem('400', heading)).toMatchObject({ code: 'range' });
    expect(quantityProblem('-92.5', heading)).toMatchObject({ code: 'range' });
    expect(quantityProblem('359.9', heading)).toBeNull();
  });

  it('states a bound exactly, so a message never names a value that is refused', () => {
    const fine: QuantityDef = { unit: 'm', displayDecimals: 1, min: 0.14, max: 0.96, step: 0.1 };
    const say = (text: string, def: QuantityDef) => describeQuantityProblem(quantityProblem(text, def)!);
    expect(say('0.1', fine)).toBe('Enter 0.14 m or more.');
    expect(say('1', fine)).toBe('Enter 0.96 m or less.');
    expect(say('1', { ...fine, wrap: true })).toBe('Enter 0.14 m or more, and below 0.96 m.');
    expect(say('7', metres)).toBe('Enter 6.000 m or less.');
  });

  it('lets an optional quantity be cleared', () => {
    expect(quantityProblem('', { ...metres, required: false })).toBeNull();
  });
});

/** A pending-mode field around a stored value, as the owner would hold it. */
function pendingField(start: number, def = metres) {
  let draft: string | undefined;
  const value: QuantityValue = { state: 'value', value: start };
  const onEnter = vi.fn();
  const controller = createQuantityController({
    read: () => ({ def, value, draft }),
    onDraft: (text) => { draft = text; },
    onEnter,
  });
  return { controller, onEnter, draft: () => draft };
}

describe('the controller, pending mode', () => {
  it('leaves a stored value alone when it cannot be typed', () => {
    const { controller, draft } = pendingField(0.1 + 0.2, open);
    controller.focus();
    expect(controller.view().text).toBe('0.30000000000000004');
    expect(controller.view().problem).toBeNull();
    controller.keyDown({ key: 'Enter' });
    expect(controller.view().problem).toBeNull();
    controller.blur();
    expect(draft()).toBeUndefined();
    expect(controller.view().problem).toBeNull();
  });

  it('keeps saying mixed until a value is entered', () => {
    const value: QuantityValue = { state: 'mixed' };
    const controller = createQuantityController({ read: () => ({ def: metres, value }), onDraft: () => {} });
    controller.focus();
    expect(controller.view().mixed).toBe(true);
    controller.input('3');
    expect(controller.view().mixed).toBe(false);
    controller.input('');
    expect(controller.view().mixed).toBe(true);
  });

  it('rests in display form and opens plain', () => {
    const { controller } = pendingField(-1.25);
    expect(controller.view().text).toBe('−1.250');
    controller.focus();
    expect(controller.view().text).toBe('-1.250');
    controller.blur();
    expect(controller.view().text).toBe('−1.250');
  });

  it('never rewrites intermediate text while focused', () => {
    const { controller } = pendingField(1);
    controller.focus();
    for (const text of ['', '-', '-.', '-.5', '-.50', '-.50 ']) {
      controller.input(text);
      expect(controller.view().text).toBe(text);
    }
  });

  it('holds no draft when the value returns to what is stored', () => {
    const { controller, draft } = pendingField(1.25);
    controller.focus();
    controller.input('2');
    expect(draft()).toBe('2');
    controller.input('1.2500');
    expect(draft()).toBeUndefined();
  });

  it('does not touch stored precision by looking at it', () => {
    const { controller, draft } = pendingField(1.25012);
    expect(controller.view().text).toBe('1.250');
    controller.focus();
    expect(controller.view().text).toBe('1.25012');
    expect(controller.takeSelectRequest()).toBe(true);
    controller.blur();
    expect(draft()).toBeUndefined();
    expect(controller.view().text).toBe('1.250');
  });

  it('steps from the stored value, not from what is displayed', () => {
    const { controller, draft } = pendingField(1.25012);
    controller.focus();
    controller.keyDown({ key: 'ArrowUp' });
    expect(draft()).toBe('1.35012');
  });

  it('holds quiet problems until blur or Enter, and clears as soon as the text is valid', () => {
    const { controller, onEnter } = pendingField(1);
    controller.focus();
    controller.input('7');
    expect(controller.view().problem).toBeNull();
    controller.keyDown({ key: 'Enter' });
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(controller.view().problem).toMatchObject({ code: 'max' });
    controller.input('5');
    expect(controller.view().problem).toBeNull();
    controller.input('7');
    expect(controller.view().problem).toBeNull();
    controller.blur();
    expect(controller.view().problem).toMatchObject({ code: 'max' });
  });

  it('shows a rejected entry at once', () => {
    const { controller } = pendingField(1);
    controller.focus();
    controller.input('1,5');
    expect(controller.view().problem).toMatchObject({ code: 'comma' });
  });

  it('normalises a valid draft on blur, and leaves an invalid one as typed', () => {
    const { controller, draft } = pendingField(1);
    controller.focus();
    controller.input('２．５');
    controller.blur();
    expect(draft()).toBe('2.5');
    expect(controller.view().text).toBe('2.500');
    controller.focus();
    controller.input('abc');
    controller.blur();
    expect(draft()).toBe('abc');
    expect(controller.view().text).toBe('abc');
  });

  it('keeps digits typed beyond the display precision', () => {
    const { controller, draft } = pendingField(1);
    controller.focus();
    controller.input('2.12345');
    controller.blur();
    expect(draft()).toBe('2.12345');
    expect(controller.view().text).toBe('2.12345');
  });

  it('returns to the text at focus on Escape, then lets the key go', () => {
    const { controller, draft } = pendingField(1);
    controller.focus();
    controller.input('2');
    expect(controller.keyDown({ key: 'Escape' })).toBe(true);
    expect(controller.view().text).toBe('1.000');
    expect(draft()).toBeUndefined();
    expect(controller.keyDown({ key: 'Escape' })).toBe(false);
  });

  it('keeps a problem on show when focus returns to the entry', () => {
    const { controller } = pendingField(1);
    controller.focus();
    controller.input('7');
    controller.blur();
    controller.focus();
    expect(controller.view().problem).toMatchObject({ code: 'max' });
    controller.input('2');
    expect(controller.view().problem).toBeNull();
  });

  it('does not go back past a commit on Escape', () => {
    let draft: string | undefined;
    let value: QuantityValue = { state: 'value', value: 50 };
    const controller = createQuantityController({
      read: () => ({ def: speed, value, draft }),
      onDraft: (text) => { draft = text; },
      onEnter: () => { value = { state: 'value', value: 55 }; draft = undefined; },
    });
    controller.focus();
    controller.input('55');
    controller.keyDown({ key: 'Enter' });
    controller.keyDown({ key: 'ArrowUp' });
    expect(controller.keyDown({ key: 'Escape' })).toBe(true);
    expect(controller.view().text).toBe('55');
    expect(draft).toBeUndefined();
    controller.blur();
    expect(draft).toBeUndefined();
  });

  it('follows the stored value while focused, when an Undo arrives from the field', () => {
    let value: QuantityValue = { state: 'value', value: 11 };
    const controller = createQuantityController({ read: () => ({ def: speed, value }), onDraft: () => {} });
    controller.focus();
    expect(controller.view().text).toBe('11');
    value = { state: 'value', value: 25 };
    expect(controller.view().text).toBe('25');
  });

  it('never replaces a draft when the stored value changes', () => {
    let value: QuantityValue = { state: 'value', value: 11 };
    let draft: string | undefined;
    const controller = createQuantityController({ read: () => ({ def: speed, value, draft }), onDraft: (text) => { draft = text; } });
    controller.focus();
    controller.input('30');
    value = { state: 'value', value: 25 };
    expect(controller.view().text).toBe('30');
  });

  it('reports no value on the scale for an out-of-range entry', () => {
    const { controller } = pendingField(1);
    controller.focus();
    controller.input('7');
    expect(controller.view().valueNow).toBeUndefined();
  });

  it('ignores Enter and stepping during an IME composition', () => {
    const { controller, onEnter, draft } = pendingField(1);
    controller.focus();
    controller.compositionStart();
    controller.input('１２');
    expect(draft()).toBeUndefined();
    expect(controller.keyDown({ key: 'Enter' })).toBe(false);
    expect(controller.keyDown({ key: 'ArrowUp' })).toBe(false);
    expect(onEnter).not.toHaveBeenCalled();
    controller.compositionEnd('１２');
    expect(controller.keyDown({ key: 'Enter', isComposing: true })).toBe(false);
    expect(controller.keyDown({ key: 'Enter', keyCode: 229 })).toBe(false);
    expect(draft()).toBe('１２');
  });

  it('does nothing when stepping a missing or mixed value', () => {
    for (const state of ['missing', 'mixed'] as const) {
      const value: QuantityValue = { state };
      const onDraft = vi.fn();
      const controller = createQuantityController({ read: () => ({ def: metres, value }), onDraft });
      controller.focus();
      expect(controller.keyDown({ key: 'ArrowUp' })).toBe(true);
      expect(onDraft).not.toHaveBeenCalled();
    }
  });

  it('reports the value being typed for assistive technology', () => {
    const { controller } = pendingField(1);
    expect(controller.view().valueNow).toBe(1);
    controller.focus();
    controller.input('2.5');
    expect(controller.view().valueNow).toBe(2.5);
    controller.input('-');
    expect(controller.view().valueNow).toBeUndefined();
  });
});

describe('the controller, immediate mode', () => {
  function immediate(start: number | null, def = metres) {
    let value: QuantityValue = start === null ? { state: 'missing' } : { state: 'value', value: start };
    const onCommit = vi.fn((next: number | null) => {
      value = next === null ? { state: 'missing' } : { state: 'value', value: next };
    });
    return { controller: createQuantityController({ read: () => ({ def, value }), onCommit }), onCommit };
  }

  it('commits a changed valid value on blur and on Enter', () => {
    const { controller, onCommit } = immediate(1);
    controller.focus();
    controller.input('2');
    controller.keyDown({ key: 'Enter' });
    expect(onCommit).toHaveBeenLastCalledWith(2, '2');
    controller.input('3');
    controller.blur();
    expect(onCommit).toHaveBeenLastCalledWith(3, '3');
    expect(onCommit).toHaveBeenCalledTimes(2);
  });

  it('commits nothing for no change, or for an invalid entry', () => {
    const { controller, onCommit } = immediate(1);
    controller.focus();
    controller.blur();
    controller.focus();
    controller.input('9');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('makes no entry from focus and blur alone, whatever is stored', () => {
    for (const [start, def] of [[null, metres], [9, metres], [0.1 + 0.2, open], [1.23456789012345e-7, open]] as const) {
      const { controller, onCommit } = immediate(start, def);
      const resting = controller.view().text;
      controller.focus();
      expect(controller.view().problem).toBeNull();
      controller.blur();
      expect(onCommit).not.toHaveBeenCalled();
      expect(controller.view().problem).toBeNull();
      expect(controller.view().text).toBe(resting);
    }
  });

  it('follows an outside update while empty and untouched', () => {
    let value: QuantityValue = { state: 'missing' };
    const onCommit = vi.fn();
    const controller = createQuantityController({ read: () => ({ def: { ...open, required: false }, value }), onCommit });
    controller.focus();
    value = { state: 'value', value: 12 };
    expect(controller.view().text).toBe('12.000');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('still refuses clearing a required value', () => {
    const { controller, onCommit } = immediate(1);
    controller.focus();
    controller.input('');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(controller.view().problem).toMatchObject({ code: 'required' });
  });

  it('keeps a refused entry on show, rather than discarding it', () => {
    const { controller, onCommit } = immediate(1);
    controller.focus();
    controller.input('9');
    controller.blur();
    expect(onCommit).not.toHaveBeenCalled();
    expect(controller.view().text).toBe('9');
    expect(controller.view().problem).toMatchObject({ code: 'max' });
    controller.focus();
    expect(controller.view().text).toBe('9');
    controller.input('2');
    controller.blur();
    expect(onCommit).toHaveBeenLastCalledWith(2, '2');
    expect(controller.view().problem).toBeNull();
    expect(controller.view().text).toBe('2.000');
  });

  it('commits each arrow step', () => {
    const { controller, onCommit } = immediate(1);
    controller.focus();
    controller.keyDown({ key: 'ArrowUp' });
    controller.keyDown({ key: 'ArrowUp' });
    expect(onCommit).toHaveBeenLastCalledWith(1.2, '1.200');
  });

  it('clears an optional quantity to missing', () => {
    const { controller, onCommit } = immediate(1, { ...metres, required: false });
    controller.focus();
    controller.input('');
    controller.blur();
    expect(onCommit).toHaveBeenLastCalledWith(null, null);
  });
});

describe('whole quantities (#172)', () => {
  const count: QuantityDef = { unit: '', displayDecimals: 0, min: 1, max: 500, step: 1, integer: true };

  it('refuses a fraction at once, and takes a whole value however it is written', () => {
    expect(quantityProblem('12.5', count)).toEqual({ code: 'integer', quiet: false });
    expect(quantityProblem('0.5', count)).toEqual({ code: 'integer', quiet: false });
    for (const text of ['12', '12.', '12.0', '1２']) expect(quantityProblem(text, count)).toBeNull();
    expect(quantityProblem('501', count)).toMatchObject({ code: 'max' });
    // A decimal is refused only where it is asked for.
    expect(quantityProblem('12.5', { ...count, integer: undefined })).toBeNull();
  });

  it('says whole number, not a decimal or a point, for anything that is not one', () => {
    expect(quantityProblem('abc', count)).toEqual({ code: 'integer', quiet: false });
    expect(quantityProblem('1,204', count)).toEqual({ code: 'integer', quiet: false });
    expect(quantityProblem('-', count)).toEqual({ code: 'integer', quiet: true });
    expect(describeQuantityProblem({ code: 'integer', quiet: false })).toBe('Enter a whole number, such as 12.');
  });

  it('steps by whole numbers, never less than one', () => {
    expect(stepQuantity('12', 1, count, -1)).toBe('13');
    expect(stepQuantity('12', -1, { ...count, step: 25 }, -1)).toBe('10');
    expect(stepQuantity('12', 1, count, 1)).toBe('22');
    expect(stepQuantity('12.0', 1, count)).toBe('13');
    expect(stepQuantity('12.5', 1, count)).toBeNull();
    // It stops on the last whole value inside a fractional bound.
    expect(stepQuantity('2', -1, { ...count, min: 0.5, step: 5 })).toBe('1');
    expect(stepQuantity('2', 1, { ...count, max: 3.5, step: 5 })).toBe('3');
  });

  it('commits whole digits', () => {
    const onCommit = vi.fn();
    const controller = createQuantityController({ read: () => ({ def: count, value: toQuantityValue(20) }), onCommit });
    controller.focus();
    controller.input('12.0');
    controller.keyDown({ key: 'Enter' });
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(12, '12');
    expect(typedDigits('.0', count)).toBe('0');
    expect(typedDigits('100', count)).toBe('100');
  });

  it('asks for digits', () => {
    expect(inputModeFor(count)).toBe('numeric');
    expect(inputModeFor({ ...count, min: undefined })).toBe('text');
  });

  it('says a bound with no unit without a gap, and asks for no unit', () => {
    expect(describeQuantityProblem(quantityProblem('501', count)!)).toBe('Enter 500 or less.');
    expect(describeQuantityProblem(quantityProblem('12 km', { ...count, integer: undefined })!)).toBe('Enter a number without a unit.');
  });
});

describe('text longer than any number', () => {
  const def = { unit: 'm', displayDecimals: 3, step: 0.1 };

  it('is refused at once, not after seconds', () => {
    const started = performance.now();
    expect(parseQuantity(`${'1'.repeat(40_000)}!`, def)).toEqual({ kind: 'rejected', code: 'number' });
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('is refused before it is normalised, which is slow for many combining marks', () => {
    const marks = `1${'\u0301\u0323'.repeat(40_000)}`;
    const started = performance.now();
    expect(parseQuantity(marks, def)).toEqual({ kind: 'rejected', code: 'number' });
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('does not count the space around a number', () => {
    expect(parseQuantity(`${' '.repeat(2000)}12.5${' '.repeat(2000)}`, def)).toMatchObject({ kind: 'value', value: 12.5 });
  });

  it('does not refuse the longest text a stored value has', () => {
    expect(parseQuantity(exactText(Number.MIN_VALUE), def)).toMatchObject({ kind: 'value', value: Number.MIN_VALUE });
  });

  it('shows more decimals than a number can be written with', () => {
    expect(formatNumber(0, 101)).toBe(`0.${'0'.repeat(100)}`);
  });
});
