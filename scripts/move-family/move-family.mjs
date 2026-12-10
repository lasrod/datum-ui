// Move one component family into folders of its own (decisions/0044), from a config:
//   node move-family.mjs <config.json>
// {
//   "name": "select", "Name": "Select",
//   "css": ["select.css"],                      packages/css/src/<f> -> components/<name>/<f>
//   "react": ["Select.tsx"],                    packages/react/src/<f> -> components/<name>/<f>
//   "tests": ["Select.test.tsx"],               moved beside the React files
//   "describes": { "datum.test.tsx": ["Tree"] } describe blocks cut into components/<name>/<Name>.test.tsx
//   "blocks": ["Select"],                       <Block title> on the Components page -> <Name>Specimen.tsx
//   "checks": ["// --- Select"]                 interact.mjs sections (heading prefixes) -> <name>.checks.mjs
// }
// It moves files with git mv, rewrites relative imports, computes which page declarations go with the
// blocks (exporting any the page still uses), and passes the checks every harness name they use.
// It prints what it did; typecheck, the registry and pnpm accept are the proof.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, posix } from 'node:path';

const ROOT = (process.env.DATUM_ROOT ?? 'C:/development/datum-ui').split('\\').join('/').replace(/\/?$/, '/');
const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const { name, Name } = cfg;
const ts = createRequire('C:/development/datum-ui/packages/react/package.json')('typescript');
const read = (p) => readFileSync(ROOT + p, 'utf8');
const write = (p, s) => { mkdirSync(dirname(ROOT + p), { recursive: true }); writeFileSync(ROOT + p, s); };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'pipe' }).toString();
const must = (c, what) => { if (!c) throw new Error(what); };
const log = (...a) => console.log(...a);

// The names a node refers to: not a property, attribute or member name, and not inside a skipped subtree.
const isReference = (n) => {
  const p = n.parent;
  if (!p) return true;
  if ((ts.isPropertyAccessExpression(p) || ts.isQualifiedName(p)) && p.name === n) return false;
  if ((ts.isJsxAttribute(p) || ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p)) && p.name === n) return false;
  if (ts.isBindingElement(p) && p.propertyName === n) return false;
  // A name being declared is not a reference to a top-level name it may shadow.
  if ((ts.isBindingElement(p) || ts.isParameter(p) || ts.isVariableDeclaration(p) || ts.isFunctionDeclaration(p)
    || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isTypeAliasDeclaration(p) || ts.isInterfaceDeclaration(p)
    || ts.isTypeParameterDeclaration(p) || ts.isImportSpecifier(p) || ts.isImportClause(p)) && p.name === n) return false;
  return true;
};
const idsIn = (node, skip = new Set()) => {
  const s = new Set();
  const v = (n) => { if (skip.has(n)) return; if (ts.isIdentifier(n) && isReference(n)) s.add(n.text); ts.forEachChild(n, v); };
  v(node);
  return s;
};
// The names a node declares inside itself (parameters, bindings, local variables and functions), so a
// reference to one of them is local, not to a top-level name it shadows. Coarse: it does not split scopes
// within the node, which can only miss a dependency, and the typecheck finds that.
const localsIn = (node) => {
  const s = new Set();
  const v = (n) => {
    if (n !== node && (ts.isBindingElement(n) || ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n))
      && n.name && ts.isIdentifier(n.name)) s.add(n.name.text);
    ts.forEachChild(n, v);
  };
  // A top-level statement's own names are not its locals.
  if (ts.isVariableStatement(node)) node.declarationList.declarations.forEach((d) => ts.forEachChild(d, v));
  else ts.forEachChild(node, v);
  return s;
};
const refsOf = (node, skip) => { const locals = localsIn(node); return new Set([...idsIn(node, skip)].filter((id) => !locals.has(id))); };

// --- CSS --------------------------------------------------------------------------------------
const cssTarget = (f) => ((cfg.css ?? []).length === 1 ? `${name}.css` : f);
for (const f of cfg.css ?? []) {
  const from = `packages/css/src/${f}`, to = `packages/css/src/components/${name}/${cssTarget(f)}`;
  mkdirSync(dirname(ROOT + to), { recursive: true });
  git('mv', from, to);
  const index = read('packages/css/src/index.css');
  must(index.includes(`@import "./${f}";`), `index.css has no @import of ${f}`);
  write('packages/css/src/index.css', index.replace(`@import "./${f}";`, `@import "./components/${name}/${cssTarget(f)}";`));
  log('css', from, '->', to);
}

