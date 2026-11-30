import { Mesa, TOTAL_MESAS } from '../models/Mesa';

// Idempotente: crea las 16 mesas solo si faltan (se ejecuta al iniciar el servidor)
export async function ensureMesas() {
  const numbers = Array.from({ length: TOTAL_MESAS }, (_, i) => i + 1);
  const result = await Mesa.bulkWrite(
    numbers.map((numero) => ({
      updateOne: { filter: { numero }, update: { $setOnInsert: { numero, estado: 'libre' } }, upsert: true },
    })),
  );
  return result.upsertedCount;
}
