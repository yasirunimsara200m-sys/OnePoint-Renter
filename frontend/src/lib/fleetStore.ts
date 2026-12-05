import crypto from 'crypto';
import { Bike } from '../types';
import { getPgPool, ensureVehicleSchema } from './db';
import { normalizeImageUrl } from './image';
import { DEFAULT_FLEET } from './defaultFleet';

const globalForFleet = globalThis as unknown as {
  opvMemoryFleet?: Bike[];
};

function getMemoryFleet(): Bike[] {
  if (!globalForFleet.opvMemoryFleet) {
    globalForFleet.opvMemoryFleet = [...DEFAULT_FLEET];
  }
  return globalForFleet.opvMemoryFleet;
}

function mapDbRowToVehicle(row: any): Bike {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    modelYear: Number(row.modelYear),
    category: row.category,
    vehicleType: row.vehicleType || undefined,
    engineCapacity: Number(row.engineCapacity ?? 0),
    transmission: row.transmission,
    dailyRateLkr: Number(row.dailyRateLkr),
    weeklyRateLkr: row.weeklyRateLkr != null ? Number(row.weeklyRateLkr) : undefined,
    depositLkr: Number(row.depositLkr ?? 5000),
    status: row.status,
    location: row.location,
    plateNumber: row.plateNumber,
    imageUrl: row.imageUrl,
    features: Array.isArray(row.features) ? row.features : [],
    description: row.description || undefined,
  };
}

export async function listVehiclesFromStore(): Promise<{ vehicles: Bike[]; source: 'database' | 'memory' }> {
  const pool = getPgPool();
  if (pool) {
    try {
      await ensureVehicleSchema(pool);
      const res = await pool.query(`SELECT * FROM "Bike" ORDER BY "createdAt" DESC`);
      if (res.rows.length > 0) {
        return { vehicles: res.rows.map(mapDbRowToVehicle), source: 'database' };
      }
      // If DB table is empty, return default fleet
      return { vehicles: getMemoryFleet(), source: 'database' };
    } catch (err) {
      console.warn('Database read failed, using memory fallback:', err);
    }
  }
  return { vehicles: getMemoryFleet(), source: 'memory' };
}

export async function createVehicleInStore(input: Partial<Bike>): Promise<{ vehicle: Bike; source: 'database' | 'memory' }> {
  const normalizedUrl = normalizeImageUrl(input.imageUrl || '');
  const now = new Date();
  const id = input.id || `veh-${crypto.randomUUID()}`;

  const vehicle: Bike = {
    id,
    name: (input.name || 'Unnamed Vehicle').trim(),
    brand: (input.brand || 'Generic').trim(),
    modelYear: Number(input.modelYear) || now.getFullYear(),
    category: (input.category as any) || 'SCOOTER',
    vehicleType: input.vehicleType?.trim() || undefined,
    engineCapacity: Number(input.engineCapacity ?? 0),
    transmission: (input.transmission as any) || 'AUTOMATIC',
    dailyRateLkr: Number(input.dailyRateLkr) || 2500,
    weeklyRateLkr: input.weeklyRateLkr ? Number(input.weeklyRateLkr) : undefined,
    depositLkr: Number(input.depositLkr ?? 5000),
    status: (input.status as any) || 'AVAILABLE',
    location: (input.location || 'Denipitiya').trim(),
    plateNumber: (input.plateNumber || `OPV-${Date.now().toString().slice(-4)}`).trim().toUpperCase(),
    imageUrl: normalizedUrl,
    features: Array.isArray(input.features) && input.features.length > 0
      ? input.features
      : ['Well Maintained', 'Insured', 'WhatsApp Instant Booking'],
    description: input.description?.trim() || undefined,
  };

  const pool = getPgPool();
  if (pool) {
    try {
      await ensureVehicleSchema(pool);
      const res = await pool.query(
        `INSERT INTO "Bike" (
          "id", "name", "brand", "modelYear", "category", "vehicleType",
          "engineCapacity", "transmission", "dailyRateLkr", "weeklyRateLkr",
          "depositLkr", "status", "location", "plateNumber", "imageUrl",
          "gallery", "features", "description", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5::"BikeCategory", $6,
          $7, $8::"TransmissionType", $9, $10,
          $11, $12::"BikeStatus", $13, $14, $15,
          $16, $17, $18, NOW(), NOW()
        )
        ON CONFLICT ("plateNumber") DO UPDATE SET
          "name" = EXCLUDED."name",
          "brand" = EXCLUDED."brand",
          "modelYear" = EXCLUDED."modelYear",
          "category" = EXCLUDED."category",
          "vehicleType" = EXCLUDED."vehicleType",
          "engineCapacity" = EXCLUDED."engineCapacity",
          "transmission" = EXCLUDED."transmission",
          "dailyRateLkr" = EXCLUDED."dailyRateLkr",
          "weeklyRateLkr" = EXCLUDED."weeklyRateLkr",
          "depositLkr" = EXCLUDED."depositLkr",
          "location" = EXCLUDED."location",
          "imageUrl" = EXCLUDED."imageUrl",
          "features" = EXCLUDED."features",
          "description" = EXCLUDED."description",
          "updatedAt" = NOW()
        RETURNING *`,
        [
          vehicle.id,
          vehicle.name,
          vehicle.brand,
          vehicle.modelYear,
          vehicle.category,
          vehicle.vehicleType || null,
          vehicle.engineCapacity,
          vehicle.transmission,
          vehicle.dailyRateLkr,
          vehicle.weeklyRateLkr || null,
          vehicle.depositLkr,
          vehicle.status,
          vehicle.location,
          vehicle.plateNumber,
          vehicle.imageUrl,
          [],
          vehicle.features,
          vehicle.description || null,
        ]
      );
      return { vehicle: mapDbRowToVehicle(res.rows[0]), source: 'database' };
    } catch (err) {
      console.warn('Database insert failed, using memory store:', err);
    }
  }

  const list = getMemoryFleet();
  globalForFleet.opvMemoryFleet = [vehicle, ...list.filter((b) => b.id !== vehicle.id)];
  return { vehicle, source: 'memory' };
}

