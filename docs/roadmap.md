# Roadmap

What DATUM means to do until the end of 2027, and what it will not do. Written on 2 January 2027. It says what comes
first, not when: dates follow the needs of the products. The open items themselves are in [backlog.md](backlog.md)
and the [issues](https://github.com/lasrod/datum-ui/issues).

## To do

1. **Check what only a person or a device can** (#63): NVDA and VoiceOver on every component, Safari, a touch device and
   Windows' contrast themes. This is what makes a component stable
   ([decisions/0089](decisions/0089-what-makes-a-component-stable.md)).
2. **Settle the confirmed defects** in the [backlog](backlog.md#confirmed-defects), those that reach a product first.
3. **Serve Assurance Forge and the other products:** what each has still to adopt or has asked for is in
   [pilots.md](pilots.md). A component is added when a product needs it.
4. **Keep the repository one a safety tool can rely on** (#64): the practices in the
   [assurance case](assurance-case.md), kept true as the repository changes.
5. **Keep up with what DATUM rests on:** React, React Aria and the browsers, within 30 days of a proposed update.

## Not planned

- Simulation, safety or other domain logic, in any package.
- A component library for a framework other than React. Plain HTML with the CSS is the way for the rest.
- Styles made at run time, or a utility-class framework ([integration.md](integration.md)).
- Code from outside contributors ([CONTRIBUTING.md](../CONTRIBUTING.md)).
- Certification under a safety or accessibility standard ([safety-tools.md](safety-tools.md)).
- A date for 1.0.
