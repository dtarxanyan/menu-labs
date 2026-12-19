import { render, screen, within } from '@testing-library/react';
import { QRCodeSVG } from 'qrcode.react';
import { TableCard } from '@/tables/print/table-card';
import { TableQrCode } from '@/tables/print/table-qr-code';
import { tableNameIn } from '@/tables/print/table-name';

const card = {
  id: 'spot-12',
  number: 12,
  areaId: 'area-hall',
  link: 'http://demo.menulabs.localhost:4300/?table=demo12',
};

describe('a table card', () => {
  // AC2 — what a card shows, and nothing more
  it('shows the restaurant, "Scan for Menu", the code, the table and "Powered by Menu Labs"', () => {
    render(
      <TableCard
        card={card}
        restaurantName="Demo Restaurant"
        tableName="Սեղան 12"
        widthMm={95}
        heightMm={134.35}
      />,
    );

    const printed = screen.getByRole('article', { name: 'Սեղան 12' });
    expect(printed.textContent).toBe(
      'Demo RestaurantScan for MenuՍեղան 12Powered by Menu Labs',
    );
    expect(
      within(printed).getByRole('img', { name: 'Սեղան 12' }),
    ).toHaveAttribute('data-link', card.link);
    expect(printed).toHaveStyle({ width: '95mm', height: '134.35mm' });
  });

  // AC2 — the same content on a card lying across the sheet
  it('holds the same on a card lying across the sheet', () => {
    render(
      <TableCard
        card={card}
        restaurantName="Demo Restaurant"
        tableName="Սեղան 12"
        widthMm={95}
        heightMm={67}
      />,
    );

    expect(screen.getByRole('article').textContent).toBe(
      'Demo RestaurantScan for MenuՍեղան 12Powered by Menu Labs',
    );
  });
});

describe('the table’s name on a card', () => {
  // AC2 — in the restaurant's language, whatever the page's
  it.each([
    ['hy', 'Սեղան 12'],
    ['en', 'Table 12'],
    ['ru', 'Стол 12'],
  ] as const)('is in %s when the restaurant is', (language, name) => {
    expect(tableNameIn(language)(12)).toBe(name);
  });
});

describe('a table’s QR code', () => {
  const badge = { src: 'data:,', width: 72, height: 72, excavate: true };

  // AC1 — the code holds the table's link, at level H, with the fork and knife at its centre
  it('draws the link at level H with the badge cut into its centre', () => {
    const { container } = render(
      <TableQrCode link={card.link} label="Սեղան 12" />,
    );
    const { container: reference } = render(
      <QRCodeSVG
        value={card.link}
        size={256}
        level="H"
        marginSize={2}
        imageSettings={badge}
      />,
    );
    const modules = (root: HTMLElement) =>
      [...root.querySelectorAll('path')].map((path) => path.getAttribute('d'));

    expect(modules(container)).toEqual(modules(reference));
    const image = container.querySelector('image');
    expect(image?.getAttribute('href')).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(image?.getAttribute('href') ?? '')).toContain(
      'M21 15V2a5 5 0 0 0-5 5v6',
    );
  });
});
