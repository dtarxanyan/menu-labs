import { Client } from 'pg';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

const imageTables = ['image_proportions', 'images'];

describe('the images and image proportions tables', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;

  // Partner P: restaurants A1 and A2 in one company. Partner Q: restaurant Q1.
  let partnerP: string;
  let partnerQ: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let restaurantQ1: string;
  let uploaderId: string;
  const imageOf: Record<string, string> = {};
  const dishOf: Record<string, string> = {};

  const createImageAndDish = async (
    partnerId: string,
    restaurantId: string,
  ) => {
    const image = await owner.image.create({
      data: {
        partnerId,
        restaurantId,
        fileId: `file-${restaurantId}`,
        status: 'ready',
        identityId: uploaderId,
      },
      select: { id: true },
    });
    const dish = await owner.dish.create({
      data: {
        partnerId,
        restaurantId,
        price: 1000,
        shown: true,
        imageId: image.id,
      },
      select: { id: true },
    });
    await owner.imageProportion.create({
      data: { partnerId, restaurantId, kind: 'dish', width: 1, height: 1 },
    });
    imageOf[restaurantId] = image.id;
    dishOf[restaurantId] = dish.id;
  };

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();

    ({ partnerId: partnerP } = await createTestPartner(owner));
    ({ partnerId: partnerQ } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerP);
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerP,
      companyId,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerP,
      companyId,
    ));
    ({ restaurantId: restaurantQ1 } = await createTestRestaurant(
      owner,
      partnerQ,
    ));
    ({ id: uploaderId } = await owner.identity.create({
      data: { email: `uploader-${partnerP}@example.com`, passwordHash: 'hash' },
      select: { id: true },
    }));
    await createImageAndDish(partnerP, restaurantA1);
    await createImageAndDish(partnerP, restaurantA2);
    await createImageAndDish(partnerQ, restaurantQ1);
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP);
    await removeTestPartner(owner, partnerQ);
    await removeTestIdentities(owner, [uploaderId]);
    await api.end();
    await ownerSql.end();
    await owner.$disconnect();
  });

  async function asApiWithContext<Row extends object>(
    context: { partnerId?: string; restaurantId?: string },
    statement: string,
  ): Promise<Row[]> {
    await api.query('begin');
    try {
      await api.query(
        "select set_config('app.current_partner_id', $1, true), set_config('app.current_restaurant_id', $2, true)",
        [context.partnerId ?? '', context.restaurantId ?? ''],
      );
      return (await api.query<Row>(statement)).rows;
    } finally {
      await api.query('rollback');
    }
  }

  it.each(imageTables)(
    "show the API only the restaurant's own rows of %s — by the policy alone",
    async (table) => {
      const seenAtA1 = await asApiWithContext<{ restaurant_id: string }>(
        { partnerId: partnerP, restaurantId: restaurantA1 },
        `select restaurant_id from ${table}`,
      );
      expect(seenAtA1.map((row) => row.restaurant_id)).toEqual([restaurantA1]);

      await expect(
        asApiWithContext({ partnerId: partnerP }, `select id from ${table}`),
      ).resolves.toEqual([]);
      await expect(
        asApiWithContext({}, `select id from ${table}`),
      ).resolves.toEqual([]);
    },
  );

  it('put Row-Level Security on both', async () => {
    const { rows } = await ownerSql.query(
      "select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1) order by relname",
      [imageTables],
    );

    expect(rows).toEqual(
      imageTables.map((relname) => ({
        relname,
        relrowsecurity: true,
        relforcerowsecurity: true,
      })),
    );
  });

  it('give the API role no delete, and proportions to read only', async () => {
    const { rows } = await ownerSql.query(
      "select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges from information_schema.role_table_grants where grantee = 'menulabs_app' and table_name = any($1) group by table_name order by table_name",
      [imageTables],
    );

    expect(rows).toEqual([
      { table_name: 'image_proportions', privileges: 'SELECT' },
      { table_name: 'images', privileges: 'INSERT,SELECT,UPDATE' },
    ]);
  });

  it.each(['dishes', 'categories'])(
    "refuse a %s row pointing at another restaurant's image",
    async (table) => {
      const insert =
        table === 'dishes'
          ? 'insert into dishes (partner_id, restaurant_id, price, shown, image_id) values ($1, $2, 100, true, $3)'
          : 'insert into categories (partner_id, restaurant_id, shown, image_id) values ($1, $2, true, $3)';

      await expect(
        ownerSql.query(insert, [partnerP, restaurantA1, imageOf[restaurantA2]]),
      ).rejects.toThrow(`${table}_image_id_restaurant_id_fkey`);
    },
  );

  it('refuse a file id twice', async () => {
    await expect(
      ownerSql.query(
        "insert into images (partner_id, restaurant_id, file_id, status, identity_id) values ($1, $2, $3, 'pending', $4)",
        [partnerP, restaurantA1, `file-${restaurantA1}`, uploaderId],
      ),
    ).rejects.toThrow('images_file_id_key');
  });

  it.each([
    [0, 3],
    [4, 0],
    [-4, 3],
  ])('refuse a proportion of %i to %i', async (width, height) => {
    await expect(
      ownerSql.query(
        'update image_proportions set width = $1, height = $2 where restaurant_id = $3',
        [width, height, restaurantA1],
      ),
    ).rejects.toThrow('image_proportions_width_and_height_above_zero');
  });

  it('refuse a second proportion of one kind in one restaurant', async () => {
    await expect(
      ownerSql.query(
        "insert into image_proportions (partner_id, restaurant_id, kind, width, height) values ($1, $2, 'dish', 3, 2)",
        [partnerP, restaurantA1],
      ),
    ).rejects.toThrow('image_proportions_restaurant_id_kind_key');
  });

  it('refuse a status other than pending or ready', async () => {
    await expect(
      ownerSql.query(
        "update images set status = 'unused' where restaurant_id = $1",
        [restaurantA1],
      ),
    ).rejects.toThrow('invalid input value for enum images_status');
  });

  it('keep a dish with no image', async () => {
    await ownerSql.query(
      'update dishes set image_id = null where restaurant_id = $1',
      [restaurantA1],
    );

    const { rows } = await ownerSql.query(
      'select image_id from dishes where id = $1',
      [dishOf[restaurantA1]],
    );
    expect(rows).toEqual([{ image_id: null }]);
  });
});
