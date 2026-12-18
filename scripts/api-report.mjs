// The public API of each published TypeScript package, written to api/<package>.api.md so that a change to
// it shows in review (#62). `--check` fails when a report is out of date; without it the reports are rewritten.
//
// What is listed: every name the package's entry exports, with its kind and its type as TypeScript prints it.
// An interface or a class lists its members. Comments and implementation are left out, so only a change a
// consumer can see changes the report.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ts = createRequire(join(root, 'packages/react/package.json'))('typescript');
const check = process.argv.includes('--check');

const PACKAGES = [
  { name: '@assurance-forge/datum-react', dir: 'packages/react', entry: 'src/index.ts' },
  { name: '@assurance-forge/datum-charts', dir: 'packages/charts', entry: 'src/index.ts' },
  { name: '@assurance-forge/datum-quantity', dir: 'packages/quantity', entry: 'src/index.ts' },
  { name: '@assurance-forge/datum-tokens', dir: 'packages/tokens', entry: 'dist/tokens.ts' },
];

const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseFullyQualifiedType
  | ts.TypeFormatFlags.WriteArrayAsGenericType | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

function options(dir) {
  const file = [join(root, dir, 'tsconfig.json'), join(root, 'packages/react/tsconfig.json')].find(existsSync);
  const config = ts.readConfigFile(file, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(file));
  return { ...parsed.options, noEmit: true };
}

