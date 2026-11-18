import axios, { type AxiosInstance, type AxiosResponse } from 'axios';
import {
  StorageUnavailableError,
  type FileFit,
  type FileSize,
  type FileToPut,
  type StorageDisk,
  type UploadAddress,
} from '../../storage-disk';
import type { CloudflareImagesDiskSettings } from './cloudflare-images.settings';

// A call that takes longer is the service being down, for a person waiting on the page.
const requestTimeoutMilliseconds = 10_000;

// Cloudflare's own address for the API; only the account changes.
const cloudflareApiAddress = 'https://api.cloudflare.com/client/v4/accounts';

// Cloudflare's code for "no such image".
const imageNotFoundErrorCode = 5404;

// Every image has this variant; it serves the image as it was uploaded.
const originalVariantName = 'public';

// The contract's fit, in Cloudflare's words.
const cloudflareFit: Record<FileFit, string> = {
  cover: 'cover',
  contain: 'contain',
  scaleDown: 'scale-down',
};

/** The body of every Cloudflare API answer. */
type CloudflareAnswer<Result> = {
  success: boolean;
  errors?: { code: number; message: string }[];
  result?: Result;
};

/** The one HTTP client of one Cloudflare Images disk (nest-dev.md, Calling outside services). */
export function createCloudflareImagesClient(
  settings: CloudflareImagesDiskSettings,
): AxiosInstance {
  return axios.create({
    baseURL: `${cloudflareApiAddress}/${settings.accountId}/images`,
    headers: { Authorization: `Bearer ${settings.apiToken}` },
    timeout: requestTimeoutMilliseconds,
    // Every answer is read here: Cloudflare answers some failures with 200 and
    // `success: false`, and a 404 may mean "no such image", which is an answer.
    validateStatus: () => true,
  });
}

/**
 * Files on Cloudflare Images: uploaded straight from the browser, cut to any size on the
 * fly through flexible variants, keeping the part of the picture Cloudflare finds
 * important (ADR-0024, ADR-0029). The only code that knows Cloudflare.
 */
export class CloudflareImagesDisk implements StorageDisk {
  constructor(
    private readonly settings: CloudflareImagesDiskSettings,
    private readonly http: AxiosInstance = createCloudflareImagesClient(
      settings,
    ),
  ) {}

  async createUploadAddress(expiresAt: Date): Promise<UploadAddress> {
    const form = new FormData();
    form.append('expiry', expiresAt.toISOString());
    // Menu images are public: flexible variants do not work with signed addresses.
    form.append('requireSignedURLs', 'false');
    const answer = await this.send<{ id: string; uploadURL: string }>(
      'create an upload address',
      () => this.http.post('/v2/direct_upload', form),
    );
    if (!answer.success || !answer.result) {
      throw this.refused('create an upload address', answer);
    }
    return { fileId: answer.result.id, uploadAddress: answer.result.uploadURL };
  }

  async isUploaded(fileId: string): Promise<boolean> {
    const answer = await this.send<{ draft?: boolean }>('read an image', () =>
      this.http.get(`/v1/${encodeURIComponent(fileId)}`),
    );
    if (answer.success && answer.result) {
      // A direct upload not yet made is a draft.
      return answer.result.draft !== true;
    }
    if (this.saysNotFound(answer)) {
      return false;
    }
    throw this.refused('read an image', answer);
  }

  async putFile(file: FileToPut): Promise<void> {
    const form = new FormData();
    form.append('file', new Blob([file.contents]), file.fileName);
    form.append('id', file.fileId);
    form.append('requireSignedURLs', 'false');
    const answer = await this.send('upload an image', () =>
      this.http.post('/v1', form),
    );
    if (!answer.success) {
      throw this.refused('upload an image', answer);
    }
  }

  async deleteFile(fileId: string): Promise<void> {
    const answer = await this.send('delete an image', () =>
      this.http.delete(`/v1/${encodeURIComponent(fileId)}`),
    );
    // Already gone is what the caller wanted.
    if (!answer.success && !this.saysNotFound(answer)) {
      throw this.refused('delete an image', answer);
    }
  }

  publicAddress(fileId: string, size?: FileSize): string {
    const variant = size
      ? [
          `w=${size.width}`,
          ...(size.height === undefined ? [] : [`h=${size.height}`]),
          `fit=${cloudflareFit[size.fit]}`,
          'gravity=auto',
        ].join(',')
      : originalVariantName;
    return `${this.settings.deliveryAddress}/${encodeURIComponent(fileId)}/${variant}`;
  }

  // One call, its failure to reach Cloudflare turned into the storage's own error.
  private async send<Result>(
    action: string,
    request: () => Promise<AxiosResponse<CloudflareAnswer<Result>>>,
  ): Promise<CloudflareAnswer<Result>> {
    let response: AxiosResponse<CloudflareAnswer<Result>>;
    try {
      response = await request();
    } catch (error) {
      throw new StorageUnavailableError(
        `Cloudflare Images could not ${action}: ${(error as Error).message}`,
        { cause: error },
      );
    }
    if (typeof response.data !== 'object' || response.data === null) {
      throw new StorageUnavailableError(
        `Cloudflare Images answered ${response.status} with no body to ${action}`,
      );
    }
    return response.data;
  }

  private saysNotFound(answer: CloudflareAnswer<unknown>): boolean {
    return (answer.errors ?? []).some(
      (error) => error.code === imageNotFoundErrorCode,
    );
  }

  private refused(
    action: string,
    answer: CloudflareAnswer<unknown>,
  ): StorageUnavailableError {
    const reasons =
      (answer.errors ?? [])
        .map((error) => `${error.code} ${error.message}`)
        .join('; ') || 'no reason given';
    return new StorageUnavailableError(
      `Cloudflare Images refused to ${action}: ${reasons}`,
    );
  }
}
