# Security assurance case

Why a product can rely on DATUM's security, as a claim, the argument for it and the evidence. The threats one by one
are in the [threat model](threat-model.md). Read again at each change to what a component accepts or to the release
path; last on 2 January 2027.

## The claim

**Using a published DATUM package does not give an attacker a way into a product that follows the
[integration notes](integration.md).** It rests on four parts, each argued below:

1. What a product shows through a component is not run as code.
2. What npm serves is what this repository's source builds.
3. The source holds only what the maintainer chose to put there.
4. A fault that is found is fixed and made known.

It does not cover what the product does around a component, markup a product writes by hand, or a compromise of GitHub,
npm or the maintainer's account.

## What a product can expect

- React components show every text they are given to show as text, and a link goes only to a scheme on its list.
- A number field reads typed text by one grammar: a finite number, a request for more, or a refusal.
- Extreme numbers and long text of the kinds tested do not hang or crash a component.
- No package opens a connection, stores anything, or runs a script when installed.
- Every release is signed, names the commit it was made from, and lists what it was made with.

It can **not** expect DATUM to check its data's meaning, escape its own HTML, or protect a page that already runs an
attacker's script.

## Trust boundaries

| Boundary | What crosses | Guard |
| --- | --- | --- |
| A product's content to a component | Text, addresses, numbers that the product may not have written | Rendered as text; lists of allowed schemes; one grammar for numbers |
| A dependency's author to this repository | Code that runs in builds or ships beside DATUM | The lockfile's hashes, seven days' wait, audits, the list of licences |
| A pull request to CI | Code that is not reviewed yet | From a fork: a read-only token. From a branch of this repository, which only the maintainer's account can push: no secret to read, and no way to npm |
| A change to master | Code, workflows, documents | A pull request with every required check passed, the secret scan among them; the maintainer's merge; no outside code |
| CI to npm | The tarballs | The maintainer's approval, a tag on master that is signed, a job that builds nothing and holds no stored token. One login can give both the tag and the approval |
| npm to a product | The packages | HTTPS, hashes, signatures and provenance |

## 1. Content is not run

- **No component makes HTML from a string.** ESLint refuses `dangerouslySetInnerHTML`, `innerHTML` and the like, `eval`
  and script addresses in the packages' source (`eslint.config.mjs`).
- **A link goes only to an allowed scheme.** `safeHref`, `externalHref` and `DownloadLink` each hold a list of what may
  open, not of what may not. Property tests try made-up addresses and hidden `javascript:` ones
  (`packages/react/src/links.property.test.tsx`).
- **A typed number is read by one strict grammar.** For any text it gives a finite number, asks for more, or refuses
  (`packages/quantity/src/quantity.property.test.ts`).
- **Markup stays text.** A test gives every component markup that would run, as the text it takes
  (`packages/react/src/hostileText.test.tsx`).
- **CodeQL** reads each change for cross-site scripting and other known weaknesses.

## 2. What is served is what was built

