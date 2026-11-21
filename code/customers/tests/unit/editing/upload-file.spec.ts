import { uploadFile } from '@/editing/upload-file';

/** A request that answers as it is told, and keeps what it was sent. */
class FakeRequest extends EventTarget {
  static last: FakeRequest;
  static answerWith: number | 'error' = 200;
  readonly upload = new EventTarget();
  status = 0;
  method = '';
  address = '';
  body: FormData | null = null;

  constructor() {
    super();
    FakeRequest.last = this;
  }

  open(method: string, address: string) {
    this.method = method;
    this.address = address;
  }

  send(body: FormData) {
    this.body = body;
    this.upload.dispatchEvent(
      Object.assign(new Event('progress'), {
        lengthComputable: true,
        loaded: 1,
        total: 4,
      }),
    );
    if (FakeRequest.answerWith === 'error') {
      this.dispatchEvent(new Event('error'));
      return;
    }
    this.status = FakeRequest.answerWith;
    this.dispatchEvent(new Event('load'));
  }
}

describe('uploadFile', () => {
  beforeEach(() => vi.stubGlobal('XMLHttpRequest', FakeRequest));
  afterEach(() => vi.unstubAllGlobals());

  const file = new File(['photo'], 'omelette.jpg', { type: 'image/jpeg' });

  it('posts the file as the form’s "file" to the address, telling its progress', async () => {
    FakeRequest.answerWith = 200;
    const progress = vi.fn();

    await expect(
      uploadFile('https://upload.example/one-time', file, progress),
    ).resolves.toBe(true);

    expect(FakeRequest.last.method).toBe('POST');
    expect(FakeRequest.last.address).toBe('https://upload.example/one-time');
    expect(FakeRequest.last.body?.get('file')).toBe(file);
    expect(progress).toHaveBeenCalledWith(25);
  });

  it.each([[400], ['error' as const]])(
    'says it failed on %s',
    async (answer) => {
      FakeRequest.answerWith = answer;

      await expect(
        uploadFile('https://upload.example/one-time', file, vi.fn()),
      ).resolves.toBe(false);
    },
  );
});
