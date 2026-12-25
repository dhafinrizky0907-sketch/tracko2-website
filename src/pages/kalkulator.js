import './kalkulator.css';
import { profiles, estimateImpact } from '../science/carbsculator.js';

const byId = id => document.getElementById(id);
const form = byId('science-form');
const metrics = [
  ['wh', 'Listrik fasilitas (Wh)'], ['kwh', 'Listrik fasilitas (kWh)'],
  ['carbonG', 'Karbon (g CO₂e)'], ['directMl', 'Air langsung (mL)'],
  ['indirectMl', 'Air tidak langsung (mL)'], ['totalMl', 'Total air (mL)']
];
const calculatorMetrics = {
  energi: ['wh', 'kwh'],
  karbon: ['carbonG'],
  air: ['directMl', 'indirectMl', 'totalMl']
};
const format = value => value == null ? 'N/A' : new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 6 }).format(value);
const historyKey = 'tracko2.science.history.v1';
let snapshot;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function definition(label, value) {
  const group = element('div', '');
  group.append(element('dt', label), element('dd', value));
  return group;
}

function settings() {
  const values = Object.fromEntries(new FormData(form));
  return { ...values, factors: { pue: values.pue, ci: values.ci, onsite: values.onsite, offsite: values.offsite } };
}

function readHistory() {
  const items = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
  return Array.isArray(items) ? items : [];
}

function saveUsageHistory(item) {
  const list = readHistory();
  list.push(item);
  localStorage.setItem(historyKey, JSON.stringify(list));
}

function bar(label, value, max) {
  const row = element('label', `${label} · ${format(value)}`);
  const meter = element('meter', '');
  meter.max = max || 1;
  meter.value = value;
  row.append(meter);
  return row;
}

function renderImpactDashboard() {
  const totals = byId('science-totals');
  const chart = byId('science-days');
  try {
    const records = readHistory();
    const days = new Map();
    for (const row of records) days.set(row.day, (days.get(row.day) ?? 0) + row.requests);
    const daily = [...days].sort(([a], [b]) => a.localeCompare(b)).slice(-14);
    const max = Math.max(1, ...daily.map(([, value]) => value));
    chart.replaceChildren(...daily.map(([day, value]) => bar(day, value, max)));
    if (!daily.length) chart.textContent = 'Belum ada aktivitas tersimpan.';
    totals.replaceChildren(...metrics.map(([key, label]) => {
      const values = records.map(row => row.result[key]);
      const complete = values.length && values.every(Number.isFinite);
      return definition(label, format(complete ? values.reduce((sum, n) => sum + n, 0) : null));
    }));
    byId('science-clear').hidden = !records.length;
  } catch {
    chart.textContent = 'Penyimpanan riwayat tidak tersedia.';
  }
}

function discardResult() {
  snapshot = undefined;
  for (const key of Object.keys(calculatorMetrics)) byId('hasil-' + key).hidden = true;
  byId('science-results').hidden = true;
  byId('science-completed').checked = false;
  byId('science-save').disabled = true;
  byId('science-status').textContent = '';
}

for (const model of profiles.benchmark) form.elements.model.add(new Option(model.label, model.id));
form.addEventListener('input', discardResult);
form.elements.method.addEventListener('change', () => {
  const benchmark = form.elements.method.value === 'benchmark';
  byId('benchmark-profile').hidden = !benchmark;
  byId('science-factors').hidden = !benchmark;
  for (const formula of document.querySelectorAll('[data-formula-method]')) {
    formula.hidden = formula.dataset.formulaMethod !== form.elements.method.value;
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const calculator = event.submitter?.value ?? 'energi';
  byId('science-error').textContent = '';
  try {
    const config = settings();
    const impact = estimateImpact(config);
    const source = config.factorSource.trim();
    byId('science-boundary').textContent = config.method === 'published'
      ? 'Gemini Apps · median Mei 2025 · skenario berdasarkan jumlah permintaan.'
      : `Benchmark H100 · energi TI ${format(impact.itWh)} Wh · ${form.elements.outputKind.selectedOptions[0].textContent.toLowerCase()} token keluaran. ${source ? 'Sumber faktor yang dimasukkan: ' + source : 'Faktor lingkungan mengikuti isian simulasi.'}`;
    const output = byId('hasil-' + calculator);
    const selected = metrics.filter(([key]) => calculatorMetrics[calculator].includes(key));
    output.replaceChildren(...selected.map(([key, label]) => definition(label, format(impact[key]))));
    output.hidden = false;
    if (byId('science-status').textContent !== 'Aktivitas tersimpan.') snapshot = { config, impact };
    byId('science-results').hidden = false;
  } catch (error) {
    byId('science-error').textContent = error.message;
  }
});

byId('science-completed').addEventListener('change', event => {
  byId('science-save').disabled = !event.target.checked || !snapshot;
});

byId('science-save').addEventListener('click', () => {
  if (!snapshot || !byId('science-completed').checked) return;
  const { config, impact } = snapshot;
  const now = new Date();
  const day = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  try {
    saveUsageHistory({ ...config, requests: Number(config.requests), time: now.toISOString(), day, result: impact });
    byId('science-status').textContent = 'Aktivitas tersimpan.';
    snapshot = undefined;
    byId('science-save').disabled = true;
    byId('science-completed').checked = false;
    renderImpactDashboard();
  } catch {
    byId('science-status').textContent = 'Riwayat tidak bisa disimpan di browser ini.';
  }
});

byId('science-clear').addEventListener('click', () => {
  if (!confirm('Hapus seluruh riwayat CarbsCulator 2.0 di perangkat ini?')) return;
  localStorage.removeItem(historyKey);
  renderImpactDashboard();
});

renderImpactDashboard();
