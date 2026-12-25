import './footprint.css';
import { profiles, estimateImpact, estimateBenchmarkEnergy, number } from '../science/carbsculator.js';

const byId = id => document.getElementById(id);
const form = byId('footprint-form');
const field = form.elements;
const sections = [...form.querySelectorAll('[data-footprint-step]')];
const progress = [...form.querySelectorAll('.footprint-progress li')];
const format = new Intl.NumberFormat(document.documentElement.lang || 'id', { maximumSignificantDigits: 6 });
const show = value => format.format(value);
let step = 0;
let report;
let playback = [];

field.model.add(new Option(profiles.published.label, profiles.published.id));
for (const model of profiles.benchmark) field.model.add(new Option(model.label, model.id));

function renderStep() {
  const reference = field.model.value === profiles.published.id;
  for (const [index, section] of sections.entries()) section.disabled = section.hidden = index !== step;
  for (const [index, item] of progress.entries()) {
    if (index === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  }
  byId('footprint-back').hidden = step === 0;
  byId('footprint-next').hidden = step === 4;
  byId('footprint-next').textContent = step === 3 ? 'Hitung estimasi →' : 'Lanjut →';
  byId('footprint-grid-fields').hidden = reference;
  field.pue.disabled = field.ci.disabled = reference;
  byId('footprint-reference-location').hidden = !reference;
  byId('footprint-token-field').hidden = field.tokens.disabled = reference;
  byId('footprint-model-note').textContent = reference
    ? 'Median permintaan teks yang diterbitkan Google.'
    : 'Simulasi model dense di GPU H100 menggunakan benchmark EcoLogits.';
}

function playFormula() {
  for (const motion of playback) motion.cancel();
  playback = [];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  playback = [...byId('footprint-formula').children].map((line, index) =>
    line.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { delay: index * 380, duration: 310, fill: 'backwards' }));
}

function calculate() {
  const daily = number(field.daily.value, 'permintaan harian', { min: 1, max: 1000000, integer: true });
  const users = number(field.users.value, 'jumlah pengguna', { min: 1, max: 1000000, integer: true });
  const days = number(field.days.value, 'hari aktif', { min: 1, max: 366, integer: true });
  const requests = daily * users * days;
  if (requests > 1000000) throw new Error('Kurangi volume. Satu skenario mendukung hingga 1.000.000 permintaan.');
  const reference = field.model.value === profiles.published.id;
  const model = profiles.benchmark.find(item => item.id === field.model.value);
  const factors = { pue: field.pue.value, ci: field.ci.value };
  const impact = estimateImpact({ method: reference ? 'published' : 'benchmark', model: field.model.value, output: field.tokens.value, requests, factors });
  const energy = reference ? null : estimateBenchmarkEnergy(field.tokens.value, model.parameters);
  const scope = reference ? 'Referensi publikasi Gemini Apps · Mei 2025' : 'Simulasi benchmark · emisi listrik operasional';
  const rows = [
    ['Profil model', reference ? profiles.published.label : model.label],
    ['Tugas', field.task.value], ['Cakupan', scope],
    ['Lokasi / faktor listrik', reference ? 'Agregat Google' : field.region.value.trim() || 'Skenario pengguna'],
    ['Sumber faktor', reference ? 'arXiv:2508.15734v1' : field.source.value.trim() || 'Faktor dari pengguna'],
    ['Jumlah permintaan', requests], ['Energi fasilitas (kWh)', impact.kwh],
    ['Energi per permintaan (Wh)', impact.wh / requests],
    ['Emisi per permintaan (g CO₂e)', impact.carbonG / requests],
    ['Emisi per periode (kg CO₂e)', impact.carbonG / 1000],
    ['Emisi pelatihan terpisah', 'N/A'], ['Emisi manufaktur terpisah', 'N/A']
  ];
  const steps = [
    'Permintaan = ' + [daily, users, days].map(show).join(' × ') + ' = ' + show(requests),
    reference
      ? 'Energi fasilitas = ' + show(requests) + ' × ' + show(profiles.published.wh) + ' Wh = ' + show(impact.wh) + ' Wh'
      : 'Energi fasilitas = ' + show(requests) + ' × ' + show(energy.itWh) + ' Wh TI × ' + show(Number(factors.pue)) + ' PUE = ' + show(impact.wh) + ' Wh',
    reference
      ? 'Emisi = ' + show(requests) + ' × ' + show(profiles.published.carbonG) + ' g CO₂e = ' + show(impact.carbonG) + ' g CO₂e'
      : 'Emisi = ' + show(impact.kwh) + ' kWh × ' + show(Number(factors.ci)) + ' g CO₂e/kWh = ' + show(impact.carbonG) + ' g CO₂e'
  ];
  byId('footprint-carbon').textContent = show(impact.carbonG / 1000);
  byId('footprint-scope').textContent = scope;
  byId('footprint-metrics').replaceChildren(...rows.map(([key, value]) => {
    const row = document.createElement('div');
    row.className = 'footprint-metric';
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = key;
    dd.textContent = typeof value === 'number' ? show(value) : value;
    row.append(dt, dd);
    return row;
  }));
  byId('footprint-formula').replaceChildren(...steps.map(text => {
    const line = document.createElement('span');
    line.textContent = text;
    return line;
  }));
  report = rows;
  byId('footprint-empty').hidden = true;
  byId('footprint-summary').hidden = false;
  byId('footprint-replay').hidden = false;
  byId('hasil').focus();
  playFormula();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  byId('footprint-error').textContent = '';
  try {
    if (step === 3) calculate();
    if (step < 4) ++step;
    renderStep();
    if (step < 4) sections[step].querySelector('select, input')?.focus();
  } catch (error) {
    byId('footprint-error').textContent = error.message;
  }
});
byId('footprint-back').addEventListener('click', () => {
  step = Math.max(0, step - 1);
  byId('footprint-error').textContent = '';
  renderStep();
});
field.model.addEventListener('change', renderStep);
form.addEventListener('input', () => {
  if (!report) return;
  report = null;
  byId('footprint-empty').hidden = false;
  byId('footprint-summary').hidden = byId('footprint-replay').hidden = true;
  byId('footprint-formula').textContent = 'Jumlah permintaan = permintaan harian × jumlah pengguna × hari aktif.';
});
byId('footprint-replay').addEventListener('click', playFormula);
byId('footprint-download').addEventListener('click', () => {
  if (!report) return;
  const csvCell = value => {
    const text = String(value);
    const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = [['Indikator', 'Nilai'], ...report].map(row => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tracko2-estimasi-ai.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderStep();
