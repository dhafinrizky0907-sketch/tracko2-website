import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { renderContent } from './src/build/content.js';
import { loadingHead, loadingBody } from './src/build/loading.js';
import { buildSharedMetadata } from './src/build/site-metadata.js';
import { researchGallery } from './src/build/research-gallery.js';
import scientificReferences from './src/science/scientific-references.json' with { type: 'json' };

const routes = { index: 'home', home: 'home', kalkulator: 'calculator', 'kalkulator-edukasi': 'calculator', edukasi: 'education', referensi: 'references', game: 'game', android: 'android', login: 'login', dashboard: 'dashboard' };
const fragments = new Set(['header', 'footer', 'icons', 'calculator', 'energy-v2', 'calculator-trial', 'team', 'journey', 'education', 'education-preview', 'education-concepts', 'education-principles', 'formula', 'calculation-formula', 'hero-app-preview', 'app-phone-preview', 'home-hero', 'home-services', 'home-calculator', 'home-games', 'science', 'footprint']);
const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const referenceList = () => '<ol>' + scientificReferences.map(ref => {
  const [venue, kind] = ref.type.split(' · ');
  const type = kind ? escapeHtml(venue) + ' · <span>' + escapeHtml(kind) + '</span>' : '<span>' + escapeHtml(venue) + '</span>';
  return '<li><a href="' + escapeHtml(ref.url) + '">' + escapeHtml(ref.title) + '</a> · ' +
    escapeHtml([ref.author, ref.year].filter(Boolean).join(' · ')) + ' · ' + type + ' · <span>' + escapeHtml(ref.relevance) + '</span></li>';
}).join('') + '</ol>';
const apiProxy = Object.fromEntries(['/auth', '/v1'].map(path => [path, { target: process.env.TRACKO2_API_TARGET || 'http://127.0.0.1:8787', changeOrigin: Boolean(process.env.TRACKO2_API_TARGET) }]));

export default defineConfig({
  appType: 'mpa',
  plugins: [{
    name: 'tracko2-static-content',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        if (basename(context.filename) === 'index.html') html = readFileSync(resolve(import.meta.dirname, 'home.html'), 'utf8');
        const page = routes[basename(context.filename, '.html')];
        const sharedMetadata = buildSharedMetadata({
          page: basename(context.filename),
          title: html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? 'TraCkO2',
          description: html.match(/<meta name="description" content="([^"]*)"/i)?.[1] ?? ''
        });
        const expand = (source, stack = []) => source.replace(/<!-- site:([a-z0-9-]+) -->/g, (_, name) => {
          if (stack.includes(name)) throw new Error(`Circular HTML fragment: ${[...stack, name].join(' -> ')}`);
          const fragment = fragments.has(name)
            ? readFileSync(resolve(import.meta.dirname, `src/components/${name}.html`), 'utf8')
            : name === 'scientific-references' ? referenceList() : name === 'research-gallery' ? researchGallery() : renderContent(name);
          // Only the education route continues to the next lesson; home keeps
          // the calculator action and both use the same cinematic fragment.
          const content = name === 'journey' && page === 'education'
            ? fragment.replace('href="#carbsculator"', 'href="#pahami"').replace('Sekarang, coba hitung aktivitasmu', 'Lanjut: pahami energi, emisi, dan air')
            : fragment;
          return expand(content, [...stack, name]).replace(/data-page="([^"]+)"/g, (match, key) => `${match}${page === key ? ' aria-current="page"' : ''}`);
        });
        return expand(html
          .replace('<head>', `<head>${loadingHead}`)
          .replace(/<body\b[^>]*>/, match => `${match}${loadingBody}`)
          .replace('</head>', `${sharedMetadata}</head>`));
      }
    }
  }],
  server: { port: 5173, strictPort: true, proxy: apiProxy },
  preview: { port: 4173, strictPort: true, proxy: apiProxy },
  build: {
    target: 'es2022',
    rolldownOptions: { input: Object.fromEntries(Object.keys(routes).map(name => [name, resolve(import.meta.dirname, `${name}.html`)])) }
  }
});
