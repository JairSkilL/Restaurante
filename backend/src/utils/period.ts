import { HttpError } from './HttpError';

// Perú no usa horario de verano: siempre UTC-5. Todos los cortes de día se hacen en hora de Lima.
const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Period = 'hoy' | 'semana' | 'mes' | 'anio' | 'custom';
export type Granularity = 'hour' | 'day' | 'week' | 'month';

export interface Range {
  period: Period;
  startDay: string; // inclusivo, AAAA-MM-DD (Lima)
  endDay: string; // inclusivo
  start: Date; // desde las 00:00 de startDay (Lima)
  end: Date; // exclusivo: 00:00 del día siguiente a endDay
  granularity: Granularity;
}

export interface Bucket { key: string; label: string; }

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const pad = (n: number) => String(n).padStart(2, '0');

export const limaDay = (ms: number) => new Date(ms - OFFSET_MS).toISOString().slice(0, 10);
const dayStart = (day: string) => new Date(`${day}T00:00:00-05:00`);
const utcOf = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => new Date(utcOf(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const diffDays = (a: string, b: string) => Math.round((utcOf(b).getTime() - utcOf(a).getTime()) / DAY_MS);
// Lunes de la semana de ese día
export const mondayOf = (day: string) => addDays(day, -((utcOf(day).getUTCDay() + 6) % 7));
const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
const addMonths = (day: string, n: number) => {
  const d = utcOf(monthStart(day));
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};
const monthEnd = (day: string) => addDays(addMonths(day, 1), -1);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utcOf(v).getTime());

function build(period: Period, startDay: string, endDay: string, granularity: Granularity): Range {
  return { period, startDay, endDay, start: dayStart(startDay), end: dayStart(addDays(endDay, 1)), granularity };
}

export function resolvePeriod(input: { period?: string; from?: string; to?: string }, nowMs = Date.now()): Range {
  const today = limaDay(nowMs);
  switch (input.period) {
    case 'hoy':
      return build('hoy', today, today, 'hour');
    case 'mes':
      return build('mes', monthStart(today), monthEnd(today), 'day');
    case 'anio':
      return build('anio', `${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`, 'month');
    case 'custom': {
      if (!isDay(input.from) || !isDay(input.to)) throw new HttpError(400, 'Indica la fecha inicial y la final', 'INVALID_RANGE');
      if (input.from > input.to) throw new HttpError(400, 'La fecha inicial no puede ser posterior a la final', 'INVALID_RANGE');
      const days = diffDays(input.from, input.to) + 1;
      if (days > 1830) throw new HttpError(400, 'El intervalo máximo es de 5 años', 'INVALID_RANGE');
      const granularity: Granularity = days === 1 ? 'hour' : days <= 62 ? 'day' : days <= 180 ? 'week' : 'month';
      return build('custom', input.from, input.to, granularity);
    }
    default: {
      const monday = mondayOf(today);
      return build('semana', monday, addDays(monday, 6), 'day');
    }
  }
}

// Período anterior completo (mismo tamaño). Para totales se compara solo el tiempo ya transcurrido: ver compareWindow
export function previousRange(range: Range): Range {
  let startDay: string;
  let endDay: string;
  if (range.period === 'mes') {
    startDay = addMonths(range.startDay, -1);
    endDay = monthEnd(startDay);
  } else if (range.period === 'anio') {
    startDay = `${Number(range.startDay.slice(0, 4)) - 1}-01-01`;
    endDay = `${startDay.slice(0, 4)}-12-31`;
  } else {
    const length = diffDays(range.startDay, range.endDay) + 1;
    startDay = addDays(range.startDay, -length);
    endDay = addDays(startDay, length - 1);
  }
  return build(range.period, startDay, endDay, range.granularity);
}

// Ventana del período anterior con el mismo tiempo transcurrido que el actual
// (una semana a medias no se compara con una semana completa)
export function compareWindow(range: Range, nowMs = Date.now()) {
  const previous = previousRange(range);
  const elapsed = Math.max(0, Math.min(nowMs, range.end.getTime()) - range.start.getTime());
  const end = new Date(Math.min(previous.end.getTime(), previous.start.getTime() + elapsed));
  return { previous, start: previous.start, end };
}

// Clave del intervalo al que pertenece un día
export function bucketKey(day: string, granularity: Granularity): string {
  if (granularity === 'week') return mondayOf(day);
  if (granularity === 'month') return day.slice(0, 7);
  return day;
}

function label(key: string, granularity: Granularity): string {
  if (granularity === 'hour') return `${key}:00`;
  if (granularity === 'month') return MONTHS[Number(key.slice(5, 7)) - 1] + (key.slice(0, 4) ? ` ${key.slice(2, 4)}` : '');
  return `${key.slice(8, 10)}/${key.slice(5, 7)}`;
}

// Todos los intervalos del rango, incluidos los vacíos (el gráfico no debe saltarse días sin ventas)
export function buckets(range: Range, spanDays = diffDays(range.startDay, range.endDay) + 1): Bucket[] {
  const { granularity, startDay } = range;
  if (granularity === 'hour') return Array.from({ length: 24 }, (_, h) => ({ key: pad(h), label: `${pad(h)}:00` }));
  const seen = new Set<string>();
  const list: Bucket[] = [];
  for (let i = 0; i < spanDays; i++) {
    const key = bucketKey(addDays(startDay, i), granularity);
    if (!seen.has(key)) {
      seen.add(key);
      list.push({ key, label: label(key, granularity) });
    }
  }
  return list;
}

export const pctChange = (current: number, previous: number): number | null =>
  previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;
