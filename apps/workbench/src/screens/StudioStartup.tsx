import { useState } from 'react';
import { SegmentedControl } from '@datum-ui/react';
import { StartupPanel } from '../lib/parts';

/**
 * What Simulation Studio shows while it starts: one panel on the empty canvas,
 * nothing else competing with it. The switch below the panel is workbench-only.
 */
export function StudioStartupScreen() {
  const [variant, setVariant] = useState<'running' | 'failed'>('running');
  return (
    <div className="scr-startup">
      <StartupPanel failed={variant === 'failed'} />
      <SegmentedControl legend="Startup state (workbench only)" value={variant} onChange={setVariant}
        options={[{ value: 'running', label: 'Running' }, { value: 'failed', label: 'Failed' }]} />
    </div>
  );
}
