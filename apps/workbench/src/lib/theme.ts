import { createContext, useContext } from 'react';
import { themes, type ThemeName } from '@assurance-forge/datum-tokens';

/** The theme of the stage being rendered (each stage in "Both" mode has its own). */
export const ThemeContext = createContext<ThemeName>('dark');

/** Theme values by name, for the viewport stand-in. A product canvas reads custom properties instead (watchCanvasStyle). */
export const useThemeColors = () => themes[useContext(ThemeContext)];
