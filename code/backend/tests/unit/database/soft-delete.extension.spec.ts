import {
  addSoftDeleteToCall,
  namesDeletedAt,
} from '../../../src/database/soft-delete.extension';

const now = new Date('2026-11-15T10:00:00Z');

describe('addSoftDeleteToCall', () => {
  it.each([
    'findUnique',
    'findUniqueOrThrow',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'count',
    'aggregate',
    'groupBy',
    'update',
    'updateMany',
    'updateManyAndReturn',
    'upsert',
  ])(
    'ANDs `deletedAt: null` onto %s, so it sees live rows only',
    (operation) => {
      expect(
        addSoftDeleteToCall(
          operation,
          { where: { slug: 'bar' }, take: 5 },
          now,
        ),
      ).toEqual({
        operation,
        operationArguments: {
          where: { slug: 'bar', AND: [{ deletedAt: null }] },
          take: 5,
        },
      });
    },
  );

  it("keeps the caller's own AND conditions", () => {
    expect(
      addSoftDeleteToCall('findMany', { where: { AND: { slug: 'bar' } } }, now)
        .operationArguments,
    ).toEqual({ where: { AND: [{ slug: 'bar' }, { deletedAt: null }] } });
  });

  // AC4 — the way back: a caller naming deletedAt reads and restores deleted rows
  it.each([
    { deletedAt: { not: null } },
    { AND: [{ id: 'menu-1' }, { deletedAt: { not: null } }] },
    { OR: [{ deletedAt: null }, { deletedAt: { not: null } }] },
    { NOT: { deletedAt: null } },
  ])('leaves alone a where that names deletedAt itself: %j', (where) => {
    expect(addSoftDeleteToCall('findMany', { where }, now)).toEqual({
      operation: 'findMany',
      operationArguments: { where },
    });
  });

  it('turns a delete into an update that marks deletedAt, on a live row', () => {
    expect(
      addSoftDeleteToCall('delete', { where: { id: 'menu-1' } }, now),
    ).toEqual({
      operation: 'update',
      operationArguments: {
        where: { id: 'menu-1', AND: [{ deletedAt: null }] },
        data: { deletedAt: now },
      },
    });
  });

  it('turns a deleteMany into an updateMany that marks deletedAt', () => {
    expect(
      addSoftDeleteToCall('deleteMany', { where: { published: false } }, now),
    ).toEqual({
      operation: 'updateMany',
      operationArguments: {
        where: { published: false, AND: [{ deletedAt: null }] },
        data: { deletedAt: now },
      },
    });
  });

  it('leaves creates as they are', () => {
    expect(
      addSoftDeleteToCall('create', { data: { slug: 'bar' } }, now),
    ).toEqual({
      operation: 'create',
      operationArguments: { data: { slug: 'bar' } },
    });
  });

  it('refuses an operation it does not know, rather than letting deleted rows through', () => {
    expect(() => addSoftDeleteToCall('findRaw', {}, now)).toThrow(
      'Soft delete does not know how to handle "findRaw"',
    );
  });
});

describe('namesDeletedAt', () => {
  it('finds deletedAt only as a key, at any depth of AND, OR and NOT', () => {
    expect(namesDeletedAt({ slug: 'deletedAt' })).toBe(false);
    expect(
      namesDeletedAt({ translations: { some: { deletedAt: null } } }),
    ).toBe(false);
    expect(namesDeletedAt({ AND: [{ OR: [{ deletedAt: null }] }] })).toBe(true);
    expect(namesDeletedAt(undefined)).toBe(false);
  });
});
