import type { ReactNode } from 'react';

export type Option<V extends string> = {
  value: V;
  label: ReactNode;
  /**
   * What a label that is a code or an abbreviation stands for: "English" for "EN". Read after the label and
   * not seen, so the name is "EN English" and starts with what is seen, which is what a person says to a
   * voice command (WCAG 2.5.3). Where it starts with the label itself ("JA（日本語）"), it is the whole name.
   * It is the whole name of a label that is not text, too.
   */
  accessibleName?: string;
  icon?: ReactNode;
  disabled?: boolean;
  /**
   * Says why this option exists but cannot be chosen now. It stays in the keyboard
   * order, so the reason can be reached, and choosing it does nothing.
   */
  unavailable?: string;
};

/** An option's label as seen, and its name as read: see `accessibleName`. */
export function OptionName({ option: { label, accessibleName } }: { option: Pick<Option<string>, 'label' | 'accessibleName'> }) {
  // One element, so a label of several nodes is one item in its row: the row's gap is the icon's (#211).
  if (!accessibleName) return <span>{label}</span>;
  return (
    <>
      <span aria-hidden="true">{label}</span>
      <span className="datum-visually-hidden">
        {typeof label === 'string' && !accessibleName.startsWith(label) ? `${label} ${accessibleName}` : accessibleName}
      </span>
    </>
  );
}
