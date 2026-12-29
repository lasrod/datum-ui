import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { Workspace, type WorkspaceLayout } from '@assurance-forge/datum-react';
import { Block, Example } from '../../lib/specimen';

/** Demonstration content only: plain text in each view, so the arrangement is what shows. */
const note = (text: string) => <p className="datum-meta wb-workspace-note">{text}</p>;

function WorkspaceDemo({ open = { start: true, end: true, bottom: true }, span = 'centre', width, height = 20, long = false, stacked, hidden, three, host, tall }: {
  open?: WorkspaceLayout['open'];
  span?: 'centre' | 'full';
  /** rem. The tier follows it: these examples set small tier widths, so each fits the page. */
  width: number;
  height?: number;
  long?: boolean;
  /** The dock that shows its views stacked, with a second view in the start dock to stack. */
  stacked?: 'start' | 'bottom';
  hidden?: string[];
  /** A third view in the stacked start dock. */
  three?: boolean;
  /** The cell hosts the workspace as a product's frame does: a size container that scrolls. */
  host?: 'scrolls';
  /** The end dock's view is taller than the cell, so a short host has to scroll. */
  tall?: boolean;
}) {
  const [layout, setLayout] = useState<WorkspaceLayout>({ open, size: {}, hidden });
  const [surface, setSurface] = useState('');
  const problems = long ? 'Problems in the selected argument (12)' : 'Problems (2)';
  return (
    <div className="wb-workspace-cell" data-host={host} style={{ inlineSize: `${width}rem`, blockSize: `${height}rem` }}>
      <Workspace centreLabel="Canvas" layout={layout} onLayoutChange={setLayout} bottomSpan={span}
        tiers={{ wide: 36, medium: 24 }} centreMin={{ inline: 10, inlineMedium: 8, block: 5 }} stackedMin={8}
        onCentreSize={(size) => setSurface(`${Math.round(size.inline)} × ${Math.round(size.block)} px`)}
        start={{ name: long ? 'Argument navigator for the whole case' : 'Navigator', min: 11, arrangement: stacked === 'start' ? 'stacked' : 'tabs',
          views: stacked === 'start'
            ? [{ id: 'cases', label: long ? 'Cases in this project' : 'Cases', nameInText: 'cases', min: 5, content: note('First view') },
              { id: 'nav', label: 'Navigator', nameInText: 'navigator', min: 5, content: note('Second view') },
              ...(three ? [{ id: 'evidence', label: 'Evidence', nameInText: 'evidence', min: 5, content: note('Third view') }] : [])]
            : [{ id: 'nav', label: 'Navigator', content: note('Start dock') }],
          icons: { hide: <PanelLeftClose />, show: <PanelLeftOpen /> } }}
        end={{ name: 'Properties', views: [{ id: 'props', label: 'Properties', content: tall ? <>{Array.from({ length: 16 }, (_, i) => <Fragment key={i}>{note(`End dock, line ${i + 1}`)}</Fragment>)}</> : note('End dock') }], min: 10,
          icons: { hide: <PanelRightClose />, show: <PanelRightOpen /> } }}
        bottom={{ name: 'Output', nameInText: 'output', min: 7, icons: { hide: <ChevronDown />, show: <ChevronUp /> }, arrangement: stacked === 'bottom' ? 'stacked' : 'tabs',
          views: [{ id: 'log', label: 'Log', nameInText: 'log', content: note('Bottom dock') }, { id: 'problems', label: problems, nameInText: 'problems', content: note('None to show') }] }}>
        <p className="datum-meta wb-workspace-note">Centre surface: {surface}</p>
      </Workspace>
    </div>
  );
}

/** The Workspace block on the Components page. */
export function WorkspaceSpecimen({ fixture }: { fixture: string }) {
  return (
    <Block title="Workspace" id="workspace" group="Layout and frame" note="A centre surface with docks at its start, end and bottom. Each dock resizes on its seam, closes from its own header and leaves a rail at the same edge that keeps its name and a button per view. Which docks are open and their sizes belong to the application. The bottom dock runs between the side docks, or under them with bottomSpan full. A dock with several views shows them as tabs, or stacked: each a block of its own along the dock, with a splitter on the seam between two, its own Hide, and a rail in its place when hidden. As the workspace narrows, the side docks become one dock of tabs, then every view moves to the dock below, and stacked views are tabs again: nothing is removed. Short as well, in a host that is a size container and scrolls, the dock below takes its content's height and the surface what is left, down to its minimum. These examples set small tier widths so each fits here; the Studio screen shows the real ones.">
      <div className="wb-workspace-grid">
        <Example caption="open, bottom between the side docks"><WorkspaceDemo width={40} long={fixture === 'stress'} /></Example>
        <Example caption="open, bottom under the side docks (full)"><WorkspaceDemo width={40} span="full" long={fixture === 'stress'} /></Example>
        <Example caption="start and bottom closed: rails"><WorkspaceDemo width={40} open={{ start: false, end: true, bottom: false }} long={fixture === 'stress'} /></Example>
        <Example caption="all closed, full"><WorkspaceDemo width={40} span="full" open={{ start: false, end: false, bottom: false }} long={fixture === 'stress'} /></Example>
        <Example caption="medium: side docks as tabs"><WorkspaceDemo width={30} long={fixture === 'stress'} /></Example>
        <Example caption="narrow: every view below"><WorkspaceDemo width={20} height={24} long={fixture === 'stress'} /></Example>
        <Example caption="short and narrow, dock closed: the surface takes the rest"><WorkspaceDemo width={20} height={24} host="scrolls" open={{ start: true, end: true, bottom: false }} long={fixture === 'stress'} /></Example>
        <Example caption="short and narrow, a short view: the surface takes the rest"><WorkspaceDemo width={20} height={24} host="scrolls" long={fixture === 'stress'} /></Example>
        <Example caption="short and narrow, a tall view: the surface at its minimum, the host scrolls"><WorkspaceDemo width={20} height={24} host="scrolls" tall long={fixture === 'stress'} /></Example>
        <Example caption="start dock stacked: two views, a seam between"><WorkspaceDemo width={40} height={24} stacked="start" long={fixture === 'stress'} /></Example>
        <Example caption="stacked, one view hidden: a rail in its place"><WorkspaceDemo width={40} height={24} stacked="start" hidden={['nav']} long={fixture === 'stress'} /></Example>
        <Example caption="three stacked views: a seam moves only the end of its view"><WorkspaceDemo width={40} height={32} stacked="start" three open={{ start: true, end: true, bottom: false }} long={fixture === 'stress'} /></Example>
        <Example caption="bottom dock stacked: side by side"><WorkspaceDemo width={52} height={24} stacked="bottom" long={fixture === 'stress'} /></Example>
        <Example caption="stacked at the medium tier: tabs again"><WorkspaceDemo width={30} height={24} stacked="start" long={fixture === 'stress'} /></Example>
      </div>
    </Block>
  );
}
