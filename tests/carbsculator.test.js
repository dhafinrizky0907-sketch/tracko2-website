import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEnvironmentalImpact, calculatePublishedReference, estimateBenchmarkEnergy, estimateImpact } from '../src/science/carbsculator.js';
import { calculateSavings, compareEnvironmentalImpact } from '../src/science/impact-comparison.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} ≠ ${b}`);

test('energy, carbon and water unit conversions', () => {
  const result = calculateEnvironmentalImpact(1, { pue: 1.2, ci: 500, onsite: 0.5, offsite: 1 });
  for (const [key, value] of Object.entries({ wh: 1.2, kwh: 0.0012, carbonG: 0.6, directMl: 0.5, indirectMl: 1.2, totalMl: 1.7 })) near(result[key], value);
});

test('published median for ten requests preserves missing water values', () => {
  const result = calculatePublishedReference(10);
  near(result.wh, 2.4);
  near(result.carbonG, 0.3);
  near(result.directMl, 2.6);
  assert.equal(result.totalMl, null);
  assert.equal(result.indirectMl, null);
  assert.deepEqual(estimateImpact({ method: 'published', requests: 10, factors: { pue: 2 } }), result);
});

test('unknown factors stay unknown and invalid values are rejected', () => {
  assert.deepEqual(calculateEnvironmentalImpact(1), { itWh: 1, wh: null, kwh: null, carbonG: null, directMl: null, indirectMl: null, totalMl: null });
  assert.equal(calculateEnvironmentalImpact(1, { onsite: 0 }).directMl, 0);
  assert.throws(() => calculateEnvironmentalImpact(-1));
  assert.throws(() => calculateEnvironmentalImpact(1, { pue: 0 }));
  assert.throws(() => calculatePublishedReference(0));
  assert.throws(() => estimateBenchmarkEnergy('', 8));
  assert.throws(() => estimateBenchmarkEnergy(1, -8));
});

test('benchmark uses H100 memory and scales with output tokens', () => {
  assert.equal(estimateBenchmarkEnergy(100, 8).gpuCount, 1);
  assert.equal(estimateBenchmarkEnergy(100, 32).gpuCount, 1);
  assert.equal(estimateBenchmarkEnergy(100, 70).gpuCount, 4);
  near(estimateBenchmarkEnergy(200, 8).itWh, 2 * estimateBenchmarkEnergy(100, 8).itWh);
});

test('net savings and zero denominators', () => {
  const savings = calculateSavings(0.8, 0.5, 0.1);
  near(savings.net, 0.2);
  near(savings.percent, 25);
  assert.equal(calculateSavings(0, 1, 0).percent, null);
  assert.equal(calculateSavings(1, 0.5, null).net, null);
  assert.ok(calculateSavings(0.5, 0.8, 0).net < 0);
});

test('comparison only attributes differences to changed benchmark output', () => {
  const settings = { method: 'benchmark', model: 'dense-8', requests: 1, output: 120, factors: { pue: 1.2 } };
  assert.equal(compareEnvironmentalImpact(settings, 120).energy.gross, null);
  assert.equal(compareEnvironmentalImpact({ method: 'published', requests: 1 }, 50).sensitive, false);
  assert.ok(compareEnvironmentalImpact(settings, 80).energy.gross > 0);
  assert.ok(compareEnvironmentalImpact(settings, 180).energy.gross < 0);
});
