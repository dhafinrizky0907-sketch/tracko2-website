import { estimateImpact, number } from './carbsculator.js';
import { waterDifference } from './water-footprint.js';

export function calculateSavings(original, optimized, overhead) {
  if (original == null || optimized == null) return { gross: null, net: null, percent: null };
  const gross = original - optimized;
  const net = overhead == null ? null : gross - number(overhead, 'overhead optimasi');
  return { gross, net, percent: net == null || original === 0 ? null : net / original * 100 };
}

export function compareEnvironmentalImpact(settings, optimizedOutput, overhead, waterOverhead = null) {
  const original = estimateImpact(settings);
  const optimized = estimateImpact({ ...settings, output: optimizedOutput });
  const sensitive = settings.method === 'benchmark' && Number(settings.output) !== Number(optimizedOutput);
  const difference = key => sensitive && original[key] != null && optimized[key] != null ? original[key] - optimized[key] : null;
  const water = waterDifference(sensitive ? original.totalMl : null, optimized.totalMl, waterOverhead);
  return {
    original,
    optimized,
    sensitive,
    energy: calculateSavings(sensitive ? original.wh : null, optimized.wh, overhead),
    carbonG: difference('carbonG'),
    waterMl: water.grossMl,
    water
  };
}