- **The path from a tag to npm** takes only a signed tag on master whose commit passed every check that runs on master, and a person's
  approval. Each threat to it has its defence in the [threat model](threat-model.md#threats-and-their-defences).
- **Anyone can check it:** npm provenance, an attestation and a bill of materials
  ([how](threat-model.md#how-to-check-a-release)).
- **The build repeats.** On 2 January 2027 0.6.8 was packed twice more with the corrected script, and the two sets were the
  same byte for byte. Five of the six were also npm's own ([the record](security/repeat-build-0.6.8.md)).

## 3. The source is what the maintainer chose

- **Master takes a change only when the required checks pass,** and refuses a force push.
- **No outside code is merged,** and nobody else can write to the repository ([GOVERNANCE.md](../GOVERNANCE.md)).
- **Dependencies are few and pinned,** and watched each week ([security-practices.md](security-practices.md)).
- **No secret is in the repository:** the whole history is scanned on each change.

**What is weak here:** one person holds every key. The maintainer reviews changes selectively, and no second person does.
Required checks and agents' reviews cover more, and do not replace a second person.

## 4. Faults are fixed

- **Reports are private,** answered within 7 days and assessed within 30 ([SECURITY.md](../SECURITY.md)).
- **Known advisories** in what products install stop a change; the rest are looked for each week.
- **A fix comes with a test** that fails without it ([CONTRIBUTING.md](../CONTRIBUTING.md)).

## Design principles

Saltzer and Schroeder's, as they apply to a UI library and its release:

| Principle | How it is met |
| --- | --- |
| Economy of mechanism | One grammar for numbers, and no server, store or network code |
| Fail-safe defaults | A scheme not on the list does not open; a registry that does not answer stops a release |
| Complete mediation | Each address is checked when it is drawn; each tarball is compared before it is published |
| Open design | Source, rules, decisions and workflows are public; nothing depends on hiding them |
| Separation of privilege | Met in part: a release needs a signed tag and an approval, but one login can give both |
| Least privilege | Workflow tokens read only, and each that writes says why; the publishing job installs nothing |
| Least common mechanism | The bill of materials is made away from the tarballs; release jobs share no cache |
| Psychological acceptability | The safe way is the default: a product gets text and checked links without asking |

## Common weaknesses, and what counters them

The list starts from MITRE's [CWE Top 25 of 2026](https://cwe.mitre.org/top25/archive/2026/2026_cwe_top25.html), and adds
what the threat model and the security review found for a UI library and its release.

| Weakness | Counter | Evidence |
| --- | --- | --- |
| Cross-site scripting (CWE-79) | Text stays text, no HTML from strings, allowed schemes | [Hostile text](security/evidence.md#hostile-text), [no HTML from strings](security/evidence.md#no-html-from-strings), [link addresses](security/evidence.md#link-addresses) |
| Style injection (a form of CWE-74) | A length that could start another declaration is left out | [Style values](security/evidence.md#style-values-and-link-attributes) |
| Misleading links (CWE-601, CWE-1007) | `ExternalLink` shows the address it opens, as its text or in a tooltip, its host in ASCII, and refuses a user name before the host. **Not shown:** the address of one with its own label in a `Table` cell, where the table's tooltip shows the cell's text, and the addresses of `Toggletip`'s link and `DownloadLink` | [Link addresses](security/evidence.md#link-addresses) |
| A link that reaches its opener (CWE-1022) | `ExternalLink` opens a new tab with `rel="noopener noreferrer"`, and nothing passed to it changes that. The other links open none | [Link attributes](security/evidence.md#style-values-and-link-attributes) |
| Improper input validation (CWE-20) | The number grammar and the lists of schemes | [Number grammar](security/evidence.md#number-grammar) |
| Slow reading of text (CWE-1333, CWE-407) | CodeQL looks for slow patterns, and a number field refuses text over 1,000 characters before it reads it | [Extreme values](security/evidence.md#extreme-values) |
| Work without end (CWE-400, CWE-835) | A chart counts its ticks before it makes them | [Extreme values](security/evidence.md#extreme-values) |
| Vulnerable or malicious dependencies (CWE-1395, CWE-506) | Pinned versions, audits, seven days' wait | [Dependency controls](security/evidence.md#dependency-controls) |
| Secrets in the source (CWE-798) | Push protection, and a scan of the whole history | [Changes to master](security/evidence.md#changes-to-master) |
| Code injected into a workflow (CWE-94) | zizmor; values reach scripts through the environment | [Workflow permissions](security/evidence.md#workflow-permissions) |

**Left out of the Top 25, with the reason:**

- **Memory errors** (CWE-121, 122, 125, 416, 787): the packages are TypeScript, CSS and fonts.
- **Commands, databases, files and requests** (CWE-22, 77, 78, 89, 98, 434, 502, 918): the packages run no command and open no
  file, database or connection.
- **Access control and data exposure** (CWE-200, 269, 284, 287, 288, 306, 693, 862, 863): the packages have no users, accounts
  or stored data. Access to the repository and to npm is in the [threat model](threat-model.md).