// --- React --------------------------------------------------------------------------------------
const reactDir = `packages/react/src/components/${name}`;
const movedReact = [...(cfg.react ?? []), ...(cfg.tests ?? [])];
const stem = (f) => f.replace(/\.tsx?$/, '');
for (const f of movedReact) {
  mkdirSync(ROOT + reactDir, { recursive: true });
  git('mv', `packages/react/src/${f}`, `${reactDir}/${f}`);
}
const movedStems = new Set(movedReact.map(stem));
// Imports inside the moved files: a sibling that moved stays './X'; anything else goes up two.
for (const f of movedReact) {
  const p = `${reactDir}/${f}`;
  const s = read(p).replace(/(from\s+')\.\/([^']+)'/g, (m, a, spec) => (movedStems.has(spec) ? m : `${a}../../${spec}'`));
  write(p, s);
}
// Files that import a moved file.
const srcFiles = git('ls-files', 'packages/react/src').split('\n').filter((p) => /\.(tsx?|mts)$/.test(p) && !p.startsWith(reactDir));
for (const p of srcFiles) {
  if (!existsSync(ROOT + p)) continue;
  const depth = p.split('/').length - 'packages/react/src/x'.split('/').length;
  const up = depth === 0 ? './' : '../'.repeat(depth);
  let s = read(p), changed = false;
  for (const st of movedStems) {
    const re = new RegExp(`(from\\s+')${up.replace(/\./g, '\\.')}${st}'`, 'g');
    if (re.test(s)) { s = s.replace(re, `$1${up}components/${name}/${st}'`); changed = true; }
  }
  if (changed) { write(p, s); log('imports', p); }
}

