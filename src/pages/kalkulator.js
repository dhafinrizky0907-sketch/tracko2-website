import './kalkulator.css';
import { profiles, estimateImpact, calculatePublishedReference } from '../science/carbsculator.js';
import waterProfiles from '../science/water-profiles.json' with { type: 'json' };
import { waterScenario, weightedWaterIntensity } from '../science/water-footprint.js';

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
const waterMethod = byId('water-method');
const waterProfile = byId('water-profile');
const waterMix = ['Batu bara', 'Gas alam', 'Nuklir', 'Hidroelektrik', 'Surya', 'Angin', 'Panas bumi'].map(source => {
  const row = element('div', '');
  row.className = 'science-grid';
  const inputs = ['Bobot listrik', 'Intensitas (L/kWh)'].map(label => {
    const wrapper = element('label', source + ' · ' + label);
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', min: '0', step: 'any' });
    wrapper.append(input);
    row.append(wrapper);
    return input;
  });
  byId('water-mix').append(row);
  return inputs;
});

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
    renderWaterHistory(records);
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

function renderWaterHistory(records) {
  const period = byId('water-period').value;
  const series = byId('water-series').value;
  const groups = new Map();
  for (const { day, result } of records) {
    let key = day;
    if (period === 'month') key = day.slice(0, 7);
    if (period === 'week') {
      const monday = new Date(day + 'T00:00:00Z');
      monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
      key = monday.toISOString().slice(0, 10);
    }
    const bucket = groups.get(key) ?? [];
    bucket.push(result[series]);
    groups.set(key, bucket);
  }
  const entries = [...groups].sort(([a], [b]) => a.localeCompare(b)).slice(-14).map(([key, values]) => [
    key, values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : null
  ]);
  const max = Math.max(1, ...entries.map(([, value]) => value ?? 0));
  const chart = byId('water-history');
  chart.replaceChildren(...entries.map(([key, value]) => {
    const name = (period === 'week' ? 'Pekan mulai ' : '') + key + ' · mL';
    return value == null ? element('p', name + ' · N/A (data belum lengkap)') : bar(name, value, max);
  }));
  if (!entries.length) chart.textContent = 'Belum ada aktivitas tersimpan.';
}

function discardResult() {
  snapshot = undefined;
  for (const key of Object.keys(calculatorMetrics)) byId('hasil-' + key).hidden = true;
  byId('science-results').hidden = true;
  byId('science-completed').checked = false;
  byId('science-save').disabled = true;
  byId('science-status').textContent = '';
  byId('water-share').hidden = true;
  byId('water-error').textContent = '';
}

function syncWater() {
  const manual = waterMethod.value === 'manual';
  byId('water-advanced').hidden = !manual;
  if (manual) byId('water-advanced').open = true;
  for (const formula of byId('hitung-air').querySelectorAll('[data-formula-method]')) {
    const method = manual ? 'benchmark' : waterMethod.value === 'reference' ? 'published' : form.elements.method.value;
    formula.hidden = formula.dataset.formulaMethod !== method;
  }
}

function manualWater(requests) {
  const rows = waterMix.map(([weight, intensity]) => ({ weight: weight.value, intensity: intensity.value }));
  const offsite = rows.some(row => row.weight !== '' || row.intensity !== '')
    ? weightedWaterIntensity(rows) : byId('water-offsite').value;
  return waterScenario({
    requests, energy: byId('water-energy').value, unit: byId('water-unit').value,
    boundary: byId('water-boundary').value, pue: byId('water-pue').value,
    onsite: byId('water-onsite').value, offsite
  });
}