// A path in a printed type depends on where the repository is: keep only what follows the package folder.
const tidy = (text) => text.replace(/import\("[^"]*?\/(packages|node_modules)\/([^"]+)"\)\./g, (_, _kind, rest) => `import("${rest.replace(/\/index$/, '')}").`);

// Type parameters with their constraints and defaults.
function typeParams(checker, list, at) {
  if (!list?.length) return '';
  return `<${list.map((t) => {
    const c = t.getConstraint();
    const d = checker.getDefaultFromTypeParameter(t);
    return `${checker.typeToString(t)}${c ? ` extends ${tidy(checker.typeToString(c, at, FLAGS))}` : ''}${d ? ` = ${tidy(checker.typeToString(d, at, FLAGS))}` : ''}`;
  }).join(', ')}>`;
}

// A signature by its parameters' types: a destructured parameter is named `props` (or `argN`), so renaming
// what a component takes apart inside is not an API change.
function signature(checker, sig, at) {
  const params = sig.getParameters().map((p, i) => {
    const decl = p.valueDeclaration;
    const named = decl && ts.isParameter(decl) && !ts.isIdentifier(decl.name) ? (i ? `arg${i}` : 'props') : p.name;
    const rest = decl && ts.isParameter(decl) && decl.dotDotDotToken ? '...' : '';
    const optional = decl && ts.isParameter(decl) && (decl.questionToken || decl.initializer) ? '?' : '';
    return `${rest}${named}${optional}: ${tidy(checker.typeToString(checker.getTypeOfSymbolAtLocation(p, at), at, FLAGS))}`;
  });
  return `${typeParams(checker, sig.typeParameters, at)}(${params.join(', ')}): ${tidy(checker.typeToString(checker.getReturnTypeOfSignature(sig), at, FLAGS))}`;
}

const isReadonly = (property) => ((ts.getCheckFlags?.(property) ?? 0) & (ts.CheckFlags?.Readonly ?? 0))
  || (property.declarations ?? []).some((d) => ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Readonly);

function members(checker, type, at, skip = []) {
  const lines = [];
  for (const info of checker.getIndexInfosOfType(type)) {
    lines.push(`  ${info.isReadonly ? 'readonly ' : ''}[key: ${checker.typeToString(info.keyType)}]: ${tidy(checker.typeToString(info.type, at, FLAGS))};`);
  }
  for (const property of checker.getPropertiesOfType(type).filter((p) => !skip.includes(p.name)).sort((a, b) => a.name.localeCompare(b.name))) {
    const optional = property.flags & ts.SymbolFlags.Optional ? '?' : '';
    lines.push(`  ${isReadonly(property) ? 'readonly ' : ''}${property.name}${optional}: ${tidy(checker.typeToString(checker.getTypeOfSymbolAtLocation(property, at), at, FLAGS))};`);
  }
  for (const sig of type.getCallSignatures()) lines.push(`  ${signature(checker, sig, at)};`);
  for (const sig of type.getConstructSignatures()) lines.push(`  new ${signature(checker, sig, at)};`);
  return lines;
}

function describe(checker, symbol, name, at) {
  const out = [];
  const flags = symbol.flags;
  if (flags & ts.SymbolFlags.Interface) {
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    const bases = checker.getBaseTypes(type).map((b) => tidy(checker.typeToString(b, at, FLAGS)));
    out.push(`interface ${name}${typeParams(checker, type.typeParameters, at)}${bases.length ? ` extends ${bases.join(', ')}` : ''} {`, ...members(checker, type, at), '}');
  }
  if (flags & ts.SymbolFlags.TypeAlias) {
    const declaration = symbol.declarations?.find(ts.isTypeAliasDeclaration);
    const params = declaration?.typeParameters?.length ? `<${declaration.typeParameters.map((p) => p.getText()).join(', ')}>` : '';
    const text = declaration ? tidy(checker.typeToString(checker.getTypeFromTypeNode(declaration.type), at, FLAGS | ts.TypeFormatFlags.InTypeAlias)) : '?';
    out.push(`type ${name}${params} = ${text};`);
  }
  if (flags & ts.SymbolFlags.Class) {
    const instance = checker.getDeclaredTypeOfSymbol(symbol);
    const statics = members(checker, checker.getTypeOfSymbol(symbol), at, ['prototype']).map((line) => line.replace(/^ {2}(?!new )/, '  static '));
    out.push(`class ${name}${typeParams(checker, instance.typeParameters, at)} {`, ...statics, ...members(checker, instance, at), '}');
  } else if (flags & ts.SymbolFlags.Function) {
    for (const sig of checker.getTypeOfSymbol(symbol).getCallSignatures()) out.push(`function ${name}${signature(checker, sig, at)};`);
  } else if (flags & ts.SymbolFlags.Enum) {
    out.push(`enum ${name} { ${checker.getExportsOfModule(symbol).map((m) => m.name).join(', ')} }`);
  } else if (flags & ts.SymbolFlags.Variable) {
    out.push(`const ${name}: ${tidy(checker.typeToString(checker.getTypeOfSymbol(symbol), at, FLAGS))};`);
  }
  if (!out.length) out.push(`// ${name}: a kind this report does not describe`);
  return out.join('\n');
}

// The named types an exported declaration reaches that the package declares but does not export, such as a
// component's props: printed only by name where they are used, so they are described as well.
function reached(checker, symbols, inPackage) {
  const found = new Set();
  const seen = new Set();
  const visitType = (type) => {
    if (!type || seen.has(type)) return;
    seen.add(type);
    for (const named of [type.aliasSymbol, type.symbol]) {
      const decl = named?.declarations?.[0];
      if (named && decl && inPackage(decl.getSourceFile().fileName) && named.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Class)) visitSymbol(named);
    }
    for (const arg of type.aliasTypeArguments ?? []) visitType(arg);
    for (const arg of checker.getTypeArguments?.(type) ?? []) visitType(arg);
    if (type.isUnionOrIntersection()) type.types.forEach(visitType);
    if (type.flags & ts.TypeFlags.Object) {
      for (const property of checker.getPropertiesOfType(type)) {
        const decl = property.declarations?.[0];
        if (decl && inPackage(decl.getSourceFile().fileName)) visitType(checker.getTypeOfSymbol(property));
      }
      for (const sig of [...type.getCallSignatures(), ...type.getConstructSignatures()]) visitSignature(sig);
      for (const info of checker.getIndexInfosOfType(type)) visitType(info.type);
    }
  };
  const visitSignature = (sig) => {
    sig.getParameters().forEach((p) => visitType(checker.getTypeOfSymbol(p)));
    visitType(checker.getReturnTypeOfSignature(sig));
  };
  // The names a declaration writes: a union of intersections is expanded by the checker, and loses them.
  const visitNode = (node) => {
    if (!node) return;
    if (ts.isTypeReferenceNode(node) || ts.isExpressionWithTypeArguments(node)) {
      let named = checker.getSymbolAtLocation(ts.isTypeReferenceNode(node) ? node.typeName : node.expression);
      if (named && named.flags & ts.SymbolFlags.Alias) named = checker.getAliasedSymbol(named);
      const decl = named?.declarations?.[0];
      if (decl && inPackage(decl.getSourceFile().fileName) && named.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Class)) visitSymbol(named);
    }
    if (ts.isBlock(node)) return; // a function's body is not its API
    ts.forEachChild(node, visitNode);
  };
  const visitSymbol = (symbol) => {
    if (found.has(symbol)) return;
    found.add(symbol);
    for (const decl of symbol.declarations ?? []) if (inPackage(decl.getSourceFile().fileName)) visitNode(decl);
    if (symbol.flags & ts.SymbolFlags.TypeAlias) {
      const declaration = symbol.declarations?.find(ts.isTypeAliasDeclaration);
      if (declaration) visitType(checker.getTypeFromTypeNode(declaration.type));
    } else if (symbol.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.Class)) {
      const type = checker.getDeclaredTypeOfSymbol(symbol);
      visitType(type);
      checker.getBaseTypes(type).forEach(visitType);
      if (symbol.flags & ts.SymbolFlags.Class) visitType(checker.getTypeOfSymbol(symbol));
    } else {
      visitType(checker.getTypeOfSymbol(symbol));
    }
  };
  symbols.forEach(visitSymbol);
  return [...found].filter((s) => !symbols.includes(s));
}

