import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { Button, Panel, PropertyGrid, PropertyRow, Section, Toggletip } from '@assurance-forge/datum-react';
import { useCopy } from '../../lib/copy';
import { Block, Example, Matrix } from '../../lib/specimen';
import { StaticMark } from '../toggletip/ToggletipSpecimen';

/** The real `Section`, with one pseudo-state forced on its header button alone, so the mark beside it keeps its own. */
function ForcedSection({ header, ...props }: ComponentProps<typeof Section> & { header?: string }) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = own.current?.querySelector('.datum-section-header');
    if (header) button?.setAttribute('data-force', header);
    else button?.removeAttribute('data-force');
  }, [header]);
  return <Section ref={own} {...props} />;
}

const SECTION_HELP_STATES: Array<[string, { open?: boolean; header?: string; mark?: { open?: boolean; force?: string }; long?: boolean }]> = [
  ['open', {}],
  ['closed', { open: false }],
  ['header hover', { header: 'hover' }],
  ['header focus', { header: 'focus' }],
  ['header focus, closed', { open: false, header: 'focus' }],
  ['mark hover', { mark: { force: 'hover' } }],
  ['mark focus', { mark: { force: 'focus' } }],
  ['mark open', { mark: { open: true } }],
  ['long title wraps: the mark after its last word', { long: true }],
  ['long title wraps, mark focus', { long: true, mark: { force: 'focus' } }],
];

/**
 * A section whose title has a toggletip, in every state of its header and of its mark, each with a closed
 * section after it for the rule between two. The mark is the plain-HTML one, so a state can be forced on it.
 */
function SectionHelpStates() {
  const c = useCopy();
  return (
    <div className="wb-surface wb-examples" data-testid="section-help-states">
      {SECTION_HELP_STATES.map(([caption, state]) => {
        const title = state.long ? c.help.sectionLong : c.behaviour;
        return (
          <Example key={caption} caption={caption}>
            <div style={state.long ? { inlineSize: '13rem' } : undefined}>
              <ForcedSection title={title} defaultOpen={state.open ?? true} header={state.header}
                toggletip={<StaticMark name={c.help.moreAbout(title)} {...state.mark} />}>
                <p className="datum-meta" style={{ margin: 0 }}>{c.help.sectionBody}</p>
              </ForcedSection>
              <Section title={c.observed} defaultOpen={false}><p>{c.help.sectionBody}</p></Section>
            </div>
          </Example>
        );
      })}
    </div>
  );
}

/** The Panel and section block on the Components page. */
export function PanelAndSectionSpecimen() {
  return (
    <Block title="Panel and section" id="panel-and-section" group="Layout and frame" note="The title names the region, or the object it shows, as a subject with its kind: one semibold anchor per region, the subject at heading size and a region's name at prose size. The body scrolls; the footer stays. No rule under the header: the title and spacing separate it. Section headings sit between the title and the labels, a size and a weight above the labels they head, and a later section owns the rule between two. A section is a heading holding a disclosure button; a toggletip after its title is beside the heading, never toggles it, and stays after the last word when the title wraps (decisions/0041). Parts that do not collapse have a subheading: the same size and weight, with a rule above each one after the first (decisions/0059).">
      <Matrix
        cols={['default', 'hover', 'focus']}
        rows={[['section', () => <Section title="Position" defaultOpen={false}><p>Section body</p></Section>]]}
      />
      <SectionHelpStates />
      <div className="wb-grid-2">
        <div className="wb-surface" style={{ blockSize: '18rem', display: 'grid' }}>
          <Panel title="Region name" footer={<span className="datum-meta">Footer: stays below the scrolling body</span>}>
            <Section title="Open section"><p className="datum-meta" style={{ margin: 0 }}>Section body</p></Section>
            <Section title="Closed section" defaultOpen={false}><p>Section body</p></Section>
            <Section title="With a help mark" toggletip={<Toggletip label="More information: With a help mark">The mark comes after the title's last word. It opens this, and never the section.</Toggletip>}>
              <p className="datum-meta" style={{ margin: 0 }}>Section body</p>
            </Section>
          </Panel>
        </div>
        <div className="wb-surface" style={{ blockSize: '18rem', display: 'grid' }}>
          <Panel title={<><span className="datum-panel-subject">Subject: a long object name wraps and is never truncated</span><span className="datum-panel-meta">Kind</span></>}
            footer={<><span className="datum-meta" style={{ flex: 1 }}>Status</span><Button unavailable reason="No changes">Revert</Button><Button variant="primary" unavailable reason="No changes">Apply</Button></>}>
            <Section title="Section"><PropertyGrid><PropertyRow label="Label" value="1.50" unit="m" /></PropertyGrid></Section>
          </Panel>
        </div>
        <div className="wb-surface" style={{ padding: 'var(--datum-space-16)' }} data-testid="subheadings">
          <h3 className="datum-subheading">First subheading</h3>
          <p style={{ margin: 0 }}>What the first part says.</p>
          <h3 className="datum-subheading">Second subheading: a long one wraps, and the rule above it stays whole</h3>
          <p style={{ margin: 0 }}>What the second part says.</p>
          <section>
            <h3 className="datum-subheading">Third, in a section element of its own</h3>
            <p style={{ margin: 0 }}>What the third part says.</p>
          </section>
        </div>
      </div>
    </Block>
  );
}
