import { act, fireEvent, screen, within } from '@testing-library/react';
import { AiShowcase } from '@/landings/menulabs/ai-showcase';
import { advanceDemo } from '../../../support/advance-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

function renderShowcase(language: 'hy' | 'en' | 'ru' = 'en') {
  renderWithTexts(<AiShowcase head={<h2>AI works for you</h2>} />, language);
}

/** A press, at once: user-event waits on timers, which are fake here. */
function press(element: HTMLElement) {
  act(() => {
    fireEvent.click(element);
  });
}

function pressKey(key: string) {
  act(() => {
    fireEvent.keyDown(document.activeElement as HTMLElement, { key });
  });
}

const selectedTab = () =>
  screen
    .getAllByRole('tab')
    .find((tab) => tab.getAttribute('aria-selected') === 'true');

describe('AiShowcase', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC1 — three features, each with its description in sight
  it('shows the three features with their descriptions, the first one playing', () => {
    renderShowcase();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.querySelector('b')?.textContent)).toEqual([
      'AI builds your menu for you',
      'The menu listens to your voice',
      'An AI waiter in 100+ languages',
    ]);
    expect(tabs[1]).toHaveTextContent('Out of tan? Just say so.');
    expect(selectedTab()).toHaveTextContent('● On screen now');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName(
      /AI builds your menu/,
    );
  });

  // AC1 — the demos go round by themselves, each for its own length
  it('goes from one demo to the next by itself', async () => {
    renderShowcase();

    await advanceDemo(9000);
    expect(selectedTab()).toHaveAccessibleName(/The menu listens/);
    await advanceDemo(19000);
    expect(selectedTab()).toHaveAccessibleName(/An AI waiter/);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Serveur IA');
  });

  it('stays on the demo the visitor picked', async () => {
    renderShowcase();

    press(screen.getByRole('tab', { name: /An AI waiter/ }));
    await advanceDemo(40000);

    expect(selectedTab()).toHaveAccessibleName(/An AI waiter/);
  });

  it('moves between the features with the arrow keys', () => {
    renderShowcase();
    screen.getAllByRole('tab')[0].focus();

    pressKey('ArrowDown');
    expect(screen.getByRole('tab', { name: /The menu listens/ })).toHaveFocus();
    expect(selectedTab()).toHaveAccessibleName(/The menu listens/);

    pressKey('ArrowUp');
    pressKey('ArrowUp');
    expect(selectedTab()).toHaveAccessibleName(/An AI waiter/);
  });

  it('shows the next demo, and any one by its dot', () => {
    renderShowcase();

    press(screen.getByRole('button', { name: 'Next demo →' }));
    expect(selectedTab()).toHaveAccessibleName(/The menu listens/);

    const dots = screen.getByRole('group', { name: 'Demos' });
    press(within(dots).getByRole('button', { name: 'Demo 3 of 3: AI waiter' }));
    expect(selectedTab()).toHaveAccessibleName(/An AI waiter/);
    expect(
      within(dots).getByRole('button', { name: 'Demo 3 of 3: AI waiter' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('shows no filling bar to a visitor who asked for less movement', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    renderShowcase();

    expect(
      selectedTab()?.querySelector('span.absolute.bottom-0'),
    ).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('is in Armenian on an Armenian page', () => {
    renderShowcase('hy');

    expect(
      screen.getByRole('tab', { name: /ԱԲ-ն կստեղծի մենյուն/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Հաջորդ դեմոն →' }),
    ).toBeInTheDocument();
  });
});
