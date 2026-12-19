import { staffSpotsApi } from '../../../../src/api/staff/spots-api.js';

describe('the staff’s table endpoints', () => {
  const send = vi.fn();
  const spots = staffSpotsApi(send);

  // ML-0030 AC4 — what the table cards need
  it('cards calls its endpoint', async () => {
    await spots.cards();

    expect(send).toHaveBeenCalledWith('GET', '/staff/spots/cards');
  });
});
