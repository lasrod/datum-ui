# 0089: A component is stable on a full NVDA pass, and never with a failure open

Status: accepted (2026-12-28). Issue #389. Chosen by the owner from three options.

## Context

A component's status is computed from its evidence (#59). Any screen-reader record made a candidate stable, also one
that said it failed or stopped half way. No component has a record yet, so none was promoted by this.

## Decision

1. **A record says what was tried**: the reader and its version, the browser, the platform, the DATUM version, the
   date, and a result for each step of the component's listening script.
2. **Its outcome is worked out, never written**: fail with any failed step, pass when every step passed, else
   incomplete.
3. **Stable needs a pass in NVDA on Windows**, with either browser, and no reader's last record failed. VoiceOver is
   shown as pending until it is heard (#63).
4. **A later record takes an earlier one's place** for the same reader, browser and platform only. A pass in Chrome
   does not resolve a failure in Firefox.
5. **The status page keeps automated, manual and screen-reader results apart**, each with its version, platform and
   date, and lists what is pending.

## Rejected

- **NVDA and VoiceOver both.** Stronger, but nothing could be stable until there is a Mac to test on.
- **Any one reader.** Stable would mean a different thing from one component to the next.

## Consequences

- A component loses stable when a new record fails.
- A step added to a listening script makes older passes incomplete, until the step is heard.
- A stable component can be unheard in VoiceOver. The page says so.
