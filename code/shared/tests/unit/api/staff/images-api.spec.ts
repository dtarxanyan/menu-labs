import { staffImagesApi } from '../../../../src/api/staff/images-api.js';

describe('the staff’s image endpoints', () => {
  const send = vi.fn();
  const images = staffImagesApi(send);

  it('create asks for a new image and its upload address', async () => {
    await images.create();

    expect(send).toHaveBeenCalledWith('POST', '/staff/images');
  });
});
