import { Schema, model } from 'mongoose';

export const MESA_ESTADOS = ['libre', 'ocupada', 'por_cobrar'] as const;
export type MesaEstado = (typeof MESA_ESTADOS)[number];
export const TOTAL_MESAS = 16;

const mesaSchema = new Schema(
  {
    numero: { type: Number, required: true, unique: true, min: 1, max: TOTAL_MESAS },
    estado: { type: String, enum: MESA_ESTADOS, default: 'libre', required: true },
    // Sirve para la alerta de mesas ocupadas por más de 2 horas
    ocupadaDesde: { type: Date },
  },
  { timestamps: true },
);

export const Mesa = model('Mesa', mesaSchema);
