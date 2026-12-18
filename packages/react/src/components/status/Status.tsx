import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../internal';

export type Tone = 'neutral' | 'success' | 'warning' | 'error' | 'info';

/** Status text with a shape cue, so it never relies on colour alone. */
export function Status({ tone = 'neutral', className, ...rest }: ComponentPropsWithRef<'span'> & { tone?: Tone }) {
  return <span className={cx('datum-status', className)} data-tone={tone === 'neutral' ? undefined : tone} {...rest} />;
}
