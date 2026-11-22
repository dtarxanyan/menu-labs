import { act } from '@testing-library/react';

/**
 * Moves a demo's clock on, a tenth of a second at a time: React draws a step only when
 * `act` ends, and only then does the demo set the timer for the next one. Needs
 * `vi.useFakeTimers()`.
 */
export async function advanceDemo(milliseconds: number) {
  for (let passed = 0; passed < milliseconds; passed += 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.min(100, milliseconds - passed));
    });
  }
}
