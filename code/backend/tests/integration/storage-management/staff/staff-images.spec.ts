import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../../src/app/app.module';
import { Clock } from '../../../../src/common/clock';
import { FakeDisk } from '../../../../src/storage/drivers/fake/fake.disk';
import { StorageUnavailableError } from '../../../../src/storage/storage-disk';
import { StorageManager } from '../../../../src/storage/storage-manager';
import { createOwnerPrisma } from '../../../support/owner-prisma';
import {
  setUpStaffAtRestaurants,
  type StaffAtRestaurants,
} from '../../../support/staff-at-restaurants';
import { startTestApp } from '../../../support/test-app';
import { removeTestPartner } from '../../../support/test-data';

const forbidden = { statusCode: 403, message: 'forbidden' };
const now = new Date('2026-11-18T10:00:00.000Z');

describe('POST /api/staff/images, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let staff: StaffAtRestaurants;
  let disk: FakeDisk;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(Clock)
        .useValue({ now: () => now })
        .compile(),
    );
    staff = await setUpStaffAtRestaurants(app, owner);
    // The tests read `.env.example`, which names the fake disk (ADR-0029).
    disk = app.get(StorageManager).disk('fake') as FakeDisk;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await owner.image.deleteMany({ where: { partnerId: staff.partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, staff.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const imagesOfPartner = () =>
    owner.image.findMany({
      where: { partnerId: staff.partnerId },
      select: {
        id: true,
        restaurantId: true,
        fileId: true,
        status: true,
        identityId: true,
      },
    });

  // AC1
  it('gives the Owner an upload address valid 5 minutes, and keeps the image pending with who asked', async () => {
    const createUploadAddress = jest.spyOn(disk, 'createUploadAddress');

    const response = await staff.call('post', '/staff/images').expect(201);

    expect(response.body).toEqual({
      data: { id: expect.any(String), uploadAddress: expect.any(String) },
    });
    expect(createUploadAddress).toHaveBeenCalledWith(
      new Date('2026-11-18T10:05:00.000Z'),
    );
    const [image] = await imagesOfPartner();
    const anna = await owner.roleAssignment.findFirstOrThrow({
      where: { partnerId: staff.partnerId, role: { name: 'owner' } },
      select: { identityId: true },
    });
    expect(image).toEqual({
      id: response.body.data.id,
      restaurantId: staff.restaurantA1.id,
      fileId: expect.any(String),
      status: 'pending',
      identityId: anna.identityId,
    });
    expect(response.body.data.uploadAddress).toBe(
      `fake://upload/${image.fileId}`,
    );
    await expect(disk.isUploaded(image.fileId)).resolves.toBe(false);
  });

  it('gives the Admin one too, and writes no history', async () => {
    await staff.call('post', '/staff/images', 'olga').expect(201);

    await expect(
      owner.menuHistory.count({ where: { partnerId: staff.partnerId } }),
    ).resolves.toBe(0);
  });

  // AC1
  it.each(['kolya', 'alla'] as const)(
    'refuses %s, the cook or the accountant, with 403 and keeps nothing',
    async (person) => {
      await staff.call('post', '/staff/images', person).expect(403, forbidden);

      await expect(imagesOfPartner()).resolves.toEqual([]);
    },
  );

  it('answers 502 imageServiceUnavailable when the disk fails, and keeps nothing', async () => {
    jest
      .spyOn(disk, 'createUploadAddress')
      .mockRejectedValue(new StorageUnavailableError('down for the test'));

    await staff.call('post', '/staff/images').expect(502, {
      statusCode: 502,
      message: 'imageServiceUnavailable',
    });

    await expect(imagesOfPartner()).resolves.toEqual([]);
  });
});
