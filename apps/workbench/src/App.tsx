import { useEffect, useState, type ReactNode } from 'react';
import {
  DatumRoot,
  ListBox,
  SegmentedControl,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  type Density,
  type Theme,
} from '@datum-ui/react';
import { COPY, CopyContext, type Locale } from './lib/copy';
import { ThemeContext } from './lib/theme';
import { FoundationsPage } from './pages/Foundations';
import { ComponentsPage } from './pages/Components';
import { CompositionsPage } from './pages/Compositions';
import { SimulationStudioScreen } from './screens/SimulationStudio';
import { StudioStartupScreen } from './screens/StudioStartup';
import { GeoViewerScreen } from './screens/GeoViewer';
import { TranslationScreen } from './screens/Translation';

type PageId = 'foundations' | 'components' | 'compositions' | 'screen-startup' | 'screen-studio' | 'screen-geo' | 'screen-translation';

const PAGES: ReadonlyArray<{ value: PageId; label: string; meta: string; render: () => ReactNode; fullBleed?: boolean }> = [
  { value: 'foundations', label: 'Foundations', meta: 'tokens', render: () => <FoundationsPage /> },
  { value: 'components', label: 'Components', meta: 'states', render: () => <ComponentsPage /> },
  { value: 'compositions', label: 'Compositions', meta: 'together', render: () => <CompositionsPage /> },
  { value: 'screen-startup', label: 'Studio startup', meta: 'screen', render: () => <StudioStartupScreen />, fullBleed: true },
  { value: 'screen-studio', label: 'Simulation Studio', meta: 'screen', render: () => <SimulationStudioScreen />, fullBleed: true },
  { value: 'screen-geo', label: 'Geodata viewer', meta: 'screen', render: () => <GeoViewerScreen />, fullBleed: true },
  { value: 'screen-translation', label: 'Translation tool', meta: 'screen', render: () => <TranslationScreen />, fullBleed: true },
];

type ThemeMode = Theme | 'both';

function useHashState<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const read = () => {
    const value = new URLSearchParams(location.hash.slice(1)).get(key) as T | null;
    return value && allowed.includes(value) ? value : fallback;
  };
  const [value, setValue] = useState<T>(read);
  useEffect(() => {
    const onHash = () => setValue(read());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  });
  const update = (next: T) => {
    const params = new URLSearchParams(location.hash.slice(1));
    params.set(key, next);
    history.replaceState(null, '', `#${params}`);
    setValue(next);
  };
  return [value, update];
}

export function App() {
  const [page, setPage] = useHashState<PageId>('page', 'components', PAGES.map((p) => p.value));
  const [theme, setTheme] = useHashState<ThemeMode>('theme', 'dark', ['dark', 'light', 'both']);
  const [density, setDensity] = useHashState<Density>('density', 'compact', ['compact', 'comfortable', 'touch']);
  const [locale, setLocale] = useHashState<Locale>('locale', 'en', ['en', 'ja']);
  const current = PAGES.find((p) => p.value === page) ?? PAGES[0]!;

  useEffect(() => {
    document.documentElement.lang = locale === 'ja' ? 'ja' : 'en';
  }, [locale]);

  const themes: Theme[] = theme === 'both' ? ['dark', 'light'] : [theme];

  return (
    <DatumRoot app theme={theme === 'light' ? 'light' : 'dark'} density="compact" className="wb">
      <Toolbar label="Workbench" className="wb-bar">
        <ToolbarGroup>
          <span className="wb-brand">
            <span className="wb-brand-mark" aria-hidden="true" />
            DATUM <span className="datum-meta">workbench</span>
          </span>
        </ToolbarGroup>
        <ToolbarSpacer />
        <ToolbarGroup>
          <span className="datum-toolbar-label" aria-hidden="true">Theme</span>
          <SegmentedControl legend="Theme" value={theme} onChange={setTheme}
            options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'both', label: 'Both' }]} />
        </ToolbarGroup>
        <ToolbarGroup>
          <span className="datum-toolbar-label" aria-hidden="true">Density</span>
          <SegmentedControl legend="Density" value={density} onChange={setDensity}
            options={[{ value: 'compact', label: '32' }, { value: 'comfortable', label: '40' }, { value: 'touch', label: '48' }]} />
        </ToolbarGroup>
        <ToolbarGroup>
          <span className="datum-toolbar-label" aria-hidden="true">Copy</span>
          <SegmentedControl legend="Copy language" value={locale} onChange={setLocale}
            options={[{ value: 'en', label: 'EN' }, { value: 'ja', label: '日本語' }]} />
        </ToolbarGroup>
      </Toolbar>
      <nav className="wb-nav" aria-label="Workbench pages">
        <ListBox label="Pages" items={PAGES} value={page} onChange={setPage} />
        <p className="datum-meta wb-nav-note">
          Hover, pressed and focus columns are forced for display. Use the real controls with mouse and keyboard too.
        </p>
      </nav>
      <main className="wb-main" data-full-bleed={current.fullBleed ? '' : undefined}>
        <CopyContext.Provider value={COPY[locale]}>
          <div className="wb-compare" data-count={themes.length}>
            {themes.map((t) => (
              <ThemeContext.Provider key={t} value={t}>
                <DatumRoot theme={t} density={density} className="wb-stage" lang={locale === 'ja' ? 'ja' : undefined}>
                  {current.render()}
                </DatumRoot>
              </ThemeContext.Provider>
            ))}
          </div>
        </CopyContext.Provider>
      </main>
    </DatumRoot>
  );
}
