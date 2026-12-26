import models from './energy-models.json' with { type: 'json' };
import countries from './country-cif.json' with { type: 'json' };

export const energyModels = models;
export const indonesiaCifKgPerKwh = 0.79;
export const countryFactors = countries;
export function calculateCountryCarbon(result, code) {
  const country = countries.find(item => item.code === code);
  if (!country) throw new RangeError('Pilih negara dengan data CIF tersedia.');
  return { country, carbonPerRequestG: result.perRequestWh / 1000 * country.cif,
    carbonTotalG: result.totalKwh * country.cif };
}
export const requestCategories = {
  short: { input: 100, output: 300 },
  medium: { input: 1000, output: 1000 },
  long: { input: 10000, output: 1500 },
  published: { input: null, output: null }
};

export function calculateEnergy({ modelId, category, requests }) {
  const model = models.find(item => item.id === modelId);
  if (!model) throw new RangeError('Pilih model AI yang tersedia.');
  if (!Number.isSafeInteger(Number(requests)) || Number(requests) < 1) throw new RangeError('Jumlah permintaan harus bilangan bulat positif.');
  if (!requestCategories[category] || model.energy[category] == null) throw new RangeError('Data energi untuk kategori ini belum tersedia.');
  const perRequestWh = model.energy[category];
  const count = Number(requests);
  return {
    model, category, requests: count, perRequestWh,
    stdWh: model.std?.[category] ?? null,
    totalWh: perRequestWh * count,
    totalKwh: perRequestWh * count / 1000,
    carbonPerRequestKg: perRequestWh / 1000 * indonesiaCifKgPerKwh,
    carbonTotalKg: perRequestWh * count / 1000 * indonesiaCifKgPerKwh,
    carbonTotalG: perRequestWh * count * indonesiaCifKgPerKwh
  };
}
