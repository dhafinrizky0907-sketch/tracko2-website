import test from 'node:test';
import assert from 'node:assert/strict';
import { waterScenario, weightedWaterIntensity, waterDifference } from '../src/science/water-footprint.js';

const base = { energy: 0.5, unit: 'Wh', boundary: 'it', requests: 1, pue: 1.2, onsite: 0.5, offsite: 3 };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12);

test('water fixture in Wh, kWh, joules and facility energy', () => {
  for (const config of [base, { ...base, energy: 0.0005, unit: 'kWh' }, { ...base, energy: 1800, unit: 'J' },
    { ...base, energy: 0.6, boundary: 'facility' }]) {
    const result = waterScenario(config);
    near(result.itWh / 1000, 0.0005);
    near(result.wh, 0.6);
    near(result.kwh, 0.0006);
    near(result.directMl, 0.25);
    near(result.indirectMl, 1.8);
    near(result.totalMl, 2.05);
    near(result.totalMl / 1000, 0.00205);
  }
});

test('partial factors stay unknown and PUE cannot be below one', () => {
  assert.equal(waterScenario({ ...base, pue: '' }).directMl, 0.25);
  assert.equal(waterScenario({ ...base, pue: '' }).totalMl, null);
  assert.equal(waterScenario({ ...base, boundary: 'facility', pue: '' }).directMl, null);
  assert.equal(waterScenario({ ...base, offsite: 0 }).indirectMl, 0);
  assert.throws(() => waterScenario({ ...base, pue: 0.9 }));
  assert.throws(() => waterScenario({ ...base, onsite: -1 }));
  near(waterScenario({ ...base, requests: 3 }).totalMl, 6.15);
});

test('electricity mix uses a normalized weighted mean', () => {
  near(weightedWaterIntensity([{ weight: 75, intensity: 1 }, { weight: 25, intensity: 3 }]), 1.5);
  assert.throws(() => weightedWaterIntensity([{ weight: 20, intensity: '' }]));
  assert.throws(() => weightedWaterIntensity([{ weight: 0, intensity: 0 }]));
});

test('optimization overhead stays unknown unless supplied', () => {
  assert.deepEqual(waterDifference(4, 3), { grossMl: 1, percent: 25, netMl: null });
  near(waterDifference(4, 3, 0.5).netMl, 0.5);
  assert.equal(waterDifference(0, 1).percent, null);
});
