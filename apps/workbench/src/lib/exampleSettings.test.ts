import { describe, expect, it } from 'vitest';
import css from '../../../../packages/css/dist/datum-ui.css?raw';
import { ALONE_KEYS, SETTINGS, defaultsOf, settingsFrom } from './exampleSettings';

const from = (id: string, address: string) => settingsFrom(id, new URLSearchParams(address));
/** Every combination of an example's settings. */
const all = (id: keyof typeof SETTINGS) => SETTINGS[id].settings.reduce<Array<Record<string, string>>>(
  (sets, { key, options }) => sets.flatMap((set) => options.map(({ value }) => ({ ...set, [key]: value }))), [{}]);

describe('an example\'s settings in the address', () => {
  it('are the first of each where the address says nothing, or a word that is no option', () => {
    expect(from('centre-header', '')).toEqual({ chosen: 'overview', state: 'rest', content: 'short' });
    expect(from('centre-header', 'state=focus&content=<b>&chosen=')).toEqual({ chosen: 'overview', state: 'focus', content: 'short' });
    expect(from('long-dialog', 'state=focus')).toEqual(defaultsOf('long-dialog'));
  });

  it('are none for an example with nothing to set, whatever its name', () => {
    expect(from('button', 'state=focus')).toEqual({});
    expect(from('constructor', 'state=focus')).toEqual({});
  });

  it('use no key the workbench has for itself', () => {
    for (const key of ['page', 'view', 'example', 'theme', 'palette', 'density', 'locale', 'dir', 'fixture', 'nav']) expect(ALONE_KEYS).not.toContain(key);
  });
});

describe('the code to copy', () => {
  it.each(Object.keys(SETTINGS) as Array<keyof typeof SETTINGS>)('%s: the HTML is whole, and every class in it is in the CSS', (id) => {
    for (const values of all(id)) {
      const { html } = SETTINGS[id].usage(values);
      const page = document.createElement('div');
      page.innerHTML = html;
      const classes = [...page.querySelectorAll('[class]')].flatMap((element) => [...element.classList]);
      expect(classes.length).toBeGreaterThan(5);
      for (const name of classes) expect(css).toMatch(new RegExp(`\\.${name}(?![\\w-])`));
      for (const element of page.querySelectorAll('[aria-labelledby], [aria-describedby], label[for]'))
        for (const each of (element.getAttribute('aria-labelledby') ?? element.getAttribute('aria-describedby') ?? element.getAttribute('for'))!.split(' '))
          expect(page.querySelector(`#${each}`)).not.toBeNull();
      expect((html.match(/<(?!\/|!|input)[a-z]/g) ?? []).length).toBe((html.match(/<\//g) ?? []).length);
    }
  });

  it.each(Object.keys(SETTINGS) as Array<keyof typeof SETTINGS>)('%s: the React code imports what it draws, and no more', (id) => {
    for (const values of all(id)) {
      const { react } = SETTINGS[id].usage(values);
      const imported = /import \{ ([^}]+) \} from '@assurance-forge\/datum-react'/.exec(react)![1]!.split(', ').sort();
      const drawn = [...new Set([...react.matchAll(/<([A-Z]\w+)/g)].map((match) => match[1]!))].sort();
      expect(drawn).toEqual(imported);
    }
  });
});
