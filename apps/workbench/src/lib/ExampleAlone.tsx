// One example by itself (#397): its settings, and a window of its own to draw it in. The window is a frame, so what
// asks the window's size (a dialog, a media query) is answered with the one chosen, not the workbench's.
import { useEffect, useRef, useState } from 'react';
import { Button, SegmentedControl, Select, Toolbar, ToolbarGroup, ToolbarSpacer, type Theme } from '@assurance-forge/datum-react';
import { CopyCode } from './agentSetup';
import { ALONE_KEYS, WINDOWS, adjustable, settingsFrom, type WindowId } from './exampleSettings';

/** The address of what a frame draws: the settings of the page round it, with one theme. */
function frameAddress(params: URLSearchParams, theme: Theme) {
  const inner = new URLSearchParams(params);
  inner.set('view', 'frame');
  inner.set('theme', theme);
  inner.delete('window');
  inner.delete('show');
  return `${location.pathname}${location.search}#${inner}`;
}

/** What a frame says it drew: the example's title, or null where its page has none with that id. */
const DREW = 'datum-workbench-drew';
export function tellDrew(id: string) {
  const title = document.querySelector(`[data-example-id="${CSS.escape(id)}"] h2`)?.textContent ?? null;
  if (window.parent !== window) window.parent.postMessage({ [DREW]: id, title }, location.origin);
  return title !== null;
}

function Frame({ address, title, size }: { address: string; title: string; size: readonly [number, number] | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [first] = useState(address);
  // Told by replacing its address: a new `src` would put every change of a setting in the browser's history. Again on
  // its load, since a browser reloads a frame at the address it had before.
  const tell = () => {
    const inner = frame.current?.contentWindow;
    if (inner && inner.location.href !== new URL(address, location.href).href) inner.location.replace(address);
  };
  useEffect(tell, [address]);
  return <iframe ref={frame} className="wb-alone-window-frame" src={first} title={title} onLoad={tell} style={size ? { inlineSize: size[0], blockSize: size[1] } : undefined} />;
}

type Show = 'example' | 'react' | 'html';

export function ExampleAlone({ id, params, themes, change, back }: {
  id: string;
  /** The address's settings now. */
  params: URLSearchParams;
  themes: readonly Theme[];
  /** Puts settings in the address, and takes out those given as null. */
  change: (settings: Record<string, string | null>) => void;
  /** The example's place on its page. */
  back: string;
}) {
  const [title, setTitle] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && event.data?.[DREW] === id) setTitle(event.data.title as string | null);
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, [id]);
  const own = adjustable(id);
  const values = settingsFrom(id, params);
  const chosen = WINDOWS.find((each) => each.value === params.get('window')) ?? WINDOWS[0];
  const given = params.get('show');
  const show: Show = own && (given === 'react' || given === 'html') ? given : 'example';
  const changed = ALONE_KEYS.some((key) => params.has(key));
  const name = title ?? id;
  return (
    <>
      <Toolbar label="Example" className="wb-alone-bar" lang="en">
        <ToolbarGroup>
          <a className="wb-alone-back" href={back}>Back to the page</a>
          <h1 className="wb-alone-title">{name}</h1>
        </ToolbarGroup>
        <ToolbarSpacer />
        {own ? (
          <ToolbarGroup>
            <SegmentedControl legend="Show" value={show} onChange={(next) => change({ show: next === 'example' ? null : next })}
              options={[{ value: 'example', label: 'Example' }, { value: 'react', label: 'React' }, { value: 'html', label: 'HTML' }]} />
          </ToolbarGroup>
        ) : null}
        <ToolbarGroup>
          <span className="datum-toolbar-label" aria-hidden="true">Window</span>
          <Select label="Window" hideLabel className="wb-alone-window" value={chosen.value} onChange={(next: WindowId) => change({ window: next === 'fit' ? null : next })}
            options={WINDOWS.map(({ value, label }) => ({ value, label }))} />
        </ToolbarGroup>
        {own?.settings.map(({ key, label, options }) => (
          <ToolbarGroup key={key}>
            <span className="datum-toolbar-label" aria-hidden="true">{label}</span>
            <SegmentedControl legend={label} value={values[key]!} onChange={(next) => change({ [key]: next === options[0]!.value ? null : next })} options={options} />
          </ToolbarGroup>
        ))}
        <Button unavailable={!changed} reason={changed ? undefined : 'Everything is as it starts.'}
          onClick={() => change(Object.fromEntries(ALONE_KEYS.map((key) => [key, null])))}>Reset</Button>
      </Toolbar>
      <main className="wb-alone" lang="en">
        {title === null ? <p className="wb-alone-none" role="status">This page has no example “{id}”. The link may be from another version.</p> : null}
        {show !== 'example' && own ? (
          <div className="wb-alone-code"><CopyCode key={show} lang="en" label={show === 'react' ? 'React' : 'Plain HTML'} text={own.usage(values)[show]} /></div>
        ) : null}
        {/* Kept while the code is shown, so what was done in the example is still there after. */}
        <div className="wb-alone-windows" data-sized={chosen.size ? '' : undefined} hidden={show !== 'example' || title === null}>
          {themes.map((theme) => <Frame key={theme} address={frameAddress(params, theme)} size={chosen.size} title={themes.length > 1 ? `${name}, ${theme} theme` : name} />)}
        </div>
      </main>
    </>
  );
}
