import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  CloudflareImagesDisk,
  createCloudflareImagesClient,
} from '../../../src/storage/drivers/cloudflare-images/cloudflare-images.disk';
import type { CloudflareImagesDiskSettings } from '../../../src/storage/drivers/cloudflare-images/cloudflare-images.settings';
import { StorageUnavailableError } from '../../../src/storage/storage-disk';

const settings: CloudflareImagesDiskSettings = {
  driver: 'cloudflareImages',
  accountId: 'account-1',
  apiToken: 'secret-token',
  deliveryAddress: 'https://imagedelivery.net/hash-1',
};

type CloudflareReply = { status: number; data: unknown };

/**
 * A disk whose HTTP client is the real one, but answered by `reply` in place of the
 * network — axios's own `adapter` option, so no request leaves the test.
 */
function diskAnswering(
  reply: (request: InternalAxiosRequestConfig) => CloudflareReply | Error,
) {
  const requests: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = (request) => {
    requests.push(request);
    const answer = reply(request);
    if (answer instanceof Error) {
      return Promise.reject(answer);
    }
    return Promise.resolve({
      ...answer,
      statusText: '',
      headers: {},
      config: request,
    });
  };
  const client = createCloudflareImagesClient(settings);
  client.defaults.adapter = adapter;
  return { disk: new CloudflareImagesDisk(settings, client), requests };
}

const succeeded = (result: unknown): CloudflareReply => ({
  status: 200,
  data: { success: true, errors: [], result },
});

describe('CloudflareImagesDisk', () => {
  it('asks for a one-time upload address valid until the time given, public, with the account and token', async () => {
    const { disk, requests } = diskAnswering(() =>
      succeeded({ id: 'image-1', uploadURL: 'https://upload.example/image-1' }),
    );
    const expiresAt = new Date('2026-11-18T10:05:00.000Z');

    await expect(disk.createUploadAddress(expiresAt)).resolves.toEqual({
      fileId: 'image-1',
      uploadAddress: 'https://upload.example/image-1',
    });

    const [request] = requests;
    expect(request.method).toBe('post');
    expect(`${request.baseURL}${request.url}`).toBe(
      'https://api.cloudflare.com/client/v4/accounts/account-1/images/v2/direct_upload',
    );
    expect(request.headers.Authorization).toBe('Bearer secret-token');
    const form = request.data as FormData;
    expect(form.get('expiry')).toBe('2026-11-18T10:05:00.000Z');
    expect(form.get('requireSignedURLs')).toBe('false');
  });

  // AC2 — the disk's side: a draft or an unknown image is not uploaded
  it.each([
    ['uploaded', succeeded({ id: 'image-1' }), true],
    ['uploaded, draft false', succeeded({ id: 'image-1', draft: false }), true],
    ['still a draft', succeeded({ id: 'image-1', draft: true }), false],
    [
      'unknown',
      {
        status: 404,
        data: {
          success: false,
          errors: [{ code: 5404, message: 'Image not found' }],
        },
      },
      false,
    ],
  ] as [string, CloudflareReply, boolean][])(
    'says whether an image is uploaded when Cloudflare says it is %s',
    async (_case, answer, uploaded) => {
      const { disk, requests } = diskAnswering(() => answer);

      await expect(disk.isUploaded('image-1')).resolves.toBe(uploaded);
      expect(requests[0].url).toBe('/v1/image-1');
      expect(requests[0].method).toBe('get');
    },
  );

  it.each([
    [
      'answers 200 with success false',
      () => ({
        status: 200,
        data: { success: false, errors: [{ code: 10000, message: 'Auth' }] },
      }),
    ],
    [
      'answers a server error',
      () => ({ status: 500, data: { success: false, errors: [] } }),
    ],
    ['answers no body', () => ({ status: 502, data: '<html>bad gateway' })],
    [
      'times out',
      (request: InternalAxiosRequestConfig) =>
        new AxiosError(
          'timeout of 10000ms exceeded',
          AxiosError.ECONNABORTED,
          request,
        ),
    ],
    ['cannot be reached', () => new Error('getaddrinfo ENOTFOUND')],
  ] as [
    string,
    (request: InternalAxiosRequestConfig) => CloudflareReply | Error,
  ][])(
    'throws StorageUnavailableError when Cloudflare %s',
    async (_case, reply) => {
      const { disk } = diskAnswering(reply);

      await expect(disk.isUploaded('image-1')).rejects.toBeInstanceOf(
        StorageUnavailableError,
      );
    },
  );

  it('waits at most 10 seconds for an answer', () => {
    expect(createCloudflareImagesClient(settings).defaults.timeout).toBe(
      10_000,
    );
  });

  it('puts a file under the id given, public', async () => {
    const { disk, requests } = diskAnswering(() =>
      succeeded({ id: 'demo-omelette' }),
    );

    await disk.putFile({
      fileId: 'demo-omelette',
      contents: Buffer.from('photo'),
      fileName: 'omelette.jpg',
    });

    const [request] = requests;
    expect(request.url).toBe('/v1');
    const form = request.data as FormData;
    expect(form.get('id')).toBe('demo-omelette');
    expect(form.get('requireSignedURLs')).toBe('false');
    expect((form.get('file') as File).name).toBe('omelette.jpg');
  });

  it('deletes a file, and takes one already gone as deleted', async () => {
    const { disk, requests } = diskAnswering((request) =>
      request.url === '/v1/gone'
        ? {
            status: 404,
            data: {
              success: false,
              errors: [{ code: 5404, message: 'Image not found' }],
            },
          }
        : succeeded({}),
    );

    await disk.deleteFile('image-1');
    await disk.deleteFile('gone');

    expect(requests.map((request) => [request.method, request.url])).toEqual([
      ['delete', '/v1/image-1'],
      ['delete', '/v1/gone'],
    ]);
  });

  // AC3 — the disk's side: every size with gravity=auto
  it('builds the address of a size as flexible-variant parameters with gravity=auto', () => {
    const { disk } = diskAnswering(() => succeeded({}));

    expect(
      disk.publicAddress('image-1', { width: 600, height: 450, fit: 'cover' }),
    ).toBe(
      'https://imagedelivery.net/hash-1/image-1/w=600,h=450,fit=cover,gravity=auto',
    );
    expect(
      disk.publicAddress('image-1', { width: 1600, fit: 'scaleDown' }),
    ).toBe(
      'https://imagedelivery.net/hash-1/image-1/w=1600,fit=scale-down,gravity=auto',
    );
    expect(disk.publicAddress('image-1')).toBe(
      'https://imagedelivery.net/hash-1/image-1/public',
    );
  });

  it('makes no request of its own to build an address', () => {
    const { disk, requests } = diskAnswering(() => succeeded({}));

    disk.publicAddress('image-1', { width: 160, height: 120, fit: 'cover' });

    expect(requests).toEqual([]);
  });
});
