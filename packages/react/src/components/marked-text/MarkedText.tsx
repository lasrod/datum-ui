import type { ComponentPropsWithoutRef } from 'react';

export type MarkedTextPiece = {
  text: string;
  /** Whether this piece is what was found. */
  found?: boolean;
};

export type MarkedTextProps = Omit<ComponentPropsWithoutRef<'span'>, 'children'> & {
  /** The whole text in order, cut where a found part starts and ends. Their spaces are their own: none are added. */
  pieces: ReadonlyArray<MarkedTextPiece>;
};

/**
 * A text with the parts a search found in `<mark>` (decisions/0094): an excerpt, a name or an identifier in a result. It
 * reads, and names what it labels, as the plain text does. For a text in a language of its own, give it `lang`.
 */
export function MarkedText({ pieces, className, ...rest }: MarkedTextProps) {
  return (
    <span {...rest} className={className ? `datum-marked-text ${className}` : 'datum-marked-text'}>
      {pieces.map(({ text, found }, i) => (found ? <mark key={i}>{text}</mark> : text))}
    </span>
  );
}
