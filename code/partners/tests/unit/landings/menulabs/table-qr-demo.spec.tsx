import { fireEvent, screen } from '@testing-library/react';
import { TableQrDemo } from '@/landings/menulabs/table-qr-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

function typeTable(value: string) {
  fireEvent.change(screen.getByLabelText('Table number'), {
    target: { value },
  });
}

describe('TableQrDemo', () => {
  // AC1 — a code for every table: another number, another code and card
  it('draws the code and the card of the table typed', () => {
    renderWithTexts(<TableQrDemo />, 'en');
    expect(
      screen.getByRole('img', { name: "The menu's QR code for table 7" }),
    ).toHaveAttribute(
      'data-address',
      'https://bistro-verde.menulabs.com/menu/main?table=7',
    );
    expect(screen.getByText('Table 7')).toBeInTheDocument();

    typeTable('12');

    expect(
      screen.getByRole('img', { name: "The menu's QR code for table 12" }),
    ).toHaveAttribute(
      'data-address',
      'https://bistro-verde.menulabs.com/menu/main?table=12',
    );
    expect(screen.getByText('Table 12')).toBeInTheDocument();
  });

  it.each([
    ['', 'Table 1'],
    ['0', 'Table 1'],
    ['5000', 'Table 999'],
  ])('keeps the table from 1 to 999 (typed "%s")', (typed, card) => {
    renderWithTexts(<TableQrDemo />, 'en');

    typeTable(typed);

    expect(screen.getByText(card)).toBeInTheDocument();
  });

  it('is in Armenian on an Armenian page', () => {
    renderWithTexts(<TableQrDemo />, 'hy');

    expect(screen.getByText('Սեղան 7')).toBeInTheDocument();
    expect(screen.getByLabelText('Սեղանի համարը')).toHaveValue(7);
  });
});