function report(pkg) {
  const entry = join(root, pkg.dir, pkg.entry);
  const program = ts.createProgram([entry], options(pkg.dir));
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  const module = checker.getSymbolAtLocation(source);
  const exported = (module ? checker.getExportsOfModule(module) : []).sort((a, b) => a.name.localeCompare(b.name));
  const resolved = exported.map((symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol));
  const dir = join(root, pkg.dir).replace(/\\/g, '/');
  const inPackage = (file) => file.startsWith(`${dir}/`) && !file.includes('/node_modules/');
  const blocks = exported.map((symbol, i) => describe(checker, resolved[i], symbol.name, source));
  const unexported = reached(checker, resolved, inPackage)
    .map((symbol) => ({ symbol, name: symbol.name, file: symbol.declarations[0].getSourceFile().fileName.slice(dir.length + 1) }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file));
  const more = unexported.map(({ symbol, name, file }) => `// ${file}\n${describe(checker, symbol, name, source)}`);
  return [
    `# ${pkg.name}: public API`,
    '',
    'Generated by `pnpm api` from the package\'s entry. Never edit it by hand: a change here is a change a',
    'consumer can see, and is read in review. `pnpm check` fails when it is out of date.',
    '',
    '```ts',
    blocks.join('\n\n'),
    '```',
    '',
    ...(more.length ? [
      '## Reached, not exported',
      '',
      'Types the exports use that the package does not export by name, such as a component\'s props. A consumer',
      'meets them through the exports, so a change to them is a change to the API.',
      '',
      '```ts',
      more.join('\n\n'),
      '```',
      '',
    ] : []),
  ].join('\n');
}

let stale = 0;
mkdirSync(join(root, 'api'), { recursive: true });
for (const pkg of PACKAGES) {
  const file = join(root, 'api', `${pkg.name.split('/')[1]}.api.md`);
  const text = report(pkg);
  const was = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  if (was === text) continue;
  if (check) {
    stale++;
    console.error(`${file.slice(root.length + 1)} is out of date: run pnpm api, and read what changed.`);
  } else {
    writeFileSync(file, text);
    console.log(`wrote ${file.slice(root.length + 1)}`);
  }
}
if (stale) process.exit(1);
if (check) console.log('API reports: up to date.');
