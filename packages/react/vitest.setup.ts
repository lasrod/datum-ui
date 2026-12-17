import '@testing-library/jest-dom/vitest';

// jsdom has no layout, media queries or canvas. Charts need all three, so give
// them inert stand-ins; drawing itself is checked in the workbench screenshots.
if (typeof globalThis.matchMedia !== 'function') {
  // Writable, so a test can stand in a pointer that hovers.
  Object.defineProperty(globalThis, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false, media: query, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    }),
  });
}
if (typeof globalThis.ResizeObserver !== 'function') {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
}
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
