import './footprint.css';
import { data, estimateGreenly } from '../science/greenly-estimate.js';
import { translate } from '../i18n/index.js';

const byId = id => document.getElementById(id);
const form = byId('footprint-form');
const field = form.elements;
const sections = [...form.querySelectorAll('[data-footprint-step]')];
const progress = [...form.querySelectorAll('.footprint-progress li')];
let format;
const show = value => format.format(value);
const t = value => translate(value, document.documentElement.lang);
let step = 0;
let report;
let playback = [];

for (const model of data.models) field.model.add(new Option(model.name, model.id));
function localizeOptions() {
  format = new Intl.NumberFormat(document.documentElement.lang || 'id', { maximumSignificantDigits: 6 });
  for (const [select, items] of [[field.task, data.tasks], [field.training, data.locations], [field.inference, data.locations]]) {
    const selected = select.value;
    select.replaceChildren(select.options[0], ...items.map(item => new Option(
      t(item.name) + (item.gramsPerKwh == null ? '' : ' · ' + show(item.gramsPerKwh) + ' g CO₂e/kWh'), item.id
    )));
    select.value = selected;
  }
}
function renderStep() {
  for (const [index, section] of sections.entries()) section.disabled = section.hidden = index !== step;
  for (const [index, item] of progress.entries()) {
    if (index === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  }
  byId('footprint-back').hidden = step === 0;
  byId('footprint-next').hidden = step === 4;
  byId('footprint-next').textContent = t(step === 3 ? 'Hitung estimasi →' : 'Lanjut →');
  const model = data.models.find(item => item.id === field.model.value);
  const task = data.tasks.find(item => item.id === field.task.value);
  byId('footprint-model-note').textContent = model
    ? translate('{params} miliar parameter · {energy} kWh/permintaan dasar · {training} kWh pelatihan per juta parameter.', document.documentElement.lang, { params: show(model.billions), energy: show(model.kwhPerRequest), training: data.trainingKwhPerMillion }) : '';
  byId('footprint-task-note').textContent = task
    ? translate('Pengali energi {factor}× · rata-rata {tokens} token keluaran menurut Greenly.', document.documentElement.lang, { factor: show(task.multiplier), tokens: show(task.outputTokens) }) : '';
}

function playFormula() {
  for (const motion of playback) motion.cancel();
  playback = [];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  playback = [...byId('footprint-formula').children].map((line, index) =>
    line.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { delay: index * 380, duration: 310, fill: 'backwards' }));
}

function calculate(animate = true) {
  const requests = field.requests.valueAsNumber;
  const result = estimateGreenly({
    model: field.model.value, task: field.task.value,
    training: field.training.value, inference: field.inference.value, requests
  });
  const rows = [
    ['Model', result.profile.name], ['Tugas', result.activity.name],
    ['Lokasi pelatihan', result.trainingGrid.name], ['Lokasi inferensi', result.inferenceGrid.name],
    ['Jumlah permintaan', requests],
    ['Energi pelatihan (kWh)', result.trainingEnergy],
    ['Energi inferensi per permintaan (kWh)', result.inferenceUnitEnergy],
    ['Energi inferensi total (kWh)', result.inferenceEnergy],
    ['Energi total (kWh)', result.totalEnergy],
    ['Emisi inferensi per permintaan (kg CO₂e)', result.perRequestCarbon],
    ['Emisi total (kg CO₂e)', result.totalCarbon]
  ];
  const stages = [
    ['Pelatihan', result.trainingCarbon],
    ['Inferensi', result.inferenceCarbon],
    ['Manufaktur', result.manufacturingCarbon]
  ];
  const steps = [
    `${t('Pelatihan')} = ${show(result.parameterMillions)} × ${data.trainingKwhPerMillion} × ${show(result.trainingGrid.gramsPerKwh / 1000)} = ${show(result.trainingCarbon)} kg CO₂e`,
    `${t('Inferensi')} = ${show(result.profile.kwhPerRequest)} × ${show(result.activity.multiplier)} × ${show(requests)} × ${show(result.inferenceGrid.gramsPerKwh / 1000)} = ${show(result.inferenceCarbon)} kg CO₂e`,
    `${t('Manufaktur')} = ${show(result.parameterMillions)} × ${data.manufacturingKgPerMillion} = ${show(result.manufacturingCarbon)} kg CO₂e`,
    `Total = ${stages.map(([, amount]) => show(amount)).join(' + ')} = ${show(result.totalCarbon)} kg CO₂e`
  ];
  byId('footprint-carbon').textContent = show(result.totalCarbon);
  byId('footprint-scope').textContent = t('Estimasi berdasarkan parameter kalkulator Greenly.');
  const breakdown = stages.map(([label, amount]) => {
    const percentage = amount / result.totalCarbon * 100;
    const row = document.createElement('div');
    row.className = 'breakdown-row';
    const name = document.createElement('span');
    name.textContent = t(label);
    const value = document.createElement('strong');
    value.textContent = `${show(amount)} kg CO₂e · ${show(percentage)}%`;
    const track = document.createElement('div');
    track.className = 'breakdown-track';
    track.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('span');
    bar.style.width = percentage + '%';
    track.append(bar);
    row.append(name, value, track);
    return row;
  });
  byId('footprint-breakdown').replaceChildren(...breakdown);
  byId('footprint-metrics').replaceChildren(...rows.map(([key, value]) => {
    const row = document.createElement('div');
    row.className = 'footprint-metric';
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = t(key);
    dd.textContent = typeof value === 'number' ? show(value) : t(value);
    row.append(dt, dd);
    return row;
  }));
  byId('footprint-formula').replaceChildren(...steps.map(text => {
    const line = document.createElement('span');
    line.textContent = text;
    return line;
  }));
  report = [...rows, ...stages.map(([label, amount]) => ['Emisi ' + label + ' (kg CO₂e)', amount])];
  byId('footprint-empty').hidden = true;
  byId('footprint-summary').hidden = false;
  byId('footprint-replay').hidden = false;
  if (animate) {
    byId('footprint-result').focus();
    playFormula();
  }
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
field.task.addEventListener('change', renderStep);
form.addEventListener('input', () => {
  if (!report) return;
  report = null;
  byId('footprint-empty').hidden = false;
  byId('footprint-summary').hidden = byId('footprint-replay').hidden = true;
  byId('footprint-formula').textContent = t('Emisi total = emisi pelatihan + emisi inferensi + emisi manufaktur.');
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
document.addEventListener('tracko2:locale', () => {
  localizeOptions();
  renderStep();
  if (report) calculate(false);
});
localizeOptions();
renderStep();
