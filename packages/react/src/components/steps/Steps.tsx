import { Status, type Tone } from '../../components/status/Status';
import { cx } from '../../internal';

/** `skipped`: will not run, because an earlier step failed. */
export type StepState = 'done' | 'current' | 'waiting' | 'failed' | 'skipped';

const TONE: Record<StepState, Tone> = { done: 'success', current: 'info', waiting: 'neutral', failed: 'error', skipped: 'neutral' };

export interface StepsProps {
  steps: ReadonlyArray<{ label: string; state: StepState }>;
  /** The word shown for each state. Copy is a prop: pass the translation. */
  stateLabels?: Record<StepState, string>;
  /** Names the list, e.g. "Startup steps". */
  'aria-label'?: string;
  className?: string;
}

const ENGLISH: Record<StepState, string> = { done: 'Done', current: 'In progress', waiting: 'Waiting', failed: 'Failed', skipped: 'Not run' };

/** The stages of a long operation and the state of each, as shape plus word. */
export function Steps({ steps, stateLabels = ENGLISH, className, ...rest }: StepsProps) {
  return (
    // role="list" because Safari drops list semantics with list-style: none.
    <ol role="list" className={cx('datum-steps', className)} {...rest}>
      {/* By place: two steps may share a name. */}
      {steps.map((step, index) => (
        <li key={index} className="datum-step" data-state={step.state}
          aria-current={step.state === 'current' || step.state === 'failed' ? 'step' : undefined}>
          <span className="datum-step-name">{step.label}</span>
          <Status tone={TONE[step.state]}>{stateLabels[step.state]}</Status>
        </li>
      ))}
    </ol>
  );
}
