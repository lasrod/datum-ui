import type { ReactNode } from 'react';
import { useRootLang } from '../../DatumRoot';

/**
 * A field whose value is in a language (decisions/0051): the label shows the language's code, the name
 * has the code and the language's name in the interface's language, and the control has `lang`. Shared by `Field`,
 * `FieldLabel`, `ReadOnlyField` and `ChoiceField`.
 */
export type LanguageProps = {
  /**
   * The language of the value, as a BCP 47 tag ("en", "ja", "en-GB"): the label shows its primary subtag
   * in capitals ("Description · EN"), the name says the language too ("Description EN, English"), and the
   * control has `lang`. `null` for a value that has no language: the label says so (`noLanguageLabel`) and the
   * control has `lang=""`, which is "unknown", not a guess. Omit for a field that is not in a language.
   */
  language?: string | null;
  /** The language's name as spoken, where `Intl.DisplayNames` would not give the one wanted. */
  languageName?: string;
  /**
   * The interface's language, for the spoken name: the `lang` of the nearest `DatumRoot` that has one by
   * default, then English. Not the value's language.
   */
  locale?: string;
  /**
   * The spoken name's words after the label and its code: copy. `(name) => ", " + name` by default, so the
   * name is "Description EN, English"; in Japanese give `(name) => `（${name}）`` for 「説明 EN（英語）」.
   */
  languageLabel?: (name: string) => string;
  /** What the label says for a value with no language: copy. "no language" by default. */
  noLanguageLabel?: string;
};

const NAMES = new Map<string, Intl.DisplayNames | null>();

function namesIn(locale: string): Intl.DisplayNames | null {
  if (!NAMES.has(locale)) {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' });
    } catch {
      // Not a locale the platform takes ('', 'en_US'): name the language in English rather than not at all.
      names = locale === 'en' ? null : namesIn('en');
    }
    NAMES.set(locale, names);
  }
  return NAMES.get(locale) ?? null;
}

/** The primary subtag of a BCP 47 tag, in capitals, as the label shows it: "en-GB" is "EN". Empty for
 * none: show words instead, "None" in a choice and "no language" in a label (decisions/0060). */
export function languageCode(tag: string): string {
  return (tag.split(/[-_]/)[0] ?? '').toUpperCase();
}

/**
 * A language's name in the interface's language, from `Intl.DisplayNames`: `languageName('ja', 'en')` is
 * "Japanese", `languageName('en', 'ja')` is 「英語」. The name of the primary subtag: the full tag
 * (en-GB) goes in the field's description. Where the platform has no name for it, the code.
 */
export function languageName(tag: string, locale = 'en'): string {
  const primary = tag.split(/[-_]/)[0] ?? '';
  if (!primary) return tag;
  let name: string | undefined;
  try {
    name = namesIn(locale)?.of(primary) ?? undefined;
  } catch {
    name = undefined;
  }
  return name ?? languageCode(tag);
}

/** The full tag, for the field's description, when it says more than the code does ("en-GB", not "en"). */
export function languageDetail(language: string | null | undefined): string | null {
  return language && /[-_]/.test(language) ? language.replace(/_/g, '-') : null;
}

const SPOKEN = (name: string) => `, ${name}`;

/**
 * A label's text and its language: the code is seen, and the code and the language's name are read. The
 * name so starts with what is seen, which is what a person says to a voice command (WCAG 2.5.3, #182). The
 * code seen is hidden from the name and said again with the language's name in one hidden piece, since a
 * browser may put a space round each piece ("Description EN , English"). Put it inside the `<label>` (or the text that names the control), so it is part of the name.
 * `Field`, `FieldLabel` and `ReadOnlyField` draw it from their `language` prop.
 */
export function LanguageLabel({ children, ...props }: LanguageProps & { children: ReactNode }) {
  const root = useRootLang();
  const said = spokenLanguage(props, root);
  if (!said) return <>{children}</>;
  return (
    <>
      {children}
      <span className="datum-field-language" data-none={said.none ? '' : undefined} aria-hidden="true">{said.shown}</span>
      <span className="datum-visually-hidden">{said.spoken}</span>
    </>
  );
}

/**
 * What `LanguageLabel` shows and reads after the label's text: the code seen, and the hidden piece read, which
 * starts with a space (" EN, English"). Null for a label that is not in a language. `root` is the nearest
 * `DatumRoot`'s `lang`.
 */
export function spokenLanguage(
  { language, languageName: given, locale, languageLabel = SPOKEN, noLanguageLabel = 'no language' }: LanguageProps,
  root?: string,
): { shown: string; spoken: string; none: boolean } | null {
  if (language === undefined) return null;
  const none = language === null || languageCode(language) === '';
  const shown = none ? noLanguageLabel : languageCode(language);
  const name = none ? noLanguageLabel : given || languageName(language, locale || root || 'en');
  return { shown, none, spoken: ` ${shown}${none || name === shown ? '' : languageLabel(name)}` };
}

/**
 * The `lang` an element takes for text in `language`: "" for none (`null`), which is "unknown"; undefined for text
 * that is not in a language of its own. For a product that marks such text itself, as in a tree row or a cell.
 */
export function langOf(language: string | null | undefined): string | undefined {
  // 'en_US' is read as the label reads it, and written as BCP 47 has it: 'en-US'.
  return language === undefined ? undefined : (language ?? '').replace(/_/g, '-');
}
