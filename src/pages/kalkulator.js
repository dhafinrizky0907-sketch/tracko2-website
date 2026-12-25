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
  for (const formula of form.querySelectorAll('[data-formula-method]')) {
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
  if (method.value === 'published') return calculatePublishedReference(requests);
  const rows = mix.map(([weight, intensity]) => ({ weight: weight.value, intensity: intensity.value }));
  const offsite = rows.some(row => row.weight !== '' || row.intensity !== '')
    ? weightedWaterIntensity(rows) : byId('water-offsite').value;
  const pue = byId('water-pue').value;
  const onsite = byId('water-onsite').value;
  if (method.value === 'benchmark') return estimateImpact({
    method: 'benchmark', requests, model: form.elements.model.value,
    output: form.elements.output.value, factors: { pue, onsite, offsite }
  });
  return waterScenario({
    requests, energy: byId('water-energy').value, unit: byId('water-unit').value,
    boundary: byId('water-boundary').value, pue, onsite, offsite
  });
}

form.addEventListener('input', () => {
  output.hidden = share.hidden = true;
  error.textContent = '';
});
method.addEventListener('change', syncMethod);
profileSelect.addEventListener('change', syncProfile);
form.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const result = estimate();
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
    share.hidden = !(result.totalMl > 0);
    if (!share.hidden) {
      const percent = result.directMl / result.totalMl * 100;
      share.querySelector('.water-ring').style.setProperty('--direct-share', percent + '%');
      byId('water-share-caption').textContent = 'Air langsung ' + format.format(percent)
        + '% · Air tidak langsung ' + format.format(100 - percent) + '%';
    }
  } catch (cause) {
    output.hidden = share.hidden = true;
    error.textContent = cause.message;
  }
});

syncMethod();
syncProfile();
