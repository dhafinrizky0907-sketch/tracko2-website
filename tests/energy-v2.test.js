import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEnergy, energyModels } from '../src/science/v2/energy-calculation.js';

test('GPT-4o short requests use the published per-query value', () => {
  const result = calculateEnergy({ modelId: 'gpt-4o', category: 'short', requests: 100 });
  assert.equal(result.perRequestWh, 0.423);
  assert.equal(result.totalWh, 42.3);
  assert.equal(result.totalKwh, 0.0423);
  assert.equal(result.carbonPerRequestKg, 0.00033417);
  assert.equal(result.carbonTotalKg, 0.033417);
  assert.equal(result.carbonTotalG, 33.417);
});

test('unavailable scenario and invalid counts do not produce invented results', () => {
  assert.equal(energyModels.find(model => model.id === 'gpt-5-low').energy.short, null);
  assert.throws(() => calculateEnergy({ modelId: 'gpt-5-low', category: 'short', requests: 1 }));
  assert.throws(() => calculateEnergy({ modelId: 'gpt-4o', category: 'short', requests: 0 }));
  assert.throws(() => calculateEnergy({ modelId: 'gpt-4o', category: 'short', requests: 1.5 }));
});

test('Gemini Apps published median stays separate from token-sized categories', () => {
  assert.equal(energyModels.find(model => model.id === 'gemini-apps-reference').energy.medium, null);
  assert.equal(calculateEnergy({ modelId: 'gemini-apps-reference', category: 'published', requests: 10 }).totalWh, 2.4);
  assert.throws(() => calculateEnergy({ modelId: 'gemini-apps-reference', category: 'medium', requests: 10 }));
});
