const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
const encoder = new TextEncoder();

export function countTokens(text) {
  const source = text.trim();
  const bytes = encoder.encode(source).length;
  const words = Array.from(segmenter.segment(source)).filter(part => part.isWordLike).length;
  return { tokens: Math.ceil(bytes / 4), words, characters: [...source].length, type: 'estimated' };
}
