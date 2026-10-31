import type { ComponentPropsWithRef, ElementType } from 'react';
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
  return (
    <Component
      data-datum=""
      data-datum-theme={theme}
      data-datum-density={density}
      className={cx(app && 'datum-app', className)}
      {...rest}
    />
  );
}
