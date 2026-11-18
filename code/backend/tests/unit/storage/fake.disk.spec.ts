import { FakeDisk } from '../../../src/storage/drivers/fake/fake.disk';

describe('FakeDisk', () => {
  it('gives an upload address for a file not uploaded until the test says it is', async () => {
    const disk = new FakeDisk();

    const { fileId, uploadAddress } = await disk.createUploadAddress();

    expect(uploadAddress).toBe(`fake://upload/${fileId}`);
    await expect(disk.isUploaded(fileId)).resolves.toBe(false);
    disk.markUploaded(fileId);
    await expect(disk.isUploaded(fileId)).resolves.toBe(true);
  });

  it('keeps a file put on it under its own id, and forgets it when deleted', async () => {
    const disk = new FakeDisk();

    await disk.putFile({
      fileId: 'demo-omelette',
      contents: Buffer.from('photo'),
      fileName: 'omelette.jpg',
    });

    await expect(disk.isUploaded('demo-omelette')).resolves.toBe(true);
    await disk.deleteFile('demo-omelette');
    await expect(disk.isUploaded('demo-omelette')).resolves.toBe(false);
    await expect(disk.deleteFile('demo-omelette')).resolves.toBeUndefined();
  });

  it('knows no file it never gave an address for', async () => {
    const disk = new FakeDisk();

    disk.markUploaded('unknown');

    await expect(disk.isUploaded('unknown')).resolves.toBe(false);
  });

  it('builds a public address with the size in the contract’s terms', () => {
    const disk = new FakeDisk();

    expect(disk.publicAddress('photo-1')).toBe('fake://files/photo-1');
    expect(
      disk.publicAddress('photo-1', { width: 600, height: 450, fit: 'cover' }),
    ).toBe('fake://files/photo-1?width=600&height=450&fit=cover');
    expect(
      disk.publicAddress('photo-1', { width: 1600, fit: 'scaleDown' }),
    ).toBe('fake://files/photo-1?width=1600&fit=scaleDown');
  });
});
