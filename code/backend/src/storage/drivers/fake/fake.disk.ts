import { randomUUID } from 'node:crypto';
import type {
  FileSize,
  FileToPut,
  StorageDisk,
  UploadAddress,
} from '../../storage-disk';

/**
 * A disk in memory, as Laravel's `Storage::fake()`: no network, no key. Chosen by
 * configuration where no provider is wanted — the tests read `.env.example`, which names
 * it (ADR-0029).
 */
export class FakeDisk implements StorageDisk {
  // Each file's id, and whether its upload is complete.
  private readonly files = new Map<string, { uploaded: boolean }>();

  // No time limit here: nothing in memory expires.
  createUploadAddress(): Promise<UploadAddress> {
    const fileId = `fake-${randomUUID()}`;
    this.files.set(fileId, { uploaded: false });
    return Promise.resolve({
      fileId,
      uploadAddress: `fake://upload/${fileId}`,
    });
  }

  isUploaded(fileId: string): Promise<boolean> {
    return Promise.resolve(this.files.get(fileId)?.uploaded ?? false);
  }

  putFile(file: FileToPut): Promise<void> {
    this.files.set(file.fileId, { uploaded: true });
    return Promise.resolve();
  }

  deleteFile(fileId: string): Promise<void> {
    this.files.delete(fileId);
    return Promise.resolve();
  }

  publicAddress(fileId: string, size?: FileSize): string {
    if (!size) {
      return `fake://files/${fileId}`;
    }
    const sizeParameters = new URLSearchParams({
      width: String(size.width),
      ...(size.height === undefined ? {} : { height: String(size.height) }),
      fit: size.fit,
    });
    return `fake://files/${fileId}?${sizeParameters.toString()}`;
  }

  /**
   * What the browser does on a real disk: the file reaches the upload address. Only the
   * fake disk has it — for tests.
   */
  markUploaded(fileId: string): void {
    if (this.files.has(fileId)) {
      this.files.set(fileId, { uploaded: true });
    }
  }
}
