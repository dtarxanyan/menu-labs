/**
 * Sends a file to a one-time upload address, as a form's `file` — straight to the image
 * service, so the bytes never pass through the API (ADR-0024). An `XMLHttpRequest`, not
 * the SDK, which speaks only to the API, and not `fetch`, which tells no upload progress
 * (ML-0019 planning). True when the service took it.
 */
export function uploadFile(
  uploadAddress: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    request.addEventListener('load', () =>
      resolve(request.status >= 200 && request.status < 300),
    );
    request.addEventListener('error', () => resolve(false));
    request.addEventListener('abort', () => resolve(false));
    const form = new FormData();
    form.append('file', file);
    request.open('POST', uploadAddress);
    request.send(form);
  });
}
