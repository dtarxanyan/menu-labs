'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

/** One moment of a demo: its name, and when it comes, from the start of the round. */
export type ScenarioStep<Name extends string> = { name: Name; at: number };

export type Scenario<Name extends string> = {
  /** The step the demo is on. */
  step: Name;
  /** How many times the demo has gone round; a new round can replay an animation. */
  round: number;
  /** Whether the demo has come to `name` in this round. */
  reached: (name: Name) => boolean;
  /** Put on the demo's outer element, so it plays only while it is on screen. */
  ref: (element: HTMLElement | null) => void;
  /** The visitor asked for less movement: the demo shows its last step, still. */
  still: boolean;
  /** Moving now: on screen, not held, and movement not turned down. */
  playing: boolean;
};

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

/**
 * How late a step may come and still keep the round's clock. Later than this — the tab
 * was in the background, the laptop asleep — the demo goes on from the step it is on
 * instead of rushing through every step and round it missed.
 */
const lateToleranceMilliseconds = 1000;

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Plays a demo's steps one after another and goes round again after `roundLength`
 * milliseconds (react-dev.md, "The partner's landing page"). It waits while the demo is
 * off screen, so a demo is seen from where it was; and to a person who asked their
 * device for less movement it shows the last step at once, still.
 */
export function useScenario<Name extends string>(
  steps: readonly ScenarioStep<Name>[],
  roundLength: number,
  {
    paused = false,
  }: {
    /** Holds the demo on its step — as the AI section's rotation, once a tab is picked. */
    paused?: boolean;
  } = {},
): Scenario<Name> {
  const [position, setPosition] = useState({ index: 0, round: 0 });
  // When this round began, as the clock reads it — each step is timed from it, not from
  // the step before, so a late timer never makes the next one later too.
  const roundStartedAt = useRef<number | null>(null);
  const [element, setElement] = useState<HTMLElement | null>(null);
  // Where there is no IntersectionObserver to ask — the server — the demo counts as seen.
  const [onScreen, setOnScreen] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  const lessMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );

  useEffect(() => {
    if (!element || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  useEffect(() => {
    if (lessMotion || !onScreen || paused) {
      // Held: on its way again, the demo goes on from the step it is on.
      roundStartedAt.current = null;
      return;
    }
    const startedAt = (roundStartedAt.current ??=
      Date.now() - steps[position.index].at);
    const next = position.index + 1;
    const nextAt = next < steps.length ? steps[next].at : roundLength;
    const timer = setTimeout(
      () => {
        const late = Date.now() - (startedAt + nextAt);
        if (late > lateToleranceMilliseconds) {
          roundStartedAt.current = null;
        } else if (next >= steps.length) {
          roundStartedAt.current = startedAt + roundLength;
        }
        setPosition((current) =>
          next < steps.length
            ? { ...current, index: next }
            : { index: 0, round: current.round + 1 },
        );
      },
      Math.max(0, startedAt + nextAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [lessMotion, onScreen, paused, position, steps, roundLength]);

  const index = lessMotion ? steps.length - 1 : position.index;
  const reached = useCallback(
    (name: Name) => {
      const at = steps.findIndex((step) => step.name === name);
      return at !== -1 && at <= index;
    },
    [steps, index],
  );
  return {
    step: steps[index].name,
    round: position.round,
    reached,
    ref: setElement,
    still: lessMotion,
    playing: !lessMotion && onScreen && !paused,
  };
}
