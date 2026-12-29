# What DATUM gives a safety tool

DATUM is not qualified, certified or assessed under any safety or security standard, and makes no claim that a
product using it conforms to one. What it offers a product such as Assurance Forge is a library whose
releases can be traced and checked, and an honest record of what was tested.

## What is not claimed

- **No functional-safety qualification.** Standards such as IEC 61508, ISO 26262 and DO-178C place their
  requirements on a product and how it is developed. Where a product needs confidence in the tools and
  libraries it uses (ISO 26262-8 clause 11, DO-330), that assessment is the product's, of its own use of DATUM.
- **No accessibility conformance.** WCAG conformance belongs to a complete page, not to a library. DATUM's
  components are built and checked to help a product meet WCAG 2.2 AA; the product's own screens decide
  whether it does.
- **No guarantee of fitness.** The licence ([LICENSE](../LICENSE)) gives DATUM as it is.

## What is offered

| What | Where it is |
| --- | --- |
| One version for every package, so a product never has to find a compatible set | [decisions/0013](decisions/0013-distribution.md) |
| What each release changed, and how to migrate | [CHANGELOG.md](../CHANGELOG.md) |
| npm provenance naming this repository, the release workflow and the commit | each package's npm page, or `npm audit signatures` |
| Signed tags, a person's approval of each release, and tarballs published as they were verified | [threat-model.md](threat-model.md) |
| A CycloneDX bill of materials and an attestation of each release's files | the GitHub release; [threat-model.md](threat-model.md) says how to check them |
| How to report a vulnerability, and how fast it is answered | [SECURITY.md](../SECURITY.md) |
| What DATUM trusts, the threats between it and a product, and the defence for each | [threat-model.md](threat-model.md) |
| How far each component is proven, and what it lacks | [component-status.md](component-status.md) |

## What was tested, and what was not

- **Tested:** unit tests of the components' behaviour (React Testing Library in jsdom); keyboard, focus,
  selection and layout checks, axe on the workbench's pages in both themes, and the plain-HTML consumer with no
  framework, each in Playwright's Chromium, Firefox and WebKit; visual comparison in Chromium against baselines for
  a bounded set of views, in both themes, at compact and touch density, in English and Japanese. A change
  is merged once the Chromium ones pass. From the release after 0.6.4, a version is published only where its commit passed
  them in all three engines ([releasing.md](releasing.md)).
- **Not tested, unless a component's status says so:** Safari itself (Playwright's WebKit is not Safari), screen
  readers (NVDA, JAWS, VoiceOver), a touch device, Windows' contrast themes beyond forced-colours emulation, and real
  right-to-left text. Visual baselines are taken on Windows only.

## What a product should do

- Pin the exact DATUM version it ships, and move on it deliberately, reading the changelog.
- Check the provenance of what it installs.
- Test its own screens: their accessibility, their behaviour, and how they read in the languages it ships.
- Escape untrusted content it puts into DATUM's plain-HTML markup itself: only the React components render
  every string as text ([threat-model.md](threat-model.md), "Content from outside").
