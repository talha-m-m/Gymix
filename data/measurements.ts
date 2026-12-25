import { AppSettings, BodyPartMeasurement, BodyWeightMeasurement, MEASUREMENT_SITES, MeasurementSite } from '@/types';

export function measurementBatch(values: Partial<Record<MeasurementSite, string>>, date: string, scale: number) {
  const entries: Omit<BodyPartMeasurement, 'id'>[] = [];
  const invalid = new Set<MeasurementSite>();
  for (const site of MEASUREMENT_SITES) {
    const value = values[site]?.trim().replace(',', '.');
    if (!value) continue;
    const centimeters = Number(value) * scale;
    if (!/^\d*\.?\d+$/.test(value) || !Number.isFinite(centimeters) || centimeters <= 0) {
      invalid.add(site);
    } else {
      entries.push({ site, centimeters, date });
    }
  }
  return { entries, invalid, canSave: entries.length > 0 && !invalid.size && validLogDate(date) };
}

export function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function validLogDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && localDate(new Date(date + 'T12:00:00')) === date && date <= localDate(new Date());
}

export function weightDay(date: string) {
  return date.endsWith('T00:00:00.000Z') || date.length === 10 ? date.slice(0, 10) : localDate(new Date(date));
}

export function sortedWeights(logs: BodyWeightMeasurement[]) {
  return [...logs].sort((a, b) => weightDay(a.date).localeCompare(weightDay(b.date)) || a.date.localeCompare(b.date));
}

export function measurementFormat(settings: AppSettings) {
  const unit = settings.measurementUnit ?? (settings.unit === 'lbs' ? 'in' : 'cm');
  const scale = unit === 'in' ? 2.54 : 1;
  const format = (cm: number) => Number((cm / scale).toFixed(1)).toLocaleString();
  return { unit, scale, format };
}

export function measurementSummary(logs: BodyPartMeasurement[], start = '') {
  const ordered = logs.filter(log => log.date >= start).sort((a, b) => a.date.localeCompare(b.date));
  return MEASUREMENT_SITES.flatMap(site => {
    const readings = ordered.filter(log => log.site === site);
    const latest = readings.at(-1);
    if (!latest) return [];
    const change = readings.length > 1 ? latest.centimeters - readings[0].centimeters : null;
    return [{ site, latest, change }];
  });
}
