import { act, renderHook } from '@testing-library/react';
import { useScenario } from '@/landings/menulabs/use-scenario';

const steps = [
  { name: 'first', at: 0 },
  { name: 'second', at: 1000 },
  { name: 'third', at: 2500 },
] as const;

type Step = (typeof steps)[number]['name'];

/** The demo's element, as the page would give it to the scenario's `ref`. */
function onPage(scenario: { ref: (element: HTMLElement | null) => void }) {
  act(() => scenario.ref(document.createElement('div')));
}

describe('useScenario', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // AC1 — a demo plays its steps in order, each at its time
  it('plays the steps in order and goes round again', () => {
    const { result } = renderHook(() => useScenario<Step>(steps, 4000));
    onPage(result.current);
    expect(result.current.step).toBe('first');

    act(() => vi.advanceTimersByTime(999));
    expect(result.current.step).toBe('first');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.step).toBe('second');
    expect(result.current.reached('first')).toBe(true);
    expect(result.current.reached('third')).toBe(false);

    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.step).toBe('third');

    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.step).toBe('first');
    expect(result.current.round).toBe(1);
  });

  // A step that comes late does not push the next one later: each is timed from the
  // round's start.
  it('keeps every step at its own time when one comes late', () => {
    const { result } = renderHook(() => useScenario<Step>(steps, 4000));
    onPage(result.current);

    // One long wait: "second" at 1 000 ms is drawn only when it ends, at 2 500 ms.
    act(() => vi.advanceTimersByTime(2500));
    expect(result.current.step).toBe('second');
    // "third" was due at 2 500 ms, so it comes at once, not 1 500 ms from now.
    act(() => vi.advanceTimersByTime(0));
    expect(result.current.step).toBe('third');
  });

  // A tab in the background or a laptop asleep: the timer fires minutes late. The demo
  // goes on one step, not through every step and round it missed.
  it('goes on one step after a long sleep, without rushing through what it missed', () => {
    const { result } = renderHook(() => useScenario<Step>(steps, 4000));
    onPage(result.current);

    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.step).toBe('second');

    act(() => vi.advanceTimersByTime(0));
    expect(result.current.step).toBe('second');
    expect(result.current.round).toBe(0);

    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.step).toBe('third');
  });

  it('counts a step not in the scenario as not reached', () => {
    const { result } = renderHook(() => useScenario<string>(steps, 4000));

    expect(result.current.reached('first')).toBe(true);
    expect(result.current.reached('not a step')).toBe(false);
  });

  it('says when the demo is playing', () => {
    const { result, rerender } = renderHook(
      ({ paused }) => useScenario<Step>(steps, 4000, { paused }),
      { initialProps: { paused: false } },
    );
    onPage(result.current);
    expect(result.current.playing).toBe(true);

    rerender({ paused: true });
    expect(result.current.playing).toBe(false);
  });

  it('waits while the demo is off screen, and goes on from there', () => {
    let reportOnScreen: (onScreen: boolean) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(onChange: IntersectionObserverCallback) {
          reportOnScreen = (isIntersecting) =>
            onChange(
              [{ isIntersecting } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            );
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    const { result } = renderHook(() => useScenario<Step>(steps, 4000));
    onPage(result.current);

    act(() => reportOnScreen(false));
    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.step).toBe('first');

    act(() => reportOnScreen(true));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.step).toBe('second');
  });

  it('shows the last step at once, still, to a person who asked for less movement', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { result } = renderHook(() => useScenario<Step>(steps, 4000));
    onPage(result.current);

    expect(result.current.step).toBe('third');
    act(() => vi.advanceTimersByTime(10000));
    expect(result.current.step).toBe('third');
    expect(result.current.round).toBe(0);
  });

  it('leaves no timer behind when the demo leaves the page', () => {
    const { result, unmount } = renderHook(() =>
      useScenario<Step>(steps, 4000),
    );
    onPage(result.current);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
