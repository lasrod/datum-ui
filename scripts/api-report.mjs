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
  const types = sig.typeParameters?.length ? `<${sig.typeParameters.map((t) => {
    const c = t.getConstraint();
    return `${checker.typeToString(t)}${c ? ` extends ${tidy(checker.typeToString(c, at, FLAGS))}` : ''}`;
  }).join(', ')}>` : '';
  return `${types}(${params.join(', ')}): ${tidy(checker.typeToString(checker.getReturnTypeOfSignature(sig), at, FLAGS))}`;
}

function members(checker, type, at) {
  const lines = [];
  for (const property of checker.getPropertiesOfType(type).sort((a, b) => a.name.localeCompare(b.name))) {
    const optional = property.flags & ts.SymbolFlags.Optional ? '?' : '';
    const readonly = (ts.getCheckFlags?.(property) ?? 0) & ts.CheckFlags?.Readonly ? 'readonly ' : '';
    lines.push(`  ${readonly}${property.name}${optional}: ${tidy(checker.typeToString(checker.getTypeOfSymbolAtLocation(property, at), at, FLAGS))};`);
  }
  for (const sig of type.getCallSignatures()) lines.push(`  ${signature(checker, sig, at)};`);
  return lines;
}

function describe(checker, exported, at) {
  const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
  const name = exported.name;
  const out = [];
  const flags = symbol.flags;
  if (flags & ts.SymbolFlags.Interface) {
    const type = checker.getDeclaredTypeOfSymbol(symbol);
    const params = type.typeParameters?.length ? `<${type.typeParameters.map((p) => checker.typeToString(p)).join(', ')}>` : '';
    const bases = checker.getBaseTypes(type).map((b) => tidy(checker.typeToString(b, at, FLAGS)));
    out.push(`interface ${name}${params}${bases.length ? ` extends ${bases.join(', ')}` : ''} {`, ...members(checker, type, at), '}');
  }
  if (flags & ts.SymbolFlags.TypeAlias) {
    const declaration = symbol.declarations?.find(ts.isTypeAliasDeclaration);
    const params = declaration?.typeParameters?.length ? `<${declaration.typeParameters.map((p) => p.getText()).join(', ')}>` : '';
    const text = declaration ? tidy(checker.typeToString(checker.getTypeFromTypeNode(declaration.type), at, FLAGS | ts.TypeFormatFlags.InTypeAlias)) : '?';
    out.push(`type ${name}${params} = ${text};`);
  }
  if (flags & ts.SymbolFlags.Class) {
    const type = checker.getTypeOfSymbol(symbol);
    const instance = checker.getDeclaredTypeOfSymbol(symbol);
    out.push(`class ${name} {`, ...type.getConstructSignatures().map((s) => `  new ${signature(checker, s, at)};`), ...members(checker, instance, at), '}');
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

function report(pkg) {
  const entry = join(root, pkg.dir, pkg.entry);
  const program = ts.createProgram([entry], options(pkg.dir));
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  const module = checker.getSymbolAtLocation(source);
  const exported = module ? checker.getExportsOfModule(module) : [];
  const blocks = exported.sort((a, b) => a.name.localeCompare(b.name)).map((symbol) => describe(checker, symbol, source));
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
