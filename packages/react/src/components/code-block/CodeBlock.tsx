import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../internal';

export type CodeBlockProps = Omit<ComponentPropsWithRef<'pre'>, 'children' | 'role' | 'tabIndex' | 'dir' | 'aria-label' | 'aria-labelledby'> & {
  /** What the code is, such as "Command for Claude Code". It is the block's name. */
  label: ReactNode;
  /** Hide the label visually, where the words above the block already say it; it remains the accessible name. */
  hideLabel?: boolean;
  /** The code, with its line breaks. Text only: what a person reads here is what they copy. */
  children: string;
};

/**
 * A command or a configuration to read and copy, not to edit (decisions/0061): monospace, its lines never
 * wrapped, scrolled sideways inside a box that never widens what holds it. One Tab stop, whether or not it
 * scrolls, so the arrow keys reach the end of a long line in every browser.
 *
 * Its Copy is a `Button` of the product's in a `.datum-action-row` under it, with the result beside it
 * (decisions/0060): the product owns the clipboard and the words. Copy the string given here, not the page's text.
 */
export function CodeBlock({ label, hideLabel, id, className, children, ...rest }: CodeBlockProps) {
  const autoId = useId();
  const labelId = `${id ?? autoId}-label`;
  return (
    <div className={cx('datum-field', className)}>
      <span id={labelId} className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'}>{label}</span>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolled block takes the focus so the keyboard can scroll it (WCAG 2.1.1) */}
      <pre id={id} className="datum-code-block" role="group" tabIndex={0} aria-labelledby={labelId} dir="ltr" translate="no" {...rest}>
        <code>{children}</code>
      </pre>
    </div>
  );
}
