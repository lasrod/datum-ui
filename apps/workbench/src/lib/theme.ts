import { createContext, useContext } from 'react';
import { palettes, type PaletteName, type ThemeName } from '@assurance-forge/datum-tokens';

/** The theme of the stage being rendered (each stage in "Both" mode has its own). */
export const ThemeContext = createContext<ThemeName>('dark');

/** The palette every stage is in (decisions/0063). */
export const PaletteContext = createContext<PaletteName>('moss');

/** Theme values by name, for the viewport stand-in. A product canvas reads custom properties instead (watchCanvasStyle). */
export const useThemeColors = () => palettes[useContext(PaletteContext)][useContext(ThemeContext)];
