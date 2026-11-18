/** How a picture is fitted into a size: filled and cut, shown whole, or only made smaller. */
export type FileFit = 'cover' | 'contain' | 'scaleDown';

/**
 * A size to deliver a file at, in the contract's own terms; each disk turns it into its
 * provider's form (ADR-0029). With no height, the file keeps its own proportion.
 */
export type FileSize = { width: number; height?: number; fit: FileFit };

/** A one-time address the browser uploads a file to straight, and the file's id there. */
export type UploadAddress = { fileId: string; uploadAddress: string };

/** A file a caller already holds, put on the disk under the id it chose. */
export type FileToPut = { fileId: string; contents: Buffer; fileName: string };

/**
 * The contract every disk keeps, whatever its provider (ADR-0029). It holds only what a
 * caller knows; a disk's account, token and addresses it received when it was built. A
 * disk whose provider cannot do something throws a clear error when asked.
 */
export interface StorageDisk {
  /** A one-time address for the browser to upload one file to, valid until `expiresAt`. */
  createUploadAddress(expiresAt: Date): Promise<UploadAddress>;

  /** Whether the file is on the disk and complete — not an upload still waiting. */
  isUploaded(fileId: string): Promise<boolean>;

  /** Puts a file the caller holds on the disk under `fileId`. */
  putFile(file: FileToPut): Promise<void>;

  /** Removes the file; one already gone is not an error. */
  deleteFile(fileId: string): Promise<void>;

  /** The address a browser reads the file at — at `size`, or as it was uploaded. */
  publicAddress(fileId: string, size?: FileSize): string;
}

/**
 * The disk's provider could not be reached, did not answer in time, or answered what it
 * should not. The details are for the log; whoever uses the disk tells the person
 * (nest-dev.md, Calling outside services).
 */
export class StorageUnavailableError extends Error {
  constructor(details: string, options?: { cause?: unknown }) {
    super(`Storage unavailable: ${details}`, options);
    this.name = 'StorageUnavailableError';
  }
}
