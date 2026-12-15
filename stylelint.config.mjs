// "Semantic tokens only" (CLAUDE.md, docs/component-contract.md), checked by machine (#62). Not a style guide:
// it looks for raw colours, radii and spacing in the component CSS, and nothing else.
//
// A raw size that is right is disabled on its own line with the reason after `--`.

/** A length other than zero in px or rem. `1em` and `1lh` follow the text, and are no spacing of their own. */
const LENGTH = /(?<![\w.-])(?!0+(?:\.0+)?(?:px|rem))\d*\.?\d+(?:px|rem)\b/;

/** Colours CSS names, as words of a value. Not `transparent`, `currentColor`, or the system's, which forced colours need. */
const NAMED = /(?<![\w-])(?:black|white|gray|grey|red|green|blue|yellow|orange|purple|pink|brown|silver|navy|teal|olive|maroon|lime|aqua|cyan|magenta|fuchsia)(?![\w-])/i;

export default {
  reportNeedlessDisables: true,
  reportDescriptionlessDisables: true,
  rules: {
    'color-no-hex': true,
    'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color'],
    'declaration-property-value-disallowed-list': [
      {
        '/color$|^(?:background|border|outline|box-shadow|fill|stroke|text-decoration)/': [NAMED],
        '/radius$/': [LENGTH],
        '/^(?:margin|padding|gap$|row-gap$|column-gap$)/': [LENGTH],
      },
      { message: (property, value) => `"${property}: ${value}" has a raw value: use a token (docs/component-contract.md)` },
    ],
  },
};