export async function updateVehicleInStore(id: string, input: Partial<Bike>): Promise<{ vehicle: Bike | null; source: 'database' | 'memory' }> {
  const normalizedUrl = input.imageUrl !== undefined ? normalizeImageUrl(input.imageUrl) : undefined;

  const pool = getPgPool();
  if (pool) {
    try {
      await ensureVehicleSchema(pool);
      const existingRes = await pool.query(`SELECT * FROM "Bike" WHERE "id" = $1`, [id]);
      if (existingRes.rows.length > 0) {
        const cur = mapDbRowToVehicle(existingRes.rows[0]);
        const merged: Bike = {
          ...cur,
          ...input,
          id: cur.id,
          imageUrl: normalizedUrl !== undefined ? normalizedUrl : cur.imageUrl,
          plateNumber: (input.plateNumber ?? cur.plateNumber).toUpperCase(),
        };
        const res = await pool.query(
          `UPDATE "Bike" SET
            "name" = $2,
            "brand" = $3,
            "modelYear" = $4,
            "category" = $5::"BikeCategory",
            "vehicleType" = $6,
            "engineCapacity" = $7,
            "transmission" = $8::"TransmissionType",
            "dailyRateLkr" = $9,
            "weeklyRateLkr" = $10,
            "depositLkr" = $11,
            "status" = $12::"BikeStatus",
            "location" = $13,
            "plateNumber" = $14,
            "imageUrl" = $15,
            "features" = $16,
            "description" = $17,
            "updatedAt" = NOW()
          WHERE "id" = $1
          RETURNING *`,
          [
            id,
            merged.name,
            merged.brand,
            Number(merged.modelYear),
            merged.category,
            merged.vehicleType || null,
            Number(merged.engineCapacity ?? 0),
            merged.transmission,
            Number(merged.dailyRateLkr),
            merged.weeklyRateLkr ? Number(merged.weeklyRateLkr) : null,
            Number(merged.depositLkr ?? 5000),
            merged.status,
            merged.location,
            merged.plateNumber,
            merged.imageUrl,
            merged.features,
            merged.description || null,
          ]
        );
        return { vehicle: mapDbRowToVehicle(res.rows[0]), source: 'database' };
      }
    } catch (err) {
      console.warn('Database update failed, updating memory store:', err);
    }
  }

  const list = getMemoryFleet();
  let updated: Bike | null = null;
  globalForFleet.opvMemoryFleet = list.map((b) => {
    if (b.id === id) {
      updated = {
        ...b,
        ...input,
        id: b.id,
        imageUrl: normalizedUrl !== undefined ? normalizedUrl : b.imageUrl,
      };
      return updated;
    }
    return b;
  });
  return { vehicle: updated, source: 'memory' };
}

export async function deleteVehicleInStore(id: string): Promise<{ deleted: boolean; source: 'database' | 'memory' }> {
  const pool = getPgPool();
  if (pool) {
    try {
      await pool.query(`DELETE FROM "Bike" WHERE "id" = $1`, [id]);
      return { deleted: true, source: 'database' };
    } catch (err) {
      console.warn('Database delete failed, deleting from memory store:', err);
    }
  }

  const list = getMemoryFleet();
  const next = list.filter((b) => b.id !== id);
  globalForFleet.opvMemoryFleet = next;
  return { deleted: next.length < list.length, source: 'memory' };
}
