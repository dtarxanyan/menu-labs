import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../../src/app/app.module';
import { FakeDisk } from '../../../../src/storage/drivers/fake/fake.disk';
import { StorageUnavailableError } from '../../../../src/storage/storage-disk';
import { StorageManager } from '../../../../src/storage/storage-manager';
import { createOwnerPrisma } from '../../../support/owner-prisma';
import {
  setUpStaffAtRestaurants,
  type HttpMethod,
  type StaffAtRestaurants,
} from '../../../support/staff-at-restaurants';
import { startTestApp } from '../../../support/test-app';
import { removeTestPartner } from '../../../support/test-data';

const notFound = { statusCode: 404, message: 'notFound' };
const forbidden = { statusCode: 403, message: 'forbidden' };
const unknownId = '01900000-0000-7000-8000-000000000000';
const notUploaded = {
  statusCode: 400,
  message: 'validationFailed',
  fields: { imageId: ['imageNotUploaded'] },
};

describe("a dish's and a category's photo, on the real application", () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let staff: StaffAtRestaurants;
  let disk: FakeDisk;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    staff = await setUpStaffAtRestaurants(app, owner);
    disk = app.get(StorageManager).disk('fake') as FakeDisk;
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    const { partnerId } = staff;
    await owner.menuHistory.deleteMany({ where: { partnerId } });
    await owner.dishTranslation.deleteMany({ where: { partnerId } });
    await owner.dish.deleteMany({ where: { partnerId } });
    await owner.categoryTranslation.deleteMany({ where: { partnerId } });
    await owner.category.deleteMany({ where: { partnerId } });
    await owner.image.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, staff.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const createDish = async () =>
    (
      await staff
        .call('post', '/staff/dishes')
        .send({ name: 'Խորոված', price: 2500 })
        .expect(201)
    ).body.data.id as string;

  const createCategory = async () =>
    (
      await staff
        .call('post', '/staff/categories')
        .send({ name: 'Տաք ուտեստներ' })
        .expect(201)
    ).body.data.id as string;

  /** An image asked for at A1, and its file id on the disk. */
  const askForImage = async () => {
    const { id } = (await staff.call('post', '/staff/images').expect(201)).body
      .data as { id: string };
    const { fileId } = await owner.image.findUniqueOrThrow({
      where: { id },
      select: { fileId: true },
    });
    return { imageId: id, fileId };
  };

  /** An image asked for and uploaded by the browser — on the fake disk, by the test. */
  const uploadImage = async () => {
    const image = await askForImage();
    disk.markUploaded(image.fileId);
    return image;
  };

  const imageOfDish = async (dishId: string) =>
    (
      await owner.dish.findUniqueOrThrow({
        where: { id: dishId },
        select: { imageId: true },
      })
    ).imageId;

  const statusOf = async (imageId: string) =>
    (
      await owner.image.findUniqueOrThrow({
        where: { id: imageId },
        select: { status: true },
      })
    ).status;

  it('attaches an uploaded image to a dish, ready, the dish and the image in the history', async () => {
    const dishId = await createDish();
    const { imageId } = await uploadImage();

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId })
      .expect(204);

    await expect(imageOfDish(dishId)).resolves.toBe(imageId);
    await expect(statusOf(imageId)).resolves.toBe('ready');
    const [history] = await owner.menuHistory.findMany({
      where: { partnerId: staff.partnerId, actionName: 'staffDish.setImage' },
    });
    expect(history.recordsBefore).toEqual({
      dishes: [expect.objectContaining({ id: dishId, imageId: null })],
      images: [expect.objectContaining({ id: imageId, status: 'pending' })],
    });
    expect(history.recordsAfter).toEqual({
      dishes: [expect.objectContaining({ id: dishId, imageId })],
      images: [expect.objectContaining({ id: imageId, status: 'ready' })],
    });
  });

  it('attaches an uploaded image to a category', async () => {
    const categoryId = await createCategory();
    const { imageId } = await uploadImage();

    await staff
      .call('put', `/staff/categories/${categoryId}/image`)
      .send({ imageId })
      .expect(204);

    await expect(
      owner.category.findUniqueOrThrow({
        where: { id: categoryId },
        select: { imageId: true },
      }),
    ).resolves.toEqual({ imageId });
    await expect(statusOf(imageId)).resolves.toBe('ready');
  });

  // AC2
  it.each([
    ['still a draft — the browser never uploaded it', () => undefined],
    [
      'unknown to the disk',
      async (fileId: string) => {
        disk.markUploaded(fileId);
        await disk.deleteFile(fileId);
      },
    ],
  ] as [string, (fileId: string) => unknown][])(
    'refuses an image the disk reports %s, and attaches nothing',
    async (_case, prepare) => {
      const dishId = await createDish();
      const { imageId, fileId } = await askForImage();
      await prepare(fileId);

      await staff
        .call('put', `/staff/dishes/${dishId}/image`)
        .send({ imageId })
        .expect(400, notUploaded);

      await expect(imageOfDish(dishId)).resolves.toBeNull();
      await expect(statusOf(imageId)).resolves.toBe('pending');
    },
  );

  // AC4
  it('replaces a dish’s image, leaving the old row there with nothing pointing at it and nothing deleted on the disk', async () => {
    const dishId = await createDish();
    const first = await uploadImage();
    const second = await uploadImage();
    const deleteFile = jest.spyOn(disk, 'deleteFile');
    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId: first.imageId })
      .expect(204);

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId: second.imageId })
      .expect(204);

    await expect(imageOfDish(dishId)).resolves.toBe(second.imageId);
    await expect(statusOf(first.imageId)).resolves.toBe('ready');
    await expect(
      owner.dish.count({ where: { imageId: first.imageId } }),
    ).resolves.toBe(0);
    await expect(
      owner.category.count({ where: { imageId: first.imageId } }),
    ).resolves.toBe(0);
    expect(deleteFile).not.toHaveBeenCalled();
    await expect(disk.isUploaded(first.fileId)).resolves.toBe(true);
  });

  it('answers 404 for an unknown image, one attached already, and another restaurant’s', async () => {
    const [dishId, otherDishId] = [await createDish(), await createDish()];
    const attached = await uploadImage();
    await staff
      .call('put', `/staff/dishes/${otherDishId}/image`)
      .send({ imageId: attached.imageId })
      .expect(204);
    const atA2 = (
      await staff.callAsAnnaAtA2('post', '/staff/images').expect(201)
    ).body.data.id as string;

    for (const imageId of [unknownId, attached.imageId, atA2]) {
      await staff
        .call('put', `/staff/dishes/${dishId}/image`)
        .send({ imageId })
        .expect(404, notFound);
    }
    await expect(imageOfDish(dishId)).resolves.toBeNull();
  });

  it('answers 404 for a deleted dish, and keeps the image pending', async () => {
    const dishId = await createDish();
    const { imageId } = await uploadImage();
    await staff.call('delete', `/staff/dishes/${dishId}`).expect(204);

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId })
      .expect(404, notFound);

    await expect(statusOf(imageId)).resolves.toBe('pending');
  });

  it('attaches an image to one dish only when two ask for it at once', async () => {
    const [firstDishId, secondDishId] = [
      await createDish(),
      await createDish(),
    ];
    const { imageId } = await uploadImage();
    const historyBefore = await owner.menuHistory.count({
      where: { partnerId: staff.partnerId },
    });

    const answers = await Promise.all(
      [firstDishId, secondDishId].map((dishId) =>
        staff.call('put', `/staff/dishes/${dishId}/image`).send({ imageId }),
      ),
    );

    expect(answers.map((answer) => answer.status).sort()).toEqual([204, 404]);
    const imageIds = [
      await imageOfDish(firstDishId),
      await imageOfDish(secondDishId),
    ];
    expect(imageIds.filter((attached) => attached === imageId)).toHaveLength(1);
    await expect(
      owner.menuHistory.count({ where: { partnerId: staff.partnerId } }),
    ).resolves.toBe(historyBefore + 1);
  });

  // Prisma closes a transaction after 5 seconds; the disk is asked before one opens.
  it('attaches an image when the disk takes longer than a transaction may stay open', async () => {
    const dishId = await createDish();
    const { imageId } = await uploadImage();
    jest
      .spyOn(disk, 'isUploaded')
      .mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(true), 5_500)),
      );

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId })
      .expect(204);

    await expect(imageOfDish(dishId)).resolves.toBe(imageId);
  }, 15_000);

  // AC12 of ML-0016 — another restaurant's dish is not found
  it.each(['dishes', 'categories'])(
    "answers 404 for another restaurant's %s",
    async (resource) => {
      const recordId =
        resource === 'dishes' ? await createDish() : await createCategory();
      const atA2 = (
        await staff.callAsAnnaAtA2('post', '/staff/images').expect(201)
      ).body.data.id as string;
      // Uploaded, so only the record is what is not found here.
      disk.markUploaded(
        (await owner.image.findUniqueOrThrow({ where: { id: atA2 } })).fileId,
      );

      await staff
        .callAsAnnaAtA2('put', `/staff/${resource}/${recordId}/image`)
        .send({ imageId: atA2 })
        .expect(404, notFound);
    },
  );

  it('answers 502 when the disk cannot be asked, and attaches nothing', async () => {
    const dishId = await createDish();
    const { imageId } = await uploadImage();
    jest
      .spyOn(disk, 'isUploaded')
      .mockRejectedValue(new StorageUnavailableError('down for the test'));

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId })
      .expect(502, { statusCode: 502, message: 'imageServiceUnavailable' });

    await expect(imageOfDish(dishId)).resolves.toBeNull();
    await expect(statusOf(imageId)).resolves.toBe('pending');
  });

  it('answers 400 to an image id that is not one', async () => {
    const dishId = await createDish();

    await staff
      .call('put', `/staff/dishes/${dishId}/image`)
      .send({ imageId: 'photo' })
      .expect(400, {
        statusCode: 400,
        message: 'validationFailed',
        fields: { imageId: ['isUuid'] },
      });
  });

  // Attaching is an edit of the dish or the category: the Owner's and the Admin's (FR28)
  it.each([
    ['put', '/staff/dishes'],
    ['put', '/staff/categories'],
  ] as [HttpMethod, string][])(
    'refuses the cook and the accountant %s …/:id/image with 403',
    async (method, path) => {
      for (const person of ['kolya', 'alla'] as const) {
        await staff
          .call(method, `${path}/${unknownId}/image`, person)
          .send({ imageId: unknownId })
          .expect(403, forbidden);
      }
    },
  );
});
