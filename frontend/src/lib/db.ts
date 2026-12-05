import { Pool } from 'pg';

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
};

export function getPgPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  if (!globalForPg.pgPool) {
    globalForPg.pgPool = new Pool({
      connectionString,
      ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
      max: 5,
    });
  }

  return globalForPg.pgPool;
}

export async function ensureVehicleSchema(pool: Pool) {
  // Ensure new enum values and vehicleType column exist if DB wasn't migrated yet
  await pool.query(`
    DO $$
    BEGIN
      ALTER TABLE "Bike" ADD COLUMN IF NOT EXISTS "vehicleType" TEXT;
    EXCEPTION WHEN undefined_table THEN
      NULL;
    END $$;
  `);
}
