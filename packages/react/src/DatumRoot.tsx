import { createContext, useContext, useMemo, type ComponentPropsWithRef, type ElementType } from 'react';
import { cx } from './internal';

export type Theme = 'light' | 'dark';
export type Density = 'compact' | 'comfortable' | 'touch';

type DatumRootProps<T extends ElementType> = {
  as?: T;
  /** Omit to follow prefers-color-scheme. */
  theme?: Theme;
  density?: Density;
  /** Render as the full application frame (canvas background, no page scroll). */
  app?: boolean;
} & Omit<ComponentPropsWithRef<T>, 'as'>;

type RootSettings = { theme?: Theme; density?: Density; lang?: string; dir?: string };

const RootContext = createContext<RootSettings>({});

/**
 * The attributes an overlay needs. Overlays render in a portal, outside the root
 * that would otherwise give them their theme, density and language.
 */
export function useOverlayRoot() {
  const { theme, density, lang, dir } = useContext(RootContext);
  return { 'data-datum': '', 'data-datum-theme': theme, 'data-datum-density': density, lang, dir };
}

/**
 * The language of the interface around a component: the `lang` of the nearest `DatumRoot` that has
 * one, or undefined. A field's own value may be in another language; this is the language its label is in.
 */
export function useRootLang(): string | undefined {
  return useContext(RootContext).lang;
}

/**
 * Activates DATUM tokens and base styles for a subtree. Roots can nest, so a
 * single region of an existing product can adopt DATUM, or a preview can show
 * both themes side by side.
 */
export function DatumRoot<T extends ElementType = 'div'>({
  as,
  theme,
  density,
  app,
  className,
  ...rest
}: DatumRootProps<T>) {
  const Component: ElementType = as ?? 'div';
  const { lang, dir } = rest as { lang?: string; dir?: string };
  const parent = useContext(RootContext);
  const settings = useMemo(
    () => ({ theme: theme ?? parent.theme, density: density ?? parent.density, lang: lang ?? parent.lang, dir: dir ?? parent.dir }),
    [theme, density, lang, dir, parent],
  );
  return (
    <RootContext.Provider value={settings}>
      <Component
        data-datum=""
        data-datum-theme={theme}
        data-datum-density={density}
        className={cx(app && 'datum-app', className)}
        {...rest}
      />
    </RootContext.Provider>
  );
}
