import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Maximize2, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import {
  Button,
  DatumRoot,
  ListBox,
  SegmentedControl,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  type Density,
  type Palette,
  type Theme,
} from '@assurance-forge/datum-react';
import { COPY, CopyContext, type Locale } from './lib/copy';
import { ExampleIndex, dropExample, useExamples } from './lib/ExampleIndex';
import { PaletteContext, ThemeContext } from './lib/theme';
import { FoundationsPage } from './pages/Foundations';
import { ComponentsPage } from './pages/Components';
import { CompositionsPage } from './pages/Compositions';
import { SimulationStudioScreen } from './screens/SimulationStudio';
import { StudioStartupScreen } from './screens/StudioStartup';
import { GeoViewerScreen } from './screens/GeoViewer';
import { TranslationScreen } from './screens/Translation';
import { CaseLanguagesScreen } from './screens/CaseLanguages';

type PageId = 'foundations' | 'components' | 'compositions' | 'screen-startup' | 'screen-studio' | 'screen-geo' | 'screen-translation' | 'screen-languages';
type FixtureId = 'reference' | 'validation' | 'stress' | 'running' | 'failed' | 'english';

interface Page {
  value: PageId;
  label: string;
  meta: string;
  render: (fixture: FixtureId) => ReactNode;
  /** Fills the stage, like the product it stands in for. Can leave the workbench chrome. */
  specimen?: boolean;
  /** The states this specimen can be put in; the first is its normal reference state. */
  fixtures?: ReadonlyArray<{ value: FixtureId; label: string }>;
}

const REFERENCE = { value: 'reference', label: 'Reference' } as const;
const STRESS = { value: 'stress', label: 'Stress' } as const;

const PAGES: readonly Page[] = [
  { value: 'foundations', label: 'Foundations', meta: 'tokens', render: () => <FoundationsPage /> },
  {
    value: 'components', label: 'Components', meta: 'states', fixtures: [REFERENCE, STRESS],
    render: (fixture) => <ComponentsPage fixture={fixture === 'stress' ? 'stress' : 'reference'} />,
  },
  { value: 'compositions', label: 'Compositions', meta: 'together', render: () => <CompositionsPage /> },
  {
    value: 'screen-startup', label: 'Studio startup', meta: 'screen', specimen: true,
    fixtures: [{ value: 'running', label: 'Running' }, { value: 'failed', label: 'Failed' }],
    render: (fixture) => <StudioStartupScreen failed={fixture === 'failed'} />,
  },
  {
    value: 'screen-studio', label: 'Simulation Studio', meta: 'screen', specimen: true,
    fixtures: [REFERENCE, { value: 'validation', label: 'Validation' }, STRESS],
    render: (fixture) => <SimulationStudioScreen fixture={fixture === 'validation' || fixture === 'stress' ? fixture : 'reference'} />,
  },
  { value: 'screen-geo', label: 'Geodata viewer', meta: 'screen', specimen: true, render: () => <GeoViewerScreen /> },
  {
    value: 'screen-translation', label: 'Translation tool', meta: 'screen', specimen: true,
    fixtures: [REFERENCE, STRESS],
    render: (fixture) => <TranslationScreen fixture={fixture === 'stress' ? 'stress' : 'reference'} />,
  },
  {
    // Assurance Forge's element properties for a case in two languages. Reference: English and Japanese.
    // English only: with the English interface no second language, with 日本語 copy a Japanese one.
    // Stress: four values, one with no language, a German name, long Japanese, a 200px dock.
    value: 'screen-languages', label: 'Case languages', meta: 'screen', specimen: true,
    fixtures: [REFERENCE, { value: 'english', label: 'English only' }, STRESS],
    render: (fixture) => <CaseLanguagesScreen fixture={fixture === 'stress' || fixture === 'english' ? fixture : 'reference'} />,
  },
];

const STAGE_NAMES: Record<Locale, Record<Theme, string>> = {
  en: { dark: 'Dark theme', light: 'Light theme' },
  ja: { dark: 'ダークテーマ', light: 'ライトテーマ' },
};

type ThemeMode = Theme | 'both';
type View = 'workbench' | 'specimen';
type NavState = 'auto' | 'open' | 'closed';

