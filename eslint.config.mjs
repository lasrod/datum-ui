// Static checks beyond the type checker (#62): the rules of hooks, and what jsx-a11y can see in markup. Types
// are tsc's, so only typescript-eslint's rules that need no type information run here.
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**', '**/dist/**', '**/pkg/**', '.claude/**', 'plugins/**',
      'apps/workbench/test-results/**', 'apps/workbench/playwright-report/**', 'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      // The rules of hooks. The plugin's React Compiler rules are not taken: DATUM does not use the compiler,
      // and its components read the latest props from a ref on purpose.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      ...jsxA11y.flatConfigs.recommended.rules,
      // React Aria's `autoFocus` places the focus inside a menu as the APG says; only the DOM attribute is meant.
      'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }],
      // An element's own role is stated where CSS drops it: Safari drops a list's with `list-style: none`, and a
      // table laid out by grid or flex loses its row groups.
      'jsx-a11y/no-redundant-roles': ['error', { ol: ['list'], ul: ['list'], thead: ['rowgroup'], tbody: ['rowgroup'] }],
    },
  },
  {
    // A test's markup stands in for a product's own, such as a canvas or a row that takes keys from its owner.
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/no-noninteractive-tabindex': 'off',
      'jsx-a11y/no-autofocus': 'off',
    },
  },
  {
    // Thin, no-break and ideographic spaces in a pattern are what it is there to find.
    rules: { 'no-irregular-whitespace': ['error', { skipRegExps: true }] },
  },
  {
    rules: {
      // A name starting with `_` is unused on purpose: a prop taken out of a rest object, so it is not passed on.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    // What a product gives a component is shown as text, never read as HTML or run (docs/threat-model.md).
    files: ['packages/*/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-restricted-globals': ['error', ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB']
        .map((name) => ({ name, message: 'DATUM opens no connection and stores nothing.' }))],
      'no-restricted-syntax': ['error',
        { selector: 'JSXAttribute[name.name=/^(dangerouslySetInnerHTML|srcDoc)$/]', message: 'DATUM renders text as text.' },
        { selector: 'Property[key.name=/^(dangerouslySetInnerHTML|srcDoc)$/]', message: 'DATUM renders text as text.' },
        { selector: 'Property[key.value=/^(dangerouslySetInnerHTML|srcDoc)$/]', message: 'DATUM renders text as text.' },
        { selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML|srcdoc)$/]', message: 'DATUM renders text as text.' },
        { selector: 'AssignmentExpression[left.property.value=/^(innerHTML|outerHTML|srcdoc)$/]', message: 'DATUM renders text as text.' },
        { selector: 'CallExpression[callee.property.name=/^(insertAdjacentHTML|createContextualFragment|setHTMLUnsafe|parseFromString|parseHTMLUnsafe)$/]', message: 'DATUM renders text as text.' },
        { selector: 'CallExpression[callee.object.name="document"][callee.property.name=/^(write|writeln)$/]', message: 'DATUM renders text as text.' },
        { selector: 'CallExpression[callee.property.name="setAttribute"][arguments.0.value=/^(on.*|srcdoc)$/i]', message: 'A handler is a function, never text.' },
        { selector: 'CallExpression[callee.property.name="createElement"][arguments.0.value=/^script$/i]', message: 'DATUM loads and runs no script.' },
        { selector: 'JSXOpeningElement[name.name=/^(script|iframe|object|embed)$/]', message: 'DATUM loads and runs nothing of its own.' },
        { selector: 'CallExpression[callee.property.name="sendBeacon"]', message: 'DATUM opens no connection.' },
        { selector: 'MemberExpression[object.name="document"][property.name="cookie"]', message: 'DATUM stores nothing.' },
        { selector: 'MemberExpression[object.name=/^(window|globalThis|self)$/][property.name=/^(fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB)$/]', message: 'DATUM opens no connection and stores nothing.' },
        // An address can run code (`javascript:`), so each place that draws one is known and checks its scheme first.
        { selector: 'JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name=/^(href|xlinkHref|src|srcSet|action|formAction|poster|data)$/]', message: 'Draw an address only where its scheme has been checked, and say so here.' },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
