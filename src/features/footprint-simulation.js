const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export default () => ({
  demand: 55,
  renewable: 45,
  cooling: 45,
  result: null,
  canvas: null,
  ctx: null,
  width: 0,
  height: 0,
  frame: 0,
  resizeObserver: null,
  reducedMotion: false,

  mount(root) {
    this.canvas = root.querySelector('canvas');
    this.ctx = this.canvas?.getContext('2d');
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas.parentElement);
    this.resize();
    if (!this.reducedMotion) this.animate(0);
  },

  resize() {
    if (!this.canvas || !this.ctx) return;
    const box = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, box.width);
    this.height = Math.max(1, box.height);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw();
  },

  animate(time) {
    this.draw(time);
    this.frame = requestAnimationFrame(next => this.animate(next));
  },

  draw(time = 0) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (!ctx || !w || !h) return;
    const t = time / 1000;
    const scale = Math.min(w / 720, h / 390);
    const cx = x => (w - 720 * scale) / 2 + x * scale;
    const cy = y => (h - 390 * scale) / 2 + y * scale;
    const point = (x, y) => [cx(x), cy(y)];
    const line = (x1, y1, x2, y2, color, width = 1) => {
      const [ax, ay] = point(x1, y1); const [bx, by] = point(x2, y2);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.strokeStyle = color; ctx.lineWidth = width * scale; ctx.stroke();
    };
    const rounded = (x, y, rw, rh, radius, fill, stroke) => {
      const [rx, ry] = point(x, y); const sw = rw * scale; const sh = rh * scale;
      ctx.beginPath(); ctx.roundRect(rx, ry, sw, sh, radius * scale);
      ctx.fillStyle = fill; ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = scale; ctx.stroke(); }
    };
    const circle = (x, y, radius, fill, alpha = 1) => {
      const [px, py] = point(x, y);
      ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(px, py, radius * scale, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.globalAlpha = 1;
    };

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#e3f2f1'); sky.addColorStop(.68, '#eff5e8'); sky.addColorStop(1, '#d5e6ce');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    circle(583, 70, 35, '#ffe39a', .82);
    circle(583, 70, 26, '#fff1bd');
    for (let i = 0; i < 3; i++) {
      const drift = this.reducedMotion ? 0 : (t * (5 + i * 2) + i * 130) % 850 - 80;
      const x = 68 + drift;
      circle(x, 86 + i * 20, 18, '#fff', .55); circle(x + 18, 80 + i * 20, 25, '#fff', .58); circle(x + 42, 88 + i * 20, 17, '#fff', .55);
    }

    ctx.beginPath(); ctx.moveTo(...point(0, 252)); ctx.quadraticCurveTo(...point(170, 182), ...point(340, 243)); ctx.quadraticCurveTo(...point(520, 177), ...point(720, 239)); ctx.lineTo(...point(720, 390)); ctx.lineTo(...point(0, 390)); ctx.closePath(); ctx.fillStyle = '#b5d5a4'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(...point(0, 315)); ctx.quadraticCurveTo(...point(180, 290), ...point(360, 323)); ctx.quadraticCurveTo(...point(540, 354), ...point(720, 301)); ctx.lineTo(...point(720, 390)); ctx.lineTo(...point(0, 390)); ctx.closePath(); ctx.fillStyle = '#8fbd83'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(...point(0, 350)); ctx.quadraticCurveTo(...point(190, 330), ...point(333, 354)); ctx.quadraticCurveTo(...point(480, 378), ...point(720, 339)); ctx.strokeStyle = '#8bc9cf'; ctx.lineWidth = 11 * scale; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...point(0, 350)); ctx.quadraticCurveTo(...point(190, 330), ...point(333, 354)); ctx.quadraticCurveTo(...point(480, 378), ...point(720, 339)); ctx.strokeStyle = '#d4f0e5'; ctx.lineWidth = 3 * scale; ctx.stroke();

    rounded(55, 258, 158, 59, 8, '#254f57', '#dce9d4');
    for (let i = 1; i < 5; i++) line(55 + i * 31, 260, 55 + i * 31, 315, '#79a9aa', 1);
    line(55, 287, 213, 287, '#79a9aa', 1);
    line(78, 317, 70, 347, '#52735e', 4); line(188, 317, 197, 347, '#52735e', 4);
    const clean = Number(this.renewable) / 100;
    for (let i = 0; i < 6; i++) {
      const x = 70 + ((t * 120 + i * 33) % 145); const y = 248 + Math.sin(t * 3 + i) * 4;
      circle(x, y, 2.8, '#f2d36f', clean * .9);
    }

    rounded(250, 170, 239, 155, 17, '#f6f8f0', '#9eb99a');
    rounded(250, 170, 239, 43, 15, '#315d52');
    rounded(250, 195, 239, 18, 0, '#315d52');
    const [tx, ty] = point(278, 183);
    ctx.fillStyle = '#fff'; ctx.font = `600 ${11 * scale}px system-ui`; ctx.fillText('TraCkO₂  ·  DATA CENTER', tx, ty);
    for (let rack = 0; rack < 3; rack++) {
      const x = 271 + rack * 69;
      rounded(x, 229, 55, 77, 8, '#dce8dd', '#b8cbb8');
      for (let row = 0; row < 3; row++) {
        rounded(x + 7, 236 + row * 20, 41, 13, 4, '#f9fcf8', '#d4e1d3');
        circle(x + 42, 242 + row * 20, 2.4, clean > .55 ? '#59a96b' : '#e2ad58', this.reducedMotion ? .8 : .55 + (Math.sin(t * 5 + row + rack) + 1) * .22);
      }
    }
    line(276, 325, 266, 346, '#718d76', 4); line(462, 325, 473, 346, '#718d76', 4);

    line(625, 166, 625, 304, '#f8fbf4', 6); line(625, 166, 625, 304, '#7f9c85', 1.5);
    const [hubX, hubY] = point(625, 166);
    ctx.save(); ctx.translate(hubX, hubY); ctx.rotate(this.reducedMotion ? .1 : t * (.65 + clean));
    for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * scale, -29 * scale, 5 * scale, -61 * scale); ctx.quadraticCurveTo(14 * scale, -30 * scale, 0, 0); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.restore(); circle(625, 166, 6, '#fff');

    rounded(530, 267, 57, 62, 12, '#f5fbfa', '#74a8aa');
    const waterLevel = clamp((Number(this.demand) * (.30 + .85 * Number(this.cooling) / 100)) / 115, .06, .95);
    rounded(535, 323 - 49 * waterLevel, 47, 49 * waterLevel, 7, '#79c6d0');
    line(558, 266, 558, 255, '#78a6a6', 3); rounded(547, 248, 23, 8, 3, '#78a6a6');
    circle(558, 282, 3, '#fff', .8);

    const emission = Number(this.demand) * (1.2 - .38 * Number(this.cooling) / 100) * (1 - clean);
    for (let i = 0; i < 8; i++) {
      const drift = this.reducedMotion ? 0 : (t * (10 + i) + i * 17) % 70;
      circle(450 + (i % 3) * 14 + Math.sin(t + i) * 4, 166 - drift, 4 + (i % 3), '#778e83', clamp(emission / 90, 0, .34));
    }
    const [mx, my] = point(40, 43);
    ctx.fillStyle = '#53725f'; ctx.font = `500 ${10 * scale}px system-ui`;
    ctx.fillText(`${Math.round(this.demand)} AI LOAD  ·  ${Math.round(this.renewable)}% CLEAN POWER`, mx, my);
  },

  run() {
    const demand = Number(this.demand);
    const clean = Number(this.renewable) / 100;
    const cooling = Number(this.cooling) / 100;
    const energy = Math.round(demand * (1.2 - .38 * cooling));
    const water = Math.round(demand * (.30 + .85 * cooling));
    const emissions = Math.round(energy * (1 - clean));
    const score = clamp(Math.round(100 - energy * .18 - water * .12 - emissions * .45), 0, 100);
    const rating = score >= 75 ? 'Cukup seimbang' : score >= 50 ? 'Ada kompromi' : 'Beban tinggi';
    this.result = { energy, water, emissions, score, rating };
    this.draw();
  },

  balance() {
    this.demand = 40;
    this.renewable = 80;
    this.cooling = 35;
    this.run();
  },

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
  }
});