/** What reads the address: told of a change made here, which fires no event, and of one made by Back or a link. */
const readers = new Set<() => void>();
const subscribe = (reader: () => void) => {
  readers.add(reader);
  addEventListener('hashchange', reader);
  // Before hashchange, so the page is drawn when what follows Back or a link looks for its example.
  addEventListener('popstate', reader);
  return () => {
    readers.delete(reader);
    removeEventListener('hashchange', reader);
    removeEventListener('popstate', reader);
  };
};

/**
 * A setting kept in the address. Read from it at each render, so an address that changes several settings at once
 * changes them all: with a copy of each in state, the first to be heard drew the page before the others were (#382).
 */
function useHashState<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const value = useSyncExternalStore(subscribe, () => {
    const now = new URLSearchParams(location.hash.slice(1)).get(key) as T | null;
    return now && allowed.includes(now) ? now : fallback;
  });
  const update = (next: T) => {
    const params = new URLSearchParams(location.hash.slice(1));
    params.set(key, next);
    // An example belongs to its page.
    if (key === 'page') dropExample(params);
    history.replaceState(history.state, '', `#${params}`);
    readers.forEach((reader) => reader());
  };
  return [value, update];
}

/** Below this window width the page list gives its room to the stage, unless asked for. */
const NAV_QUERY = '(min-width: 75rem)';

