import { screen, within } from '@testing-library/react';
import { KitchenScene } from '@/landings/menulabs/kitchen-scene';
import { advanceDemo } from '../../../support/advance-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

const notices = () =>
  within(screen.getByTestId('waiter-notices'))
    .getAllByText(/./, { selector: 'b' })
    .map((title) => title.textContent);

describe('KitchenScene', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC1 — the cook speaks to the screen; the waiter's phone hears of it, newest on top
  it('plays the kitchen’s round: a call, "ready" by voice, "out of tan", the bill', async () => {
    renderWithTexts(<KitchenScene />, 'en');
    expect(notices()).toEqual(['New order · table 7']);
    expect(screen.getByTestId('cook-said')).toHaveTextContent(
      'Say: “Khorovats for table 4 is ready”',
    );

    await advanceDemo(1000);
    expect(notices()[0]).toBe('Table 3 is calling a waiter');

    await advanceDemo(3200);
    expect(screen.getByTestId('cook-said')).toHaveTextContent(
      '“Khorovats for table 4 is ready”',
    );

    await advanceDemo(1700);
    expect(notices()[0]).toBe('Ready: Khorovats ×2 · table 4');
    expect(screen.getAllByText('Ready')).toHaveLength(2);

    await advanceDemo(3900);
    expect(notices()[0]).toBe('Out of tan');
    expect(screen.getByText('out · hidden from the menu')).toBeInTheDocument();

    await advanceDemo(2800);
    expect(notices()).toEqual([
      'Table 5 asks for the bill',
      'Out of tan',
      'Ready: Khorovats ×2 · table 4',
      'Table 3 is calling a waiter',
    ]);
  });

  it('ticks the orders’ timers, the late one in its own colour', async () => {
    renderWithTexts(<KitchenScene />, 'en');
    expect(screen.getByText('14:05')).toBeInTheDocument();

    await advanceDemo(3000);

    expect(screen.getByText('14:08')).toBeInTheDocument();
    expect(screen.getByText('03:15')).toBeInTheDocument();
  });

  it('keeps the timers still while the scene is off screen', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private readonly onChange: IntersectionObserverCallback) {}
        observe = (target: Element) =>
          this.onChange(
            [{ isIntersecting: false, target } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        disconnect = () => undefined;
      },
    );
    renderWithTexts(<KitchenScene />, 'en');

    await advanceDemo(3000);

    expect(screen.getByText('14:05')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('is in Russian on a Russian page', () => {
    renderWithTexts(<KitchenScene />, 'ru');

    expect(screen.getByText('Кухня · Bistro Verde')).toBeInTheDocument();
    expect(notices()).toEqual(['Новый заказ · стол 7']);
  });
});
