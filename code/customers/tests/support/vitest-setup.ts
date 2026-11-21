// Matchers such as toBeDisabled() and toHaveTextContent() for every test.
import '@testing-library/jest-dom/vitest';

// jsdom lacks what Radix's Select calls when it opens; without these, choosing an option
// throws in tests although it works in every browser.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

// jsdom lacks ResizeObserver, which Radix's Switch calls inside a form (the edit sheets).
globalThis.ResizeObserver ??= class {
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
};