function renderWater(impact, published) {
  const entries = [
    [published ? 'Air pendinginan · median Gemini Apps' : 'Air langsung', impact.directMl],
    ['Air tidak langsung', impact.indirectMl],
    ['Total air operasional', impact.totalMl]
  ];
  const output = byId('hasil-air');
  output.replaceChildren(...entries.map(([label, ml]) =>
    definition(label, ml == null ? 'N/A' : format(ml) + ' mL · ' + format(ml / 1000) + ' L')));
  if (published) output.append(definition('Cakupan', 'Permintaan teks Gemini Apps, Mei 2025'));
  else {
    output.append(definition('Energi TI', impact.itWh == null ? 'N/A' : format(impact.itWh) + ' Wh'));
    output.append(definition('Energi fasilitas', impact.wh == null ? 'N/A' : format(impact.wh) + ' Wh'));
    if (waterMethod.value === 'manual') {
      const source = byId('water-source').value.trim();
      const profile = waterProfiles.find(item => item.id === waterProfile.value);
      output.append(definition('Skenario manual', [profile.provider, profile.region, profile.year, source].filter(Boolean).join(' · ')));
    }
  }
  const share = byId('water-share');
  share.hidden = !(impact.totalMl > 0);
  if (!share.hidden) {
    const direct = impact.directMl / impact.totalMl * 100;
    share.querySelector('.water-ring').style.setProperty('--direct-share', direct + '%');
    byId('water-share-caption').textContent = 'Air langsung ' + format(direct)
      + '% · Air tidak langsung ' + format(100 - direct) + '%';
  }
}

for (const profile of waterProfiles) waterProfile.add(new Option(profile.provider + (profile.year ? ' · ' + profile.year : ''), profile.id));
waterProfile.addEventListener('change', () => {
  const profile = waterProfiles.find(item => item.id === waterProfile.value);
  for (const key of ['pue', 'onsite', 'offsite']) byId('water-' + key).value = profile[key] ?? '';
  const info = byId('water-profile-info');
  info.textContent = profile.limitations;
  for (const [label, url] of [['WUE', profile.source], ['PUE', profile.pueSource]]) {
    if (!url) continue;
    const link = element('a', ' Sumber ' + label);
    link.href = url;
    info.append(link);
  }
});
byId('hitung-air').addEventListener('input', discardResult);
waterMethod.addEventListener('change', syncWater);
byId('water-period').addEventListener('change', renderImpactDashboard);
byId('water-series').addEventListener('change', renderImpactDashboard);

for (const model of profiles.benchmark) form.elements.model.add(new Option(model.label, model.id));
form.addEventListener('input', discardResult);
form.elements.method.addEventListener('change', () => {
  const benchmark = form.elements.method.value === 'benchmark';
  byId('benchmark-profile').hidden = !benchmark;
  byId('science-factors').hidden = !benchmark;
  for (const formula of document.querySelectorAll('[data-formula-method]')) {
    formula.hidden = formula.dataset.formulaMethod !== form.elements.method.value;
  }
  syncWater();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const calculator = event.submitter?.value ?? 'energi';
  const air = calculator === 'air';
  byId('science-error').textContent = '';
  byId('water-error').textContent = '';
  try {
    const config = settings();
    const manual = air && waterMethod.value === 'manual';
    if (air && waterMethod.value === 'reference') config.method = 'published';
    const impact = manual ? manualWater(config.requests) : estimateImpact(config);
    const source = config.factorSource.trim();
    const output = byId('hasil-' + calculator);
    const selected = metrics.filter(([key]) => calculatorMetrics[calculator].includes(key));
    if (air) renderWater(impact, !manual && config.method === 'published');
    else output.replaceChildren(...selected.map(([key, label]) => definition(label, format(impact[key]))));
    output.hidden = false;
    if (manual) return;
    byId('science-boundary').textContent = config.method === 'published'
      ? 'Gemini Apps · median Mei 2025 · skenario berdasarkan jumlah permintaan.'
      : `Benchmark H100 · energi TI ${format(impact.itWh)} Wh · ${form.elements.outputKind.selectedOptions[0].textContent.toLowerCase()} token keluaran. ${source ? 'Sumber faktor yang dimasukkan: ' + source : 'Faktor lingkungan mengikuti isian simulasi.'}`;
    if (byId('science-status').textContent !== 'Aktivitas tersimpan.') snapshot = { config, impact };
    byId('science-results').hidden = false;
  } catch (error) {
    byId(air ? 'water-error' : 'science-error').textContent = error.message;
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
