import './kalkulator.css';
import { profiles, estimateImpact, calculatePublishedReference } from '../science/carbsculator.js';
import waterProfiles from '../science/water-profiles.json' with { type: 'json' };
import { waterScenario, weightedWaterIntensity } from '../science/water-footprint.js';

const byId = id => document.getElementById(id);
const form = byId('water-form');
const method = byId('water-method');
const profileSelect = byId('water-profile');
const output = byId('hasil-air');
const share = byId('water-share');
const error = byId('water-error');
const format = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 6 });

function element(tag, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function definition(label, value) {
  const group = element('div');
  group.append(element('dt', label), element('dd', value));
  return group;
}

const mix = ['Batu bara', 'Gas alam', 'Nuklir', 'Hidroelektrik', 'Surya', 'Angin', 'Panas bumi'].map(source => {
  const row = element('div');
  row.className = 'science-grid';
  const inputs = ['Bobot listrik', 'Intensitas (L/kWh)'].map(label => {
    const wrapper = element('label', source + ' · ' + label);
    const input = Object.assign(element('input'), { type: 'number', min: '0', step: 'any' });
    wrapper.append(input);
    row.append(wrapper);
    return input;
  });
  byId('water-mix').append(row);
  return inputs;
});

for (const profile of waterProfiles) profileSelect.add(new Option(profile.provider + (profile.year ? ' · ' + profile.year : ''), profile.id));
for (const model of profiles.benchmark) form.elements.model.add(new Option(model.label, model.id));

function syncMethod() {
  const manual = method.value === 'manual';
  const benchmark = method.value === 'benchmark';
  const published = method.value === 'published';
  byId('water-advanced').hidden = published;
  byId('water-manual').hidden = !manual;
  byId('water-benchmark').hidden = !benchmark;
  for (const field of byId('water-advanced').querySelectorAll('input, select')) field.disabled = published;
  byId('water-manual').disabled = !manual;
  byId('water-benchmark').disabled = !benchmark;
  for (const formula of byId('hitung-air').querySelectorAll('[data-formula-method]')) {
    formula.hidden = formula.dataset.formulaMethod !== (published ? 'published' : 'benchmark');
  }
}

function syncProfile() {
  const profile = waterProfiles.find(item => item.id === profileSelect.value);
  for (const key of ['pue', 'onsite', 'offsite']) byId('water-' + key).value = profile[key] ?? '';
  const info = byId('water-profile-info');
  info.textContent = profile.limitations;
  for (const [label, url] of [['WUE', profile.source], ['PUE', profile.pueSource]]) {
    if (!url) continue;
    const link = element('a', ' Sumber ' + label);
    link.href = url;
    info.append(link);
  }
}

function estimate() {
  const requests = form.elements.requests.value;
  if (method.value === 'published') return { result: calculatePublishedReference(requests), requests };
  const rows = mix.map(([weight, intensity]) => ({ weight: weight.value, intensity: intensity.value }));
  const offsite = rows.some(row => row.weight !== '' || row.intensity !== '')
    ? weightedWaterIntensity(rows) : byId('water-offsite').value;
  const pue = byId('water-pue').value;
  const onsite = byId('water-onsite').value;
  if (method.value === 'benchmark') return { pue, onsite, offsite, result: estimateImpact({
    method: 'benchmark', requests, model: form.elements.model.value,
    output: form.elements.output.value, factors: { pue, onsite, offsite }
  }) };
  const boundary = byId('water-boundary').value;
  return { pue, onsite, offsite, boundary, result: waterScenario({
    requests, energy: byId('water-energy').value, unit: byId('water-unit').value,
    boundary, pue, onsite, offsite
  }) };
}

const animation = byId('water-animation');
const steps = byId('water-steps');
const quantity = value => value == null || value === '' ? 'N/A' : format.format(Number(value));
let playback = [];

function playSteps() {
  for (const frame of playback) frame.cancel();
  playback = [];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  playback = [...steps.children].map((step, index) => step.animate([
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'translateY(0)' }
  ], { duration: 360, delay: index * 470, easing: 'ease-out', fill: 'backwards' }));
}

function renderSteps({ result, requests, pue, onsite, offsite, boundary }) {
  const lines = [];
  if (method.value === 'published') {
    lines.push('Air pendinginan = jumlah permintaan × median Gemini Apps');
    lines.push(`${quantity(requests)} × ${quantity(profiles.published.directMl)} mL = ${quantity(result.directMl)} mL`);
  } else {
    if (boundary === 'facility') {
      lines.push(result.itWh == null ? 'Energi TI = N/A · PUE diperlukan.'
        : `Energi TI = ${quantity(result.wh)} Wh ÷ ${quantity(pue)} = ${quantity(result.itWh)} Wh`);
    } else {
      lines.push(result.wh == null ? 'Energi fasilitas = N/A · PUE diperlukan.'
        : `Energi fasilitas = ${quantity(result.itWh)} Wh × ${quantity(pue)} = ${quantity(result.wh)} Wh`);
    }
    lines.push(result.directMl == null ? 'Air langsung = N/A · perlu energi TI dan WUE langsung.'
      : `Air langsung = ${quantity(result.itWh)} × ${quantity(onsite)} = ${quantity(result.directMl)} mL`);
    lines.push(result.indirectMl == null ? 'Air tidak langsung = N/A · perlu energi fasilitas dan WUE tidak langsung.'
      : `Air tidak langsung = ${quantity(result.wh)} × ${quantity(offsite)} = ${quantity(result.indirectMl)} mL`);
    lines.push(result.totalMl == null ? 'Total = N/A · kedua jalur diperlukan.'
      : `Total = ${quantity(result.directMl)} + ${quantity(result.indirectMl)} = ${quantity(result.totalMl)} mL`);
  }
  steps.replaceChildren(...lines.map(line => element('li', line)));
  animation.hidden = false;
  playSteps();
}

function clearResult() {
  output.hidden = share.hidden = true;
  animation.hidden = true;
  byId('water-result-empty').hidden = false;
  for (const frame of playback) frame.cancel();
  error.textContent = '';
}

byId('water-replay').addEventListener('click', playSteps);
form.addEventListener('input', clearResult);
form.addEventListener('reset', () => queueMicrotask(() => {
  clearResult();
  syncMethod();
  syncProfile();
}));
method.addEventListener('change', syncMethod);
profileSelect.addEventListener('change', syncProfile);
form.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const calculation = estimate();
    const { result } = calculation;
    const published = method.value === 'published';
    const values = [
      [published ? 'Air pendinginan · Gemini Apps' : 'Air langsung', result.directMl],
      ['Air tidak langsung', result.indirectMl],
      ['Total air operasional', result.totalMl]
    ];
    output.replaceChildren(...values.map(([label, ml]) =>
      definition(label, ml == null ? 'N/A' : format.format(ml) + ' mL · ' + format.format(ml / 1000) + ' L')));
    const source = byId('water-source').value.trim();
    if (!published && source) output.append(definition('Sumber faktor simulasi', source));
    output.hidden = false;
    byId('water-result-empty').hidden = true;
    renderSteps(calculation);
    share.hidden = !(result.totalMl > 0);
    if (!share.hidden) {
      const percent = result.directMl / result.totalMl * 100;
      share.querySelector('.water-ring').style.setProperty('--direct-share', percent + '%');
      byId('water-share-caption').textContent = 'Air langsung ' + format.format(percent)
        + '% · Air tidak langsung ' + format.format(100 - percent) + '%';
    }
  } catch (cause) {
    clearResult();
    error.textContent = cause.message;
  }
});

syncMethod();
syncProfile();
