import { createContext, useContext } from 'react';
import { themes, type ThemeName } from '@datum-ui/tokens';

/** The theme of the stage being rendered (each stage in "Both" mode has its own). */
export const ThemeContext = createContext<ThemeName>('dark');

/** Resolved colours for canvas/WebGL drawing, which cannot read CSS variables. */
export const useThemeColors = () => themes[useContext(ThemeContext)];
