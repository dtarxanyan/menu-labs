import { scanAddress } from '@/spot/scan-address';

const local = 'http://{pageHost}:3000/api';

describe('scanAddress', () => {
  // AC1
  it("is the API's scan at the host the guest opened, with the API's port", () => {
    expect(
      scanAddress({
        apiAddressTemplate: local,
        host: 'demo.menulabs.localhost:4300',
        code: 'demo08',
      }),
    ).toBe(
      'http://demo.menulabs.localhost:3000/api/public/spots/scan?table=demo08',
    );
  });

  it('is on the same host as on AWS, where neither has a port', () => {
    expect(
      scanAddress({
        apiAddressTemplate: 'https://{pageHost}/api',
        host: 'demo.menulabs.com',
        code: 'demo08',
      }),
    ).toBe('https://demo.menulabs.com/api/public/spots/scan?table=demo08');
  });

  // AC3
  it('keeps a garbled code inside its parameter', () => {
    const address = new URL(
      scanAddress({
        apiAddressTemplate: local,
        host: 'demo.menulabs.localhost:4300',
        code: 'a&b=c#d/../e',
      }),
    );

    expect(address.pathname).toBe('/api/public/spots/scan');
    expect([...address.searchParams]).toEqual([['table', 'a&b=c#d/../e']]);
  });
});
