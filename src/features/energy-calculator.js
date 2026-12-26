import { energyModels, calculateEnergy, requestCategories, countryFactors, calculateCountryCarbon } from '../science/v2/energy-calculation.js';

const providers = ['OpenAI', 'Anthropic', 'Google', 'DeepSeek', 'Meta', 'xAI', 'Moonshot AI'];
const sourceUrls = {
  jegham: 'https://arxiv.org/html/2505.09598v5',
  stanford: 'https://hai.stanford.edu/assets/files/ai_index_report_2026_chapter_1_research_development.pdf',
  google: 'https://arxiv.org/abs/2508.15734'
};

export default () => ({
  providers, categories: Object.entries(requestCategories).map(([id, tokens]) => ({ id, ...tokens })),
  provider: 'OpenAI', modelId: 'gpt-4o', category: 'short', requests: 1,
  countryCode: 'IDN', countries: [...countryFactors].sort((a,b) => a.name.localeCompare(b.name)),
  get carbon() { return this.result ? calculateCountryCarbon(this.result, this.countryCode) : null; },
  result: null, error: '', stage: -1, carbonStage: -1, playing: false, carbonPlaying: false, displayWh: 0, timer: null, carbonTimer: null, frame: null,
  get models() { return energyModels.filter(item => item.provider === this.provider); },
  get model() { return energyModels.find(item => item.id === this.modelId); },
  get sourceUrl() { return sourceUrls[this.result?.model.source] ?? ''; },
  get sourceLabel() {
    return this.$store.i18n.t(this.result?.model.source === 'jegham' ? 'Jegham dkk. (2025), Tabel 4'
      : this.result?.model.source === 'stanford' ? 'Stanford AI Index (2026), Gambar 1.4.5'
        : 'Google (2025), median layanan Gemini Apps');
  },
  get requestCategoriesLabel() {
    if (!this.result) return '';
    if (this.result.category === 'published') return this.$store.i18n.t('Median prompt teks Gemini Apps, Mei 2025');
    const tokens = requestCategories[this.result.category];
    return `${this.format(tokens.input, 0)} ${this.$store.i18n.t('token input')} · ${this.format(tokens.output, 0)} ${this.$store.i18n.t('token output')}`;
  },
  get availableCategories() { return this.categories.filter(item => this.model?.energy[item.id] != null); },
  get dirty() { return this.result && (this.result.model.id !== this.modelId || this.result.category !== this.category || this.result.requests !== Number(this.requests)); },
  get stages() {
    if (!this.result) return [];
    const { requests, perRequestWh, totalWh, totalKwh } = this.result;
    return [
      { label: 'Energi per permintaan', expression: 'Eₚ = ' + this.format(perRequestWh, 3) + ' Wh' },
      { label: 'Kalikan dengan jumlah permintaan', expression: 'E = ' + this.format(requests, 0) + ' × ' + this.format(perRequestWh, 3) + ' Wh' },
      { label: 'Total energi', expression: 'E = ' + this.format(totalWh, 3) + ' Wh' },
      { label: 'Konversi ke kWh', expression: 'E = ' + this.format(totalKwh, 6) + ' kWh' }
    ];
  },
  get carbonStages() {
    if (!this.result) return [];
    const { perRequestWh, requests } = this.result;
    const { country, carbonPerRequestG, carbonTotalG } = this.carbon;
    return [
      { label: 'Ubah energi per permintaan ke kWh', expression: 'Eₚ = ' + this.format(perRequestWh, 3) + ' ÷ 1.000 = ' + this.format(perRequestWh / 1000, 6) + ' kWh' },
      { label: 'Kalikan dengan faktor emisi negara', expression: 'Cₚ = ' + this.format(perRequestWh / 1000, 6) + ' × ' + this.format(country.cif, 2) + ' = ' + this.format(carbonPerRequestG, 6) + ' g CO₂e' },
      { label: 'Kalikan dengan jumlah permintaan', expression: 'C = ' + this.format(carbonPerRequestG, 6) + ' × ' + this.format(requests, 0) + ' = ' + this.format(carbonTotalG, 6) + ' g CO₂e' },
      { label: 'Hasil emisi dalam gram', expression: 'C = ' + this.format(carbonTotalG, 4) + ' g CO₂e' }
    ];
  },
  get comparison() {
    if (!this.result) return [];
    const max = Math.max(...Object.values(this.result.model.energy).filter(Number.isFinite));
    return this.categories.filter(item => item.id !== 'published').map(item => ({ ...item, value: this.result.model.energy[item.id], width: this.result.model.energy[item.id] == null ? 0 : this.result.model.energy[item.id] / max * 100 }));
  },
  format(value, digits = 3) {
    return new Intl.NumberFormat(this.$store.i18n.locale === 'zh-CN' ? 'zh-CN' : 'en-US', { maximumFractionDigits: digits }).format(value);
  },
  chooseProvider() {
    this.modelId = this.models[0]?.id ?? '';
    this.chooseModel();
  },
  chooseModel() {
    this.category = this.availableCategories[0]?.id ?? 'medium';
    this.error = '';
  },
  calculate() {
    this.stop();
    try {
      this.result = calculateEnergy({ modelId: this.modelId, category: this.category, requests: Number(this.requests) });
      this.error = '';
      this.displayWh = 0;
      this.carbonStage = -1;
      this.play();
      this.$nextTick(() => this.$refs.formula?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } catch (error) { this.error = error.message; }
  },
  play() {
    if (!this.result) return;
    this.stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.stage = 3; this.carbonStage = 3; this.displayWh = this.result.totalWh; return; }
    this.playing = true;
    this.stage = 0;
    let next = 0;
    this.timer = setInterval(() => {
      next += 1;
      this.stage = next;
      if (next === 3) { clearInterval(this.timer); this.timer = null; this.playing = false; this.playCarbon(); }
    }, 1000);
    const start = performance.now();
    const animate = now => {
      const progress = Math.min(1, (now - start) / 3000);
      this.displayWh = this.result.totalWh * (1 - (1 - progress) ** 3);
      if (progress < 1) this.frame = requestAnimationFrame(animate);
    };
    this.frame = requestAnimationFrame(animate);
  },
  playCarbon() {
    if (!this.result) return;
    clearInterval(this.carbonTimer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.carbonStage = 3; return; }
    this.carbonStage = 0;
    this.carbonPlaying = true;
    let next = 0;
    this.carbonTimer = setInterval(() => {
      this.carbonStage = ++next;
      if (next === 3) { clearInterval(this.carbonTimer); this.carbonTimer = null; this.carbonPlaying = false; }
    }, 1000);
  },
  stop() { clearInterval(this.timer); clearInterval(this.carbonTimer); cancelAnimationFrame(this.frame); this.playing = false; this.carbonPlaying = false; },
  reset() { this.stop(); this.provider = 'OpenAI'; this.modelId = 'gpt-4o'; this.category = 'short'; this.countryCode = 'IDN'; this.requests = 1; this.result = null; this.error = ''; this.stage = -1; this.carbonStage = -1; this.displayWh = 0; },
  destroy() { this.stop(); }
});
