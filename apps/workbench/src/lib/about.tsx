// A product's About dialog: many components, each with its licence (#339). Plain demonstration data: the components are
// numbered, and the text is no real licence.
import { useState } from 'react';
import { Button, Dialog, Disclosure, DisclosureList, DocumentBlock, Field } from '@assurance-forge/datum-react';
import { COPY, useCopy } from './copy';

const LICENCES = ['Apache-2.0', 'MIT', 'BSD-3-Clause', 'Apache-2.0 OR MIT'];
export type AboutComponent = { name: string; licence: string };
export const aboutComponents = (count: number): AboutComponent[] =>
  Array.from({ length: count }, (_, i) => ({ name: `component-${String(i + 1).padStart(3, '0')}`, licence: LICENCES[i % LICENCES.length]! }));

/** A text set as licences are: hard line breaks at about 78 characters, a centred heading, numbered and indented clauses. */
export const NOTICE_TEXT = `                         Demonstration Notice
                     Version 1, for the workbench only

This text stands in for a licence. It says nothing about any real component,
and it is as long as a short licence so that its box has something to scroll.

1. Definitions.

   "Text" means the words in this box, with the line breaks and the spaces
   they were given.

   "Reader" means the person or the program that reads the Text.

2. What is kept.

   (a) Every line break in the Text is kept where it was given; and

   (b) every space at the start of a line is kept, so that a clause stays
       under the number it belongs to.

3. What is not.

   A line that is too long for the box goes on to the next line. The Text is
   never scrolled sideways, whatever the width of the box is.

4. Addresses.

   https://example.com/notices/demonstration/version-1/a-long-address-without-a-single-space-in-it.txt

END OF THE DEMONSTRATION NOTICE
`;

export const aboutWords = {
  en: {
    open: 'About this workbench…', title: 'About this workbench', hint: 'A demonstration: the components are numbered, and the text is no real licence.',
    version: 'Version', versionText: 'Every DATUM package and the workbench share one version.',
    components: 'Components', filter: 'Filter', shown: (n: number, all: number) => `${n} of ${all}`, licenceOf: (name: string) => `Licence of ${name}`, close: 'Close',
  },
  ja: {
    open: 'このワークベンチについて…', title: 'このワークベンチについて', hint: 'これはデモです。コンポーネントは番号だけで、本文は実際のライセンスではありません。',
    version: 'バージョン', versionText: 'DATUMのすべてのパッケージとワークベンチは同じバージョンです。',
    components: 'コンポーネント', filter: '絞り込み', shown: (n: number, all: number) => `${all}件中${n}件`, licenceOf: (name: string) => `${name}のライセンス`, close: '閉じる',
  },
};

/** The dialog, opened from a product's menu. Its body scrolls, and its title and Close stay in view. */
export function AboutDialog({ open, onOpenChange, count = 80 }: { open: boolean; onOpenChange: (open: boolean) => void; count?: number }) {
  const w = aboutWords[useCopy() === COPY.ja ? 'ja' : 'en'];
  const [filter, setFilter] = useState('');
  const all = aboutComponents(count);
  const wanted = filter.trim().toLowerCase();
  const shown = all.filter((c) => `${c.name} ${c.licence}`.toLowerCase().includes(wanted));
  return (
    <Dialog title={w.title} description={w.hint} open={open} onOpenChange={onOpenChange} actions={(close) => <Button onClick={close}>{w.close}</Button>}>
      <h3 className="datum-subheading">{w.version}</h3>
      <p>{w.versionText}</p>
      <h3 className="datum-subheading">{w.components}</h3>
      <Field label={w.filter} value={filter} onChange={(event) => setFilter(event.target.value)} hint={<span role="status">{w.shown(shown.length, all.length)}</span>} />
      <DisclosureList label={w.components}>
        {shown.map((c) => (
          <Disclosure key={c.name} label={c.name} meta={c.licence}>
            <DocumentBlock label={w.licenceOf(c.name)} hideLabel language="en">{NOTICE_TEXT}</DocumentBlock>
          </Disclosure>
        ))}
      </DisclosureList>
    </Dialog>
  );
}
