// What a reviewer can set on an example that is shown alone, and how it is addressed (#397). An address names the
// example and every setting that is not its first, so a link shows what its sender saw.
import { HEADER_WORDS, headerUsage } from '../shared/centreHeader';
import { longDialogUsage } from '../shared/longDialog';

export interface Setting {
  /** Its key in the address. */
  key: string;
  label: string;
  /** The first is what it is without a word in the address, or with one that is not here. */
  options: ReadonlyArray<{ value: string; label: string }>;
}
export type SettingValues = Readonly<Record<string, string>>;
export interface Usage { react: string; html: string }

interface Adjustable {
  settings: readonly Setting[];
  usage: (values: SettingValues) => Usage;
}

/** The pilots, by the example's id. An example that is not here can be shown alone, and has nothing to set. */
export const SETTINGS = {
  'centre-header': {
    settings: [
      { key: 'chosen', label: 'Chosen', options: [{ value: 'overview', label: 'Overview' }, { value: 'diagram', label: 'Diagram' }] },
      { key: 'state', label: 'State', options: [{ value: 'rest', label: 'Rest' }, { value: 'hover', label: 'Hover' }, { value: 'pressed', label: 'Pressed' }, { value: 'focus', label: 'Focus' }] },
      { key: 'content', label: 'Labels', options: [{ value: 'short', label: 'Short' }, { value: 'long', label: 'Long' }] },
    ],
    usage: (values) => headerUsage(HEADER_WORDS.en[values.content === 'long' ? 'long' : 'short'], values.chosen === 'diagram' ? 'diagram' : 'overview'),
  },
  'long-dialog': {
    settings: [
      { key: 'content', label: 'Text', options: [{ value: 'long', label: 'Long' }, { value: 'short', label: 'Short' }] },
      { key: 'state', label: 'Name', options: [{ value: 'valid', label: 'Valid' }, { value: 'refused', label: 'Refused' }] },
    ],
    usage: (values) => longDialogUsage(values.state === 'refused'),
  },
} satisfies Record<string, Adjustable>;

export const adjustable = (id: string): Adjustable | null => (Object.hasOwn(SETTINGS, id) ? SETTINGS[id as keyof typeof SETTINGS] : null);
export const defaultsOf = (id: string): SettingValues => Object.fromEntries((adjustable(id)?.settings ?? []).map(({ key, options }) => [key, options[0]!.value]));

/** An example's settings from an address. A word that is no option of its own is as if it were not there. */
export function settingsFrom(id: string, params: URLSearchParams): SettingValues {
  return Object.fromEntries((adjustable(id)?.settings ?? []).map(({ key, options }) => {
    const given = params.get(key);
    return [key, options.some(({ value }) => value === given) ? given! : options[0]!.value];
  }));
}

/** The windows an example can be shown in, by name. The first has the room there is. */
export const WINDOWS = [
  { value: 'fit', label: 'All the room', size: null },
  { value: 'desktop', label: 'Desktop, 1280 × 800', size: [1280, 800] },
  { value: 'tablet', label: 'Tablet, 768 × 1024', size: [768, 1024] },
  { value: 'phone', label: 'Phone, 390 × 844', size: [390, 844] },
  { value: 'narrow', label: 'Narrow, 320 × 640', size: [320, 640] },
  { value: 'low', label: 'Low, 1280 × 420', size: [1280, 420] },
] as const;
export type WindowId = (typeof WINDOWS)[number]['value'];

/** Every key that belongs to an example shown alone, which goes when the example does. */
export const ALONE_KEYS: readonly string[] = ['window', 'show', ...new Set(Object.values(SETTINGS).flatMap(({ settings }) => settings.map(({ key }) => key)))];
