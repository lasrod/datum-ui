import { useId, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { cx } from '../../internal';

export type DocumentBlockProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'role' | 'tabIndex' | 'lang' | 'aria-label' | 'aria-labelledby'> & {
  /** What the document is, such as "Licence of zlib". It is the block's name. */
  label: ReactNode;
  /** Hide the label visually, where the words above the block already say it; it remains the accessible name. */
  hideLabel?: boolean;
  /** The text's own language, where it is not the interface's, such as an English licence in a Japanese one (WCAG 3.1.2). */
  language?: string;
  /** The text's direction. */
  dir?: 'ltr' | 'rtl' | 'auto';
  /** How many lines it grows to before it scrolls. `null` for as tall as its text: it then takes no Tab stop. */
  maxRows?: number | null;
  /** The text, with its line breaks and spaces, which are kept. */
  children: string;
};

/**
 * A long text to read, such as a licence, as it was given (decisions/0079). Its lines wrap, and it scrolls inside a
 * box, as one Tab stop. A command or a configuration is a `CodeBlock`, whose lines never wrap.
 */
export function DocumentBlock({ label, hideLabel, language, dir = 'ltr', maxRows = 16, id, className, style, children, ...rest }: DocumentBlockProps) {
  const autoId = useId();
  const labelId = `${id ?? autoId}-label`;
  const whole = maxRows === null;
  return (
    <div className={cx('datum-field', className)}>
      <span id={labelId} className={hideLabel ? 'datum-visually-hidden' : 'datum-field-label'}>{label}</span>
      <div id={id} className="datum-document-block" role="group" tabIndex={whole ? undefined : 0} aria-labelledby={labelId}
        lang={language} dir={dir} translate="no" data-whole={whole ? '' : undefined}
        style={whole || maxRows === 16 ? style : { ...style, '--datum-document-max-rows': maxRows } as CSSProperties} {...rest}>
        {children}
      </div>
    </div>
  );
}
