import test from 'node:test';
import assert from 'node:assert/strict';
import { optimizePrompt, analyzePrompt, validateRequirements, calculateTokenReduction } from '../src/science/ecoprompt.js';
import { countTokens } from '../src/science/tokenizer.js';

test('blank and too-long prompts', () => {
  assert.throws(() => optimizePrompt('   '));
  assert.throws(() => optimizePrompt('a'.repeat(50001)));
  assert.equal(countTokens('').tokens, 0);
  assert.ok(countTokens('kata '.repeat(9000)).tokens > 0);
});

test('Indonesian and English preserve constraints and remove a repeated line', () => {
  const id = 'Tolong bantu saya untuk jelaskan reaksi 5 mL. Jangan buat tabel.';
  const result = optimizePrompt(id);
  assert.equal(result.text, 'Jelaskan reaksi 5 mL. Jangan buat tabel.');
  assert.deepEqual(validateRequirements(id, result.text).missing, []);
  assert.ok(validateRequirements(id, 'Jelaskan reaksi.').missing.includes('5'));
  const en = 'Please help me to summarize the notes.\nWrite 3 bullets.\nWrite 3 bullets.';
  assert.equal(optimizePrompt(en).text, 'Summarize the notes.\nWrite 3 bullets.');
  assert.equal(analyzePrompt(en).category, 'summary');
  assert.equal(analyzePrompt(id).language, 'Indonesia');
});

test('efficient prompt, code and data can stay unchanged', () => {
  for (const prompt of ['Ringkas bab 3 menjadi 2 poin.', 'Salin `kode` apa adanya.', 'Data: 3 Wh\n3 Wh']) {
    assert.equal(optimizePrompt(prompt).text, prompt);
  }
  assert.notEqual(countTokens('fotosintesis').tokens, 1);
  assert.deepEqual(calculateTokenReduction(100, 75), { difference: 25, percent: 25 });
  assert.equal(calculateTokenReduction(0, 0).percent, null);
});
