import { createContext, useContext } from 'react';
import { SETTINGS, defaultsOf, type SettingValues } from './exampleSettings';

/** The example drawn by itself, in a window of its own (#397), and what its settings are. Null on a whole page. */
export const AloneContext = createContext<{ id: string; values: SettingValues } | null>(null);

/** Whether a block is drawn: all are on a page, and one is alone. */
export function useDrawn(id: string) {
  const alone = useContext(AloneContext);
  return { drawn: alone === null || alone.id === id, alone: alone?.id === id };
}

/** An example's own settings: from the address where it is alone, and its first of each on its page. */
export function useSettings<Id extends keyof typeof SETTINGS>(id: Id): SettingValues {
  const alone = useContext(AloneContext);
  return alone?.id === id ? alone.values : defaultsOf(id);
}
