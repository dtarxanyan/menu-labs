// Matchers such as toBeDisabled() and toHaveTextContent() for every test.
import '@testing-library/jest-dom/vitest';
import { MotionGlobalConfig } from 'motion/react';

// jsdom lacks what Radix's Select calls when it opens; without these, choosing an option
// throws in tests although it works in every browser.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

// The landing page's demos animate with Motion; in tests every move ends at once, so a
// test sees each step's frame without waiting for it.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no `matchMedia` and no `IntersectionObserver`, which the demos ask: here no
// one asks for less movement, and every demo is on screen.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }) as MediaQueryList;

globalThis.IntersectionObserver ??= class {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds = [];
  constructor(private readonly onChange: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.onChange(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  unobserve = () => undefined;
  disconnect = () => undefined;
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;
