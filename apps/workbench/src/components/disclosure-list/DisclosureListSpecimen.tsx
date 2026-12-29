import { Disclosure, DisclosureList, DocumentBlock, Section } from '@assurance-forge/datum-react';
import { aboutComponents, NOTICE_TEXT } from '../../lib/about';
import { Block, Example } from '../../lib/specimen';

const LONG = 'a-component-with-a-name-long-enough-to-wrap-in-a-narrow-panel';
const FORCED = [['default', undefined], ['hover', 'hover'], ['focus', 'focus']] as const;

/** The Disclosure list's place on the Components page. */
export function DisclosureListSpecimen() {
  return (
    <Block title="Disclosure list" id="disclosure-list" group="Lists and tables" note="A list where each item opens, such as the licence of each component a product uses (decisions/0078). Its rows are a list's height, in regular weight, with no line between them, so a hundred of them stay quieter than the one Section title over them. Every row is a Tab stop: put a filter over a list of more than about a hundred, as the diagram workspace's About dialog does.">
      <div className="wb-surface wb-matrix wb-disclosure-states" data-testid="disclosure-states">
        <span />{FORCED.map(([name]) => <span key={name} className="wb-matrix-head" lang="en">{name}</span>)}
        {(['closed', 'open'] as const).map((state) => [
          <span key={state} className="wb-matrix-head" lang="en">{state}</span>,
          ...FORCED.map(([name, force]) => (
            <div key={`${state}-${name}`} className="wb-disclosure-cell" data-force={force}>
              <DisclosureList label={`${state}, ${name}`}><Disclosure label="component-001" meta="MIT" defaultOpen={state === 'open'}><p className="datum-meta">What it opens.</p></Disclosure></DisclosureList>
            </div>
          )),
        ])}
      </div>
      <div className="wb-row wb-disclosure-examples">
        <Example caption="Under a Section title">
          <div className="wb-surface wb-disclosure-panel" data-testid="disclosure-list">
            <Section title="Components">
              <DisclosureList label="Components">
                {aboutComponents(6).map((c) => (
                  <Disclosure key={c.name} label={c.name} meta={c.licence}><DocumentBlock label={`Licence of ${c.name}`} hideLabel language="en" maxRows={8}>{NOTICE_TEXT}</DocumentBlock></Disclosure>
                ))}
              </DisclosureList>
            </Section>
          </div>
        </Example>
        <Example caption="Narrow: the meta wraps first, then the name">
          <div className="wb-surface wb-disclosure-panel" style={{ inlineSize: '13rem' }}>
            <Section title="Components">
              <DisclosureList label="Components, narrow">
                <Disclosure label="component-004" meta="Apache-2.0 OR MIT">Text</Disclosure>
                <Disclosure label={LONG} meta="Apache-2.0 OR MIT">Text</Disclosure>
              </DisclosureList>
            </Section>
          </div>
        </Example>
      </div>
    </Block>
  );
}
