import profiles from './model-profiles.json' with { type: 'json' };

export { profiles };

export function number(value, name, { min = 0, max = 1e9, integer = false, optional = false } = {}) {
  if (value == null || String(value).trim() === '') {
    if (optional) return null;
    throw new Error(`Isi ${name} terlebih dahulu.`);
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw new Error(`Nilai ${name} di luar batas (${min}–${max}).`);
  }
  return n;
}

export function calculateCarbonFootprint(kwh, ci) {
  return kwh == null || ci == null ? null : kwh * ci;
}

export function calculateWaterFootprint(itWh, facilityWh, onsite, offsite) {
  const directMl = itWh == null || onsite == null ? null : itWh * onsite;
  const indirectMl = offsite == null || facilityWh == null ? null : facilityWh * offsite;
  return { directMl, indirectMl, totalMl: directMl == null || indirectMl == null ? null : directMl + indirectMl };
}

export function calculateEnvironmentalImpact(energy, factors = {}) {
  const itWh = number(energy, 'energi TI');
  const pue = number(factors.pue, 'PUE', { min: 1, optional: true });
  const ci = number(factors.ci, 'intensitas karbon', { optional: true });
  const onsite = number(factors.onsite, 'WUE langsung', { optional: true });
  const offsite = number(factors.offsite, 'WUE tidak langsung', { optional: true });
  const wh = pue == null ? null : itWh * pue;
  const kwh = wh == null ? null : wh / 1000;
  return { itWh, wh, kwh, carbonG: calculateCarbonFootprint(kwh, ci), ...calculateWaterFootprint(itWh, wh, onsite, offsite) };
}

export function calculatePublishedReference(requests) {
  const n = number(requests, 'jumlah permintaan', { min: 1, integer: true, max: 1000000 });
  const { wh, carbonG, directMl } = profiles.published;
  return { wh: n * wh, kwh: n * wh / 1000, carbonG: n * carbonG, directMl: n * directMl, indirectMl: null, totalMl: null };
}

export function estimateBenchmarkEnergy(output, parameters) {
  const tokens = number(output, 'token keluaran', { min: 1, max: 100000, integer: true });
  const p = number(parameters, 'parameter aktif', { min: 1, max: 200 });
  const { batch, gpuMemoryGB, bits, memoryOverhead, hostWatts, hostGpuSlots } = profiles.environment;
  const gpuCount = 2 ** Math.ceil(Math.log2(Math.ceil(p * bits / 8 * memoryOverhead / gpuMemoryGB)));
  const gpuWh = gpuCount * tokens * (1.17e-6 * Math.exp(-0.0112 * batch) * p + 4.05e-5);
  const seconds = tokens * (0.000678 * p + 0.000312 * batch + 0.0194);
  const hostWh = seconds / 3600 * hostWatts * (gpuCount / hostGpuSlots) / batch;
  return { itWh: gpuWh + hostWh, gpuWh, hostWh, gpuCount, seconds };
}

export function estimateImpact({ method, model, output, requests, factors }) {
  if (method === 'published') return calculatePublishedReference(requests);
  const profile = profiles.benchmark.find(item => item.id === model);
  if (method !== 'benchmark' || !profile) throw new Error('Pilih profil benchmark yang tersedia.');
  const n = number(requests, 'jumlah permintaan', { min: 1, integer: true, max: 1000000 });
  const { itWh } = estimateBenchmarkEnergy(output, profile.parameters);
  return calculateEnvironmentalImpact(n * itWh, factors);
}
