import { calculateWaterFootprint, number } from './carbsculator.js';

export function weightedWaterIntensity(entries) {
  let weight = 0;
  let weighted = 0;
  for (const row of entries) {
    const share = number(row.weight, 'bobot pembangkit', { optional: true });
    const intensity = number(row.intensity, 'intensitas air pembangkit', { optional: true });
    if (share == null && intensity == null) continue;
    if (share == null || (share > 0 && intensity == null)) throw new Error('Lengkapi bobot dan intensitas untuk setiap sumber listrik aktif.');
    weight += share;
    weighted += share * (intensity ?? 0);
  }
  if (weight === 0) throw new Error('Isi bobot positif minimal pada satu sumber listrik.');
  return weighted / weight;
}

export function waterScenario({ energy, unit, boundary, requests, pue, onsite, offsite }) {
  const amount = number(energy, 'energi per permintaan');
  const count = number(requests, 'jumlah permintaan', { min: 1, max: 1000000, integer: true });
  const conversion = { Wh: 1, kWh: 1000, J: 1 / 3600 }[unit];
  if (!conversion || !['it', 'facility'].includes(boundary)) throw new Error('Pilih satuan dan cakupan energi.');
  const totalWh = amount * conversion * count;
  const ratio = number(pue, 'PUE', { min: 1, optional: true });
  const onsiteFactor = number(onsite, 'WUE langsung', { optional: true });
  const offsiteFactor = number(offsite, 'WUE tidak langsung', { optional: true });
  const itWh = boundary === 'it' ? totalWh : ratio == null ? null : totalWh / ratio;
  const wh = boundary === 'facility' ? totalWh : ratio == null ? null : totalWh * ratio;
  return { itWh, wh, kwh: wh == null ? null : wh / 1000, carbonG: null,
    ...calculateWaterFootprint(itWh, wh, onsiteFactor, offsiteFactor) };
}

export function waterDifference(original, optimized, overhead = null) {
  if (original == null || optimized == null) return { grossMl: null, percent: null, netMl: null };
  const grossMl = original - optimized;
  return { grossMl, percent: original > 0 ? grossMl / original * 100 : null,
    netMl: overhead == null ? null : grossMl - number(overhead, 'konsumsi air optimasi') };
}