function useNavRoom() {
  const [room, setRoom] = useState(() => matchMedia(NAV_QUERY).matches);
  useEffect(() => {
    const query = matchMedia(NAV_QUERY);
    const onChange = () => setRoom(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return room;
}

const withoutView = () => {
  const params = new URLSearchParams(location.hash.slice(1));
  params.delete('view');
  return `#${params}`;
};

export function App() {
  const [page, setPage] = useHashState<PageId>('page', 'components', PAGES.map((p) => p.value));
  const [theme, setTheme] = useHashState<ThemeMode>('theme', 'dark', ['dark', 'light', 'both']);
  const [palette, setPalette] = useHashState<Palette>('palette', 'moss', ['moss', 'blue']);
  const [density, setDensity] = useHashState<Density>('density', 'compact', ['compact', 'comfortable', 'touch']);
  const [locale, setLocale] = useHashState<Locale>('locale', 'en', ['en', 'ja']);
  const [view, setView] = useHashState<View>('view', 'workbench', ['workbench', 'specimen']);
  const [nav, setNav] = useHashState<NavState>('nav', 'auto', ['auto', 'open', 'closed']);
  // Right to left for checks and review (#63): the whole page, chrome and stage, as a product's root would set it.
  // Only in the address, as the copy has no right-to-left language to switch to.
  const [dir] = useHashState<'ltr' | 'rtl'>('dir', 'ltr', ['ltr', 'rtl']);
  const [fixtureParam, setFixture] = useHashState<FixtureId>('fixture', 'reference', ['reference', 'validation', 'stress', 'running', 'failed', 'english']);
  const navRoom = useNavRoom();
  const { examples, open: openExample } = useExamples(page);
  const current = PAGES.find((p) => p.value === page) ?? PAGES[0]!;
  const fixtures = current.fixtures;
  const fixture = fixtures?.find((f) => f.value === fixtureParam)?.value ?? fixtures?.[0]?.value ?? 'reference';
  const specimenView = view === 'specimen' && current.specimen;
  const navOpen = nav === 'auto' ? navRoom : nav === 'open';

  useEffect(() => {
    document.documentElement.lang = locale === 'ja' ? 'ja' : 'en';
  }, [locale]);
  // Before the first paint, so a page opened right to left is drawn so from the start, not turned with its transitions.
  useLayoutEffect(() => {
    document.documentElement.dir = dir;
  }, [dir]);

  const themes: Theme[] = theme === 'both' ? ['dark', 'light'] : [theme];
  // Two stages hold the same landmarks: each stage is one of its own then, named by its theme (#384).
  const stageName = (t: Theme) => (themes.length < 2 ? {} : { role: 'region', 'aria-label': STAGE_NAMES[locale][t] });
  const navLabel = navOpen ? 'Hide page list' : 'Show page list';

  return (
    <DatumRoot app theme={theme === 'light' ? 'light' : 'dark'} palette={palette} density="compact" className="wb" data-view={specimenView ? 'specimen' : undefined} data-nav={navOpen ? '' : undefined}>
      {specimenView ? (
        <header className="wb-strip" lang="en">
          <span>Specimen: {current.label}</span>
          <a href={withoutView()}>Back to workbench</a>
        </header>
      ) : (
        <>
          <Toolbar label="Workbench" className="wb-bar" lang="en">
            <ToolbarGroup>
              <Button variant="ghost" iconOnly icon={navOpen ? <PanelLeftClose /> : <PanelLeftOpen />} aria-label={navLabel} title={navLabel}
                aria-expanded={navOpen} onClick={() => setNav(navOpen ? 'closed' : 'open')} />
              <span className="wb-brand">
                <span className="wb-brand-mark" aria-hidden="true" />
                DATUM <span className="datum-meta wb-hint">workbench</span>
              </span>
              {navOpen ? null : <span className="datum-toolbar-label">{current.label}</span>}
            </ToolbarGroup>
            <ToolbarSpacer />
            {fixtures ? (
              <ToolbarGroup>
                <span className="datum-toolbar-label wb-hint" aria-hidden="true">Fixture</span>
                <SegmentedControl legend="Fixture" value={fixture} onChange={setFixture} options={fixtures} />
              </ToolbarGroup>
            ) : null}
            <ToolbarGroup>
              <span className="datum-toolbar-label wb-hint" aria-hidden="true">Theme</span>
              <SegmentedControl legend="Theme" value={theme} onChange={setTheme}
                options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'both', label: 'Both' }]} />
            </ToolbarGroup>
            <ToolbarGroup>
              <span className="datum-toolbar-label wb-hint" aria-hidden="true">Palette</span>
              <SegmentedControl legend="Palette" value={palette} onChange={setPalette}
                options={[{ value: 'moss', label: 'Moss' }, { value: 'blue', label: 'Blue' }]} />
            </ToolbarGroup>
            <ToolbarGroup>
              <span className="datum-toolbar-label" aria-hidden="true">Density</span>
              <SegmentedControl legend="Density" value={density} onChange={setDensity}
                options={[{ value: 'compact', label: '32' }, { value: 'comfortable', label: '40' }, { value: 'touch', label: '48' }]} />
            </ToolbarGroup>
            <ToolbarGroup>
              <span className="datum-toolbar-label wb-hint" aria-hidden="true">Copy</span>
              <SegmentedControl legend="Copy language" value={locale} onChange={setLocale}
                options={[{ value: 'en', label: 'EN' }, { value: 'ja', label: <span lang="ja">日本語</span> }]} />
            </ToolbarGroup>
            {current.specimen ? (
              <ToolbarGroup>
                {navRoom
                  ? <Button variant="ghost" icon={<Maximize2 />} onClick={() => setView('specimen')}>Specimen only</Button>
                  : <Button variant="ghost" iconOnly icon={<Maximize2 />} aria-label="Specimen only" title="Specimen only" onClick={() => setView('specimen')} />}
              </ToolbarGroup>
            ) : null}
          </Toolbar>
          {navOpen ? (
            <nav className="wb-nav" aria-label="Workbench pages" lang="en">
              <ListBox label="Pages" items={PAGES} value={page} onChange={setPage} />
              {examples.length ? <ExampleIndex key={page} examples={examples} onOpen={openExample} /> : null}
            </nav>
          ) : null}
        </>
      )}
      <main className="wb-main" data-specimen={current.specimen ? '' : undefined}>
        {current.specimen ? <h1 className="datum-visually-hidden" lang="en">{current.label}</h1> : null}
        <PaletteContext.Provider value={palette}>
        <CopyContext.Provider value={COPY[locale]}>
          <div className="wb-compare" data-count={themes.length}>
            {themes.map((t) => (
              <ThemeContext.Provider key={t} value={t}>
                <DatumRoot theme={t} density={density} className="wb-stage" lang={locale === 'ja' ? 'ja' : undefined} {...stageName(t)}>
                  {current.render(fixture)}
                </DatumRoot>
              </ThemeContext.Provider>
            ))}
          </div>
        </CopyContext.Provider>
        </PaletteContext.Provider>
      </main>
    </DatumRoot>
  );
}
