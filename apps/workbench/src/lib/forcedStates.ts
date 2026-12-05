// Show :hover / :active / :focus-visible / :focus-within statically, so a state
// matrix can display every state at once without a pointer. Opt-in: nothing is
// forced outside a container marked data-force, so product screens are unaffected.
// Force one control per container: forcing focus on a whole list shows several focused
// rows at once, a state that cannot exist, and hides what a real focused row looks like.
//
// For each style rule using one of those pseudo-classes, insert a copy beside
// it (same layer, same @media) where the pseudo-class also matches inside a
// container marked data-force="hover" (etc.). `:is(...)` keeps the specificity
// of the original pseudo-class, so forced states cascade like real ones.
// Workbench-only: nothing here ships in @assurance-forge/datum-css.

const PSEUDO = /:(hover|active|focus-visible|focus-within)\b/g;
const MARK = 'data-wb-forced';

function rewrite(selector: string): string | null {
  if (!PSEUDO.test(selector)) return null;
  PSEUDO.lastIndex = 0;
  return selector.replace(PSEUDO, (_m, state: string) => {
    const alias = state === 'active' ? 'active' : state.startsWith('focus') ? 'focus' : 'hover';
    return `:is([data-force~="${alias}"], [data-force~="${alias}"] *)`;
  });
}

function walk(list: CSSRuleList, insert: (index: number, text: string) => void) {
  // Walk backwards so insertions do not shift the indices still to visit.
  for (let i = list.length - 1; i >= 0; i--) {
    const rule = list[i];
    if (!rule) continue;
    if (rule instanceof CSSStyleRule) {
      if (rule.selectorText.includes(MARK)) continue;
      const selector = rewrite(rule.selectorText);
      if (selector) {
        const body = rule.style.cssText;
        try {
          // :not() must come before a pseudo-element, or the whole selector is invalid.
          const marked = selector.split(',').map((part) => part.replace(/(::[\w-]+)?\s*$/, `:where(:not([${MARK}-never]))$1`)).join(',');
          insert(i + 1, `${marked} { ${body} }`);
        } catch {
          // A selector the engine rejects after rewriting is skipped, not fatal.
        }
      }
    } else if ('cssRules' in rule && 'insertRule' in rule) {
      const group = rule as CSSGroupingRule;
      walk(group.cssRules, (index, text) => group.insertRule(text, index));
    }
  }
}

const done = new WeakSet<CSSStyleSheet>();

function apply() {
  for (const sheet of [...document.styleSheets]) {
    if (done.has(sheet)) continue;
    try {
      walk(sheet.cssRules, (index, text) => sheet.insertRule(text, index));
      done.add(sheet);
    } catch {
      // Cross-origin sheet: unreadable, nothing to do.
    }
  }
}

export function installForcedStates() {
  apply();
  // Vite injects and replaces <style> elements during development (HMR).
  new MutationObserver(() => apply()).observe(document.head, { childList: true, subtree: true, characterData: true });
}
