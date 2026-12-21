import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

const scan = 'http://demo.menulabs.localhost:3000/api/public/spots/scan';

function open(address: string) {
  return proxy(
    // The server's own address, as Next gives it; the guest's is in `Host`.
    new NextRequest(`http://localhost:4300${address}`, {
      headers: { host: 'demo.menulabs.localhost:4300' },
    }),
  );
}

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('INTERNAL_API_ADDRESS', 'http://localhost:3000/api');
    vi.stubEnv('API_ADDRESS_TEMPLATE', 'http://{pageHost}:3000/api');
    vi.stubEnv('REQUEST_HOST_HEADER', 'x-request-host');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // AC1, AC2 — any guest page, even one that does not exist
  it.each(['/', '/menu/bar', '/no/such/page'])(
    'sends the browser from %s to the scan with a 302',
    (path) => {
      const response = open(`${path}?table=demo08`);

      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe(`${scan}?table=demo08`);
    },
  );

  // AC3 — an empty code is a wrong one: the scan takes it out of the address
  it('sends an empty code to the scan too', () => {
    const response = open('/?table=');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`${scan}?table=`);
  });

  it('takes the first of two codes, and nothing else of the address', () => {
    expect(
      open('/?utm=x&table=demo01&table=demo02').headers.get('location'),
    ).toBe(`${scan}?table=demo01`);
  });

  it.each(['/', '/menu/bar', '/?tables=demo08'])(
    'lets %s through untouched',
    (address) => {
      const response = open(address);

      expect(response.status).toBe(200);
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('x-middleware-next')).toBe('1');
    },
  );
});
