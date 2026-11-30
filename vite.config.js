import { defineConfig } from 'vite';
import logo from './src/logo-data.js';

// Inlines the BLISHOT wordmark into index.html so it renders without JS.
const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logo" viewBox="${logo.viewBox}"><path fill="currentColor" d="${logo.letters}"/><path fill="var(--logo-o,#D5A76D)" d="${logo.o}"/><circle cx="${logo.dot.cx}" cy="${logo.dot.cy}" r="${logo.dot.r}" fill="var(--logo-o,#D5A76D)"/></symbol></svg>`;
const inline = `<svg class="loader__logo" viewBox="${logo.viewBox}" aria-hidden="true">${logo.glyphs.map(g => `<path class="g${g.ch === 'O' ? ' g--o' : ''}" d="${g.d}"/>`).join('')}<circle class="g--dot" cx="${logo.dot.cx}" cy="${logo.dot.cy}" r="${logo.dot.r}"/></svg>`;

export default defineConfig({
  plugins: [{
    name: 'blishot-logo',
    transformIndexHtml: html => html.replace('<!--LOGO_SYMBOL-->', symbol).replace('<!--LOGO_INLINE-->', inline),
  }],
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
