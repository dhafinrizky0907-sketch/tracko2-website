import references from '../science/scientific-references.json' with { type: 'json' };

const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const topicFor = reference => {
  const text = `${reference.title} ${reference.relevance}`;
  if (/air|water|WUE/i.test(text)) return 'air';
  if (/emisi|karbon|carbon|green ai|hijau/i.test(text)) return 'karbon';
  if (/energi|energy|daya|power|token|inferensi/i.test(text)) return 'energi';
  return 'metode';
};

export function researchGallery() {
  const filters = [['semua', 'Semua'], ['energi', 'Energi'], ['karbon', 'Karbon'], ['air', 'Air'], ['metode', 'Metode']];
  const buttons = filters.map(([topic, label]) => `<button type="button" @click="topic = '${topic}'" :class="{ active: topic === '${topic}' }" :aria-pressed="topic === '${topic}'">${label}</button>`).join('');
  const cards = references.map((reference, index) => {
    const topic = topicFor(reference);
    const [venue, kind] = reference.type.split(' · ');
    const type = kind ? `${escape(venue)} · <span>${escape(kind)}</span>` : `<span>${escape(venue)}</span>`;
    return `<article class="research-card" x-show="topic === 'semua' || topic === '${topic}'" data-topic="${topic}">
      <div class="research-card-top"><span class="research-number">${String(index + 1).padStart(2, '0')}</span><span class="research-topic">${{ energi: 'Energi', karbon: 'Karbon', air: 'Air', metode: 'Metode' }[topic]}</span></div>
      <div class="research-card-meta">${escape(reference.author)} · ${escape(reference.year ?? '—')} · ${type}</div>
      <h3>${escape(reference.title)}</h3><p>${escape(reference.relevance)}</p>
      <a href="${escape(reference.url)}" target="_blank" rel="noopener noreferrer">Baca publikasi <span aria-hidden="true">↗</span><span class="sr-only"> (tab baru)</span></a>
    </article>`;
  }).join('');
  return `<section class="container section education-research" id="sumber-penelitian" x-data="{ topic: 'semua' }" aria-labelledby="research-title">
    <div class="research-heading"><div><span class="eyebrow">Pustaka penelitian</span><h2 id="research-title">Baca sumber di balik datanya.</h2><p>Jelajahi jurnal, prosiding, laporan, dan panduan yang digunakan dalam materi edukasi serta perhitungan CarbsCulator.</p></div><span class="research-count">${references.length} <span>sumber</span></span></div>
    <div class="filter-tabs research-filters" role="group" aria-label="Filter sumber penelitian">${buttons}</div>
    <div class="research-grid">${cards}</div>
    <p class="research-footnote">Judul publikasi ditampilkan sesuai judul aslinya. Tautan membuka sumber penerbit atau repositori penelitian.</p>
  </section>`;
}
