import { getPgPool } from './db';

const DEFAULT_WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '94770000000';

const globalForSettings = globalThis as unknown as {
  opvWhatsAppNumber?: string;
};

export function sanitizeWhatsAppNumber(raw?: string | null): string {
  if (!raw) return DEFAULT_WHATSAPP;
  let clean = raw.replace(/[\s\+\-()]/g, '');
  if (clean.startsWith('0')) {
    clean = '94' + clean.substring(1);
  }
  return clean || DEFAULT_WHATSAPP;
}

async function ensureSettingsTable() {
  const pool = getPgPool();
  if (!pool) return null;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "SiteSettings" (
      "key" TEXT PRIMARY KEY,
      "value" TEXT NOT NULL,
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  return pool;
}

export async function getWhatsAppNumberFromStore(): Promise<{
  whatsappNumber: string;
  source: 'database' | 'memory';
}> {
  try {
    const pool = await ensureSettingsTable();
    if (pool) {
      const res = await pool.query(
        `SELECT "value" FROM "SiteSettings" WHERE "key" = 'whatsapp_number' LIMIT 1`
      );
      if (res.rows.length > 0 && res.rows[0].value) {
        return {
          whatsappNumber: sanitizeWhatsAppNumber(res.rows[0].value),
          source: 'database',
        };
      }
      return {
        whatsappNumber: sanitizeWhatsAppNumber(globalForSettings.opvWhatsAppNumber || DEFAULT_WHATSAPP),
        source: 'database',
      };
    }
  } catch (err) {
    console.warn('Settings DB read failed, using memory fallback:', err);
  }

  return {
    whatsappNumber: sanitizeWhatsAppNumber(globalForSettings.opvWhatsAppNumber || DEFAULT_WHATSAPP),
    source: 'memory',
  };
}

export async function saveWhatsAppNumberToStore(rawNumber: string): Promise<{
  whatsappNumber: string;
  source: 'database' | 'memory';
}> {
  const clean = sanitizeWhatsAppNumber(rawNumber);
  globalForSettings.opvWhatsAppNumber = clean;

  try {
    const pool = await ensureSettingsTable();
    if (pool) {
      await pool.query(
        `INSERT INTO "SiteSettings" ("key", "value", "updatedAt")
         VALUES ('whatsapp_number', $1, NOW())
         ON CONFLICT ("key") DO UPDATE SET
           "value" = EXCLUDED."value",
           "updatedAt" = NOW()`,
        [clean]
      );
      return { whatsappNumber: clean, source: 'database' };
    }
  } catch (err) {
    console.warn('Settings DB save failed, using memory fallback:', err);
  }

  return { whatsappNumber: clean, source: 'memory' };
}
