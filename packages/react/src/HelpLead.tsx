/**
 * What follows a warning's lead, so it stays on a line with the first word: a no-break space after a lead
 * that ends in a Latin character ("Warning:"), a word joiner after full-width punctuation ("注意："),
 * which carries its own space.
 */
export const leadSeparator = (lead: string) => (/[\x00-\x7f]$/.test(lead) ? '\u00a0' : '\u2060');

/** A warning's lead, as the product writes it, punctuation and all, in medium weight. */
export function HelpLead({ lead }: { lead: string }) {
  return (
    <>
      <strong className="datum-help-lead">{lead}</strong>
      {leadSeparator(lead)}
    </>
  );
}
