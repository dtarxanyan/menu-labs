import { Client } from 'pg';

/**
 * The restaurant ids the API's role sees with plain SQL — no Prisma, no scoping
 * extension — so only the database's policy decides. The settings are set the way the
 * extension sets them: per transaction (ADR-0008).
 */
export async function restaurantIdsSeenByApiRoleSql(settings: {
  partnerId: string;
  restaurantId?: string;
}): Promise<string[]> {
  const api = new Client({ connectionString: process.env.DATABASE_URL });
  await api.connect();
  try {
    await api.query('begin');
    await api.query(
      "select set_config('app.current_partner_id', $1, true), set_config('app.current_restaurant_id', $2, true)",
      [settings.partnerId, settings.restaurantId ?? ''],
    );
    const { rows } = await api.query<{ id: string }>(
      'select id from restaurants order by id',
    );
    await api.query('commit');
    return rows.map((row) => row.id);
  } finally {
    await api.end();
  }
}