// --- describe blocks into the family's test file ---------------------------------------------------
const cutImports = new Map(); // module -> { def, named: Set }
const cutTexts = [];
for (const [file, names] of Object.entries(cfg.describes ?? {})) {
  const p = `packages/react/src/${file}`;
  const src = read(p);
  const sf = ts.createSourceFile(p, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const cut = [];
  for (const st of sf.statements) {
    const call = ts.isExpressionStatement(st) && ts.isCallExpression(st.expression) ? st.expression : null;
    if (call && call.expression.getText(sf) === 'describe' && ts.isStringLiteral(call.arguments[0]) && names.includes(call.arguments[0].text)) cut.push(st);
  }
  must(cut.length === names.length, `${file}: found ${cut.length} of ${names.join(', ')}`);
  const text = cut.map((st) => src.slice(st.getFullStart(), st.getEnd()).replace(/^\n+/, '')).join('\n\n');
  // Imports the cut text uses, from the file's own imports.
  const imports = sf.statements.filter(ts.isImportDeclaration);
  const textRefs = idsIn(ts.createSourceFile('t.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  const used = (id) => textRefs.has(id);
  const head = [];
  for (const im of imports) {
    const spec = im.moduleSpecifier.text;
    const clause = im.importClause;
    const parts = [];
    if (clause?.name && used(clause.name.text)) parts.push(clause.name.text);
    const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings)
      ? clause.namedBindings.elements.filter((e) => used(e.name.text)).map((e) => e.getText(sf)) : [];
    if (!parts.length && !named.length) continue;
    const to = spec.startsWith('./') ? `../../${spec.slice(2)}` : spec;
    const e = cutImports.get(to) ?? { def: null, named: new Set() };
    if (parts.length) e.def = parts[0];
    for (const n of named) e.named.add(n);
    cutImports.set(to, e);
  }
  cutTexts.push(text);
  // Remove from the catch-all, then drop names it no longer uses.
  let rest = src;
  for (const st of [...cut].reverse()) rest = rest.slice(0, st.getFullStart()) + rest.slice(st.getEnd());
  rest = pruneImports(rest, p);
  write(p, rest.replace(/\n{3,}/g, '\n\n'));
  log('describes', names.join(', '), 'from', file);
}
if (cutTexts.length) {
  const target = `${reactDir}/${Name}.test.tsx`;
  must(!existsSync(ROOT + target), `${target} exists; merge by hand`);
  const bare = (n) => n.replace(/^type /, '');
  const head = [...cutImports].sort(([a], [b]) => (a.startsWith('.') - b.startsWith('.')) || a.localeCompare(b)).map(([to, e]) => {
    const named = [...e.named].sort((a, b) => bare(a).localeCompare(bare(b)));
    return `import ${[e.def, named.length ? `{ ${named.join(', ')} }` : ''].filter(Boolean).join(', ')} from '${to}';`;
  });
  write(target, `${head.join('\n')}\n\n${cutTexts.join('\n\n')}\n`);
  log('describes ->', target);
}

// Remove named imports a file no longer uses (whole import if nothing is left, never a side-effect import).
function pruneImports(src, p) {
  const sf = ts.createSourceFile(p, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const refs = new Set();
  for (const st of sf.statements) if (!ts.isImportDeclaration(st)) for (const id of idsIn(st)) refs.add(id);
  const used = (id) => refs.has(id);
  let out = src;
  for (const im of [...sf.statements.filter(ts.isImportDeclaration)].reverse()) {
    const clause = im.importClause;
    if (!clause) continue;
    const def = clause.name && used(clause.name.text) ? clause.name.text : null;
    const els = clause.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [];
    const keep = els.filter((e) => used(e.name.text));
    if (!clause.namedBindings && def) continue;
    if (keep.length === els.length && (def || !clause.name)) continue;
    const spec = im.moduleSpecifier.getText(sf);
    const typeOnly = clause.isTypeOnly ? 'type ' : '';
    const multiline = im.getText(sf).includes('\n');
    const list = keep.map((e) => e.getText(sf));
    const named = list.length ? (multiline ? `{\n${list.map((x) => `  ${x},`).join('\n')}\n}` : `{ ${list.join(', ')} }`) : '';
    const text = def || named ? `import ${typeOnly}${[def, named].filter(Boolean).join(', ')} from ${spec};` : '';
    out = out.slice(0, im.getStart(sf)) + text + out.slice(im.getEnd());
  }
  return out.replace(/^\n/gm, (m, i) => m);
}

// --- The specimen -------------------------------------------------------------------------------------
if (cfg.blocks?.length) {
  const p = 'apps/workbench/src/pages/Components.tsx';
  const src = read(p);
  const sf = ts.createSourceFile(p, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const decls = new Map(); // name -> statement
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) {
      decls.set(st.name.text, st);
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) decls.set(d.name.text, st);
    } else if (ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st)) {
      decls.set(st.name.text, st);
    }
  }
  const blocks = [];
  const visit = (n) => {
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText(sf) === 'Block') {
      const t = n.openingElement.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'title');
      const title = t?.initializer && ts.isStringLiteral(t.initializer) ? t.initializer.text : null;
      if (title && cfg.blocks.includes(title)) blocks.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  must(blocks.length === cfg.blocks.length, `found ${blocks.length} of the blocks ${cfg.blocks.join(', ')}`);
  // Close over the page's declarations the blocks reach.
  const moved = new Set();
  // "also": page declarations that belong to the family though no block of its own uses them, such as
  // its cell in a matrix that compares components.
  const queue = [...blocks];
  for (const n of cfg.also ?? []) {
    must(decls.has(n), `no page declaration ${n}`);
    if (!moved.has(decls.get(n))) { moved.add(decls.get(n)); queue.push(decls.get(n)); }
  }
  // "state": declarations in the page function that only the blocks use (their useState, a constant);
  // they move into the specimen function's body.
  const bindingNames = (nm) => ts.isIdentifier(nm) ? [nm.text] : nm.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : bindingNames(e.name)));
  let pageFn = blocks[0]?.parent;
  while (pageFn && !((ts.isFunctionDeclaration(pageFn) || ts.isArrowFunction(pageFn)) && pageFn.body && ts.isBlock(pageFn.body))) pageFn = pageFn.parent;
  const stateStmts = [];
  const stateNames = new Set();
  for (const n of cfg.state ?? []) {
    const found = pageFn?.body.statements.find((st) => ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => bindingNames(d.name).includes(n)));
    must(found, `state: no declaration of ${n} in the page function`);
    if (!stateStmts.includes(found)) {
      stateStmts.push(found);
      queue.push(found);
      for (const d of found.declarationList.declarations) for (const b of bindingNames(d.name)) stateNames.add(b);
    }
  }
  while (queue.length) {
    for (const id of refsOf(queue.pop())) {
      const st = decls.get(id);
      if (st && !moved.has(st)) { moved.add(st); queue.push(st); }
    }
  }
  // Names a block takes from the function it sits in (the page's state, say) do not move by closure:
  // refuse, naming them, so they are moved by hand rather than found by the type checker.
  for (const b of blocks) {
    const enclosing = new Set();
    for (let n = b.parent; n && n !== sf; n = n.parent) {
      if ((ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && n.body) {
        for (const l of localsIn(n.body)) enclosing.add(l);
        for (const prm of n.parameters) prm.name.forEachChild?.((e) => ts.isBindingElement(e) && ts.isIdentifier(e.name) && enclosing.add(e.name.text));
      }
    }
    const fromFn = [...refsOf(b)].filter((id) => enclosing.has(id) && !decls.has(id) && id !== 'fixture' && !stateNames.has(id)); // fixture is passed as a prop
    must(!fromFn.length, `the block ${b.openingElement.attributes.properties.find((a) => a.name?.getText(sf) === 'title')?.initializer?.getText(sf)} uses ${fromFn.join(', ')} from the page function: move that state into a component first`);
  }
  const movedStmts = [...moved].sort((a, b) => a.getStart(sf) - b.getStart(sf));
  // What remains of the page, to see which moved names it still needs.
  const cuts = [...movedStmts.map((st) => [st.getFullStart(), st.getEnd()]), ...stateStmts.map((st) => [st.getFullStart(), st.getEnd()]), ...blocks.map((b) => [b.getStart(sf), b.getEnd()])].sort((a, b) => a[0] - b[0]);
  let remaining = '', at = 0;
  for (const [s, e] of cuts) { remaining += src.slice(at, s); at = e; }
  remaining += src.slice(at);
  {
    const rest = idsIn(ts.createSourceFile('r.tsx', remaining, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    const left = [...stateNames].filter((n) => rest.has(n));
    must(!left.length, `state: the rest of the page still uses ${left.join(', ')}`);
  }
  const stateText = stateStmts.map((st) => '  ' + src.slice(st.getStart(sf), st.getEnd())).join('\n');
  const movedNames = [...decls].filter(([, st]) => moved.has(st)).map(([n]) => n);
  // A moved name the rest of the page still refers to is shared: exported from the specimen, imported back.
  const stillUsed = new Set();
  for (const st of sf.statements) {
    if (moved.has(st) || ts.isImportDeclaration(st)) continue;
    for (const id of refsOf(st, new Set(blocks))) stillUsed.add(id);
  }
  const shared = movedNames.filter((n) => stillUsed.has(n));
  const usesFixture = blocks.some((b) => idsIn(b).has('fixture'));
  // The specimen file.
  // Each declaration keeps the blank line (or none) that stood before it; the first starts the text.
  const movedText = movedStmts.map((st, i) => {
    const full = src.slice(st.getFullStart(), st.getEnd());
    let t = full.replace(/^\n+/, '');
    const gap = i === 0 ? '' : /^\n\s*\n/.test(full) ? '\n' : '';
    const names = ts.isVariableStatement(st) ? st.declarationList.declarations.map((d) => d.name.getText(sf)) : [st.name?.text];
    if (names.some((n) => shared.includes(n)) && !/^(\/\/.*\n|\/\*[\s\S]*?\*\/\n)*export /.test(t)) t = t.replace(/^((?:\/\/.*\n|\/\*[\s\S]*?\*\/\n)*)/, '$1export ');
    return gap + t;
  }).join('\n');
  const blockText = blocks.map((b) => {
    const line = src.lastIndexOf('\n', b.getStart(sf)) + 1;
    return src.slice(line, b.getEnd()).split('\n').map((l) => '  ' + l.replace(/^ {4}/, '')).join('\n');
  }).join('\n\n');
  const body = blocks.length > 1 ? `    <>\n${blockText.split('\n').map((l) => '  ' + l).join('\n')}\n    </>` : blockText;
  const specText = `${movedText}\n\n/** ${blocks.length > 1 ? `The ${cfg.label ?? Name}'s blocks on the Components page: ${cfg.blocks.map((b) => `"${b}"`).join(' and ')}.` : `The ${cfg.blocks[0]} block on the Components page.`} */\nexport function ${Name}Specimen(${usesFixture ? '{ fixture }: { fixture: string }' : ''}) {\n${stateText ? stateText + '\n' : ''}  return (\n${body}\n  );\n}\n`;
  // Its imports: whatever it uses from the page's imports, with paths one folder deeper.
  const imports = sf.statements.filter(ts.isImportDeclaration);
  const specIds = idsIn(ts.createSourceFile('s.tsx', specText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  const head = [];
  for (const im of imports) {
    const spec = im.moduleSpecifier.text;
    const clause = im.importClause;
    if (!clause) continue;
    const def = clause.name && specIds.has(clause.name.text) ? clause.name.text : null;
    const named = clause.namedBindings && ts.isNamedImports(clause.namedBindings)
      ? clause.namedBindings.elements.filter((e) => specIds.has(e.name.text)).map((e) => e.getText(sf)) : [];
    if (!def && !named.length) continue;
    const to = spec.startsWith('../') ? `../${spec}` : spec;
    head.push(`import ${clause.isTypeOnly ? 'type ' : ''}${[def, named.length ? `{ ${named.join(', ')} }` : null].filter(Boolean).join(', ')} from '${to}';`);
  }
  const specPath = `apps/workbench/src/components/${name}/${Name}Specimen.tsx`;
  must(!existsSync(ROOT + specPath), `${specPath} exists`);
  write(specPath, `${head.join('\n')}\n\n${specText}`.replace(/^[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'));
  // The page: cut, put the specimen where the first block was, import it and what it shares.
  let page = '';
  at = 0;
  const firstBlock = blocks[0];
  for (const [s, e] of cuts) {
    page += src.slice(at, s);
    if (s === firstBlock.getStart(sf)) page += `<${Name}Specimen${usesFixture ? ' fixture={fixture}' : ''} />`;
    at = e;
  }
  page += src.slice(at);
  // Later blocks leave an empty line where they stood.
  page = page.replace(/\n[ \t]*\n([ \t]*\n)+/g, '\n\n');
  const lastImport = page.lastIndexOf('\nimport ');
  const lineEnd = page.indexOf('\n', page.indexOf(';', lastImport));
  page = page.slice(0, lineEnd + 1) + `import { ${[`${Name}Specimen`, ...shared].join(', ')} } from '../components/${name}/${Name}Specimen';\n` + page.slice(lineEnd + 1);
  page = pruneImports(page, p);
  write(p, page);
  log("specimen", specPath, `(moved: ${movedNames.join(", ")}; shared back: ${shared.join(", ") || "none"})`);
}

// --- The browser checks ---------------------------------------------------------------------------------
if (cfg.checks?.length) {
  const p = 'apps/workbench/scripts/interact.mjs';
  const lines = read(p).split('\n');
  const sections = cfg.checks.map((h) => {
    const s = lines.findIndex((l) => l.startsWith(h));
    must(s >= 0, `no section ${h}`);
    let e = lines.findIndex((l, i) => i > s && l.startsWith('// --- '));
    if (e < 0) e = lines.findIndex((l, i) => i > s && /^if \(failed\)|^await browser\.close/.test(l));
    while (lines[e - 1].trim() === '') e--;
    const body = lines.slice(s + 1, e);
    return { s, e, heading: lines[s], body };
  }).sort((a, b) => a.s - b.s);
  const declared = sections.flatMap((x) => x.body.map((l) => l.match(/^(?:const|let|async function|function) ([A-Za-z_$][\w$]*)/)?.[1]).filter(Boolean));
  {
    const inside = new Set(sections.flatMap((x) => Array.from({ length: x.e - x.s }, (_, i) => x.s + i)));
    const outside = lines.filter((l, i) => !inside.has(i)).join('\n');
    const leaked = declared.filter((n) => new RegExp(`(?<![.\\w$])${n}\\b`).test(outside));
    must(!leaked.length, `the sections declare ${leaked.join(', ')}, which the rest of interact.mjs uses: move them to the harness first`);
    if (declared.length) log('checks: top-level helpers moving with them:', declared.join(', '));
  }
  const top = new Set(lines.map((l) => l.match(/^(?:const|let|async function|function) ([A-Za-z_$][\w$]*)/)?.[1]).filter((n) => n && !declared.includes(n)));
  const text = sections.flatMap((x) => x.body).join('\n');
  const uses = [...top].filter((n) => new RegExp(`(?<![.\\w$])${n}\\b`).test(text));
  const indent = (b) => b.map((l) => (l ? '  ' + l : l)).join('\n');
  const heading = (l) => l.replace(/^\/\/ --- /, '// ').replace(/ -+$/, '');
  const mod = `// The ${Name}'s checks in a real browser, run by apps/workbench/scripts/interact.mjs against a running
// dev server. Its helpers come from there, so every check prints and counts as the others do.
export default async function ${name.replace(/-(\w)/g, (m, c) => c.toUpperCase())}Checks({ ${uses.join(', ')} }) {
${sections.map((x) => `  ${heading(x.heading)}\n${indent(x.body)}`).join('\n\n')}
}
`;
  const checksPath = `apps/workbench/src/components/${name}/${name}.checks.mjs`;
  write(checksPath, mod);
  const fn = `${name.replace(/-(\w)/g, (m, c) => c.toUpperCase())}Checks`;
  const out = [...lines];
  for (const x of [...sections].reverse()) out.splice(x.s, x.e - x.s, ...(x === sections[0] ? [x.heading, `await ${fn}({ ${uses.join(', ')} });`] : []));
  const lastImport = out.findLastIndex((l) => l.startsWith('import '));
  out.splice(lastImport + 1, 0, `import ${fn} from '../src/components/${name}/${name}.checks.mjs';`);
  write(p, out.join('\n').replace(/\n{3,}/g, '\n\n'));
  log('checks', checksPath, `(${(mod.match(/\bcheck\(/g) ?? []).length} check calls; helpers: ${uses.join(', ')})`);
}

// --- The registry's paths --------------------------------------------------------------------------------
{
  const p = 'docs/components.json';
  let s = read(p);
  for (const f of cfg.css ?? []) s = s.replaceAll(`"packages/css/src/${f}"`, `"packages/css/src/components/${name}/${cssTarget(f)}"`);
  for (const f of movedReact) s = s.replaceAll(`"packages/react/src/${f}"`, `"${reactDir}/${f}"`);
  // Describe blocks cut from a shared test file: the row names the new file in its place, and keeps the
  // shared file only while it still imports one of the row's exports.
  if (cutTexts.length) {
    const label = cfg.label ?? Name;
    const at = s.indexOf(`"name": ${JSON.stringify(label)}`);
    must(at >= 0, `registry: no row named ${label}`);
    const row = JSON.parse(s).components.find((r) => r.name === label);
    const ts0 = s.indexOf('"tests": [', at);
    const te = s.indexOf(']', ts0) + 1;
    const target = `${reactDir}/${Name}.test.tsx`;
    const importsRow = (path) => {
      const body = read(path);
      const imports = [...body.matchAll(/^import[^;]*?from '[^']*';/gms)].map((m) => m[0]).join('\n');
      return row.exports.some((e) => new RegExp(`\\b${e}\\b`).test(imports));
    };
    const tests = [];
    for (const t of row.tests) {
      const cutFrom = Object.keys(cfg.describes).some((f) => t === `packages/react/src/${f}`);
      if (cutFrom && !tests.includes(target)) tests.push(target);
      if (!cutFrom || importsRow(t)) tests.push(t);
    }
    if (!tests.includes(target)) tests.unshift(target);
    s = s.slice(0, ts0) + `"tests": ${JSON.stringify(tests).replace(/","/g, '", "')}` + s.slice(te);
    log('registry tests', tests.join(', '));
  }
  write(p, s);
  // Keyboard labels that left interact.mjs or a catch-all test: point them at their new file.
  const reg = JSON.parse(s);
  const moves = [];
  for (const row of reg.components) if (Array.isArray(row.keyboard)) for (const k of row.keyboard) {
    const esc = k.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b(?:check|it|test)\\(\\s*['"\`]${esc}`);
    if (existsSync(ROOT + k.in) && re.test(read(k.in))) continue;
    for (const cand of [`apps/workbench/src/components/${name}/${name}.checks.mjs`, `${reactDir}/${Name}.test.tsx`]) {
      if (existsSync(ROOT + cand) && re.test(read(cand))) { moves.push([k.in, cand, k.label]); break; }
    }
  }
  for (const [from, to, label] of moves) s = s.replace(`{ "in": "${from}", "label": ${JSON.stringify(label)} }`, `{ "in": "${to}", "label": ${JSON.stringify(label)} }`);
  write(p, s);
  log('registry', `${moves.length} keyboard pointers moved`);
}

// --- The CHANGELOG's list --------------------------------------------------------------------------------
{
  const p = 'CHANGELOG.md';
  const s = read(p);
  const m = s.match(/Moved so far: ([^\n(]+)\n/);
  must(m, 'CHANGELOG has no "Moved so far"');
  write(p, s.replace(m[0], `Moved so far: ${m[1].trim()}, ${cfg.label ?? Name}\n`));
  log("changelog", `${m[1].trim()}, ${cfg.label ?? Name}`);
}
