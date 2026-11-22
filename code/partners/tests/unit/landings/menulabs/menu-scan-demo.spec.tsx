import { screen } from '@testing-library/react';
import { MenuScanDemo } from '@/landings/menulabs/menu-scan-demo';
import { advanceDemo } from '../../../support/advance-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

const foundRows = () => document.querySelectorAll('[data-found="true"]').length;

describe('MenuScanDemo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC1 — a printed Armenian menu read row by row, then the finished menu
  it('reads the printed menu row by row while its steps tick', async () => {
    renderWithTexts(<MenuScanDemo />, 'en');
    expect(screen.getByText('ՏԱՔ ՈՒՏԵՍՏՆԵՐ')).toBeInTheDocument();
    expect(screen.getByText('Step 1 · Photo of the menu')).toBeInTheDocument();
    expect(foundRows()).toBe(0);

    await advanceDemo(300);
    expect(foundRows()).toBe(1);
    await advanceDemo(2400);
    expect(foundRows()).toBe(4);
    expect(screen.getByText('Translating descriptions')).toBeInTheDocument();
  });

  it('shows the finished menu in the page’s language, by category', async () => {
    renderWithTexts(<MenuScanDemo />, 'en');

    await advanceDemo(4000);

    expect(screen.getByText('Step 2 · Menu ready')).toBeInTheDocument();
    expect(screen.getByText('Khorovats')).toBeInTheDocument();
    expect(
      screen.getByText('Homemade sweet pastry with khoriz'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('2 dishes')).toHaveLength(2);
    expect(screen.getByText('Publish')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hot dishes' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it.each([
    ['ru', 'Хоровац', '2 блюда'],
    ['hy', 'Խորոված', '2 ուտեստ'],
  ] as const)(
    'speaks %s in the finished menu',
    async (language, dish, count) => {
      renderWithTexts(<MenuScanDemo />, language);

      await advanceDemo(4000);

      expect(screen.getByText(dish)).toBeInTheDocument();
      expect(screen.getAllByText(count)).toHaveLength(2);
    },
  );
});
