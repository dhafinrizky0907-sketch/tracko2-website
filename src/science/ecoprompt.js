import { countTokens } from './tokenizer.js';

export function classifyWorkload(text) {
  if (/\b(ringkas\w*|rangkum\w*|rangkuman|summari[sz]\w*|summary)\b/iu.test(text)) return 'summary';
  if (/\b(esai|essay|kti|artikel|article|makalah|laporan|report|long.form)\b/iu.test(text)) return 'long';
  return 'short';
}

export function analyzePrompt(text) {
  const lines = text.trim().split(/\r?\n/u).filter(line => line.trim());
  const id = text.match(/\b(untuk|dengan|yang|tolong|jelaskan|buat|jangan|ringkas|rangkum)\b/giu)?.length ?? 0;
  const en = text.match(/\b(the|please|for|with|write|explain|summarize|do not)\b/giu)?.length ?? 0;
  return {
    ...countTokens(text),
    category: classifyWorkload(text),
    language: id === en ? 'Tidak pasti' : id > en ? 'Indonesia' : 'Inggris',
    instruction: lines[0] ?? '',
    context: lines.slice(1).join('\n'),
    format: lines.filter(line => /\b(format|tabel|table|json|csv|poin|bullet|paragraf|paragraph)\b/iu.test(line)).join('\n')
  };
}

function repeatedLines(text) {
  const seen = new Set();
  return text.split(/\r?\n/u).filter(line => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    // Only deduplicate explicit, unquoted instructions. Repeated data may be meaningful.
    if (!/^(tolong|please|jelaskan|explain|ringkas|summarize|tulis|write)\b/iu.test(trimmed)) return true;
    if (seen.has(trimmed)) return false;
    seen.add(trimmed);
    return true;
  });
}

export function optimizePrompt(text) {
  const original = text.trim();
  if (!original) throw new Error('Masukkan prompt terlebih dahulu.');
  if (original.length > 50000) throw new Error('Prompt melebihi 50.000 karakter.');
  if (/[`"'“”‘’<>]|^\s{4}|^\s*(?:data|kode|code|input|kutipan|contoh)\s*:/imu.test(original)) {
    return { text: original, changes: ['Prompt dipertahankan untuk menjaga kutipan, kode, atau struktur data.'] };
  }
  const lines = repeatedLines(original);
  const cleaned = lines.join('\n').replace(/^(?:tolong\s+bantu\s+saya\s+untuk|please\s+help\s+me\s+to)\s+(?=\p{L})/iu, '');
  const result = cleaned.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase());
  const changes = [];
  if (lines.length !== original.split(/\r?\n/u).length) changes.push('Instruksi identik yang berulang diringkas.');
  if (cleaned !== lines.join('\n')) changes.push('Frasa pembuka yang berulang secara makna dihapus.');
  if (result !== cleaned) changes.push('Huruf awal kalimat dirapikan.');
  return { text: result, changes: changes.length ? changes : ['Tidak ada perubahan yang disarankan.'] };
}

export function validateRequirements(original, optimized) {
  const tokenize = value => value.toLocaleLowerCase().match(/[\p{L}\p{M}\d]+(?:[.,]\d+)?|[^\s]/gu) ?? [];
  const prefix = /^(?:tolong\s+bantu\s+saya\s+untuk|please\s+help\s+me\s+to)\s+/iu;
  const available = new Set(tokenize(optimized));
  const missing = [...new Set(tokenize(original.trim().replace(prefix, '')))].filter(token => !available.has(token));
  return { missing, reviewRequired: true };
}

export function calculateTokenReduction(original, optimized) {
  return { difference: original - optimized, percent: original > 0 ? (original - optimized) / original * 100 : null };
}
