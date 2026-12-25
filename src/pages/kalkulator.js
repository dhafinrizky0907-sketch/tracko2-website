import './kalkulator.css';
import { profiles, estimateImpact, number } from '../science/carbsculator.js';
import { countTokens } from '../science/tokenizer.js';
import { analyzePrompt, optimizePrompt, validateRequirements, calculateTokenReduction } from '../science/ecoprompt.js';
import { compareEnvironmentalImpact } from '../science/impact-comparison.js';

const byId = id => document.getElementById(id);
const form = byId('science-form');
const eco = byId('eco-form');
const resultText = byId('eco-text');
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
let original;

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
  byId('eco-comparison').hidden = true;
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

function refreshPrompt() {
  if (!original) return;
  byId('eco-comparison').hidden = true;
  const optimized = countTokens(resultText.value);
  const tokens = calculateTokenReduction(original.analysis.tokens, optimized.tokens);
  byId('eco-stats').textContent = `Estimasi token masukan: ${original.analysis.tokens} → ${optimized.tokens}. Selisih: ${format(tokens.difference)} token (${format(tokens.percent)}%). Kata: ${original.analysis.words} → ${optimized.words}. Estimasi memakai 4 byte UTF-8 per token.`;
  const { missing } = validateRequirements(original.text, resultText.value);
  byId('eco-review').textContent = missing.length
    ? `Periksa bagian yang mungkin hilang: ${missing.slice(0, 16).join(', ')}. Gunakan prompt asli jika diperlukan.`
    : 'Pemeriksaan kata selesai. Tinjau kembali konteks, angka, larangan, dan format sebelum menyalin. Validasi semantik otomatis belum tersedia.';
}

eco.elements.responseMode.addEventListener('change', () => {
  byId('eco-custom').hidden = eco.elements.responseMode.value !== 'custom';
});

eco.addEventListener('submit', event => {
  event.preventDefault();
  byId('eco-status').textContent = '';
  try {
    const text = eco.elements.prompt.value.trim();
    const optimized = optimizePrompt(text);
    const analysis = analyzePrompt(text);
    original = { text, analysis };
    form.elements.input.value = analysis.tokens;
    form.elements.category.value = analysis.category;
    const response = eco.elements.response.value.trim();
    if (response) {
      form.elements.output.value = countTokens(response).tokens;
      form.elements.outputKind.value = 'estimated';
    }
    const mode = eco.elements.responseMode.value;
    const custom = eco.elements.custom.value.trim();
    const recommendation = mode === 'concise' ? 'Jika instruksi asli mengizinkan, berikan jawaban yang ringkas.' : mode === 'custom' ? custom : '';
    resultText.value = optimized.text;
    byId('eco-change').textContent = [ ...optimized.changes, recommendation && `Saran opsional untuk ditinjau: ${recommendation}` ].filter(Boolean).join(' ');
    byId('eco-analysis').replaceChildren(
      definition('Bahasa (perkiraan)', analysis.language),
      definition('Karakter', analysis.characters),
      definition('Instruksi awal', analysis.instruction),
      definition('Konteks tambahan', analysis.context || '—'),
      definition('Petunjuk format terdeteksi', analysis.format || '—')
    );
    discardResult();
    byId('eco-result').hidden = false;
    refreshPrompt();
  } catch (error) {
    byId('eco-status').textContent = error.message;
  }
});

eco.addEventListener('reset', () => {
  original = undefined;
  resultText.value = '';
  byId('eco-result').hidden = true;
  byId('eco-comparison').hidden = true;
  byId('eco-custom').hidden = true;
  byId('eco-output').value = '';
  byId('eco-overhead').value = '';
  byId('eco-status').textContent = '';
});

resultText.addEventListener('input', refreshPrompt);
byId('eco-output').addEventListener('input', () => { byId('eco-comparison').hidden = true; });
byId('eco-overhead').addEventListener('input', () => { byId('eco-comparison').hidden = true; });
byId('eco-copy').addEventListener('click', async () => {
  try {
    if (!resultText.value.trim()) throw new Error();
    await navigator.clipboard.writeText(resultText.value);
    byId('eco-status').textContent = 'Prompt disalin.';
  } catch {
    resultText.select();
    byId('eco-status').textContent = 'Pilih dan salin teks secara manual.';
  }
});

byId('eco-compare').addEventListener('click', () => {
  byId('eco-comparison').hidden = true;
  byId('eco-status').textContent = '';
  try {
    if (!original || !resultText.value.trim()) throw new Error('Isi prompt hasil optimasi.');
    const config = settings();
    const projected = number(byId('eco-output').value, 'proyeksi token keluaran', { min: 1, max: 100000, integer: true, optional: true });
    const overhead = number(byId('eco-overhead').value, 'energi optimasi', { optional: true });
    const comparison = compareEnvironmentalImpact(config, projected ?? config.output, overhead);
    const rows = [
      ['Token masukan (estimasi)', original.analysis.tokens, countTokens(resultText.value).tokens],
      ['Token keluaran', config.output ? Number(config.output) : null, projected ?? (config.output ? Number(config.output) : null)],
      ...metrics.map(([key, label]) => [label, comparison.original[key], comparison.optimized[key]])
    ];
    byId('eco-rows').replaceChildren(...rows.map(([label, a, b]) => {
      const row = element('tr', '');
      const heading = element('th', label);
      heading.scope = 'row';
      row.append(heading, element('td', format(a)), element('td', format(b)));
      return row;
    }));
    const pair = [comparison.original.wh, comparison.optimized.wh];
    byId('eco-bars').replaceChildren(...(pair.every(Number.isFinite)
      ? pair.map((value, i) => bar(i === 0 ? 'Listrik asli (Wh)' : 'Listrik setelah optimasi (Wh)', value, Math.max(...pair)))
      : []));
    const { energy } = comparison;
    byId('eco-savings').textContent = !comparison.sensitive
      ? 'Penghematan belum dapat ditentukan dengan metode dan jumlah token keluaran ini.'
      : `Estimasi skenario. Potential Energy Saving Before Optimization Overhead: ${format(energy.gross)} Wh. Potensi selisih sebelum overhead: ${format(comparison.carbonG)} g CO₂e dan ${format(comparison.waterMl)} mL. Selisih energi bersih: ${format(energy.net)} Wh (${format(energy.percent)}%). Nilai negatif menunjukkan potensi kenaikan.`;
    byId('eco-comparison').hidden = false;
  } catch (error) {
    byId('eco-status').textContent = error.message;
  }
});
renderImpactDashboard();
