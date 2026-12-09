# 0039 — Tab labels are short, so a narrow dock's tabs fit on one row

**Status:** accepted, 9 December 2026. Answers issue #51. Builds on
[0022](0022-workspace.md) and the contract's rule that tabs wrap rather than scroll.

## Context

Tabs wrap: a tab that does not fit goes whole onto another row, and nothing hides behind a scroll. In
Assurance Forge's right dock, at its 14rem minimum, "Element Properties" and "Pattern Properties" each
took a row of their own: a 63px tab bar, two rows of tabs before any content, in English and in
Japanese. Nothing said what to do about it.

An interaction designer offered four options, shot from the running workbench at 14rem in English and
Japanese: wrapping as now; a rule that tab labels are short; a minimum dock width that fits the labels;
and an overflow menu for the tabs that do not fit. The owner chose the rule.

## Decision

1. **A tab's label is a word or two that tells it from its neighbours**: "Element" and "Pattern", 要素 and
   パターン, not "Element Properties" and "Pattern Properties". The full name belongs in what the tab shows,
   its panel's title or subject. In a dock at its minimum, two or three tabs and the dock's Hide fit on
   one row in English and Japanese (at 14rem, "Element" and "Pattern" leave 49px in English and 65px in
   Japanese).
2. **Wrapping stays the fallback.** A label that does not fit, a third or fourth tab, or a longer
   translation still wraps whole onto another row. Nothing is hidden, truncated or scrolled.
3. **No minimum dock width for tabs, and no overflow menu.** A minimum that fits the labels took 96px
   (English) to 111px (Japanese) from the work surface and moved with every label and locale. An
   overflow menu fitted with 7px to spare at the minimum width, hid the other tabs, and needs a keyboard
   model the WAI-ARIA patterns do not give. Revisit it if a dock ever needs more than about three tabs.

## Basis

Apple's Human Interface Guidelines, Material Design and Carbon all ask for tab labels of one or two
words. The rule costs no code and holds in both languages; wrapping already guarantees nothing is lost
when it is broken.

## Consequences

- Products choose tab labels to the rule; Assurance Forge renames its right dock's two views.
- A long label still works, and costs a row.
