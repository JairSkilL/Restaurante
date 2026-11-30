import { Schema, model } from 'mongoose';

// Evita repetir consultas a Nominatim y OSRM; los registros caducan a los 30 días
const geoCacheSchema = new Schema({
  key: { type: String, required: true, unique: true },
  data: { type: Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
});

export const GeoCache = model('GeoCache', geoCacheSchema);
