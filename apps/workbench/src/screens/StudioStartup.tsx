import { StartupPanel } from '../lib/parts';

/**
 * What Simulation Studio shows while it starts: one panel on the empty canvas,
 * nothing else competing with it. The workbench's Fixture control picks the state.
 */
export function StudioStartupScreen({ failed = false }: { failed?: boolean }) {
  return (
    <div className="scr-startup">
      <StartupPanel failed={failed} />
    </div>
  );
}
