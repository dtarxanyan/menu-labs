import { sameTimeWindow, timeWindowSchema } from '@/editing/time-window-schema';

const schema = timeWindowSchema((code) => code);

describe('the time window’s rules', () => {
  it('takes none — all day — and a window across midnight', () => {
    expect(schema.safeParse(null).success).toBe(true);
    expect(
      schema.safeParse({ startsAt: '22:00', endsAt: '02:00' }).success,
    ).toBe(true);
  });

  it('refuses an end equal to the start, at the end', () => {
    expect(
      schema
        .safeParse({ startsAt: '08:00', endsAt: '08:00' })
        .error?.issues.map((issue) => [issue.path.join('.'), issue.message]),
    ).toEqual([['endsAt', 'sameAsStart']]);
  });

  it('needs both ends', () => {
    expect(
      schema
        .safeParse({ startsAt: '', endsAt: '12:00' })
        .error?.issues.map((issue) => [issue.path.join('.'), issue.message]),
    ).toEqual([['startsAt', 'required']]);
  });
});

describe('sameTimeWindow', () => {
  it('tells a changed window from the same one', () => {
    const breakfast = { startsAt: '08:00', endsAt: '12:00' };
    expect(sameTimeWindow(null, null)).toBe(true);
    expect(sameTimeWindow(breakfast, { ...breakfast })).toBe(true);
    expect(sameTimeWindow(breakfast, null)).toBe(false);
    expect(sameTimeWindow(breakfast, { ...breakfast, endsAt: '11:00' })).toBe(
      false,
    );
  });
});
